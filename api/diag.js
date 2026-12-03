// Sync diagnostics: where this function runs and how long the store takes to answer.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(200).json({ off: true });
  const t = [];
  for (let i = 0; i < 5; i++) {
    const t0 = Date.now();
    await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(['STRLEN', 'crockfords:demo:state']) }).then(r => r.json()).then(d => { t.size = d.result; });
    t.push(Date.now() - t0);
  }
  let sub = null;
  try {
    const ac = new AbortController(); const t0 = Date.now();
    const r = await fetch(`${URL_}/subscribe/crockfords-demo-diag`, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'text/event-stream' }, signal: ac.signal });
    const rd = r.body.getReader(); const first = await Promise.race([rd.read(), new Promise(x => setTimeout(() => x(null), 3000))]);
    sub = { status: r.status, ms: Date.now() - t0, first: first && first.value ? new TextDecoder().decode(first.value).slice(0, 80) : null };
    ac.abort();
  } catch (e) { sub = { error: e.message }; }
  res.status(200).json({ region: process.env.VERCEL_REGION || null, storeHost: new URL(URL_).hostname.split('.').slice(-2).join('.'), storeRoundTripMs: t, stateBytes: t.size, subscribe: sub });
};
