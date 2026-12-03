// Live push for the demo: a Server-Sent Events stream that sends the new shared state to every
// open screen the moment any screen saves a change. Replaces waiting for the next poll.
//
// /api/state publishes "<version>|<sender>" on a Redis channel after each accepted write. This
// function holds one Upstash subscription (SSE over REST) per open screen, reads the new state
// from Redis (same region, a few ms) and streams it straight to the browser.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const VER = 'crockfords:demo:v', STATE = 'crockfords:demo:state', CH = 'crockfords-demo-live';
const LIFETIME = 240000; // close before the function limit; the browser reconnects at once

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}

module.exports = async (req, res) => {
  if (!URL_ || !TOKEN) return res.status(204).end();
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  const send = (event, data) => { try { res.write(`${event ? `event: ${event}\n` : ''}data: ${data}\n\n`); } catch (e) { /* closed */ } };
  res.write('retry: 400\n\n');

  const ac = new AbortController();
  let closed = false, last = 0, sending = Promise.resolve();
  const end = () => { if (closed) return; closed = true; clearInterval(ping); clearTimeout(life); ac.abort(); try { res.end(); } catch (e) { /* */ } };
  req.on('close', end);
  const ping = setInterval(() => send('ping', Date.now()), 15000);
  const life = setTimeout(end, LIFETIME);

  // Send the newest state for version v, once, in order.
  const deliver = (v, from) => {
    sending = sending.then(async () => {
      if (closed || v <= last) return;
      const [vs, raw] = await redis(['EVAL', "return {redis.call('GET', KEYS[1]), redis.call('GET', KEYS[2])}", '2', VER, STATE]);
      const cur = Number(vs || 0);
      if (!raw || cur <= last) return;
      last = cur;
      send('state', JSON.stringify(Object.assign({ v: cur }, JSON.parse(raw))));
    }).catch(() => {});
  };

  try {
    const up = await fetch(`${URL_}/subscribe/${CH}`, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'text/event-stream' }, signal: ac.signal });
    if (!up.ok || !up.body) throw new Error('subscribe failed');
    // Tell the screen which version is current, so it can catch up on anything it missed.
    send('hello', String(Number(await redis(['GET', VER]) || 0)));
    const dec = new TextDecoder(); let buf = '';
    for await (const chunk of up.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const body = line.slice(5).trim();
        if (!body.startsWith('message,')) continue;
        const msg = body.slice(body.indexOf(',', 8) + 1);          // "message,<channel>,<payload>"
        const [v, from] = msg.split('|');
        deliver(Number(v), from);
      }
    }
  } catch (e) {
    if (!closed) send('error', 'live link interrupted');
  }
  end();
};
