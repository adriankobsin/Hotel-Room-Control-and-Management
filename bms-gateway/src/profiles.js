'use strict';
// Naming profiles. A BACnet point list is free text: every chiller maker, controls contractor
// and BMS uses its own names. These rules recognise the common naming styles and turn
// "CH-2 Evap LWT", "CHLR_02_LVG_CHW_TEMP" or "Chiller 2 Evaporator Leaving Water Temperature"
// into the same key: chiller.2.lwt.
//
// The profiles are starting templates. Real names are confirmed against the site's EDE file
// or a live discovery, and anything the rules get wrong is fixed in points.json by an engineer.
// The gateway never writes to a point that was not reviewed and allowed (see config.write).

// Equipment: how to recognise the unit and pull out its number.
// Each regex must capture the unit number in group 1.
const EQUIPMENT = {
  chiller: [/\b(?:chiller|chlr|ch|wcc|acc|wc|ac)[\s_\-.#]*0*(\d{1,2})(?![\d])/i],
  ct:      [/\b(?:cooling[\s_]*tower|clg[\s_]*twr|ct|twr)[\s_\-.#]*0*(\d{1,2})(?![\d])/i],
  chwp:    [/\b(?:s?chwp|p?chwp|chw[\s_]*pump|chilled[\s_]*water[\s_]*pump|pchp|schp)[\s_\-.#]*0*(\d{1,2})(?![\d])/i],
  cdwp:    [/\b(?:cdwp|cwp|cond(?:enser)?[\s_]*(?:water[\s_]*)?pump|cwpump)[\s_\-.#]*0*(\d{1,2})(?![\d])/i],
  pau:     [/\b(?:pau|doas|fau|mau|oau|primary[\s_]*air[\s_]*unit)[\s_\-.#]*0*(\d{1,2})(?![\d])/i],
  ahu:     [/\b(?:ahu|air[\s_]*handl(?:ing|er)[\s_]*unit)[\s_\-.#]*0*(\d{1,2})(?![\d])/i],
  zone:    [/\b(?:grms[\s_]*)?(?:floor|flr|lvl|level|l)[\s_\-.#]*0*(\d{1,2})(?![\d])[\s_\-]*(?:unsold|eco|occ|grms)/i,
            /\bgrms[\s_\-]*(?:floor|flr|l)?[\s_\-]*0*(\d{1,2})(?![\d])/i],
  vrf:     [/\b(?:idu|fcu|iu|indoor[\s_]*unit|group|grp|blk|room|rm)[\s_\-.#]*0*(\d{1,4})(?![\d])/i],
  meter:   [/\b(?:em|kwh[\s_]*meter|power[\s_]*meter|energy[\s_]*meter|pm|mtr)[\s_\-.#]*0*(\d{1,2})(?![\d])/i]
};

// Attributes: aliases per equipment class. Order matters: the first match wins, so the more
// specific phrases come first (condenser leaving before leaving).
const T = s => new RegExp(s, 'i');
const ATTRS = {
  chiller: [
    ['alarm',     [T('\\b(alarm|alm|trip|fault|flt|failure|shutdown|lockout)\\b')], ['BI','BV','MSI','MSV']],
    ['enable',    [T('\\b(enable|enbl|en|start[\\s_/]*stop|ss|cmd|command|run[\\s_]*cmd|chil[\\s_]*s[\\s_]*s|remote[\\s_]*start)\\b')], ['BO','BV']],
    ['status',    [T('\\b(status|sts|stat|run(ning)?|on[\\s_/]*off|proof|state)\\b')], ['BI','BV','MSI','MSV']],
    ['cond_lwt',  [T('(cond(enser)?|cdw|cw)[\\s_]*(lvg|leaving|lwt|outlet|out|return|rtn)'), T('\\b(lcwt|cdlwt)\\b')], ['AI','AV']],
    ['cond_ewt',  [T('(cond(enser)?|cdw|cw)[\\s_]*(ent|entering|ewt|inlet|in|supply|sup)'), T('\\b(ecwt|cdewt)\\b')], ['AI','AV']],
    ['sp',        [T('(set[\\s_]*p(oin)?t|\\bsp\\b|stpt|setpt|active[\\s_]*(lwt|chw)?[\\s_]*setpoint|lws[\\s_]*sp|chw[\\s_]*sp)')], ['AV','AO','AI']],
    ['lwt',       [T('(evap(orator)?|chw|chilled[\\s_]*water)?[\\s_]*(lvg|leaving|lwt|outlet|out|supply|sup|chws)\\b'), T('\\b(lwt|lchwt|chws)\\b')], ['AI','AV']],
    ['ewt',       [T('(evap(orator)?|chw|chilled[\\s_]*water)?[\\s_]*(ent|entering|ewt|inlet|in|return|rtn|chwr)\\b'), T('\\b(ewt|echwt|chwr)\\b')], ['AI','AV']],
    ['load_pct',  [T('(capacity|cap_t|cap|load|%[\\s_]*load|demand|plr)')], ['AI','AV']],
    ['amps',      [T('(rla|amps|current|amp)')], ['AI','AV']],
    ['kw',        [T('\\b(kw|power|demand[\\s_]*kw|input[\\s_]*power)\\b')], ['AI','AV']],
    ['run_hours', [T('(run[\\s_]*h(ou)?rs?|hours|hrs)')], ['AI','AV']]
  ],
  ct: [
    ['alarm',     [T('\\b(alarm|alm|trip|fault|flt|vibration)\\b')], ['BI','BV']],
    ['enable',    [T('\\b(enable|en|start[\\s_/]*stop|ss|cmd|command)\\b')], ['BO','BV']],
    ['fan_speed', [T('(speed|spd|vsd|vfd|hz|freq|%)')], ['AI','AV','AO']],
    ['status',    [T('\\b(status|sts|run(ning)?|on[\\s_/]*off|proof)\\b')], ['BI','BV','MSI','MSV']]
  ],
  chwp: null, cdwp: null, // filled below (same as pumps)
  pau: [
    ['filter_alarm', [T('(filter|flt[\\s_]*dp|dirty|clogged)')], ['BI','BV']],
    ['alarm',     [T('\\b(alarm|alm|trip|fault|flt|fire)\\b')], ['BI','BV']],
    ['enable',    [T('\\b(enable|en|start[\\s_/]*stop|ss|cmd|command)\\b')], ['BO','BV']],
    ['flow_sp',   [T('(flow|airflow|cfm|l/s|volume)[\\s_]*(sp|set)')], ['AV','AO']],
    ['sp',        [T('(sa[\\s_]*t?[\\s_]*sp|supply[\\s_]*air[\\s_]*(temp(erature)?[\\s_]*)?set|sat[\\s_]*sp|set[\\s_]*point|\\bsp\\b)')], ['AV','AO']],
    ['sat',       [T('(sat|sa[\\s_]*temp|supply[\\s_]*air[\\s_]*temp|supply[\\s_]*temp|dat|discharge)')], ['AI','AV']],
    ['valve',     [T('(valve|vlv|chw[\\s_]*v|cv)')], ['AI','AV','AO']],
    ['fan_speed', [T('(speed|spd|vsd|vfd|hz|freq)')], ['AI','AV','AO']],
    ['status',    [T('\\b(status|sts|run(ning)?|on[\\s_/]*off|proof)\\b')], ['BI','BV','MSI','MSV']]
  ],
  ahu: null, // same as PAU
  zone: [
    ['unsold_pct', [T('(unsold|vacan|eco)')], ['AV','AO','AI']],
    ['occupied',   [T('(occ|occupied|sold)')], ['BV','BO','BI']]
  ],
  vrf: [
    ['alarm',     [T('\\b(alarm|alm|error|err|fault|malfunction)\\b')], ['BI','BV','MSI','MSV']],
    ['setpoint',  [T('(set[\\s_]*temp|set[\\s_]*point|setpoint|\\bsp\\b|stpt)')], ['AV','AO']],
    ['room_temp', [T('(room[\\s_]*temp|rat|space[\\s_]*temp|inlet[\\s_]*temp|suction|ra[\\s_]*temp|temp)')], ['AI','AV']],
    ['mode',      [T('(mode|op[\\s_]*mode|operation[\\s_]*mode)')], ['MSV','MSO','MSI']],
    ['fan',       [T('(fan|air[\\s_]*flow|fan[\\s_]*speed)')], ['MSV','MSO','MSI']],
    ['onoff',     [T('(on[\\s_/]*off|start[\\s_/]*stop|run|status|power)')], ['BV','BO','BI']]
  ],
  meter: [
    ['kwh', [T('(kwh|energy|consumption|import)')], ['AI','AV','ACC']],
    ['kw',  [T('\\b(kw|power|demand|p[\\s_]*total)\\b')], ['AI','AV']]
  ]
};
const PUMP = [
  ['alarm',  [T('\\b(alarm|alm|trip|fault|flt)\\b')], ['BI','BV']],
  ['enable', [T('\\b(enable|en|start[\\s_/]*stop|ss|cmd|command)\\b')], ['BO','BV']],
  ['speed',  [T('(speed|spd|vsd|vfd|hz|freq)')], ['AI','AV','AO']],
  ['status', [T('\\b(status|sts|run(ning)?|on[\\s_/]*off|proof)\\b')], ['BI','BV','MSI','MSV']]
];
ATTRS.chwp = PUMP; ATTRS.cdwp = PUMP; ATTRS.ahu = ATTRS.pau;

// Plant-wide points (no unit number).
const PLANT = [
  ['oat',            [T('(outside|outdoor|ambient|\\boa\\b|\\boat\\b)[\\s_]*(air[\\s_]*)?(temp|t\\b|dry|db)'), T('\\boat\\b')], ['AI','AV']],
  ['rh',             [T('(outside|outdoor|ambient|\\boa\\b)[\\s_]*(air[\\s_]*)?(rh|humid)'), T('\\boa[\\s_]*rh\\b')], ['AI','AV']],
  ['chw_sp',         [T('(chw|chilled[\\s_]*water)[\\s_]*(supply[\\s_]*)?(temp[\\s_]*)?(sp|set[\\s_]*point|setpoint|stpt)'), T('plant[\\s_]*(lwt|chws)[\\s_]*sp')], ['AV','AO']],
  ['chws',           [T('(common|header|hdr|plant|main|secondary|sec)[\\s_]*(chw|chilled[\\s_]*water)[\\s_]*(supply|sup|s)\\b'), T('(chw|chilled[\\s_]*water)[\\s_]*(supply|sup)[\\s_]*(header|hdr|common|temp)'), T('\\bchws[\\s_]*(hdr|header|temp|t)\\b')], ['AI','AV']],
  ['chwr',           [T('(common|header|hdr|plant|main|secondary|sec)[\\s_]*(chw|chilled[\\s_]*water)[\\s_]*(return|rtn|r)\\b'), T('(chw|chilled[\\s_]*water)[\\s_]*(return|rtn)[\\s_]*(header|hdr|common|temp)'), T('\\bchwr[\\s_]*(hdr|header|temp|t)\\b')], ['AI','AV']],
  ['cws',            [T('(cond(enser)?|cdw|cw)[\\s_]*(water[\\s_]*)?(supply|sup)[\\s_]*(header|hdr|common|temp)?'), T('\\bcdws\\b')], ['AI','AV']],
  ['cwr',            [T('(cond(enser)?|cdw|cw)[\\s_]*(water[\\s_]*)?(return|rtn)[\\s_]*(header|hdr|common|temp)?'), T('\\bcdwr\\b')], ['AI','AV']],
  ['kw_per_rt',      [T('(kw[\\s_/]*rt|kw[\\s_/]*ton|efficiency|cop)')], ['AI','AV']],
  ['load_rt',        [T('(cooling[\\s_]*load|plant[\\s_]*load|load[\\s_]*rt|\\brt\\b|tons?\\b|btu)')], ['AI','AV']],
  ['kw',             [T('(plant|total|chiller[\\s_]*plant)[\\s_]*(kw|power|demand)')], ['AI','AV']],
  ['sec_pump_speed', [T('(secondary|sec|schwp)[\\s_]*(pump[\\s_]*)?(speed|vsd|vfd|hz)')], ['AI','AV','AO']],
  ['sec_flow',       [T('(secondary|sec|chw|system)[\\s_]*(flow|l/s|gpm|m3)')], ['AI','AV']],
  ['dp',             [T('(diff(erential)?[\\s_]*press(ure)?|\\bdp\\b|dpt|index[\\s_]*circuit)')], ['AI','AV']],
  ['grms_eco',       [T('(grms|gms)[\\s_]*(eco|unsold|setback)')], ['BV','BO']],
  ['bms_alarm',      [T('(common|general|bms|plant)[\\s_]*(alarm|fault)')], ['BI','BV']]
];

// Vendor profiles add or reorder aliases where a maker's naming style is distinctive.
// They do not replace the generic rules, they run first.
const VENDORS = {
  generic:    { label: 'Generic BMS / any vendor', extra: {} },
  daikin:     { label: 'Daikin (MicroTech chiller BACnet card, iTM / BACnet gateway for VRV)',
                extra: { chiller: [['lwt', [T('evap[\\s_]*lwt|lvg[\\s_]*evap')], ['AI','AV']], ['ewt', [T('evap[\\s_]*ewt|ent[\\s_]*evap')], ['AI','AV']], ['enable', [T('chiller[\\s_]*enable|unit[\\s_]*enable')], ['BV','BO','MSV']]] } },
  carrier:    { label: 'Carrier (PIC / i-Vu / CCN-BACnet translator)',
                extra: { chiller: [['enable', [T('chil[\\s_]*s[\\s_]*s|chil[\\s_]*start')], ['BV','BO','MSV']], ['load_pct', [T('cap_t|cap_a|tot_cap')], ['AI','AV']], ['lwt', [T('\\blwt\\b|lvg[\\s_]*fluid')], ['AI','AV']], ['ewt', [T('\\bewt\\b|ent[\\s_]*fluid')], ['AI','AV']], ['sp', [T('lws_?sp|ctrl[\\s_]*point|control[\\s_]*point')], ['AV','AO','AI']]] } },
  trane:      { label: 'Trane (Tracer UC800 / Tracer SC+)',
                extra: { chiller: [['sp', [T('chilled[\\s_]*water[\\s_]*setpoint[\\s_]*(active|bas)?|cws[\\s_]*active')], ['AV','AO','AI']], ['status', [T('chiller[\\s_]*running[\\s_]*state|running[\\s_]*status|operating[\\s_]*mode')], ['BI','BV','MSI','MSV']], ['enable', [T('chiller[\\s_]*auto[\\s_]*stop|run[\\s_]*command|chiller[\\s_]*mode[\\s_]*command')], ['BV','BO','MSV']]] } },
  york:       { label: 'York / Johnson Controls (OptiView, Metasys)',
                extra: { chiller: [['lwt', [T('lchwt|leaving[\\s_]*chilled')], ['AI','AV']], ['ewt', [T('rchwt|return[\\s_]*chilled|entering[\\s_]*chilled')], ['AI','AV']], ['enable', [T('remote[\\s_]*start|start[\\s_]*stop[\\s_]*cmd')], ['BV','BO']]] } },
  mitsubishi: { label: 'Mitsubishi Electric (City Multi VRF via AE-200 / BACnet gateway; e-series chillers)',
                extra: { vrf: [['onoff', [T('on[\\s_/]*off[\\s_]*(setup|status)?')], ['BV','BO','BI']], ['setpoint', [T('set[\\s_]*temp(erature)?')], ['AV','AO']], ['room_temp', [T('room[\\s_]*temp(erature)?')], ['AI','AV']], ['mode', [T('operation[\\s_]*mode|mode[\\s_]*(setup|status)')], ['MSV','MSO','MSI']]] } },
  samsung:    { label: 'Samsung (DVM VRF via DMS / BACnet gateway)',
                extra: { vrf: [['onoff', [T('power|on[\\s_/]*off')], ['BV','BO','BI']], ['setpoint', [T('set[\\s_]*temp|desired[\\s_]*temp')], ['AV','AO']], ['room_temp', [T('room[\\s_]*temp|current[\\s_]*temp')], ['AI','AV']]] } },
  honeywell:  { label: 'Honeywell (EBI / WEBs / Niagara front end)', extra: {} },
  siemens:    { label: 'Siemens (Desigo CC / PXC)', extra: {} },
  schneider:  { label: 'Schneider Electric (EcoStruxure Building Operation)', extra: {} }
};

module.exports = { EQUIPMENT, ATTRS, PLANT, VENDORS };
