'use strict';
// The gateway loop: poll every mapped point, build one snapshot in canonical keys, push it to the
// hotel platform, and carry out commands from the platform only when they pass every guard.
const fs = require('fs');
const path = require('path');
const { BacnetDriver } = require('./bacnet-driver');
const { ModbusDriver } = require('./modbus-driver');
const { spec, validKey } = require('./model');

const globRe = g => new RegExp('^' + g.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^.]+') + '$');

class Engine {
  constructor(cfg, log = console) {
    this.cfg = cfg; this.log = log;
    this.points = loadPoints(cfg.pointsFile);
    this.snapshot = null; this.lastWrite = {}; this.ours = new Set();
    this.bacnet = this.points.some(p => p.driver !== 'modbus') ? new BacnetDriver(cfg.bacnet, log) : null;
    this.modbus = this.points.some(p => p.driver === 'modbus') ? new ModbusDriver(cfg.modbus, log) : null;
    this.audit = cfg.auditFile ? fs.createWriteStream(cfg.auditFile, { flags: 'a' }) : null;
    this.stats = { polls: 0, errors: 0, writes: 0, refused: 0, started: Date.now() };
  }

  mode() { return this.cfg.write && this.cfg.write.mode === 'supervised-write' ? 'supervised-write' : 'read-only'; }

  async start() {
    if (this.bacnet) {
      for (const d of this.cfg.bacnet.devices || []) this.bacnet.addDevice(d.id, d.address);
      await this.bacnet.discover((this.cfg.bacnet.devices || []).map(d => d.address), 2500);
    }
    this.log.info(`[gateway] ${this.points.length} points, mode ${this.mode()}, vendor profile ${this.cfg.vendor || 'generic'}`);
    const tick = async () => { try { await this.poll(); } catch (e) { this.stats.errors++; this.log.warn('[gateway] poll failed', e.message); } this._t = setTimeout(tick, this.cfg.pollMs || 5000); };
    await tick();
  }

  async poll() {
    const vals = {};
    if (this.bacnet) Object.assign(vals, await this.bacnet.readPoints(this.points.filter(p => p.driver !== 'modbus')));
    if (this.modbus) Object.assign(vals, await this.modbus.readPoints(this.points.filter(p => p.driver === 'modbus')));
    const pts = {};
    for (const p of this.points) {
      const r = vals[p.key] || { q: 'comm' }, s = spec(p.key) || {};
      pts[p.key] = { v: r.v === undefined ? null : round(r.v), q: r.q, u: s.unit || '', src: p.driver === 'modbus' ? `modbus ${p.host}#${p.register}` : `${code(p.type)}:${p.instance} @${p.device}`, name: p.name || '' };
    }
    derive(pts);
    this.stats.polls++;
    this.snapshot = {
      ts: Date.now(), site: this.cfg.site || '', vendor: this.cfg.vendor || 'generic', mode: this.mode(),
      allow: this.mode() === 'supervised-write' ? (this.cfg.write.allow || []) : [],
      devices: this.bacnet ? [...this.bacnet.devices.entries()].map(([id, d]) => ({ id, address: d.address, vendorId: d.vendorId })) : [],
      counts: { points: this.points.length, ok: Object.values(pts).filter(x => x.q === 'ok').length },
      stats: this.stats, points: pts
    };
    return this.snapshot;
  }

  // Every command passes these checks before anything goes on the wire.
  check(key, value) {
    if (this.mode() !== 'supervised-write') return 'gateway is read-only';
    if (!validKey(key)) return 'unknown key';
    const s = spec(key);
    if (!s.write) return 'point is not writable in the model';
    if (!(this.cfg.write.allow || []).some(g => globRe(g).test(key))) return 'key not in write allow-list';
    const p = this.points.find(x => x.key === key);
    if (!p) return 'point not mapped on this site';
    if (p.reviewed !== true) return 'mapping not reviewed by an engineer';
    if (value !== null) {
      if (s.kind === 'analog') {
        const v = Number(value); if (!Number.isFinite(v)) return 'value is not a number';
        const lim = Object.assign({ min: s.min, max: s.max }, (this.cfg.write.limits || {})[key] || {});
        if (lim.min !== undefined && v < lim.min) return `below minimum ${lim.min}`;
        if (lim.max !== undefined && v > lim.max) return `above maximum ${lim.max}`;
      } else if (s.kind === 'binary' && typeof value !== 'boolean' && value !== 0 && value !== 1) return 'value must be on or off';
    }
    const gap = (this.cfg.write.minIntervalMs ?? 10000);
    if (this.lastWrite[key] && Date.now() - this.lastWrite[key] < gap) return 'too soon after the last write';
    return null;
  }

