/* Host for the Room Control on a Crestron panel: one suite's state and the small API
   (window.APP) that the iPad Room Control code expects from the full demo app. */
(function () {
  var CFG = window.CH5_CONFIG || {};
  var KEY = 'crockfords-ch5-room-' + (CFG.suite || '2808');
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var room;
  try { room = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { room = null; }
  if (!room || typeof room !== 'object' || !room.l) room = freshRoom();
  var S = { room: room };
  var R = function () { return S.room; };

  var ZNAMES = ['Living', 'Bedroom', 'Bathroom'];
  function setAllAreas(r) { if (r.zc) ZNAMES.forEach(function (z) { if (r.zc[z]) { r.zc[z].set = r.set; if (r.mode !== 'off' && r.zc[z].mode === 'off') r.zc[z].mode = r.mode; } }); }

  var listeners = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S.room)); } catch (e) { /* storage full or blocked */ } }
  // Every change made on the panel goes through commit(): save, tell the bridge (processor or demo), redraw.
  function commit(evt) {
    save();
    listeners.forEach(function (f) { try { f(evt || ''); } catch (e) { console.error(e); } });
    renderAll();
  }
  function renderAll() { if (window.APP.renderRC) window.APP.renderRC(); }

  function applyScene(k) {
    var r = R(), s = window.APP.SCENES[k];
    if (!s) return;
    r.scene = k; r.l = Object.assign({}, s.l);
    if (s.cct) r.cct = s.cct;
    if (s.sheer != null) r.sheer = s.sheer;
    if (s.black != null) r.black = s.black;
    if (s.shade != null) r.shade = s.shade;
    r.tv = s.tv; r.music = s.music;
    if (s.set) { r.set = s.set; setAllAreas(r); }
    commit(((T.en.sc && T.en.sc[k]) || k) + ' scene');
  }

  window.APP = {
    T: T, $: $, esc: esc, S: function () { return S; }, R: R, commit: commit, applyScene: applyScene,
    ZONES: ZONES, SCENES: SCENES, renderAll: renderAll,
    // for the bridge
    onCommit: function (f) { listeners.push(f); },
    replaceRoom: function (r) { S.room = r; save(); renderAll(); },
    save: save
  };
})();
