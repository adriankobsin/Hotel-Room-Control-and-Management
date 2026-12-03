'use strict';
// BACnet/IP driver: discovery, batched reads, guarded writes with priority and relinquish.
const Bacnet = require('node-bacnet');
const E = Bacnet.enum;
const P = E.PropertyIdentifier;
const { TYPE_CODE, U } = require('./mapper');

const BINARY = new Set([3, 4, 5]), MULTI = new Set([13, 14, 19]), COMMANDABLE = new Set([1, 2, 4, 5, 14, 19]);

class BacnetDriver {
  constructor(cfg = {}, log = console) {
    this.cfg = Object.assign({ port: 47808, interface: '0.0.0.0', broadcastAddress: '255.255.255.255', apduTimeout: 4000, priority: 12, batch: 20 }, cfg);
    this.log = log;
    this.devices = new Map(); // deviceId -> {address, segmentation, vendorId, maxApdu, rpm}
    this.client = new Bacnet({ port: this.cfg.port, interface: this.cfg.interface, broadcastAddress: this.cfg.broadcastAddress, apduTimeout: this.cfg.apduTimeout });
    this.client.on('error', e => this.log.warn('[bacnet] socket error', e.message));
    this.client.on('iAm', m => {
      const d = m.payload, addr = m.header.sender.address;
      const address = /:\d+$/.test(addr) ? addr : `${addr}:${this.cfg.devicePort || 47808}`;
      if (!this.devices.has(d.deviceId)) this.log.info(`[bacnet] found device ${d.deviceId} at ${address} (vendor ${d.vendorId})`);
      this.devices.set(d.deviceId, Object.assign(this.devices.get(d.deviceId) || {}, { address, segmentation: d.segmentation, vendorId: d.vendorId, maxApdu: d.maxApdu }));
    });
  }

  close() { try { this.client.close(); } catch (e) { /* closed */ } }

  // Who-Is: broadcast, plus any devices listed by address (routed networks, BBMD or a single known IP).
  async discover(targets = [], waitMs = 3000) {
    this.client.whoIs();
    for (const t of targets) this.client.whoIs({ address: t });
    await new Promise(r => setTimeout(r, waitMs));
    return [...this.devices.entries()].map(([id, d]) => Object.assign({ id }, d));
  }

  addDevice(id, address) { if (!this.devices.has(id)) this.devices.set(id, { address }); }

  _rp(address, objectId, prop, index) {
    return new Promise((res, rej) => this.client.readProperty({ address }, objectId, prop, index === undefined ? {} : { arrayIndex: index }, (e, v) => e ? rej(e) : res(v)));
  }
  _rpm(address, req) {
    return new Promise((res, rej) => this.client.readPropertyMultiple({ address }, req, {}, (e, v) => e ? rej(e) : res(v)));
  }

  // Full object list with name, description and units, for auto-mapping.
  async listObjects(deviceId) {
    const d = this.devices.get(deviceId); if (!d) throw new Error(`device ${deviceId} not found`);
    const dev = { type: 8, instance: deviceId };
    let ids = [];
    try {
      const r = await this._rp(d.address, dev, P.OBJECT_LIST);
      ids = r.values.map(v => v.value);
    } catch (e) {
      // Devices without segmentation cannot send a long list in one reply: read it item by item.
      const n = (await this._rp(d.address, dev, P.OBJECT_LIST, 0)).values[0].value;
      for (let i = 1; i <= n; i++) ids.push((await this._rp(d.address, dev, P.OBJECT_LIST, i)).values[0].value);
    }
    ids = ids.filter(o => TYPE_CODE[o.type] && o.type !== 8);
    const out = [];
    for (const o of ids) {
      const row = { device: deviceId, address: d.address, type: o.type, instance: o.instance, name: '', description: '' };
      const get = async (prop) => { try { return (await this._rp(d.address, o, prop)).values[0].value; } catch (e) { return undefined; } };
      row.name = String(await get(P.OBJECT_NAME) || '');
      row.description = String(await get(P.DESCRIPTION) || '');
      if (!BINARY.has(o.type) && !MULTI.has(o.type)) row.units = await get(P.UNITS);
      out.push(row);
    }
    return out;
  }

