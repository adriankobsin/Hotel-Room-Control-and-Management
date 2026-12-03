#!/usr/bin/env node
'use strict';
// Chiller plant simulator: a BACnet/IP device (plus a Modbus TCP energy meter) that behaves like a
// hotel's central plant as seen through a BMS. It lets us test the gateway, train staff and run the
// tender demo with real BACnet traffic, before we are given access to the hotel's BMS.
//
//   node sim/plant-sim.js --style carrier --interface 192.168.1.50 [--device 2001] [--modbus 5020]
//
// --style picks the naming style of the points: generic | daikin | carrier | trane | york
const Bacnet = require('node-bacnet');
const E = Bacnet.enum, P = E.PropertyIdentifier, T = E.ApplicationTag;

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i > -1 ? argv[i + 1] : d; };
const STYLE = opt('style', 'generic');
const DEVICE = Number(opt('device', 2001));
const IFACE = opt('interface', '0.0.0.0');
const PORT = Number(opt('port', 47808));
const MB_PORT = Number(opt('modbus', 0));
const FLOORS = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37];

// ---------- point names, in the style of each maker or BMS contractor ----------
const NAMES = {
  generic: {
    chiller: (i, a) => `CH-${i} ` + ({ status: 'Run Status', enable: 'Start/Stop', alarm: 'Trip Alarm', lwt: 'CHWS Temp', ewt: 'CHWR Temp', cond_lwt: 'Cond Lvg Temp', cond_ewt: 'Cond Ent Temp', sp: 'CHWS Setpoint', load_pct: 'Load', kw: 'kW' })[a]
  },
  daikin: {
    chiller: (i, a) => `CH${i} ` + ({ status: 'Unit Status', enable: 'Chiller Enable', alarm: 'Unit Alarm', lwt: 'Evap LWT', ewt: 'Evap EWT', cond_lwt: 'Cond LWT', cond_ewt: 'Cond EWT', sp: 'Active LWT Setpoint', load_pct: 'Unit Capacity', kw: 'Unit Power kW' })[a]
  },
  carrier: {
    chiller: (i, a) => `CHLR_0${i}_` + ({ status: 'STATUS', enable: 'CHIL_S_S', alarm: 'ALM', lwt: 'LWT', ewt: 'EWT', cond_lwt: 'COND_LWT', cond_ewt: 'COND_EWT', sp: 'LWS_SP', load_pct: 'CAP_T', kw: 'KW' })[a]
  },
  trane: {
    chiller: (i, a) => `Chiller ${i} ` + ({ status: 'Running Status', enable: 'Run Command', alarm: 'Shutdown Alarm', lwt: 'Evaporator Leaving Water Temperature', ewt: 'Evaporator Entering Water Temperature', cond_lwt: 'Condenser Leaving Water Temperature', cond_ewt: 'Condenser Entering Water Temperature', sp: 'Chilled Water Setpoint Active', load_pct: 'Average Motor Current Percent RLA Load', kw: 'Power kW' })[a]
  },
  york: {
    chiller: (i, a) => `CH-${i} ` + ({ status: 'Run Status', enable: 'Remote Start', alarm: 'Fault', lwt: 'LCHWT', ewt: 'RCHWT', cond_lwt: 'Cond Leaving', cond_ewt: 'Cond Entering', sp: 'LCHWT Setpoint', load_pct: 'Load', kw: 'Input Power kW' })[a]
  }
};
const chName = (NAMES[STYLE] || NAMES.generic).chiller;

