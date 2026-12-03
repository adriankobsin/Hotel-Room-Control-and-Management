// BMS relay between the on-site gateway (bms-gateway/) and the hotel platform.
//
//   gateway → POST {type:'snapshot', data}     latest plant values in canonical keys
//   gateway → GET  ?cmds=1                     takes the queued commands
//   gateway → POST {type:'ack', id, ok, msg}   result of each command
//   platform → GET                             latest snapshot, its age and recent acks
//   platform → POST {type:'cmd', key, value}   queue a command (the gateway re-checks every guard)
//
// Gateway calls must carry "Authorization: Bearer <BMS_GATEWAY_TOKEN>". Stored in Upstash Redis.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const GW = process.env.BMS_GATEWAY_TOKEN || '';
const SNAP = 'crockfords:bms:snap', CMDS = 'crockfords:bms:cmds', ACKS = 'crockfords:bms:acks';

// Keys the platform may ask for. The gateway applies its own allow-list, limits and review flags on top.
const WRITABLE = /^(plant\.(chw_sp|grms_eco)|chiller\.\d{1,2}\.(enable|sp)|(ct|chwp|cdwp)\.\d{1,2}\.enable|(pau|ahu)\.\d{1,2}\.(enable|sp|flow_sp)|zone\.\d{1,2}\.(unsold_pct|occupied)|vrf\.\d{1,4}\.(onoff|setpoint))$/;

// Take all queued commands in one step, so two gateway instances never run the same command.
const TAKE = `local v = redis.call('LRANGE', KEYS[1], 0, -1)
redis.call('DEL', KEYS[1])
return v`;

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}

const isGateway = req => !!GW && req.headers.authorization === `Bearer ${GW}`;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(200).json({ off: true });
  try {
    if (req.method === 'GET') {
      if (req.query.cmds) {
        if (!isGateway(req)) return res.status(401).json({ error: 'gateway token required' });
        const raw = (await redis(['EVAL', TAKE, '1', CMDS])) || [];
        return res.status(200).json({ cmds: raw.map(s => JSON.parse(s)).reverse() });
      }
      const [snap, acks] = await Promise.all([redis(['GET', SNAP]), redis(['LRANGE', ACKS, 0, 9])]);
      const s = snap ? JSON.parse(snap) : null;
      return res.status(200).json({ snapshot: s, age: s ? Date.now() - s.ts : null, acks: (acks || []).map(a => JSON.parse(a)), gatewayConfigured: !!GW });
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      if (b.type === 'snapshot' || b.type === 'ack') {
        if (!isGateway(req)) return res.status(401).json({ error: 'gateway token required' });
        if (b.type === 'snapshot') {
          if (!b.data || typeof b.data !== 'object') return res.status(400).json({ error: 'no data' });
          const doc = JSON.stringify(Object.assign({}, b.data, { ts: Date.now() }));
          if (doc.length > 400000) return res.status(413).json({ error: 'snapshot too large' });
          await redis(['SET', SNAP, doc, 'EX', 3600]);
          return res.status(200).json({ ok: true });
        }
        const ack = JSON.stringify({ id: String(b.id || ''), key: String(b.key || ''), ok: !!b.ok, msg: String(b.msg || '').slice(0, 200), t: Date.now() });
        await redis(['LPUSH', ACKS, ack]); await redis(['LTRIM', ACKS, 0, 49]);
        return res.status(200).json({ ok: true });
      }
      if (b.type === 'cmd') {
        const key = String(b.key || '');
        if (!WRITABLE.test(key)) return res.status(400).json({ error: 'not a writable key' });
        const v = b.value;
        if (!(v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)))) return res.status(400).json({ error: 'bad value' });
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        await redis(['LPUSH', CMDS, JSON.stringify({ id, key, value: v, by: String(b.by || 'platform').slice(0, 60), t: Date.now() })]);
        await redis(['LTRIM', CMDS, 0, 49]);
        return res.status(200).json({ ok: true, id });
      }
      return res.status(400).json({ error: 'unknown type' });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  } catch (e) {
    return res.status(502).json({ error: 'store unavailable' });
  }
};