  // Read present values for a list of mapped points. Uses ReadPropertyMultiple in batches and
  // falls back to single reads for devices that do not support it.
  async readPoints(points) {
    const byDev = new Map();
    for (const p of points) {
      const d = this.devices.get(p.device) || (p.address ? { address: p.address } : null);
      if (!d) continue;
      const k = d.address; if (!byDev.has(k)) byDev.set(k, { d, pts: [] });
      byDev.get(k).pts.push(p);
    }
    const out = {};
    for (const { d, pts } of byDev.values()) {
      for (let i = 0; i < pts.length; i += this.cfg.batch) {
        const chunk = pts.slice(i, i + this.cfg.batch);
        let done = false;
        if (d.rpm !== false) {
          try {
            const req = chunk.map(p => ({ objectId: { type: p.type, instance: p.instance }, properties: [{ id: P.PRESENT_VALUE }, { id: P.STATUS_FLAGS }] }));
            const r = await this._rpm(d.address, req);
            r.values.forEach((ov, j) => {
              const p = chunk.find(c => c.type === ov.objectId.type && c.instance === ov.objectId.instance) || chunk[j];
              const pv = (ov.values.find(v => v.property.id === P.PRESENT_VALUE) || {}).value;
              const sf = (ov.values.find(v => v.property.id === P.STATUS_FLAGS) || {}).value;
              out[p.key] = this._val(p, pv, sf);
            });
            d.rpm = true; done = true;
          } catch (e) { if (d.rpm === undefined) d.rpm = false; }
        }
        if (!done) {
          for (const p of chunk) {
            try { const r = await this._rp(d.address, { type: p.type, instance: p.instance }, P.PRESENT_VALUE); out[p.key] = this._val(p, r.values, null); }
            catch (e) { out[p.key] = { q: 'comm', err: e.message }; }
          }
        }
      }
    }
    return out;
  }

  _val(p, pv, sf) {
    if (!pv || !pv.length) return { q: 'comm' };
    const first = pv[0];
    if (first.type === E.ApplicationTag.ERROR || (first.value && first.value.errorClass !== undefined)) return { q: 'error' };
    let v = first.value;
    if (BINARY.has(p.type)) v = Number(v) === 1;
    else if (typeof v === 'number' && p.units === U.degF) v = (v - 32) * 5 / 9;   // the platform works in °C
    else if (typeof v === 'number' && p.units === U.W) v = v / 1000;              // and kW
    const flags = sf && sf[0] && sf[0].value ? sf[0].value : null;
    const fault = flags && flags.value ? !!(flags.value[0] & 0x2) : false;      // in-alarm, fault, overridden, out-of-service
    return { v, q: fault ? 'fault' : 'ok' };
  }

  // Write with a BACnet priority (default 12 so life-safety and BMS operator overrides always win).
  // value === null relinquishes our priority slot and hands control back to the BMS.
  async write(p, value, priority) {
    const d = this.devices.get(p.device) || (p.address ? { address: p.address } : null);
    if (!d) throw new Error(`device ${p.device} not online`);
    let tagged;
    if (value === null) tagged = [{ type: E.ApplicationTag.NULL, value: null }];
    else if (BINARY.has(p.type)) tagged = [{ type: E.ApplicationTag.ENUMERATED, value: value ? 1 : 0 }];
    else if (MULTI.has(p.type)) tagged = [{ type: E.ApplicationTag.UNSIGNED_INTEGER, value: Math.round(value) }];
    else {
      let v = Number(value);
      if (p.units === U.degF) v = v * 9 / 5 + 32;
      tagged = [{ type: E.ApplicationTag.REAL, value: v }];
    }
    const opts = COMMANDABLE.has(p.type) ? { priority: priority || this.cfg.priority } : {};
    await new Promise((res, rej) => this.client.writeProperty({ address: d.address }, { type: p.type, instance: p.instance }, P.PRESENT_VALUE, tagged, opts, e => e ? rej(e) : res()));
  }
}

module.exports = { BacnetDriver };