// ---------- objects ----------
const objs = new Map(); // "type:instance" -> {type, instance, name, desc, units, pv, pa(priority array), rd(relinquish default), w}
const K = (t, i) => `${t}:${i}`;
const ids = { AI: 0, AO: 1, AV: 2, BI: 3, BO: 4, BV: 5 };
const next = { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 };
const byTag = {};
function add(tag, code, name, units, pv, writable) {
  const type = ids[code], instance = next[type]++;
  const o = { type, instance, name, desc: '', units, pv, rd: pv, pa: writable ? new Array(16).fill(null) : null };
  objs.set(K(type, instance), o); byTag[tag] = o; return o;
}
const C = 62, PCT = 98, KW = 48, RH = 29, NONE = 95;
for (const i of [1, 2, 3]) {
  add(`ch${i}.status`, 'BI', chName(i, 'status'), null, false);
  add(`ch${i}.enable`, 'BV', chName(i, 'enable'), null, true, true);
  add(`ch${i}.alarm`, 'BI', chName(i, 'alarm'), null, false);
  add(`ch${i}.lwt`, 'AI', chName(i, 'lwt'), C, 6.5);
  add(`ch${i}.ewt`, 'AI', chName(i, 'ewt'), C, 12);
  add(`ch${i}.cond_lwt`, 'AI', chName(i, 'cond_lwt'), C, 34);
  add(`ch${i}.cond_ewt`, 'AI', chName(i, 'cond_ewt'), C, 29.5);
  add(`ch${i}.sp`, 'AV', chName(i, 'sp'), C, 6.5, true);
  add(`ch${i}.load_pct`, 'AI', chName(i, 'load_pct'), PCT, 0);
  add(`ch${i}.kw`, 'AI', chName(i, 'kw'), KW, 0);
  add(`ct${i}.status`, 'BI', `CT-${i} Fan Status`, null, false);
  add(`ct${i}.alarm`, 'BI', `CT-${i} Fan Fault`, null, false);
  add(`ct${i}.speed`, 'AI', `CT-${i} Fan Speed`, PCT, 0);
  add(`chwp${i}.status`, 'BI', `SCHWP-${i} Run Status`, null, false);
  add(`chwp${i}.speed`, 'AI', `SCHWP-${i} VSD Speed`, PCT, 0);
  add(`cdwp${i}.status`, 'BI', `CDWP-${i} Run Status`, null, false);
}
for (const i of [1, 2]) {
  add(`pau${i}.status`, 'BI', `PAU-${i} Run Status`, null, true);
  add(`pau${i}.enable`, 'BV', `PAU-${i} Start/Stop`, null, true, true);
  add(`pau${i}.filter`, 'BI', `PAU-${i} Filter Dirty`, null, false);
  add(`pau${i}.sat`, 'AI', `PAU-${i} Supply Air Temp`, C, 13);
  add(`pau${i}.sp`, 'AV', `PAU-${i} SAT SP`, C, 13, true);
  add(`pau${i}.fan`, 'AI', `PAU-${i} Supply Fan Speed`, PCT, 70);
  add(`pau${i}.flow_sp`, 'AV', `PAU-${i} Airflow SP`, PCT, 100, true);
  add(`ahu${i}.status`, 'BI', `AHU-${i} Run Status`, null, true);
  add(`ahu${i}.sat`, 'AI', `AHU-${i} Supply Air Temp`, C, 16);
  add(`ahu${i}.fan`, 'AI', `AHU-${i} Supply Fan Speed`, PCT, 65);
}
add('oat', 'AI', 'Outside Air Temp', C, 30);
add('rh', 'AI', 'Outside Air RH', RH, 75);
add('chws', 'AI', 'Common CHW Supply Temp', C, 6.6);
add('chwr', 'AI', 'Common CHW Return Temp', C, 12.1);
add('cws', 'AI', 'Cond Water Supply Header Temp', C, 29.5);
add('cwr', 'AI', 'Cond Water Return Header Temp', C, 34.6);
add('chw_sp', 'AV', 'CHW Supply Temp Setpoint', C, 6.5, true);
add('sec_flow', 'AI', 'Secondary CHW Flow', 87, 0);
add('dp', 'AI', 'Index Circuit Diff Pressure', 54, 120);
add('load', 'AI', 'Plant Cooling Load RT', NONE, 0);
add('kw', 'AI', 'Chiller Plant kW', KW, 0);
add('kwrt', 'AI', 'Plant kW/RT', NONE, 0);
add('eco', 'BV', 'GRMS Eco Request', null, false, true);
for (const f of FLOORS) add(`z${f}`, 'AV', `GRMS L${f} Unsold`, PCT, 0, true);
const tripped = new Set(); // chiller numbers with a simulated trip (set with --trip 2)
String(opt('trip', '')).split(',').filter(Boolean).forEach(n => tripped.add(Number(n)));

