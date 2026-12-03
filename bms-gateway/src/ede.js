'use strict';
// Point list import. Accepts:
//  1. An EDE file (Engineering Data Exchange, the BACnet interest group's standard point list
//     export that most BMS tools produce): semicolon separated, comment lines start with '#'.
//  2. Our own CSV template (templates/point-list-template.csv), comma separated, with an
//     optional "key" column if the BMS contractor already knows which point is which.
const fs = require('fs');
const { CODE_TYPE } = require('./mapper');

function splitLine(line, sep) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (c === sep && !q) { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map(s => s.trim());
}

function typeOf(v) {
  const s = String(v).trim();
  if (/^\d+$/.test(s)) return Number(s);
  const code = s.toUpperCase().replace(/[^A-Z]/g, '');
  const alias = { ANALOGINPUT: 'AI', ANALOGOUTPUT: 'AO', ANALOGVALUE: 'AV', BINARYINPUT: 'BI', BINARYOUTPUT: 'BO', BINARYVALUE: 'BV', MULTISTATEINPUT: 'MSI', MULTISTATEOUTPUT: 'MSO', MULTISTATEVALUE: 'MSV', ACCUMULATOR: 'ACC', DEVICE: 'DEV' };
  const c = alias[code] || code;
  return CODE_TYPE[c] !== undefined ? CODE_TYPE[c] : null;
}

function parse(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
  const data = lines.filter(l => !l.startsWith('#'));
  if (!data.length) return [];
  const sep = (data[0].match(/;/g) || []).length > (data[0].match(/,/g) || []).length ? ';' : ',';
  const head = splitLine(data[0], sep).map(h => h.toLowerCase());
  const col = (...names) => head.findIndex(h => names.some(n => h.replace(/[\s._-]/g, '') === n));
  const iDev = col('deviceobjinstance', 'deviceinstance', 'device');
  const iName = col('objectname', 'name');
  const iType = col('objecttype', 'type');
  const iInst = col('objectinstance', 'instance');
  const iDesc = col('description', 'desc');
  const iUnit = col('unitcode', 'units', 'unit');
  const iAddr = col('address', 'ip', 'ipaddress');
  const iKey = col('key', 'canonicalkey', 'grmskey');
  const iSet = col('settable', 'writable');
  if (iName < 0 || iType < 0 || iInst < 0) throw new Error('Point list needs object-name, object-type and object-instance columns');
  const out = [];
  for (const l of data.slice(1)) {
    const c = splitLine(l, sep);
    const type = typeOf(c[iType]);
    if (type === null || c[iInst] === undefined || c[iInst] === '') continue;
    const units = iUnit >= 0 && /^\d+$/.test(c[iUnit] || '') ? Number(c[iUnit]) : undefined;
    out.push({
      device: iDev >= 0 ? Number(c[iDev]) : undefined,
      address: iAddr >= 0 && c[iAddr] ? c[iAddr] : undefined,
      type, instance: Number(c[iInst]), name: c[iName] || '',
      description: iDesc >= 0 ? c[iDesc] : '', units,
      settable: iSet >= 0 ? /^(y|yes|true|1|w)/i.test(c[iSet] || '') : undefined,
      key: iKey >= 0 && c[iKey] ? c[iKey] : undefined
    });
  }
  return out;
}

const load = file => parse(fs.readFileSync(file, 'utf8'));
module.exports = { parse, load };
