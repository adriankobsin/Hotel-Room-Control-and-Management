'use strict';
// Turns a raw BACnet point list (from discovery or an EDE file) into canonical keys.
const { EQUIPMENT, ATTRS, PLANT, VENDORS } = require('./profiles');
const { spec } = require('./model');

const TYPE_CODE = { 0: 'AI', 1: 'AO', 2: 'AV', 3: 'BI', 4: 'BO', 5: 'BV', 8: 'DEV', 13: 'MSI', 14: 'MSO', 19: 'MSV', 23: 'ACC' };
const CODE_TYPE = Object.fromEntries(Object.entries(TYPE_CODE).map(([k, v]) => [v, Number(k)]));

// BACnet engineering units we check against (ASHRAE 135 enumeration).
const U = { degC: 62, kelvin: 63, degF: 64, pct: 98, pctRH: 29, W: 47, kW: 48, MW: 49, kWh: 19 };
const UNIT_FAMILY = {
  '°C': [U.degC, U.degF, U.kelvin], '%': [U.pct], '%RH': [U.pctRH, U.pct],
  kW: [U.W, U.kW, U.MW], kWh: [U.kWh]
};

// Order matters: specific equipment before general (pumps before chillers, zones before VRF).
const ORDER = ['zone', 'chwp', 'cdwp', 'ct', 'pau', 'ahu', 'chiller', 'meter', 'vrf'];

function clean(s) { return String(s || '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim(); }

function unitOk(attrSpec, units) {
  if (units === undefined || units === null || units === 95 /* no-units */) return true;
  const fam = attrSpec && attrSpec.unit && UNIT_FAMILY[attrSpec.unit];
  if (!fam) return true;
  return fam.includes(Number(units));
}

function matchAttr(rules, text, code, cls, units) {
  for (const [attr, res, codes] of rules) {
    if (codes && !codes.includes(code)) continue;
    if (!res.some(r => r.test(text))) continue;
    const key = cls === 'plant' ? `plant.${attr}` : null;
    const sp = spec(key || `${cls}.1.${attr}`);
    if (!unitOk(sp, units)) continue;
    return attr;
  }
  return null;
}

// Vendor rules go just ahead of the generic rule for the same attribute, so the generic order of
// specificity (condenser leaving before leaving, filter before fault) still holds.
function mergeRules(generic, extra) {
  const out = [];
  for (const g of generic) { for (const x of extra) if (x[0] === g[0]) out.push(x); out.push(g); }
  for (const x of extra) if (!generic.some(g => g[0] === x[0])) out.unshift(x);
  return out;
}

// Strip the equipment tag before matching attributes, so "CH-1" does not read as "ch" (chiller) in
// an attribute phrase like "CHW supply".
function mapObject(o, vendor) {
  const code = o.typeCode || TYPE_CODE[o.type];
  if (!code || code === 'DEV') return null;
  const text = clean(`${o.name} ${o.description || ''}`);
  const v = VENDORS[vendor] || VENDORS.generic;
  for (const cls of ORDER) {
    for (const re of EQUIPMENT[cls]) {
      const m = text.match(re);
      if (!m) continue;
      const idx = String(Number(m[1]));
      const rest = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).trim();
      const rules = mergeRules(ATTRS[cls] || [], (v.extra || {})[cls] || []);
      const attr = matchAttr(rules, rest, code, cls, o.units);
      if (attr) return { key: `${cls}.${idx}.${attr}`, confidence: (v.extra || {})[cls] ? 0.9 : 0.8 };
    }
  }
  const attr = matchAttr(PLANT, text, code, 'plant', o.units);
  if (attr) return { key: `plant.${attr}`, confidence: 0.7 };
  return null;
}

// objects: [{device, type, instance, name, description, units}]
function autoMap(objects, vendor = 'generic') {
  const byKey = {}, unmapped = [], conflicts = [];
  for (const o of objects) {
    const r = mapObject(o, vendor);
    if (!r) { if ((o.typeCode || TYPE_CODE[o.type]) !== 'DEV') unmapped.push(o); continue; }
    const entry = {
      key: r.key, driver: 'bacnet', device: o.device, address: o.address,
      type: o.type, instance: o.instance, name: o.name, units: o.units,
      confidence: r.confidence, source: 'auto', reviewed: false
    };
    if (byKey[r.key]) {
      conflicts.push({ key: r.key, kept: byKey[r.key].name, dropped: o.name });
      unmapped.push(o);
      continue;
    }
    byKey[r.key] = entry;
  }
  const points = Object.values(byKey).sort((a, b) => a.key.localeCompare(b.key, 'en', { numeric: true }));
  return { vendor, points, unmapped, conflicts };
}

module.exports = { autoMap, mapObject, TYPE_CODE, CODE_TYPE, U };