// ---------- plant behaviour ----------
const pv = tag => { const o = byTag[tag]; return o.pa ? (o.pa.find(v => v !== null) ?? o.rd) : o.pv; };
const set = (tag, v) => { byTag[tag].pv = typeof v === 'number' ? Math.round(v * 100) / 100 : v; };
const nz = (a, s = 0) => Math.sin(Date.now() / 7000 + s) * a;
let energy = 0, lastT = Date.now();
function step() {
  const hr = new Date().getHours() + new Date().getMinutes() / 60;
  const oat = 27 + 5 * Math.max(0, Math.sin((hr - 7) / 12 * Math.PI)) + nz(0.3);
  set('oat', oat); set('rh', 88 - (oat - 27) * 3.4 + nz(1, 2));
  const eco = !!pv('eco');
  const unsoldSuites = FLOORS.reduce((s, f) => s + (Number(pv(`z${f}`)) || 0) / 100 * 7, 0);
  const ecoRT = eco ? unsoldSuites * 2.2 : 0;
  const pauFlow = (Number(pv('pau1.flow_sp')) + Number(pv('pau2.flow_sp'))) / 200;
  const load = Math.max(450, 880 + 70 * (oat - 27) + 182 + nz(18, 1) - ecoRT - (1 - pauFlow) * 90);
  const sp = Number(pv('chw_sp'));
  const avail = [1, 2, 3].filter(i => pv(`ch${i}.enable`) && !tripped.has(i));
  const run = avail.slice(0, Math.max(1, Math.min(avail.length, Math.ceil(load / 760))));
  const cap = run.length * 800, over = Math.max(0, load - cap);
  const dT = Math.max(3.2, 5.6 - over / 400 + nz(0.15, 3));
  const chws = sp + (cap ? over / cap * 5 : 9) + nz(0.06, 4);
  let plantKw = 0;
  for (const i of [1, 2, 3]) {
    const on = run.includes(i), rt = on ? Math.min(800, load / run.length) : 0, kw = on ? rt * 0.555 + nz(4, i) : 0;
    plantKw += kw;
    set(`ch${i}.status`, on); set(`ch${i}.alarm`, tripped.has(i));
    set(`ch${i}.load_pct`, on ? rt / 8 : 0); set(`ch${i}.kw`, kw);
    set(`ch${i}.lwt`, on ? chws + nz(0.05, i) : 12 + nz(0.2, i)); set(`ch${i}.ewt`, on ? chws + dT : 12.2);
    set(`ch${i}.cond_ewt`, 29.3 + nz(0.1, i)); set(`ch${i}.cond_lwt`, on ? 34.4 + nz(0.1, i) : 29.5);
    const ctOn = i <= run.length; set(`ct${i}.status`, ctOn); set(`ct${i}.speed`, ctOn ? Math.min(100, 52 + (oat - 27) * 7) : 0);
    set(`chwp${i}.status`, i <= Math.max(1, run.length)); set(`cdwp${i}.status`, on);
  }
  const flow = load * 3.517 / (4.19 * dT), pSpd = Math.min(100, 46 + flow / 250 * 45);
  for (const i of [1, 2, 3]) set(`chwp${i}.speed`, pv(`chwp${i}.status`) ? pSpd : 0);
  for (const i of [1, 2]) {
    const on = !!pv(`pau${i}.enable`);
    set(`pau${i}.status`, on); set(`pau${i}.fan`, on ? 70 * Number(pv(`pau${i}.flow_sp`)) / 100 + nz(1, i) : 0);
    set(`pau${i}.sat`, on ? Number(pv(`pau${i}.sp`)) + (chws - sp) * 0.5 + nz(0.1, i) : oat);
    set(`ahu${i}.sat`, 16 + nz(0.1, i));
  }
  plantKw += run.length * (37 + 30) + 2 * 45 * Math.pow(pSpd / 100, 3) + run.length * 18 * Math.pow(Number(pv('ct1.speed')) / 100, 3);
  set('chws', chws); set('chwr', chws + dT); set('cws', 29.3 + nz(0.08, 5)); set('cwr', 34.4 + nz(0.1, 6));
  set('sec_flow', flow); set('dp', 110 + pSpd * 0.4); set('load', load); set('kw', plantKw); set('kwrt', plantKw / load);
  const now = Date.now(); energy += plantKw * (now - lastT) / 3.6e6; lastT = now;
}
step(); setInterval(step, 1000);

// ---------- BACnet server ----------
const s = new Bacnet({ interface: IFACE, port: PORT });
const devObj = { type: 8, instance: DEVICE };
const list = () => [devObj, ...[...objs.values()].map(o => ({ type: o.type, instance: o.instance }))];
const enc = (o, pid, idx) => {
  if (o === null) {
    if (pid === P.OBJECT_LIST) { const L = list(); if (idx === 0) return [{ type: T.UNSIGNED_INTEGER, value: L.length }]; if (idx > 0 && idx < 0xffffffff) return L[idx - 1] ? [{ type: T.OBJECTIDENTIFIER, value: L[idx - 1] }] : null; return L.map(v => ({ type: T.OBJECTIDENTIFIER, value: v })); }
    if (pid === P.OBJECT_NAME) return [{ type: T.CHARACTER_STRING, value: `Plant Simulator (${STYLE})` }];
    if (pid === P.VENDOR_IDENTIFIER) return [{ type: T.UNSIGNED_INTEGER, value: 999 }];
    if (pid === P.OBJECT_IDENTIFIER) return [{ type: T.OBJECTIDENTIFIER, value: devObj }];
    if (pid === P.DESCRIPTION) return [{ type: T.CHARACTER_STRING, value: 'Wave-AVI chiller plant simulator' }];
    return null;
  }
  const binary = o.type >= 3 && o.type <= 5;
  switch (pid) {
    case P.PRESENT_VALUE: { const v = o.pa ? (o.pa.find(x => x !== null) ?? o.rd) : o.pv; return binary ? [{ type: T.ENUMERATED, value: v ? 1 : 0 }] : [{ type: T.REAL, value: Number(v) }]; }
    case P.OBJECT_NAME: return [{ type: T.CHARACTER_STRING, value: o.name }];
    case P.DESCRIPTION: return [{ type: T.CHARACTER_STRING, value: o.desc }];
    case P.UNITS: return binary ? null : [{ type: T.ENUMERATED, value: o.units || 95 }];
    case P.STATUS_FLAGS: return [{ type: T.BIT_STRING, value: { bitsUsed: 4, value: [0] } }];
    case P.OBJECT_IDENTIFIER: return [{ type: T.OBJECTIDENTIFIER, value: { type: o.type, instance: o.instance } }];
    default: return null;
  }
};
const find = id => id.type === 8 && id.instance === DEVICE ? null : (objs.get(K(id.type, id.instance)) || undefined);

