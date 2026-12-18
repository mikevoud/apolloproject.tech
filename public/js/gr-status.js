/* Μπάρα κατάστασης για τις οθόνες ενέργειας (greece_energy.html, greece_numbers.html):
   «φανάρι» (ΑΠΕ στην κατανάλωση + τιμή), συχνότητα δικτύου (/api/frequency), προειδοποιήσεις καιρού (/api/warnings).
   Χρήση: <div class="grs" id="grs"></div> · GRS.mount('grs') · GRS.update(D) με τα δεδομένα της /api/greece.
   GRS.on('freq', fn) δίνει τα δεδομένα συχνότητας και σε άλλα σημεία της σελίδας. Χρώματα: μεταβλητές της σελίδας. */
(function () {
  'use strict';
  var LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var el = null, D = null, F = null, W = null, C = false, subs = { freq: [], warn: [] };
  var nf = function (n, d) { return isFinite(n) ? Number(n).toLocaleString('el-GR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }) : '–'; };
  var css = '.grs{display:flex;gap:10px;align-items:center}.grs .g{display:inline-flex;align-items:center;gap:8px;font-size:17px;font-weight:600;padding:5px 12px;border-radius:6px;background:#0f223b;border:1px solid #1e3a5f;white-space:nowrap}' +
    '.grs .g i{width:12px;height:12px;border-radius:50%;flex:none;box-shadow:0 0 0 0 currentColor;animation:grsp 2s infinite}.grs .g.ok i{background:#10b981;color:#10b98180}.grs .g.mid i{background:#fbbf24;color:#fbbf2480}.grs .g.bad i{background:#ef4444;color:#ef444480}.grs .g.off i{background:#475569;animation:none}' +
    '@keyframes grsp{0%{box-shadow:0 0 0 0 currentColor}70%{box-shadow:0 0 0 8px transparent}100%{box-shadow:0 0 0 0 transparent}}.tv .grs .g{font-size:21px}';
  function mount(id, opt) {
    el = document.getElementById(id); if (!el) return; C = !!(opt && opt.compact);
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    el.classList.add('grs'); render(); loadFreq(); loadWarn();
    setInterval(loadFreq, 60e3); setInterval(loadWarn, 10 * 60e3);
  }
  function on(k, fn) { subs[k].push(fn); if (k === 'freq' && F) fn(F); if (k === 'warn' && W) fn(W); }
  function emit(k, v) { subs[k].forEach(function (fn) { try { fn(v); } catch (e) { } }); }
  /* φανάρι: πράσινο = πολλές ΑΠΕ ή φθηνή ώρα, κόκκινο = λίγες ΑΠΕ και ακριβή ώρα */
  function light() {
    if (!D || !D.series || !D.series.length) return null;
    var L = D.series[D.series.length - 1], g = L.gen || {}, res = (g.wind || 0) + (g.solar || 0) + (g.hydro || 0), sh = L.load ? res / L.load : 0;
    var now = Date.now(), pr = (D.prices || []).filter(function (p) { return new Date(p.t).toDateString() === new Date().toDateString(); });
    var cur = pr.filter(function (p) { return p.t <= now; }).pop(), avg = pr.length ? pr.reduce(function (a, p) { return a + p.p; }, 0) / pr.length : null;
    var cheap = cur && avg != null && cur.p <= avg * 0.75, dear = cur && avg != null && cur.p >= avg * 1.15;
    var k = sh >= 0.6 || cheap ? 'ok' : sh < 0.3 && dear ? 'bad' : 'mid';
    var txt = { ok: 'Πράσινο: καλή ώρα για κατανάλωση', mid: 'Κίτρινο: μέτρια ώρα', bad: 'Κόκκινο: αποφύγετε μεγάλες καταναλώσεις' }[k];
    return { k: k, txt: txt, share: sh };
  }
  function render() {
    if (!el) return;
    var l = light(), h = '';
    var LT = { ok: 'Πράσινο', mid: 'Κίτρινο', bad: 'Κόκκινο' };
    h += '<span class="g ' + (l ? l.k : 'off') + '" title="ΑΠΕ στην κατανάλωση και τιμή χονδρικής"><i></i>' + (l ? (C ? LT[l.k] + ' · ΑΠΕ ' + nf(l.share * 100) + '% του φορτίου' : l.txt + ' · ΑΠΕ ' + nf(l.share * 100) + '% της κατανάλωσης') : 'Φανάρι ρεύματος') + '</span>';
    if (F) { var dev = Math.max(Math.abs(F.max - 50), Math.abs(F.min - 50)), fk = dev < 0.05 ? 'ok' : dev < 0.1 ? 'mid' : 'bad';
      h += '<span class="g ' + fk + '"><i></i>' + (C ? nf(F.min, 2) + '–' + nf(F.max, 2) + ' Hz' : (fk === 'ok' ? 'Συχνότητα σταθερή' : 'Συχνότητα με διακυμάνσεις') + ': ' + nf(F.min, 3) + '–' + nf(F.max, 3) + ' Hz σε 30 λεπτά') + '</span>'; }
    if (W) { var wk = ['ok', 'mid', 'mid', 'bad'][W.level] || 'ok';
      h += '<span class="g ' + wk + '"><i></i>' + (W.count ? (C ? 'ΕΜΥ: ' + W.count + ' ' + ['', 'κίτρινη', 'πορτοκαλί', 'κόκκινη'][W.level] : 'Προειδοποιήσεις ΕΜΥ: ' + W.count + ' (έως ' + ['', 'κίτρινο', 'πορτοκαλί', 'κόκκινο'][W.level] + ')') : C ? 'ΕΜΥ: καμία' : 'Χωρίς προειδοποιήσεις καιρού') + '</span>'; }
    el.innerHTML = h;
  }
  function sampleF() {
    var t = Date.now() - 90e3, last = [], series = [], v = 50;
    for (var i = 1800; i >= 0; i--) { v += (Math.random() - 0.5) * 0.004 + (50 - v) * 0.02; var p = [t - i * 1000, Math.round(v * 1000) / 1000]; if (i % 5 === 0) series.push(p); if (i < 120) last.push(p); }
    var vals = series.map(function (p) { return p[1]; });
    return { sample: true, now: last[last.length - 1][1], min: Math.min.apply(null, vals), max: Math.max.apply(null, vals), avg: 50, series: series, last: last, t: t, delayS: 90 };
  }
  function loadFreq() {
    (LOCAL ? Promise.reject(0) : fetch('/api/frequency').then(function (r) { if (!r.ok) throw 0; return r.json(); }))
      .then(function (j) { if (!j || !j.series) throw 0; F = j; }, function () { if (!F || F.sample) F = sampleF(); })
      .then(function () { render(); emit('freq', F); });
  }
  function loadWarn() {
    (LOCAL ? Promise.reject(0) : fetch('/api/warnings').then(function (r) { if (!r.ok) throw 0; return r.json(); }))
      .then(function (j) { W = j; }, function () { if (LOCAL) W = { sample: true, count: 1, level: 1, items: [{ event: 'Moderate thunderstorm warning', level: 1, area: 'Δυτική Ελλάδα' }] }; })
      .then(function () { render(); if (W) emit('warn', W); });
  }
  window.GRS = { mount: mount, update: function (d) { D = d; render(); }, on: on, get freq() { return F; }, get warn() { return W; } };
})();
