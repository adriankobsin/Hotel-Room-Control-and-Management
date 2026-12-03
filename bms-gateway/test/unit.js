'use strict';
// Mapper checks: names in the styles that chiller makers and BMS contractors commonly use.
const assert = require('assert');
const { autoMap, mapObject } = require('../src/mapper');
const cases = [
  // [vendor, type, name, units, expected key]
  ['generic', 0, 'CH-1 CHWS Temp', 62, 'chiller.1.lwt'],
  ['generic', 0, 'CH-1 CHWR Temp', 62, 'chiller.1.ewt'],
  ['generic', 0, 'CH-2 Cond Lvg Temp', 62, 'chiller.2.cond_lwt'],
  ['generic', 3, 'CH-3 Trip Alarm', null, 'chiller.3.alarm'],
  ['generic', 3, 'CH-3 Run Status', null, 'chiller.3.status'],
  ['generic', 5, 'CH-3 Start/Stop', null, 'chiller.3.enable'],
  ['generic', 0, 'CH-1 kW', 48, 'chiller.1.kw'],
  ['daikin', 0, 'CH1 Evap LWT', 62, 'chiller.1.lwt'],
  ['daikin', 0, 'CH1 Evap EWT', 62, 'chiller.1.ewt'],
  ['daikin', 5, 'CH1 Chiller Enable', null, 'chiller.1.enable'],
  ['carrier', 0, 'CHLR_02_LWT', 62, 'chiller.2.lwt'],
  ['carrier', 0, 'CHLR_02_COND_LWT', 62, 'chiller.2.cond_lwt'],
  ['daikin', 0, 'CH1 Cond EWT', 62, 'chiller.1.cond_ewt'],
  ['carrier', 2, 'CHLR_02_CAP_T', 98, 'chiller.2.load_pct'],
  ['carrier', 5, 'CHLR_02_CHIL_S_S', null, 'chiller.2.enable'],
  ['trane', 0, 'Chiller 1 Evaporator Leaving Water Temperature', 62, 'chiller.1.lwt'],
  ['trane', 2, 'Chiller 1 Chilled Water Setpoint Active', 62, 'chiller.1.sp'],
  ['york', 0, 'CH-2 LCHWT', 62, 'chiller.2.lwt'],
  ['generic', 0, 'CT-1 Fan Speed', 98, 'ct.1.fan_speed'],
  ['generic', 3, 'CT-2 Fan Fault', null, 'ct.2.alarm'],
  ['generic', 0, 'SCHWP-2 VSD Speed', 98, 'chwp.2.speed'],
  ['generic', 3, 'CDWP-1 Run Status', null, 'cdwp.1.status'],
  ['generic', 0, 'PAU-1 Supply Air Temp', 62, 'pau.1.sat'],
  ['generic', 2, 'PAU-1 SAT SP', 62, 'pau.1.sp'],
  ['generic', 3, 'PAU-2 Filter Dirty', null, 'pau.2.filter_alarm'],
  ['generic', 0, 'AHU-1 Supply Fan Speed', 98, 'ahu.1.fan_speed'],
  ['generic', 0, 'Outside Air Temp', 62, 'plant.oat'],
  ['generic', 0, 'OA RH', 29, 'plant.rh'],
  ['generic', 0, 'Common CHW Supply Temp', 62, 'plant.chws'],
  ['generic', 0, 'CHW Return Header Temp', 62, 'plant.chwr'],
  ['generic', 2, 'CHW Supply Temp Setpoint', 62, 'plant.chw_sp'],
  ['generic', 0, 'Plant Cooling Load RT', null, 'plant.load_rt'],
  ['generic', 0, 'Chiller Plant kW', 48, 'plant.kw'],
  ['generic', 0, 'Plant kW/RT', null, 'plant.kw_per_rt'],
  ['generic', 2, 'GRMS L28 Unsold', 98, 'zone.28.unsold_pct'],
  ['generic', 5, 'GRMS Eco Request', null, 'plant.grms_eco'],
  ['mitsubishi', 5, 'IDU-012 On/Off Setup', null, 'vrf.12.onoff'],
  ['mitsubishi', 0, 'IDU-012 Room Temp', 62, 'vrf.12.room_temp'],
  ['mitsubishi', 2, 'IDU-012 Set Temp', 62, 'vrf.12.setpoint'],
  ['samsung', 2, 'Group 3 Desired Temp', 62, 'vrf.3.setpoint'],
  // a unit that does not fit is not mapped: a % value is not a temperature
  ['generic', 0, 'CH-1 CHWS Temp', 98, null]
];
let fail = 0;
for (const [vendor, type, name, units, want] of cases) {
  const r = mapObject({ type, name, units }, vendor);
  const got = r ? r.key : null;
  if (got !== want) { fail++; console.log(`FAIL [${vendor}] "${name}" -> ${got}, expected ${want}`); }
}
const m = autoMap([{ device: 1, type: 0, instance: 1, name: 'CH-1 CHWS Temp', units: 62 }, { device: 1, type: 0, instance: 2, name: 'CH1 Leaving CHW', units: 62 }]);
assert.strictEqual(m.points.length, 1); assert.strictEqual(m.conflicts.length, 1);
console.log(`${cases.length - fail}/${cases.length} naming cases mapped correctly`);
if (fail) process.exit(1);
