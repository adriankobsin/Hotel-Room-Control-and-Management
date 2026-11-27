/* Wave-AVI GRMS demo: room controller (RCU) simulation engine.
   Pure logic, no DOM. Runs in the browser and under node for tests.
   EVERYTHING HERE IS SIMULATION. Nothing is measured, and nothing talks to real
   Crestron or Lutron hardware. Defaults below are generic hospitality values and are
   all adjustable through a profile object. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GRMS_ENGINE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MODES = {
    1: 'Unsold · check-out', 2: 'Sold · check-in', 3: 'Sold · occupied',
    4: 'Sold · occupied, ECO', 5: 'Sold · unoccupied', 6: 'Unsold · maintenance'
  };
  const FAN_F = { off: 0, low: 0.6, medium: 0.8, high: 1 };
  const FAN_KW = { off: 0, low: 0.03, medium: 0.045, high: 0.07 };
  const FAN_ORDER = ['low', 'medium', 'high'];

  /* Generic public-demo profile. Times in simulated minutes. */
  const GENERIC = {
    name: 'Generic hospitality defaults',
    checkin: { set: 23, fan: 'medium', preCoolMin: 30, preArrivalLights: 'off', welcome: 'first' },
    eco: { set: 25, fan: 'low', lightPct: 25 },
    unoccSold: { set: 27, fan: 'low', restartAbove: 29 },
    unsold: { restartAbove: 33 },
    timers: { inactiveMin: 15, ecoStepMin: 20, unrentedTimeoutMin: 1, staffOutMin: 2, doorOpenSetbackMin: 2, doorAjarMin: 4 },
    doorbell: { rearmSec: 30 },
    fan: { ceiling: 'high' },
    humidity: { refreshAbove: 70, idleMin: 60, alarmAbove: 78 },
    maintenance: { runtimeAlarmHours: 18, tempAlarmDelta: 3, tempAlarmMin: 30 },
    staff: { whenOccupied: 'deny' },
    recovery: { restoreMin: 5 },
    energy: { copChw: 4, lightMaxKW: 0.5, tariff: 0.3, baseline: { set: 23, awayLightFrac: 0.25 } },
    ambient: 31, maxPidSteps: 1
  };

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const merge = (a, b) => {
    const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
    if (b) for (const k in b) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) ? merge(a && a[k] || {}, b[k]) : b[k];
    return o;
  };
  const profileOf = (p) => (p && p.__merged) ? p : Object.assign(merge(GENERIC, p || {}), { __merged: true });

  function create(no, o) {
    o = o || {};
    return {
      no: no, type: o.type || 'Deluxe Suite', tower: o.tower || 'Crockfords Tower', floor: o.floor || Math.floor(no / 100),
      mode: 1, sold: false, checkedIn: false, firstEntry: false, latched: false,
      door: false, balc: false, movement: 'none', guests: 0, activity: 'active', asleep: false, pulseUntil: 0, pulseLevel: 'major', staff: null,
      lastMotion: null, exitAt: null, doorOpenSince: null, balcOpenSince: null, precoolUntil: null, maintUntil: null,
      T: o.T != null ? o.T : 29, RH: 62, set: 24, fan: 'off', valve: 0, fcuOn: false, acmvPaused: false, integ: 0, lastErr: 0,
      guest: { set: 23, fan: 'auto', mode: 'cool' }, mem: null,
      lights: 'off', lightPct: 0, sheer: 0, black: 100, recept: true,
      dnd: false, mur: false, dirty: false, hk: 'ready', doorbellAt: null,
      sensorOk: true, online: true, fcuOk: true, leak: false, driverFault: false, curtainFault: false, lockBattery: 78,
      runHours: o.runHours || 0, idleSince: 0, humRunUntil: null, hotSince: null, replace: null,
      kwh: { fcuOcc: 0, fcuUnocc: 0, lightOcc: 0, lightUnocc: 0, base: 0 }, baseT: 29, baseInteg: 0, thermHot: 0,
      lastMode: 1, modeSince: 0, alarmFlags: {}
    };
  }

  /* ---- outputs for a mode, applied on entry ---- */
  function enter(u, mode, c, why) {
    const P = c.p, prev = u.mode;
    if (mode === prev && !why) return;
    u.mode = mode; u.modeSince = c.t; u.lastMode = prev;
    const guestFan = u.guest.fan;
    if (mode === 1) { // unsold, checked out: everything off, curtains closed
      Object.assign(u, { lights: 'off', lightPct: 0, fcuOn: false, fan: 'off', sheer: 0, black: 0, set: P.unsold.restartAbove, dnd: false, mur: u.mur, recept: true });
    } else if (mode === 2) { // sold, checked in, pre-arrival
      Object.assign(u, { lights: P.checkin.preArrivalLights === 'welcome' ? 'welcome' : 'off', lightPct: P.checkin.preArrivalLights === 'welcome' ? 40 : 0,
        fcuOn: true, set: P.checkin.set, fan: P.checkin.fan, sheer: 100, black: 100, recept: true });
      u.precoolUntil = c.t + P.checkin.preCoolMin;
    } else if (mode === 3) { // occupied, guest controlled
      const m = u.mem;
      u.fcuOn = u.guest.mode !== 'off'; u.set = u.guest.set; u.fan = guestFan === 'auto' ? 'auto' : guestFan;
      if (prev === 4 || prev === 5 || (prev === 3 && why === 'return')) { // restore guest preferences
        u.lights = 'guest'; u.lightPct = m ? m.lightPct : 60;
        if (m) { u.sheer = m.sheer; u.black = m.black; }
      } else { u.lights = 'welcome'; u.lightPct = 55; u.sheer = 100; u.black = 100; }
    } else if (mode === 4) { // intermediate energy saver
      if (prev === 3) u.mem = { lightPct: u.lightPct, sheer: u.sheer, black: u.black, set: u.guest.set, fan: u.guest.fan };
      Object.assign(u, { lights: 'dim', lightPct: P.eco.lightPct, fcuOn: true, set: u.ecoSet || P.eco.set, fan: P.eco.fan, sheer: 0 });
    } else if (mode === 5) { // sold, unoccupied
      if (prev === 3 || prev === 4) u.mem = u.mem || { lightPct: u.lightPct, sheer: u.sheer, black: u.black };
      Object.assign(u, { lights: 'off', lightPct: 0, fcuOn: false, fan: 'off', set: P.unoccSold.set, sheer: 0, black: 0 });
    } else if (mode === 6) { // unsold, maintenance override
      Object.assign(u, { lights: 'maint', lightPct: 35, fcuOn: false, fan: 'off', recept: true });
    }
    if (c.emit) c.emit(u, 'mode', { from: prev, to: mode, why: why || '' });
    return u;
  }

  /* ---- PMS ---- */
  function pms(u, kind, c) {
    if (kind === 'checkin') {
      u.sold = true; u.checkedIn = true; u.firstEntry = true; u.latched = false; u.mem = null; u.mur = false; u.dnd = false; u.dirty = false; u.hk = 'ready';
      u.guest = { set: c.p.checkin.set, fan: 'auto', mode: 'cool' };
      enter(u, 2, c, 'pms-checkin');
    } else if (kind === 'checkout') {
      u.sold = false; u.checkedIn = false; u.firstEntry = false; u.latched = false; u.mem = null; u.dnd = false; u.mur = false; u.dirty = true; u.hk = 'dirty';
      u.guests = 0; u.asleep = false; u.activity = 'active'; u.movement = 'none'; u.staff = null;
      enter(u, 1, c, 'pms-checkout');
      if (c.emit) c.emit(u, 'cleared', { what: 'DND and MUR cleared on checkout' });
    }
    return u;
  }

  /* ---- door lock key events. who: guest | mobile | hk | eng | staff ---- */
  function key(u, who, c) {
    const P = c.p, guestKey = who === 'guest' || who === 'mobile';
    if (!u.online) return { ok: false, reason: 'controller offline' };
    if (guestKey) {
      if (!u.sold || !u.checkedIn) { if (c.emit) c.emit(u, 'denied', { who, reason: 'guest card refused: room is unsold' }); return { ok: false, reason: 'unsold' }; }
      u.door = true; u.doorOpenSince = c.t; u.exitAt = null;
      const first = u.firstEntry; if (u.guests < 1) { u.guests = 1; u.activity = 'active'; }
      if (u.mode === 2) { u.firstEntry = false; u.latched = true; u.lastMotion = c.t; u.guests = Math.max(1, u.guests); enter(u, 3, c, 'first-entry'); }
      else if (u.mode === 5 || u.mode === 4 || u.mode === 3) { u.latched = true; u.lastMotion = c.t; u.guests = Math.max(1, u.guests); u.firstEntry = false;
        if (u.mode !== 3) enter(u, 3, c, 'return'); else if (c.emit) c.emit(u, 'door', { who, text: 'guest key, door opened' }); }
      if (c.emit) c.emit(u, 'key', { who, first });
      return { ok: true, first };
    }
    // staff keys
    if (u.sold && (u.mode === 3 || u.mode === 4) && (P.staff.whenOccupied === 'deny' || who !== 'eng')) {
      if (c.emit) c.emit(u, 'denied', { who, reason: 'room is guest-occupied (low-level staff key refused by GRMS)' });
      return { ok: false, reason: 'occupied' };
    }
    u.door = true; u.doorOpenSince = c.t; u.staff = who; u.exitAt = null; u.lastMotion = c.t;
    if (!u.sold) { enter(u, 6, c, 'staff-' + who); u.maintUntil = null; }
    else if (u.mode === 5) { u.lights = 'maint'; u.lightPct = 35; if (c.emit) c.emit(u, 'staffin', { who, text: 'designated lights only, ACMV stays in energy saving' }); }
    if (c.emit) c.emit(u, 'key', { who });
    return { ok: true };
  }

  function door(u, open, c) {
    if (open === u.door) return u;
    u.door = open;
    if (open) { u.doorOpenSince = c.t; u.latched = false; if (c.emit) c.emit(u, 'door', { text: 'entry door opened' }); }
    else {
      u.doorOpenSince = null;
      // door closed: count down from now unless motion keeps the room latched
      u.exitAt = c.t;
      if (u.guests > 0 && u.sensorOk && u.activity !== 'still') { u.latched = true; if (c.emit) c.emit(u, 'door', { text: 'entry door closed, motion inside: room stays occupied' }); }
      else if (c.emit) c.emit(u, 'door', { text: 'entry door closed, occupancy countdown started' });
    }
    return u;
  }
  function balcony(u, open, c) { u.balc = open; u.balcOpenSince = open ? c.t : null; if (!open) u.acmvPaused = false; if (c.emit) c.emit(u, 'balcony', { open }); return u; }

  const sensed = (u) => u.sensorOk ? u.movement !== 'none' : false;
  /* Dual technology: major movement needs PIR and microwave to agree; minor movement (sleeping) is microwave only. */
  function movement(u, level, c) {
    u.movement = level; u.pulseLevel = level; u.pulseUntil = c.t + 1;
    if (level !== 'none') u.lastMotion = c.t;
    if (c.emit) c.emit(u, 'motion', { level });
    if (level !== 'none' && u.sensorOk && !u.latched && u.door === false && u.sold && u.checkedIn && (u.mode === 5 || u.mode === 4 || u.mode === 3 || u.mode === 2)) {
      u.latched = true;
      if (u.mode === 5 || u.mode === 4) enter(u, 3, c, 'return');
    }
    return u;
  }
  /* activity: 'active' (moving about, major movement), 'still' (seated, no movement), 'asleep' (breathing only, minor movement) */
  function setGuests(u, n, activity, c) {
    if (typeof activity === 'boolean') activity = activity ? 'asleep' : 'active';
    u.guests = n; u.activity = activity || 'active'; u.asleep = u.activity === 'asleep';
    u.movement = n === 0 ? 'none' : u.activity === 'active' ? 'major' : u.activity === 'asleep' ? 'minor' : 'none';
    if (n > 0 && u.movement !== 'none') u.lastMotion = c.t; return u;
  }

  /* guest changes at the panel (stored as preference and applied now if in mode 3) */
  function guestSet(u, p, c) {
    Object.assign(u.guest, p);
    if (u.mode === 3) { u.set = u.guest.set; u.fcuOn = u.guest.mode !== 'off'; u.fan = u.guest.fan; }
    return u;
  }

  function doorbell(u, c) {
    if (u.dnd) return { sounded: false, reason: 'do not disturb' };
    const re = c.p.doorbell.rearmSec / 60;
    if (u.doorbellAt != null && c.t - u.doorbellAt < re) return { sounded: false, reason: 'chime re-arm delay' };
    u.doorbellAt = c.t; return { sounded: true };
  }
  function setDND(u, on, c) { u.dnd = !!on; if (on && c.mutex !== false) u.mur = false; return u; }
  function setMUR(u, on, c) { u.mur = !!on; if (on && c.mutex !== false) u.dnd = false; return u; }
  function maidCheck(u) { return { occupied: u.mode === 3 || u.mode === 4, sleeping: u.asleep && u.guests > 0, led: (u.mode === 3 || u.mode === 4) ? 'red' : 'green' }; }

  /* ---- time step: timers, PID thermal control, energy ---- */
  function step(u, c, dt) {
    const P = c.p, T1 = P.timers;
    if (u.replace) { replaceStep(u, c); return u; }
    if (!u.online) return u;
    if (u.guests > 0) { u.asleep = u.activity === 'asleep'; u.movement = u.activity === 'active' ? 'major' : u.activity === 'asleep' ? 'minor' : 'none'; }
    else u.movement = c.t < u.pulseUntil ? u.pulseLevel : 'none';
    // occupancy timers (rented rooms)
    if (u.sold && u.checkedIn) {
      if (u.mode === 2 && u.precoolUntil != null && c.t >= u.precoolUntil) { u.precoolUntil = null; enter(u, 5, c, 'precool-timeout'); }
      if (u.mode === 3 || u.mode === 4) {
        const since = Math.max(u.lastMotion || 0, u.exitAt || 0);
        if (sensed(u)) { u.lastMotion = c.t; if (u.mode === 4) enter(u, 3, c, 'return'); }
        else if (u.latched) { if (u.mode === 3 && c.t - since >= (u.inactiveMin || T1.inactiveMin)) enter(u, 4, c, 'inactive'); }
        else if (u.exitAt != null) {
          if (u.mode === 3 && c.t - since >= T1.inactiveMin) enter(u, 4, c, 'exit-countdown');
          if (u.mode === 4 && c.t - since >= T1.inactiveMin + T1.ecoStepMin) enter(u, 5, c, 'unoccupied');
        }
      }
      if (u.mode === 5 && u.staff && !u.door && u.exitAt != null && c.t - u.exitAt >= T1.staffOutMin) { u.staff = null; u.lights = 'off'; u.lightPct = 0; if (c.emit) c.emit(u, 'staffout', {}); }
    }
    if (!u.sold) {
      if (u.mode === 6 && !u.door && u.exitAt != null && c.t - u.exitAt >= T1.unrentedTimeoutMin) { u.staff = null; enter(u, 1, c, 'maintenance-ended'); }
    }
    // door / balcony open setback
    const openMin = Math.max(u.doorOpenSince != null ? c.t - u.doorOpenSince : 0, u.balcOpenSince != null ? c.t - u.balcOpenSince : 0);
    const wasPaused = u.acmvPaused;
    u.acmvPaused = openMin >= T1.doorOpenSetbackMin && (u.door || u.balc);
    if (u.acmvPaused !== wasPaused && c.emit) c.emit(u, u.acmvPaused ? 'acmv-pause' : 'acmv-resume', {});
    if (u.door && u.doorOpenSince != null && c.t - u.doorOpenSince >= T1.doorAjarMin && !u.alarmFlags.doorajar) { u.alarmFlags.doorajar = true; if (c.fault) c.fault(u, 'doorajar'); }
    if (!u.door) u.alarmFlags.doorajar = false;
    thermal(u, c, dt);
    energy(u, c, dt);
    return u;
  }

  function thermal(u, c, dt) {
    const P = c.p, amb = P.ambient;
    let fcu = u.fcuOn && u.fcuOk && !u.leak && !u.acmvPaused;
    // mode 5 / 1 restart rule: low fan only above the restart temperature
    let set = u.set, fan = u.fan;
    if ((u.mode === 5 || u.mode === 1) && u.mode !== 6) {
      const limit = u.mode === 5 ? P.unoccSold.restartAbove : P.unsold.restartAbove;
      if (u.T > limit) { u.fcuOn = true; u.fan = 'low'; u.set = limit - 1; }
      else if (u.fcuOn && u.T <= u.set + 0.2) { u.fcuOn = false; u.fan = 'off'; u.valve = 0; }
      fcu = u.fcuOn && u.fcuOk && !u.leak && !u.acmvPaused; set = u.set; fan = u.fan;
    }
    const kEnv = (u.black <= 0 ? 0.0028 : 0.004) + (u.balc ? 0.02 : 0) + (u.door ? 0.006 : 0);
    const gains = (u.guests > 0 ? 0.01 * u.guests : 0) + (u.lightPct / 100) * 0.008;
    let valve = 0, fanEff = 'off';
    if (fcu) {
      const e = u.T - set;
      u.integ = clamp(u.integ + e * dt, -30, 60);
      const out = 0.5 * e + 0.012 * u.integ + 0.15 * (e - u.lastErr) / Math.max(dt, 0.01);
      u.lastErr = e;
      valve = clamp(out, 0, 1); if (e <= -0.3) { valve = 0; u.integ = Math.min(u.integ, 0); }
      if (fan === 'auto') {
        let f = valve < 0.35 ? 'low' : valve < 0.7 ? 'medium' : 'high';
        const ceil = u.fanCeil || P.fan.ceiling; if (FAN_ORDER.indexOf(f) > FAN_ORDER.indexOf(ceil)) f = ceil; fanEff = f;
      } else { const ceil = u.fanCeil || P.fan.ceiling; fanEff = (FAN_ORDER.indexOf(fan) > FAN_ORDER.indexOf(ceil)) ? ceil : fan; }
      if (valve < 0.02 && e < 0) fanEff = 'low';
      if (u.guest.mode === 'fan' && u.mode === 3) valve = 0;
    } else { u.integ *= 0.9; u.lastErr = 0; }
    u.valve = valve; u.fanRun = fanEff;
    const cool = 0.18 * valve * FAN_F[fanEff] * clamp((u.T - 14) / 16, 0, 1.2);
    u.T = u.T + (kEnv * (amb - u.T) + gains - cool) * dt;
    u.T = +clamp(u.T, 10, amb + 3).toFixed(3);
    // humidity
    const hTarget = (valve > 0.05 && fcu) ? 48 : (u.balc ? 80 : 60);
    u.RH = +(u.RH + (hTarget - u.RH) * 0.03 * dt).toFixed(2);
    if (!fcu && valve === 0) u.idleSince = (u.idleSince || 0) + dt; else u.idleSince = 0;
    if (u.RH > P.humidity.refreshAbove && u.idleSince > P.humidity.idleMin && !u.humRunUntil) { u.humRunUntil = c.t + 10; u.fcuOn = true; u.fan = 'low'; u.set = Math.min(u.set, 24); if (c.emit) c.emit(u, 'refresh', {}); }
    if (u.humRunUntil && c.t >= u.humRunUntil) { u.humRunUntil = null; if (u.mode === 5 || u.mode === 1) { u.fcuOn = false; u.fan = 'off'; } }
    if (u.RH > P.humidity.alarmAbove && !u.alarmFlags.hum) { u.alarmFlags.hum = true; if (c.fault) c.fault(u, 'hum'); }
    if (u.RH < P.humidity.alarmAbove - 8) u.alarmFlags.hum = false;
    // runtime and temperature faults
    if (fcu && valve > 0.05) u.runHours += dt / 60;
    if (u.runHours > P.maintenance.runtimeAlarmHours && !u.alarmFlags.runtime) { u.alarmFlags.runtime = true; if (c.fault) c.fault(u, 'runtime'); }
    const tooHot = u.sold && u.fcuOn && u.mode !== 2 && (u.T - u.set) > P.maintenance.tempAlarmDelta;
    u.thermHot = tooHot ? u.thermHot + dt : 0;
    if (u.thermHot > P.maintenance.tempAlarmMin && !u.alarmFlags.temp) { u.alarmFlags.temp = true; if (c.fault) c.fault(u, 'temp'); }
    if (!tooHot && u.T - u.set < 1) u.alarmFlags.temp = false;
    // shadow baseline: same room with no GRMS logic, set held at baseline, medium fan
    const B = P.energy.baseline, sold = u.sold;
    const bOn = sold && !u.balc;
    const be = u.baseT - B.set; u.baseInteg = clamp(u.baseInteg + be * dt, -30, 60);
    const bv = bOn ? clamp(0.5 * be + 0.012 * u.baseInteg, 0, 1) : 0;
    u.baseV = bv;
    u.baseT = +clamp(u.baseT + (kEnv * (amb - u.baseT) + gains - 0.18 * bv * 0.8 * clamp((u.baseT - 14) / 16, 0, 1.2)) * dt, 10, amb + 3).toFixed(3);
  }

  function lightKW(u, P) { return (u.lightPct / 100) * P.energy.lightMaxKW; }
  function energy(u, c, dt) {
    const P = c.p, h = dt / 60, occ = u.mode === 3 || u.mode === 4 || u.guests > 0;
    const fanKW = u.fanRun ? FAN_KW[u.fanRun] : 0;
    const th = 2.5 * u.valve * FAN_F[u.fanRun || 'off'];
    const fcuKW = fanKW + th / P.energy.copChw;
    const lKW = lightKW(u, P);
    u.fcuKW = fcuKW; u.lightKW = lKW;
    if (occ) { u.kwh.fcuOcc += fcuKW * h; u.kwh.lightOcc += lKW * h; } else { u.kwh.fcuUnocc += fcuKW * h; u.kwh.lightUnocc += lKW * h; }
    const bth = 2.5 * (u.baseV || 0) * 0.8, bf = (u.baseV != null && u.sold && !u.balc) ? FAN_KW.medium : 0;
    const bl = (u.guests > 0 ? lKW : (u.sold ? P.energy.lightMaxKW * 0.6 * B_frac(P) : 0));
    u.kwh.base += (bf + bth / P.energy.copChw + bl) * h;
  }
  const B_frac = (P) => P.energy.baseline.awayLightFrac;

  /* ---- faults ---- */
  const FAULTS = {
    leak:      { name: 'Water leak detected', eq: 'Leak sensor', sev: 'critical', kind: 'fault' },
    fcu:       { name: 'FCU failure', eq: 'Fan coil unit', sev: 'major', kind: 'fault' },
    temp:      { name: 'Abnormal room temperature', eq: 'Thermostat / FCU', sev: 'major', kind: 'fault' },
    hum:       { name: 'Excessive humidity', eq: 'Thermostat humidity sensor', sev: 'minor', kind: 'fault' },
    comm:      { name: 'Controller communication failure', eq: 'Room controller', sev: 'critical', kind: 'fault' },
    sensor:    { name: 'Occupancy sensor failure', eq: 'Occupancy sensor', sev: 'major', kind: 'fault' },
    lockbatt:  { name: 'Door lock battery low', eq: 'Electronic door lock', sev: 'minor', kind: 'fault' },
    doorajar:  { name: 'Door not closed', eq: 'Door contact', sev: 'minor', kind: 'fault' },
    driver:    { name: 'Lighting driver fault', eq: 'DALI driver', sev: 'minor', kind: 'fault' },
    curtain:   { name: 'Curtain motor fault', eq: 'Curtain motor', sev: 'minor', kind: 'fault' },
    runtime:   { name: 'Excessive FCU runtime (preventive service due)', eq: 'Fan coil unit', sev: 'minor', kind: 'preventive' }
  };
  function applyFault(u, type, on, c) {
    switch (type) {
      case 'leak': u.leak = on; break;
      case 'fcu': u.fcuOk = !on; break;
      case 'comm': u.online = !on; break;
      case 'sensor': u.sensorOk = !on; break;
      case 'lockbatt': u.lockBattery = on ? 9 : 100; break;
      case 'driver': u.driverFault = on; break;
      case 'curtain': u.curtainFault = on; break;
      case 'hum': if (on) u.RH = 82; break;
      case 'temp': if (on) { u.fcuOk = false; } break;
      default: break;
    }
  }
  function replaceStep(u, c) {
    const R = u.replace, P = c.p;
    if (R.stage === 'fitted' && c.t >= R.at) { R.stage = 'restoring'; R.at = c.t + P.recovery.restoreMin; if (c.emit) c.emit(u, 'replace', { stage: 'restoring configuration from backup' }); }
    else if (R.stage === 'restoring' && c.t >= R.at) {
      u.replace = null; u.online = true; u.alarmFlags.comm = false; if (c.emit) c.emit(u, 'replace', { stage: 'online, previous room state restored' });
      if (c.resolveFault) c.resolveFault(u, 'comm');
    }
  }
  function replaceController(u, c) {
    if (u.online) return false;
    u.replace = { stage: 'fitted', at: c.t + 1 };
    if (c.emit) c.emit(u, 'replace', { stage: 'standby controller fitted' });
    return true;
  }

  /* map a legacy hotel row (st: occ/out/vac/arr/ooo) to a unit */
  function fromLegacy(q, c) {
    const u = create(q.no, { type: q.type, floor: q.f });
    const P = c.p;
    const noEmit = Object.assign({}, c, { emit: null });
    const T = { occ: 23.4, out: 25.6, vac: 29.5, arr: 24.2, ooo: 29.5 }[q.st] || 28;
    u.T = T + ((q.no * 7) % 10) / 10 - .4; u.baseT = u.T; u.RH = 52 + (q.no % 9);
    u.runHours = (q.no * 13) % 17;
    if (q.st === 'occ') { u.sold = true; u.checkedIn = true; u.guests = 1; u.latched = true; u.lastMotion = c.t; u.guest.set = q.set || 23; enter(u, 3, noEmit, 'init'); u.mode = 3; u.set = u.guest.set; u.fcuOn = true; u.fan = 'auto'; u.lights = 'guest'; u.lightPct = 40 + (q.no % 5) * 8; u.dnd = !!q.dnd; u.mur = !!q.mur; }
    else if (q.st === 'out') { u.sold = true; u.checkedIn = true; u.mem = { lightPct: 55, sheer: 100, black: 100 }; enter(u, 5, noEmit, 'init'); u.mur = !!q.mur; u.dirty = !!q.mur; }
    else if (q.st === 'arr') { u.sold = true; u.checkedIn = true; u.firstEntry = true; enter(u, 2, noEmit, 'init'); u.precoolUntil = c.t + 12 + (q.no % 20); }
    else if (q.st === 'ooo') { u.mode = 6; u.lights = 'maint'; u.lightPct = 35; u.staff = 'eng'; u.exitAt = null; u.door = false; }
    else { u.mode = 1; u.dirty = !!q.mur; u.mur = !!q.mur; enter(u, 1, noEmit, 'init'); u.mode = 1; }
    if (q.st === 'occ') u.mode = 3;
    return u;
  }

  /* snapshot summary for dashboards */
  function status(u) {
    if (!u.online) return 'offline';
    if (u.leak) return 'leak';
    return MODES[u.mode];
  }
  function totalKWh(u) { const k = u.kwh; return { fcu: k.fcuOcc + k.fcuUnocc, light: k.lightOcc + k.lightUnocc, occ: k.fcuOcc + k.lightOcc, unocc: k.fcuUnocc + k.lightUnocc, base: k.base }; }

  return { MODES, GENERIC, FAULTS, FAN_KW, create, enter, pms, key, door, balcony, movement, setGuests, guestSet, doorbell, setDND, setMUR, maidCheck,
    step, applyFault, replaceController, fromLegacy, status, totalKWh, lightKW, profileOf, merge, sensed };
});
