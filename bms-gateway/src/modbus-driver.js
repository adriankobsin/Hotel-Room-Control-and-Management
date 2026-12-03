'use strict';
// Modbus TCP driver, for equipment that has no BACnet: energy meters, some chiller controllers,
// VSDs, or a vendor gateway that only offers Modbus. Points are listed by register in config.
//
// Point fields: key, host, port (502), unit (1), fc (3 holding | 4 input | 1 coil | 2 discrete),
// register (0-based), format (int16 | uint16 | int32 | uint32 | float32 | float32sw), scale (1),
// offset (0), writable (false)
const ModbusRTU = require('modbus-serial');

class ModbusDriver {
  constructor(cfg = {}, log = console) {
    this.cfg = Object.assign({ timeout: 2000 }, cfg);
    this.log = log;
    this.conns = new Map();
  }

  async _conn(host, port) {
    const k = `${host}:${port}`;
    let c = this.conns.get(k);
    if (c && c.isOpen) return c;
    c = new ModbusRTU();
    c.setTimeout(this.cfg.timeout);
    await c.connectTCP(host, { port });
    this.conns.set(k, c);
    return c;
  }

  static words(format) { return /32/.test(format) ? 2 : 1; }

  static decode(regs, format) {
    const b = Buffer.alloc(4);
    switch (format) {
      case 'int16': return (regs[0] << 16) >> 16;
      case 'uint16': return regs[0];
      case 'int32': b.writeUInt16BE(regs[0], 0); b.writeUInt16BE(regs[1], 2); return b.readInt32BE(0);
      case 'uint32': b.writeUInt16BE(regs[0], 0); b.writeUInt16BE(regs[1], 2); return b.readUInt32BE(0);
      case 'float32sw': b.writeUInt16BE(regs[1], 0); b.writeUInt16BE(regs[0], 2); return b.readFloatBE(0); // word-swapped
      default: b.writeUInt16BE(regs[0], 0); b.writeUInt16BE(regs[1], 2); return b.readFloatBE(0);
    }
  }

  static encode(v, format) {
    const b = Buffer.alloc(4);
    switch (format) {
      case 'int16': case 'uint16': return [(Math.round(v) & 0xffff)];
      case 'int32': b.writeInt32BE(Math.round(v), 0); break;
      case 'uint32': b.writeUInt32BE(Math.round(v), 0); break;
      case 'float32sw': b.writeFloatBE(v, 0); return [b.readUInt16BE(2), b.readUInt16BE(0)];
      default: b.writeFloatBE(v, 0);
    }
    return [b.readUInt16BE(0), b.readUInt16BE(2)];
  }

  async readPoints(points) {
    const out = {};
    for (const p of points) {
      try {
        const c = await this._conn(p.host, p.port || 502);
        c.setID(p.unit || 1);
        const fc = p.fc || 3;
        let v;
        if (fc === 1) v = (await c.readCoils(p.register, 1)).data[0];
        else if (fc === 2) v = (await c.readDiscreteInputs(p.register, 1)).data[0];
        else {
          const n = ModbusDriver.words(p.format || 'uint16');
          const r = fc === 4 ? await c.readInputRegisters(p.register, n) : await c.readHoldingRegisters(p.register, n);
          v = ModbusDriver.decode(r.data, p.format || 'uint16') * (p.scale ?? 1) + (p.offset ?? 0);
        }
        out[p.key] = { v, q: 'ok' };
      } catch (e) {
        out[p.key] = { q: 'comm', err: e.message };
        const k = `${p.host}:${p.port || 502}`; const c = this.conns.get(k); if (c) { try { c.close(() => {}); } catch (x) { /* */ } this.conns.delete(k); }
      }
    }
    return out;
  }

  async write(p, value) {
    const c = await this._conn(p.host, p.port || 502);
    c.setID(p.unit || 1);
    if ((p.fc || 3) === 1) return c.writeCoil(p.register, !!value);
    const raw = (Number(value) - (p.offset ?? 0)) / (p.scale ?? 1);
    return c.writeRegisters(p.register, ModbusDriver.encode(raw, p.format || 'uint16'));
  }

  close() { for (const c of this.conns.values()) { try { c.close(() => {}); } catch (e) { /* */ } } }
}

module.exports = { ModbusDriver };
