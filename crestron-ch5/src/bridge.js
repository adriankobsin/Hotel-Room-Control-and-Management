/* Bridge: connects the panel's room state to the outside world.
   crestron  joins to the room processor through CrComLib (see joins.json / JOIN-MAP.md)
   demo      shares the live demo state with the iPad, reception and engineering screens */
(function () {
  var CFG = window.CH5_CONFIG || {}, A = window.APP;
  var status = document.getElementById('ch5status');
  function setStatus(txt, bad) { if (!status) return; status.textContent = txt || ''; status.className = bad ? 'off' : ''; }
  var redrawT = 0;
  function redraw() { clearTimeout(redrawT); redrawT = setTimeout(function () { A.renderAll(); }, 40); }

  if (CFG.mode === 'crestron') crestron(); else if (CFG.mode === 'demo') demo();

  /* ================= Crestron processor (CrComLib) ================= */
  function crestron() {
    var C = window.CrComLib;
    if (!C) { setStatus('Crestron library missing', true); return; }
    window.CH5_LIVE = true; // temperatures and curtain positions come from the processor
    var T = { d: 'b', a: 'n', s: 's' };
    var ZN = ['Living', 'Bedroom', 'Bathroom'];
    var R = A.R;
    function zc(r, z) { r.zc = r.zc || {}; if (!r.zc[z]) r.zc[z] = { set: r.set, act: r.act, mode: r.mode === 'off' ? 'off' : 'cool', fan: r.fan || 'auto', eco: !!r.eco }; return r.zc[z]; }
    function path(r, key, val) { // read (val undefined) or write a dotted key on the room
      var p = key.split('.'), o = r;
      if (p[0] === 'zc') o = zc(r, p[1]), p = p.slice(2);
      else if (p[0] === 'alarm') { r.alarm = r.alarm || { on: false, h: 7, m: 0, wake: true }; o = r.alarm; p = p.slice(1); }
      else if (p[0] === 'l') { r.l = r.l || {}; o = r.l; p = p.slice(1); }
      var k = p[0];
      if (val === undefined) return o[k];
      o[k] = val;
    }
    // value <-> join conversions
    function toJoin(j, v) {
      if (j.type === 'd') return !!v;
      if (j.type === 's') return v == null ? '' : String(v);
      if (j.enum) return Math.max(0, j.enum.indexOf(v));
      if (/^(l\.|sheer$|black$|shade$)/.test(j.key)) return Math.round(Math.max(0, Math.min(100, +v || 0)) * 655.35);
      if (/(^|\.)(set|act)$/.test(j.key)) return Math.round((+v || 0) * 10);
      return Math.round(+v || 0);
    }
    function fromJoin(j, x) {
      if (j.type === 'd') return !!x;
      if (j.type === 's') return x == null ? '' : String(x);
      if (j.enum) return j.enum[x] || j.enum[0];
      if (/^(l\.|sheer$|black$|shade$)/.test(j.key)) return Math.round(x / 655.35);
      if (/(^|\.)(set|act)$/.test(j.key)) return x / 10;
      return x;
    }
    var J = (CFG.joins || []);
    var VAL = J.filter(function (j) { return !/^(scene\.|cm\.)/.test(j.key) && ['event', 'request', 'msgRead'].indexOf(j.key) < 0 && !(j.key === 'scene' && j.type === 's'); });
    var last = {}; // value last sent to / received from the processor, per join
    var id = function (j) { return j.type + j.join; };
    function pub(j, v) { last[id(j)] = v; C.publishEvent(T[j.type], String(j.join), v); }
    function pulse(j) { C.publishEvent('b', String(j.join), true); setTimeout(function () { C.publishEvent('b', String(j.join), false); }, 200); }
    var byKey = {}; J.forEach(function (j) { byKey[j.type + ':' + j.key] = j; });

    // Seed "last" from the current panel state so nothing is sent until the guest changes it.
    var r0 = R();
    VAL.forEach(function (j) { if (j.dir !== 'fb') last[id(j)] = toJoin(j, path(r0, j.key)); });
    var prev = { scene: r0.scene, cm: JSON.stringify(r0.cm || {}), gd: JSON.stringify(r0.gdSent || {}), msg: r0.msg };

    A.onCommit(function (evt) {
      var r = R();
      // A scene is recalled by the processor (one pulse); it then reports the new levels.
      var sceneRecall = !!(r.scene && r.scene !== prev.scene && byKey['d:scene.' + r.scene]);
      // 1. levels and states that changed on the panel
      VAL.forEach(function (j) {
        if (j.dir === 'fb') return;
        if (sceneRecall) { last[id(j)] = toJoin(j, path(r, j.key)); return; }
        if (/^(sheer|black|shade)$/.test(j.key) && r.cm && r.cm[j.key]) return; // moving: the processor reports the position
        var v = toJoin(j, path(r, j.key));
        if (v !== last[id(j)]) pub(j, v);
      });
      // 2. scene recall
      if (sceneRecall) pulse(byKey['d:scene.' + r.scene]);
      // 3. curtain open / close / stop
      var cm = r.cm || {}, pcm = JSON.parse(prev.cm);
      ['sheer', 'black', 'shade'].forEach(function (k) {
        var a = cm[k] || 0, b = pcm[k] || 0;
        if (a === b) return;
        var j = byKey['d:cm.' + k + (a > 0 ? '.open' : a < 0 ? '.close' : '.stop')];
        if (j) pulse(j);
      });
      // 4. guest directory requests and message read
      var gd = JSON.stringify(r.gdSent || {});
      if (gd !== prev.gd && evt) { var sj = byKey['s:request']; if (sj) C.publishEvent('s', String(sj.join), evt); var dj = byKey['d:request']; if (dj) pulse(dj); }
      if (prev.msg && !r.msg) { var mj = byKey['d:msgRead']; if (mj) pulse(mj); }
      // 5. every action as text, for the processor's log and reception
      if (evt && byKey['s:event']) C.publishEvent('s', String(byKey['s:event'].join), evt);
      prev = { scene: r.scene, cm: JSON.stringify(r.cm || {}), gd: gd, msg: r.msg };
    });

    // Feedback from the processor is the truth: apply it and redraw. Subscribe only once the
    // processor is online, so the library's empty defaults never overwrite the last known state.
    var subscribed = false;
    function subscribeAll() { if (subscribed) return; subscribed = true; J.forEach(function (j) {
      if (j.dir === 'out') return;
      C.subscribeState(T[j.type], String(j.join), function (x) {
        var r = R();
        if (/^scene\./.test(j.key)) { if (x) { r.scene = j.key.slice(6); prev.scene = r.scene; redraw(); } return; }
        if (j.key === 'scene' && j.type === 's') { r.scene = String(x || ''); prev.scene = r.scene; redraw(); return; }
        var m = /^cm\.(\w+)\.(open|close)$/.exec(j.key);
        if (m) {
          r.cm = r.cm || {};
          var k = m[1], o = byKey['d:cm.' + k + '.open'], c = byKey['d:cm.' + k + '.close'];
          var op = m[2] === 'open' ? !!x : !!last['fb' + (o && o.join)], cl = m[2] === 'close' ? !!x : !!last['fb' + (c && c.join)];
          last['fb' + j.join] = !!x;
          r.cm[k] = op ? 1 : cl ? -1 : 0; prev.cm = JSON.stringify(r.cm); redraw(); return;
        }
        var v = fromJoin(j, x);
        last[id(j)] = toJoin(j, v);
        if (j.key === 'msg') { r.msg = v || null; prev.msg = r.msg; redraw(); return; }
        path(r, j.key, v);
        A.save(); redraw();
      });
    }); }

    C.subscribeState('b', 'Csig.All_Control_Systems_Online', function (on) { if (on) subscribeAll(); setStatus(on ? '' : 'Processor offline', !on); });
    setStatus('Connecting…');
  }

  /* ================= Live demo (shared with the iPad and reception) ================= */
  function demo() {
    var base = (CFG.demoUrl || '').replace(/\/$/, ''), v = -1, full = null, busy = false, fails = 0;
    function pull() {
      if (busy) return; busy = true;
      fetch(base + '/api/state?v=' + v, { cache: 'no-store' }).then(function (res) { return res.json(); }).then(function (d) {
        fails = 0; setStatus('');
        if (d && d.s && d.v !== v) {
          v = d.v; full = d.s;
          if (d.from !== ME && d.s.room && !dragging()) A.replaceRoom(d.s.room);
        } else if (d && typeof d.v === 'number') v = d.v;
      }).catch(function () { if (++fails > 2) setStatus('Demo offline', true); }).then(function () { busy = false; });
    }
    var ME = 'ch5-' + Math.random().toString(36).slice(2, 8);
    function dragging() { var a = document.activeElement; return a && a.type === 'range'; }
    A.onCommit(function () {
      if (!full) return;
      full.room = A.R();
      // text/plain keeps this a "simple" request, so no CORS preflight is needed
      fetch(base + '/api/state', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ s: full, from: ME, base: 'force' }) })
        .then(function (res) { return res.json(); }).then(function (d) { if (d && d.v) v = d.v; }).catch(function () { setStatus('Demo offline', true); });
    });
    pull(); setInterval(pull, 1500);
  }
})();
