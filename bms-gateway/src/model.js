'use strict';
// Canonical point model. Whatever the chiller or BMS vendor calls a point, the gateway
// maps it to one of these keys, so the hotel platform never depends on vendor naming.
//
// Key format: <class>.<index>.<attribute>   e.g. chiller.2.lwt, pau.1.sat, zone.28.unsold_pct
// Plant-wide points use the class "plant" and no index: plant.oat
//
// kind:  'analog' | 'binary' | 'multistate'
// write: true when the platform may command it (only ever honoured in supervised-write mode
//        and only if the key is also in config.write.allow)

const CLASSES = {
  plant: {
    label: 'Plant / headers', indexed: false,
    attrs: {
      oat:           { kind: 'analog', unit: '°C',   label: 'Outside air temperature' },
      rh:            { kind: 'analog', unit: '%RH',  label: 'Outside air humidity' },
      chws:          { kind: 'analog', unit: '°C',   label: 'CHW supply header' },
      chwr:          { kind: 'analog', unit: '°C',   label: 'CHW return header' },
      cws:           { kind: 'analog', unit: '°C',   label: 'Condenser water supply' },
      cwr:           { kind: 'analog', unit: '°C',   label: 'Condenser water return' },
      chw_sp:        { kind: 'analog', unit: '°C',   label: 'CHW supply setpoint', write: true, min: 5, max: 9 },
      load_rt:       { kind: 'analog', unit: 'RT',   label: 'Cooling load' },
      kw:            { kind: 'analog', unit: 'kW',   label: 'Plant power' },
      kw_per_rt:     { kind: 'analog', unit: 'kW/RT',label: 'Plant efficiency' },
      sec_flow:      { kind: 'analog', unit: 'L/s',  label: 'Secondary CHW flow' },
      sec_pump_speed:{ kind: 'analog', unit: '%',    label: 'Secondary pump speed' },
      dp:            { kind: 'analog', unit: 'kPa',  label: 'Index circuit differential pressure' },
      grms_eco:      { kind: 'binary', label: 'GRMS unsold-floor eco request', write: true },
      bms_alarm:     { kind: 'binary', label: 'BMS common alarm' }
    }
  },
  chiller: {
    label: 'Chiller', indexed: true,
    attrs: {
      status:   { kind: 'binary',  label: 'Running' },
      enable:   { kind: 'binary',  label: 'Enable / start command', write: true },
      alarm:    { kind: 'binary',  label: 'Alarm / trip' },
      lwt:      { kind: 'analog', unit: '°C', label: 'Evaporator leaving water' },
      ewt:      { kind: 'analog', unit: '°C', label: 'Evaporator entering water' },
      cond_lwt: { kind: 'analog', unit: '°C', label: 'Condenser leaving water' },
      cond_ewt: { kind: 'analog', unit: '°C', label: 'Condenser entering water' },
      sp:       { kind: 'analog', unit: '°C', label: 'Active LWT setpoint', write: true, min: 5, max: 9 },
      load_pct: { kind: 'analog', unit: '%',  label: 'Capacity / load' },
      kw:       { kind: 'analog', unit: 'kW', label: 'Power' },
      amps:     { kind: 'analog', unit: '%RLA', label: 'Motor current' },
      run_hours:{ kind: 'analog', unit: 'h',  label: 'Run hours' }
    }
  },
  ct: {
    label: 'Cooling tower', indexed: true,
    attrs: {
      status:    { kind: 'binary', label: 'Fan running' },
      enable:    { kind: 'binary', label: 'Enable', write: true },
      alarm:     { kind: 'binary', label: 'Fault' },
      fan_speed: { kind: 'analog', unit: '%', label: 'Fan speed' }
    }
  },
  chwp: {
    label: 'CHW pump', indexed: true,
    attrs: {
      status: { kind: 'binary', label: 'Running' },
      enable: { kind: 'binary', label: 'Enable', write: true },
      alarm:  { kind: 'binary', label: 'Fault' },
      speed:  { kind: 'analog', unit: '%', label: 'VSD speed' }
    }
  },
  cdwp: {
    label: 'Condenser pump', indexed: true,
    attrs: {
      status: { kind: 'binary', label: 'Running' },
      enable: { kind: 'binary', label: 'Enable', write: true },
      alarm:  { kind: 'binary', label: 'Fault' },
      speed:  { kind: 'analog', unit: '%', label: 'VSD speed' }
    }
  },
  pau: {
    label: 'Primary air unit', indexed: true,
    attrs: {
      status:       { kind: 'binary', label: 'Running' },
      enable:       { kind: 'binary', label: 'Enable', write: true },
      alarm:        { kind: 'binary', label: 'Fault' },
      filter_alarm: { kind: 'binary', label: 'Filter dirty' },
      sat:          { kind: 'analog', unit: '°C', label: 'Supply air temperature' },
      sp:           { kind: 'analog', unit: '°C', label: 'Supply air setpoint', write: true, min: 11, max: 18 },
      fan_speed:    { kind: 'analog', unit: '%',  label: 'Supply fan speed' },
      flow_sp:      { kind: 'analog', unit: '%',  label: 'Airflow setpoint', write: true, min: 30, max: 100 },
      valve:        { kind: 'analog', unit: '%',  label: 'CHW valve' }
    }
  },
  ahu: {
    label: 'Air handling unit', indexed: true,
    attrs: {
      status:    { kind: 'binary', label: 'Running' },
      enable:    { kind: 'binary', label: 'Enable', write: true },
      alarm:     { kind: 'binary', label: 'Fault' },
      sat:       { kind: 'analog', unit: '°C', label: 'Supply air temperature' },
      sp:        { kind: 'analog', unit: '°C', label: 'Supply air setpoint', write: true, min: 12, max: 20 },
      fan_speed: { kind: 'analog', unit: '%',  label: 'Supply fan speed' },
      valve:     { kind: 'analog', unit: '%',  label: 'CHW valve' }
    }
  },
  zone: {
    label: 'Floor / zone (GRMS to BMS)', indexed: true,
    attrs: {
      unsold_pct: { kind: 'analog', unit: '%', label: 'Unsold suites on floor (from GRMS)', write: true, min: 0, max: 100 },
      occupied:   { kind: 'binary', label: 'Any suite occupied (from GRMS)', write: true }
    }
  },
  vrf: {
    label: 'VRF indoor unit / group', indexed: true,
    attrs: {
      onoff:     { kind: 'binary', label: 'On / off', write: true },
      room_temp: { kind: 'analog', unit: '°C', label: 'Room temperature' },
      setpoint:  { kind: 'analog', unit: '°C', label: 'Setpoint', write: true, min: 18, max: 28 },
      mode:      { kind: 'multistate', label: 'Mode' },
      fan:       { kind: 'multistate', label: 'Fan speed' },
      alarm:     { kind: 'binary', label: 'Error' }
    }
  },
  meter: {
    label: 'Energy meter', indexed: true,
    attrs: {
      kw:  { kind: 'analog', unit: 'kW',  label: 'Active power' },
      kwh: { kind: 'analog', unit: 'kWh', label: 'Energy' }
    }
  }
};

function parseKey(key) {
  const p = String(key).split('.');
  if (p[0] === 'plant' && p.length === 2) return { cls: 'plant', idx: null, attr: p[1] };
  if (p.length === 3 && CLASSES[p[0]]) return { cls: p[0], idx: p[1], attr: p[2] };
  return null;
}

function spec(key) {
  const k = parseKey(key);
  if (!k || !CLASSES[k.cls]) return null;
  return CLASSES[k.cls].attrs[k.attr] || null;
}

function validKey(key) {
  const k = parseKey(key);
  if (!k || !spec(key)) return false;
  if (k.idx !== null && !/^[A-Za-z0-9]{1,6}$/.test(k.idx)) return false;
  return true;
}

module.exports = { CLASSES, parseKey, spec, validKey };