  async command(cmd) {
    const { key } = cmd; const value = cmd.value === undefined ? null : cmd.value;
    const why = this.check(key, value);
    const rec = { t: new Date().toISOString(), id: cmd.id, key, value, by: cmd.by || 'platform' };
    if (why) { this.stats.refused++; this._audit(Object.assign(rec, { ok: false, why })); return { ok: false, msg: why }; }
    const p = this.points.find(x => x.key === key);
    try {
      if (p.driver === 'modbus') await this.modbus.write(p, value);
      else await this.bacnet.write(p, value, this.cfg.write.priority);
      this.lastWrite[key] = Date.now(); this.stats.writes++;
      if (value === null) this.ours.delete(key); else this.ours.add(key);
      this._audit(Object.assign(rec, { ok: true }));
      return { ok: true, msg: value === null ? 'released to BMS' : 'written' };
    } catch (e) {
      this._audit(Object.assign(rec, { ok: false, why: e.message }));
      return { ok: false, msg: e.message };
    }
  }

  // On shutdown, hand every point we commanded back to the BMS (BACnet relinquish).
  async releaseAll() {
    for (const key of [...this.ours]) {
      const p = this.points.find(x => x.key === key);
      if (p && p.driver !== 'modbus') { try { await this.bacnet.write(p, null, this.cfg.write.priority); this._audit({ t: new Date().toISOString(), key, value: null, ok: true, by: 'shutdown' }); } catch (e) { /* best effort */ } }
    }
  }

  _audit(r) { this.log.info(`[write] ${r.ok ? 'OK ' : 'NO '} ${r.key} = ${JSON.stringify(r.value)}${r.why ? ' · ' + r.why : ''}`); if (this.audit) this.audit.write(JSON.stringify(r) + '\n'); }

  async stop() { clearTimeout(this._t); await this.releaseAll(); if (this.bacnet) this.bacnet.close(); if (this.modbus) this.modbus.close(); }
}

const round = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
const code = t => ({ 0: 'AI', 1: 'AO', 2: 'AV', 3: 'BI', 4: 'BO', 5: 'BV', 13: 'MSI', 14: 'MSO', 19: 'MSV', 23: 'ACC' })[t] || t;

// Fill in plant figures the BMS may not publish, from the ones it does.
function derive(pts) {
  const g = k => pts[k] && pts[k].q === 'ok' ? Number(pts[k].v) : null;
  const put = (k, v, u) => { if (v !== null && Number.isFinite(v) && (!pts[k] || pts[k].q !== 'ok')) pts[k] = { v: round(v), q: 'ok', u, src: 'derived', name: '' }; };
  const chillers = [...new Set(Object.keys(pts).filter(k => /^chiller\.\w+\./.test(k)).map(k => k.split('.')[1]))];
  if (g('plant.kw') === null) { const s = chillers.map(i => g(`chiller.${i}.kw`)).filter(v => v !== null); if (s.length) put('plant.kw', s.reduce((a, b) => a + b, 0), 'kW'); }
  if (g('plant.chws') === null) { const s = chillers.filter(i => pts[`chiller.${i}.status`] && pts[`chiller.${i}.status`].v).map(i => g(`chiller.${i}.lwt`)).filter(v => v !== null); if (s.length) put('plant.chws', s.reduce((a, b) => a + b, 0) / s.length, '°C'); }
  if (g('plant.load_rt') === null && g('plant.sec_flow') !== null && g('plant.chws') !== null && g('plant.chwr') !== null) put('plant.load_rt', g('plant.sec_flow') * 4.19 * (g('plant.chwr') - g('plant.chws')) / 3.517, 'RT');
  if (g('plant.kw_per_rt') === null && g('plant.kw') !== null && g('plant.load_rt')) put('plant.kw_per_rt', g('plant.kw') / g('plant.load_rt'), 'kW/RT');
}

function loadPoints(file) {
  if (!file || !fs.existsSync(file)) return [];
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  return (j.points || j).filter(p => p.key && validKey(p.key) && p.enabled !== false);
}

function loadConfig(file) {
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  const dir = path.dirname(path.resolve(file));
  for (const k of ['pointsFile', 'auditFile']) if (cfg[k] && !path.isAbsolute(cfg[k])) cfg[k] = path.join(dir, cfg[k]);
  cfg.bacnet = cfg.bacnet || {};
  cfg.write = Object.assign({ mode: 'read-only', allow: [], priority: 12, minIntervalMs: 10000 }, cfg.write || {});
  return cfg;
}

module.exports = { Engine, loadConfig, derive };
