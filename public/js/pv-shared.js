/* ──────────────────────────────────────────────────────────────
   apolloproject.tech – κοινές τιμές των εργαλείων (στήλη «Τιμές»).
   Αποθηκεύονται στο localStorage και τις διαβάζουν όλα τα εργαλεία.
   Χρήση: PVS.get(), PVS.set(key, value), PVS.on(fn), PVS.panel(panels)
   ────────────────────────────────────────────────────────────── */
(function (W) {
  'use strict';
  var KEY = 'apollo_shared_v1';
  var DEF = { city: '0', type: 'off', kwh: 6, peak: 3000, night: 60, days: 1.5, pnl: 'longi-hi-mo-x10-480', vb: 'auto', cell: 314, tmin: -5, tmax: 40 };
  var NUM = { kwh: 1, peak: 1, night: 1, days: 1, cell: 1, tmin: 1, tmax: 1 };
  var subs = [], state = load();

  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
    var o = {}; for (var k in DEF) o[k] = s[k] != null ? s[k] : DEF[k];
    return o;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function get() { var o = {}; for (var k in state) o[k] = NUM[k] ? +state[k] : state[k]; return o; }
  var timer = null;
  function emit(src) { clearTimeout(timer); timer = setTimeout(function () { subs.forEach(function (f) { f(get(), src); }); }, 120); }
  function set(k, v, src) { if (state[k] == v) return; state[k] = v; save(); sync(k); emit(src || k); }
  function on(f) { subs.push(f); }

  /* Δικό μου πάνελ (κοινό με pv-tools.js) */
  var MF = ['name', 'pmax', 'voc', 'isc', 'vmp', 'imp', 'bvoc', 'gpmax'];
  function myPanel() { return W.PVT ? W.PVT.myPanel() : null; }
  function panel(panels) {
    if (state.pnl !== 'custom') return panels.find(function (x) { return x.id === state.pnl; }) || panels[0];
    var m = myPanel() || {};
    var q = { id: 'custom', brand: m.name || '', model: '', pmax: +m.pmax, voc: +m.voc, isc: +m.isc, vmp: +m.vmp, imp: +m.imp, bVoc: +m.bVoc || -0.3, gPmax: +m.gPmax || -0.35, datasheet: null };
    return q.pmax > 0 && q.voc > 0 && q.isc > 0 && q.vmp > 0 && q.imp > 0 ? q : null;
  }

  /* Σύνδεση των πεδίων [data-s] της στήλης τιμών */
  function sync(k) {
    [].forEach.call(document.querySelectorAll('[data-s="' + k + '"]'), function (el) { if (el.value != state[k]) el.value = state[k]; });
    if (k === 'pnl') { var box = document.getElementById('ts-mine'); if (box) box.hidden = state.pnl !== 'custom'; }
  }
  function bind() {
    [].forEach.call(document.querySelectorAll('[data-s]'), function (el) {
      var k = el.getAttribute('data-s');
      if (el.tagName === 'SELECT' && ![].some.call(el.options, function (o) { return o.value == state[k]; })) state[k] = el.value;
      el.value = state[k];
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () { set(k, el.value); });
    });
    var box = document.getElementById('ts-mine');
    if (box) {
      box.hidden = state.pnl !== 'custom';
      var m = myPanel() || {};
      MF.forEach(function (f) {
        var el = document.getElementById('ts_' + f); if (!el) return;
        var key = f === 'bvoc' ? 'bVoc' : f === 'gpmax' ? 'gPmax' : f;
        if (m[key] != null) el.value = m[key];
        el.addEventListener('input', function () {
          var p = {}; MF.forEach(function (g) { var e = document.getElementById('ts_' + g); var kk = g === 'bvoc' ? 'bVoc' : g === 'gpmax' ? 'gPmax' : g; p[kk] = g === 'name' ? e.value.trim() : +e.value; });
          if (W.PVT) W.PVT.saveMyPanel(p);
          var o = document.querySelector('[data-s="pnl"] option[value=custom]'); if (o && o.dataset.label) o.textContent = o.dataset.label + (p.name ? ': ' + p.name : '') + (p.pmax ? ' · ' + p.pmax + ' W' : '');
          emit('mine');
        });
      });
      var mm = myPanel(), o = document.querySelector('[data-s="pnl"] option[value=custom]');
      if (o && mm) o.textContent = o.dataset.label + (mm.name ? ': ' + mm.name : '') + (mm.pmax ? ' · ' + mm.pmax + ' W' : '');
    }
    /* εσωτερικές καρτέλες αποτελεσμάτων */
    [].forEach.call(document.querySelectorAll('.ts-tabs'), function (bar) {
      var btns = bar.querySelectorAll('button[data-tab]');
      [].forEach.call(btns, function (b) {
        b.addEventListener('click', function () {
          [].forEach.call(btns, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
          [].forEach.call(document.querySelectorAll('[data-panel]'), function (p) { p.hidden = p.getAttribute('data-panel') !== b.getAttribute('data-tab'); });
          W.dispatchEvent(new Event('resize'));
        });
      });
    });
  }

  W.PVS = { get: get, set: set, on: on, panel: panel, bind: bind, DEF: DEF };
})(window);
