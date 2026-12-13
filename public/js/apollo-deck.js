/* Κοινός μηχανισμός για τις κινούμενες παρουσιάσεις των οδηγών.
   Η σελίδα έχει #stage, header (#ttl, #cnt), main#deck με .sl (διαφάνειες ή λεζάντες βημάτων), footer (#play, #dots, #fs).
   APD.init({ auto: true|false, ms: 9000, onStep: function (i, el) {} })
   ?play=1 ξεκινά αυτόματα · #3 ανοίγει στο βήμα 3 · ← → / Space / swipe για πλοήγηση. */
(function () {
  'use strict';
  var st = document.getElementById('stage');
  function fit() {
    var w = window.innerWidth || 1920, h = window.innerHeight || 1080, s = Math.min(w / 1920, h / 1080) || 1;
    st.style.left = Math.round((w - 1920 * s) / 2) + 'px'; st.style.top = Math.round((h - 1080 * s) / 2) + 'px';
    st.style.transform = 'scale(' + s + ')';
  }
  fit(); addEventListener('resize', fit); addEventListener('load', fit);

  /* Γλώσσα: ?lang=en → κάθε στοιχείο με data-en παίρνει το αγγλικό του κείμενο, οι διαφάνειες το data-t-en */
  var EN = /(?:^|[?&])lang=en\b/.test(location.search);
  function applyLang(root) {
    if (!EN) return;
    Array.prototype.forEach.call((root || document).querySelectorAll('[data-en]'), function (e) { e.innerHTML = e.getAttribute('data-en'); });
    Array.prototype.forEach.call((root || document).querySelectorAll('[data-en-title]'), function (e) { e.setAttribute('title', e.getAttribute('data-en-title')); });
  }
  if (EN) { document.documentElement.lang = 'en'; applyLang(document); }
  window.APD = { EN: EN, L: function (el, en) { return EN ? en : el; }, applyLang: applyLang, init: function (o) {
    o = o || {};
    var $ = function (id) { return document.getElementById(id); };
    var T = { auto: EN ? '▶ Auto' : '▶ Αυτόματα', pause: EN ? '❚❚ Pause' : '❚❚ Παύση', fs: EN ? '⛶ Full screen' : '⛶ Πλήρης οθόνη' };
    $('play').textContent = T.auto; $('fs').textContent = T.fs;
    var S = Array.prototype.slice.call(document.querySelectorAll('#deck .sl')), cur = -1, timer = null, ms = o.ms || 9000;
    S.forEach(function (s) { Array.prototype.forEach.call(s.querySelectorAll('.a'), function (e, i) { if (!e.style.getPropertyValue('--i')) e.style.setProperty('--i', i); }); });
    $('dots').innerHTML = S.map(function (s, i) { return '<button aria-label="' + (i + 1) + '"></button>'; }).join('');
    Array.prototype.forEach.call($('dots').children, function (b, i) { b.addEventListener('click', function () { stop(); go(i); }); });
    function go(n) {
      n = Math.max(0, Math.min(S.length - 1, n)); if (n === cur) return;
      var back = n < cur;
      if (cur >= 0) { S[cur].classList.remove('on'); S[cur].classList.toggle('left', !back); }
      var s = S[n]; s.classList.toggle('left', back); void s.offsetWidth; s.classList.add('on'); cur = n;
      var t = $('ttl'); t.classList.add('out'); setTimeout(function () { t.textContent = (EN && s.getAttribute('data-t-en')) || s.getAttribute('data-t') || ''; t.classList.remove('out'); }, 250);
      $('cnt').innerHTML = '<b>' + (n + 1) + '</b> / ' + S.length;
      Array.prototype.forEach.call($('dots').children, function (b, i) { b.classList.toggle('on', i === n); });
      if ($('prev')) $('prev').disabled = n === 0;
      if ($('next')) $('next').disabled = n === S.length - 1 && !timer;
      if (o.onStep) o.onStep(n, s);
      try { history.replaceState(null, '', location.search + '#' + (n + 1)); } catch (e) {}
    }
    function next() { go(cur === S.length - 1 ? 0 : cur + 1); }
    function stop() { if (timer) { clearInterval(timer); timer = null; $('play').textContent = T.auto; } }
    function play() { if (timer) return; $('play').textContent = T.pause; timer = setInterval(next, ms); }
    if ($('prev')) $('prev').addEventListener('click', function () { stop(); go(cur - 1); });
    if ($('next')) $('next').addEventListener('click', function () { stop(); go(cur + 1); });
    addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); stop(); go(cur + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); stop(); go(cur - 1); }
    });
    var tx = null, d = $('deck');
    d.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    d.addEventListener('touchend', function (e) { if (tx == null) return; var dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) { stop(); go(cur + (dx < 0 ? 1 : -1)); } tx = null; });
    $('play').addEventListener('click', function () { if (timer) stop(); else play(); });
    $('fs').addEventListener('click', function () { var r = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (r.requestFullscreen) r.requestFullscreen(); });
    var h = parseInt((location.hash || '').slice(1), 10);
    go(h > 0 ? h - 1 : 0);
    if (o.auto || /(?:^|[?&])play=1\b/.test(location.search)) play();
    return { go: go, stop: stop };
  } };
})();