s.on('whoIs', m => {
  const { lowLimit, highLimit } = m.payload || {};
  if (lowLimit !== undefined && (DEVICE < lowLimit || DEVICE > highLimit)) return;
  s.iAmResponse(m.header.sender, DEVICE, E.Segmentation.NO_SEGMENTATION, 999);
});
s.on('readProperty', m => {
  const { objectId, property } = m.payload; const o = find(objectId);
  if (o === undefined) return s.errorResponse(m.header.sender, E.ConfirmedServiceChoice.READ_PROPERTY, m.invokeId, E.ErrorClass.OBJECT, E.ErrorCode.UNKNOWN_OBJECT);
  const v = enc(o, property.id, property.index);
  if (!v) return s.errorResponse(m.header.sender, E.ConfirmedServiceChoice.READ_PROPERTY, m.invokeId, E.ErrorClass.PROPERTY, E.ErrorCode.UNKNOWN_PROPERTY);
  s.readPropertyResponse(m.header.sender, m.invokeId, objectId, property, v);
});
s.on('readPropertyMultiple', m => {
  const values = m.payload.properties.map(r => {
    const o = find(r.objectId);
    return { objectId: r.objectId, values: r.properties.map(p => {
      const v = o === undefined ? null : enc(o, p.id, p.index);
      return { property: { id: p.id, index: p.index }, value: v || [{ type: T.ERROR, value: { errorClass: E.ErrorClass.PROPERTY, errorCode: E.ErrorCode.UNKNOWN_PROPERTY } }] };
    }) };
  });
  s.readPropertyMultipleResponse(m.header.sender, m.invokeId, values);
});
s.on('writeProperty', m => {
  const { objectId, value } = m.payload; const o = find(objectId);
  const deny = (c, e) => s.errorResponse(m.header.sender, E.ConfirmedServiceChoice.WRITE_PROPERTY, m.invokeId, c, e);
  if (!o) return deny(E.ErrorClass.OBJECT, E.ErrorCode.UNKNOWN_OBJECT);
  if (value.property.id !== P.PRESENT_VALUE || !o.pa) return deny(E.ErrorClass.PROPERTY, E.ErrorCode.WRITE_ACCESS_DENIED);
  const pr = Math.min(16, Math.max(1, value.priority || 16));
  const raw = value.value[0];
  o.pa[pr - 1] = raw.type === T.NULL ? null : (o.type >= 3 ? Number(raw.value) === 1 : Number(raw.value));
  console.log(`${new Date().toISOString().slice(11, 19)} write ${o.name} = ${raw.type === T.NULL ? 'relinquish' : JSON.stringify(o.pa[pr - 1])} @ priority ${pr}`);
  s.simpleAckResponse(m.header.sender, E.ConfirmedServiceChoice.WRITE_PROPERTY, m.invokeId);
});
s.on('error', e => console.error('bacnet error', e.message));
console.log(`Plant simulator: BACnet device ${DEVICE} on ${IFACE}:${PORT}, ${objs.size} objects, naming style "${STYLE}"`);

// ---------- Modbus TCP energy meter (optional) ----------
if (MB_PORT) {
  const ModbusRTU = require('modbus-serial');
  const f32 = v => { const b = Buffer.alloc(4); b.writeFloatBE(v, 0); return [b.readUInt16BE(0), b.readUInt16BE(2)]; };
  new ModbusRTU.ServerTCP({
    getHoldingRegister: addr => { const r = [...f32(Number(pv('kw'))), ...f32(energy)]; return r[addr] ?? 0; },
    getInputRegister: addr => { const r = [...f32(Number(pv('kw'))), ...f32(energy)]; return r[addr] ?? 0; }
  }, { host: IFACE === '0.0.0.0' ? '0.0.0.0' : IFACE, port: MB_PORT, unitID: 1 });
  console.log(`Modbus TCP energy meter on port ${MB_PORT}: registers 0-1 kW, 2-3 kWh (float32)`);
}
