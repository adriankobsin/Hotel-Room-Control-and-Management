import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const E = createRequire(import.meta.url)('../js/engine.js');

const mk = () => { const ev = [], faults = []; const c = { t: 1000, p: E.profileOf(), emit: (u, k, m) => ev.push([k, m]), fault: (u, t) => faults.push(t) }; return { c, ev, faults, u: E.create(2101) }; };
const adv = (u, c, min) => { for (let i = 0; i < min; i++) { c.t += 1; E.step(u, c, 1); } };

test('check-in pre-cools to the check-in setpoint', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c);
  assert.equal(u.mode, 2); assert.equal(u.set, 23); assert.equal(u.fan, 'medium'); assert.equal(u.firstEntry, true);
});
test('pre-cool times out to the unoccupied setback if the guest does not arrive', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); adv(u, c, 31);
  assert.equal(u.mode, 5); assert.equal(u.firstEntry, true);
});
test('guest key on first entry applies the welcome scene and latches occupied', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); const r = E.key(u, 'guest', c);
  assert.equal(r.ok, true); assert.equal(r.first, true); assert.equal(u.mode, 3); assert.equal(u.lights, 'welcome'); assert.equal(u.firstEntry, false);
});
test('guest card is refused in an unsold room', () => {
  const { u, c } = mk(); assert.equal(E.key(u, 'guest', c).ok, false);
});
test('leave, ECO step, unoccupied, return restores guest preferences', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c);
  u.lightPct = 80; u.sheer = 40; E.door(u, false, c);
  E.door(u, true, c); E.setGuests(u, 0, 'active', c); E.door(u, false, c);
  adv(u, c, 14); assert.equal(u.mode, 3);
  adv(u, c, 2); assert.equal(u.mode, 4); assert.equal(u.set, 25); assert.equal(u.fan, 'low');
  adv(u, c, 20); assert.equal(u.mode, 5); assert.equal(u.lights, 'off');
  E.key(u, 'guest', c); assert.equal(u.mode, 3); assert.equal(u.lights, 'guest'); assert.equal(u.lightPct, 80); assert.equal(u.sheer, 40);
});
test('one guest leaves while another sleeps: room stays occupied', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c);
  E.setGuests(u, 2, 'active', c); E.door(u, false, c);
  E.door(u, true, c); E.setGuests(u, 1, 'asleep', c); E.door(u, false, c);
  adv(u, c, 90); assert.equal(u.mode, 3);
  E.door(u, true, c); E.setGuests(u, 0, 'active', c); E.door(u, false, c); adv(u, c, 40); assert.equal(u.mode, 5);
});
test('sensor fault disables motion-based occupancy', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c); E.applyFault(u, 'sensor', true, c);
  assert.equal(E.sensed(u), false);
});
test('low-level staff key is refused while the room is guest-occupied', () => {
  const { u, c, ev } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c); E.door(u, false, c);
  const r = E.key(u, 'hk', c); assert.equal(r.ok, false); assert.ok(ev.some(([k]) => k === 'denied'));
});
test('housekeeping may enter a sold unoccupied room: designated lights only, ACMV stays in saving', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); adv(u, c, 31);
  const r = E.key(u, 'hk', c); assert.equal(r.ok, true); assert.equal(u.mode, 5); assert.equal(u.lights, 'maint'); assert.equal(u.set, 27);
});
test('engineer key in an unsold room starts maintenance mode, then ends after the unrented timeout', () => {
  const { u, c } = mk(); const r = E.key(u, 'eng', c);
  assert.equal(u.mode, 6); assert.equal(u.lights, 'maint'); E.door(u, false, c); adv(u, c, 2); assert.equal(u.mode, 1);
});
test('check-out clears DND and MUR, turns everything off and closes curtains', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c); E.setDND(u, true, c);
  E.pms(u, 'checkout', c); assert.equal(u.dnd, false); assert.equal(u.mur, false); assert.equal(u.mode, 1); assert.equal(u.lights, 'off'); assert.equal(u.black, 0); assert.equal(u.dirty, true); assert.equal(u.hk, 'dirty');
});
test('DND and MUR are mutually exclusive', () => {
  const { u, c } = mk(); E.setDND(u, true, c); E.setMUR(u, true, c); assert.equal(u.dnd, false); assert.equal(u.mur, true);
});
test('doorbell is silenced in DND and re-arms after the delay', () => {
  const { u, c } = mk(); assert.equal(E.doorbell(u, c).sounded, true); assert.equal(E.doorbell(u, c).sounded, false);
  c.t += 1; assert.equal(E.doorbell(u, c).sounded, true);
  E.setDND(u, true, c); c.t += 5; assert.equal(E.doorbell(u, c).sounded, false);
});
test('PID brings a warm room to setpoint within 1 C and holds it', () => {
  const { u, c } = mk(); u.T = 29; E.pms(u, 'checkin', c); E.key(u, 'guest', c); E.door(u, false, c);
  adv(u, c, 120); assert.ok(Math.abs(u.T - u.set) < 1, 'T=' + u.T + ' set=' + u.set);
  adv(u, c, 120); assert.ok(Math.abs(u.T - u.set) < 1);
});
test('open balcony pauses the FCU after the setback delay and raises the ajar alarm for the door', () => {
  const { u, c, faults } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c); E.door(u, false, c); E.balcony(u, true, c); adv(u, c, 3);
  assert.equal(u.acmvPaused, true); assert.equal(u.valve, 0);
  E.balcony(u, false, c); adv(u, c, 1); assert.equal(u.acmvPaused, false);
  const v = mk(); E.pms(v.u, 'checkin', v.c); E.key(v.u, 'guest', v.c); adv(v.u, v.c, 6); assert.ok(v.faults.includes('doorajar'));
});
test('energy accumulates and splits occupied from unoccupied', () => {
  const { u, c } = mk(); E.pms(u, 'checkin', c); E.key(u, 'guest', c); u.lightPct = 60; adv(u, c, 60);
  const k = E.totalKWh(u); assert.ok(k.occ > 0); assert.equal(k.unocc, 0);
});
test('controller replacement restores the room after the configured recovery time', () => {
  const { u, c } = mk(); E.applyFault(u, 'comm', true, c); assert.equal(u.online, false);
  assert.equal(E.replaceController(u, c), true); adv(u, c, 10); assert.equal(u.online, true);
});
test('legacy rows map to the six modes', () => {
  const c = { t: 1000, p: E.profileOf() };
  const modes = ['occ', 'out', 'vac', 'arr', 'ooo'].map(st => E.fromLegacy({ no: 2201, f: 22, type: 'Deluxe Suite', st }, c).mode);
  assert.deepEqual(modes, [3, 5, 1, 2, 6]);
});
