#!/usr/bin/env node
'use strict';
// bms-gateway commands
//   discover  [--config c.json] [--target ip:port]   Who-Is, then read every object's name and units
//   import    <ede.csv> [--out objects.json]          load the BMS contractor's EDE / CSV point list
//   automap   [--objects objects.json] [--vendor daikin] [--out points.json]
//   run       [--config c.json]                       poll, push to the platform, carry out commands
const fs = require('fs');
const path = require('path');
const http = require('http');
const { BacnetDriver } = require('./bacnet-driver');
const { autoMap } = require('./mapper');
const ede = require('./ede');
const { Engine, loadConfig } = require('./engine');
const { VENDORS } = require('./profiles');

const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i > -1 ? argv[i + 1] : d; };
const flag = n => argv.includes('--' + n);
const log = { info: (...a) => console.log(new Date().toISOString().slice(11, 19), ...a), warn: (...a) => console.warn(new Date().toISOString().slice(11, 19), ...a) };
const cfgFile = opt('config', path.join(__dirname, '..', 'config.json'));

async function discover() {
  const cfg = fs.existsSync(cfgFile) ? loadConfig(cfgFile) : { bacnet: {} };
  const drv = new BacnetDriver(cfg.bacnet, log);
  const targets = [opt('target')].filter(Boolean).concat((cfg.bacnet.devices || []).map(d => d.address));
  const devs = await drv.discover(targets, Number(opt('wait', 3000)));
  if (!devs.length) { log.warn('No BACnet devices answered. Check the interface, subnet, BBMD or the target address.'); drv.close(); process.exitCode = 2; return; }
  const all = [];
  for (const d of devs) {
    log.info(`reading object list of device ${d.id} at ${d.address}…`);
    try { const objs = await drv.listObjects(d.id); log.info(`  ${objs.length} objects`); all.push(...objs); }
    catch (e) { log.warn(`  could not read device ${d.id}: ${e.message}`); }
  }
  drv.close();
  const out = opt('out', 'objects.json');
  fs.writeFileSync(out, JSON.stringify({ discovered: new Date().toISOString(), devices: devs, objects: all }, null, 2));
  log.info(`saved ${all.length} objects to ${out}. Next: node src/cli.js automap --objects ${out} --vendor <profile>`);
}

function importList() {
  const file = argv[1]; if (!file) throw new Error('usage: import <ede.csv>');
  const objs = ede.load(file);
  const out = opt('out', 'objects.json');
  fs.writeFileSync(out, JSON.stringify({ imported: new Date().toISOString(), source: path.basename(file), objects: objs }, null, 2));
  log.info(`imported ${objs.length} objects to ${out}`);
}

function automap() {
  const src = JSON.parse(fs.readFileSync(opt('objects', 'objects.json'), 'utf8'));
  const vendor = opt('vendor', 'generic');
  if (!VENDORS[vendor]) throw new Error(`unknown vendor profile. Use one of: ${Object.keys(VENDORS).join(', ')}`);
  const objs = src.objects || src;
  const preset = objs.filter(o => o.key);                    // keys given by the BMS contractor win
  const r = autoMap(objs.filter(o => !o.key), vendor);
  const points = preset.map(o => Object.assign({ driver: 'bacnet', source: 'point list', reviewed: false, confidence: 1 }, o)).concat(r.points);
  const out = opt('out', 'points.json');
  fs.writeFileSync(out, JSON.stringify({ generated: new Date().toISOString(), vendor, points, unmapped: r.unmapped, conflicts: r.conflicts }, null, 2));
  log.info(`${points.length} points mapped, ${r.unmapped.length} left unmapped, ${r.conflicts.length} conflicts → ${out}`);
  log.info('An engineer must review each mapped point and set "reviewed": true before the gateway will write to it.');
  const byCls = {}; points.forEach(p => { const c = p.key.split('.')[0]; byCls[c] = (byCls[c] || 0) + 1; });
  log.info('by class: ' + Object.entries(byCls).map(([k, v]) => `${k} ${v}`).join(', '));
}

async function run() {
  const cfg = loadConfig(cfgFile);
  const eng = new Engine(cfg, log);
  await eng.start();

  // Uplink to the hotel platform: push the snapshot, fetch and acknowledge commands.
  const up = cfg.uplink && cfg.uplink.url ? cfg.uplink : null;
  const H = up ? { 'content-type': 'application/json', authorization: `Bearer ${up.token || ''}` } : null;
  let busy = false;
  const push = async () => {
    if (!up || !eng.snapshot || busy) return; busy = true;
    try {
      const r = await fetch(up.url, { method: 'POST', headers: H, body: JSON.stringify({ type: 'snapshot', data: eng.snapshot }) });
      if (!r.ok) log.warn(`[uplink] snapshot refused: ${r.status}`);
      const c = await fetch(`${up.url}?cmds=1`, { headers: H });
      const j = c.ok ? await c.json() : { cmds: [] };
      for (const k of j.cmds || []) {
        const res = await eng.command(k);
        await fetch(up.url, { method: 'POST', headers: H, body: JSON.stringify({ type: 'ack', id: k.id, key: k.key, ok: res.ok, msg: res.msg }) });
      }
    } catch (e) { log.warn('[uplink]', e.message); } finally { busy = false; }
  };
  if (up) setInterval(push, up.intervalMs || 3000);

  // Local REST API on the on-site server, for the platform when it runs inside the hotel network.
  const lp = cfg.local || {};
  if (lp.port) {
    http.createServer(async (req, res) => {
      const send = (s, j) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
      if (lp.token && req.headers.authorization !== `Bearer ${lp.token}`) return send(401, { error: 'token' });
      if (req.method === 'GET' && req.url.startsWith('/snapshot')) return send(200, eng.snapshot || {});
      if (req.method === 'POST' && req.url.startsWith('/command')) {
        let b = ''; req.on('data', d => { b += d; if (b.length > 1e4) req.destroy(); });
        req.on('end', async () => { try { const j = JSON.parse(b); send(200, await eng.command(Object.assign({ by: 'local api' }, j))); } catch (e) { send(400, { error: e.message }); } });
        return;
      }
      send(404, { error: 'GET /snapshot or POST /command' });
    }).listen(lp.port, lp.host || '127.0.0.1', () => log.info(`[local] API on http://${lp.host || '127.0.0.1'}:${lp.port}`));
  }

  const bye = async () => { log.info('stopping: releasing commanded points back to the BMS'); await eng.stop(); process.exit(0); };
  process.on('SIGINT', bye); process.on('SIGTERM', bye);
}

(async () => {
  try {
    if (cmd === 'discover') await discover();
    else if (cmd === 'import') importList();
    else if (cmd === 'automap') automap();
    else if (cmd === 'run') await run();
    else if (cmd === 'profiles') Object.entries(VENDORS).forEach(([k, v]) => console.log(k.padEnd(11), v.label));
    else console.log('commands: discover | import <file> | automap | run | profiles   (see README.md)');
  } catch (e) { log.warn(e.message); process.exit(1); }
})();
