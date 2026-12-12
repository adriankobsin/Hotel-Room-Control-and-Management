// Shared live state for the Crockfords demo, so a physical iPad and the laptop
// dashboards show and control the same suite. Stored in Upstash Redis (Vercel Marketplace).
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const VER = 'crockfords:demo:v', STATE = 'crockfords:demo:state', LIVE = 'crockfords-demo-live';

// Compare-and-set: a write is accepted when it is based on the latest version, or forced
// (a person tapped something, so their action wins over automatic timer updates).
const CAS = `local v = tonumber(redis.call('GET', KEYS[1]) or '0')
if ARGV[1] ~= 'force' and tonumber(ARGV[1]) ~= v then return {0, v} end
v = v + 1
redis.call('SET', KEYS[1], v)
redis.call('SET', KEYS[2], ARGV[2])
return {1, v}`;

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // The Crestron touch panel build (crestron-ch5, demo version) reads and writes this from its own origin.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!URL_ || !TOKEN) return res.status(200).json({ off: true });
  try {
    if (req.method === 'GET') {
      const have = Number(req.query.v ?? -1);
      const v = Number((await redis(['GET', VER])) || 0);
      if (v === have) return res.status(200).json({ v });
      const raw = await redis(['GET', STATE]);
      return res.status(200).json(raw ? { v, ...JSON.parse(raw) } : { v });
    }
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      if (!b.s || typeof b.s !== 'object') return res.status(400).json({ error: 'no state' });
      const doc = JSON.stringify({ from: String(b.from || ''), s: b.s });
      if (doc.length > 900000) return res.status(413).json({ error: 'state too large' });
      const [ok, v] = await redis(['EVAL', CAS, '2', VER, STATE, b.base === 'force' ? 'force' : String(Number(b.base) || 0), doc]);
      // Wake every open screen at once (api/live.js streams the new state to them).
      if (ok) await redis(['PUBLISH', LIVE, `${v}|${String(b.from || '').slice(0, 40)}`]).catch(() => {});
      return res.status(200).json(ok ? { ok: true, v } : { conflict: true, v });
    }
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.status(405).end();
  } catch (e) {
    return res.status(502).json({ error: 'store unavailable' });
  }
};
