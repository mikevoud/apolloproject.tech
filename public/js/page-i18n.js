/* Αγγλικά για τις αυτόνομες οθόνες/παρουσιάσεις (public/*.html).
   Με ?lang=en: κάθε ελληνική φράση του λεξικού window.I18N_EN (public/i18n/<σελίδα>.en.js) αντικαθίσταται
   στα κείμενα και στα title/aria-label/alt/placeholder, και σε ό,τι προστίθεται αργότερα από τη JavaScript.
   Οι μεγαλύτερες φράσεις αντικαθίστανται πρώτες. Νέο κείμενο σε σελίδα = νέα γραμμή στο λεξικό της. */
(function () {
  'use strict';
  var EN = /(?:^|[?&])lang=en\b/.test(location.search);
  window.PAGE_EN = EN;
  if (!EN) return;
  document.documentElement.lang = 'en';
  /* αριθμοί/ημερομηνίες που η σελίδα μορφοποιεί ως el-GR βγαίνουν στα αγγλικά */
  [[Number.prototype, 'toLocaleString'], [Date.prototype, 'toLocaleString'], [Date.prototype, 'toLocaleDateString'], [Date.prototype, 'toLocaleTimeString']].forEach(function (p) {
    var f = p[0][p[1]];
    p[0][p[1]] = function (loc, o) { return f.call(this, (!loc || /^el/i.test(loc)) ? 'en-GB' : loc, o); };
  });
  if (window.Intl && Intl.DateTimeFormat) { var DTF = Intl.DateTimeFormat; Intl.DateTimeFormat = function (loc, o) { return new DTF((!loc || /^el/i.test(loc)) ? 'en-GB' : loc, o); }; Intl.DateTimeFormat.prototype = DTF.prototype; Intl.DateTimeFormat.supportedLocalesOf = DTF.supportedLocalesOf; }
  if (window.Intl && Intl.NumberFormat) { var NF = Intl.NumberFormat; Intl.NumberFormat = function (loc, o) { return new NF((!loc || /^el/i.test(loc)) ? 'en-GB' : loc, o); }; Intl.NumberFormat.prototype = NF.prototype; Intl.NumberFormat.supportedLocalesOf = NF.supportedLocalesOf; }
  var D = window.I18N_EN || {};
  /* κοινές λέξεις όλων των σελίδων */
  var C = { '▶ Αυτόματα': '▶ Auto', '❚❚ Παύση': '❚❚ Pause', '⛶ Πλήρης οθόνη': '⛶ Full screen', 'Πλήρης οθόνη': 'Full screen',
    'Δευτέρα': 'Monday', 'Τρίτη': 'Tuesday', 'Τετάρτη': 'Wednesday', 'Πέμπτη': 'Thursday', 'Παρασκευή': 'Friday', 'Σάββατο': 'Saturday', 'Κυριακή': 'Sunday',
    'Ιανουαρίου': 'January', 'Φεβρουαρίου': 'February', 'Μαρτίου': 'March', 'Απριλίου': 'April', 'Μαΐου': 'May', 'Ιουνίου': 'June', 'Ιουλίου': 'July', 'Αυγούστου': 'August', 'Σεπτεμβρίου': 'September', 'Οκτωβρίου': 'October', 'Νοεμβρίου': 'November', 'Δεκεμβρίου': 'December',
    'Ιαν': 'Jan', 'Φεβ': 'Feb', 'Μαρ': 'Mar', 'Απρ': 'Apr', 'Μαΐ': 'May', 'Ιουν': 'Jun', 'Ιουλ': 'Jul', 'Αυγ': 'Aug', 'Σεπ': 'Sep', 'Οκτ': 'Oct', 'Νοε': 'Nov', 'Δεκ': 'Dec',
    'π.μ.': 'am', 'μ.μ.': 'pm' };
  for (var k in C) if (!(k in D)) D[k] = C[k];
  var keys = Object.keys(D).sort(function (a, b) { return b.length - a.length; });
  var GR = /[Ͱ-Ͽἀ-῿]/;
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  /* Οι πολύ μικρές λέξεις (π.χ. «Ιαν») αλλάζουν μόνο ως ολόκληρες λέξεις */
  var RX = keys.map(function (k) { return [new RegExp(k.length < 5 ? '(^|[^\\u0370-\\u03ff\\u1f00-\\u1fff])' + esc(k) + '(?![\\u0370-\\u03ff\\u1f00-\\u1fff])' : esc(k), 'g'), k.length < 5, D[k]]; });
  function tr(s) {
    if (!s || !GR.test(s)) return s;
    var t = s.trim();
    if (D.hasOwnProperty(t)) return s.replace(t, D[t]);
    for (var i = 0; i < RX.length && GR.test(s); i++) {
      var r = RX[i];
      s = r[1] ? s.replace(r[0], function (m, p) { return p + r[2]; }) : s.replace(r[0], r[2]);
    }
    return s;
  }
  window.trEN = tr;
  var ATTR = ['title', 'aria-label', 'alt', 'placeholder', 'data-t'];
  function walk(root) {
    if (root.nodeType === 3) { var v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
      for (var a = 0; a < ATTR.length; a++) { var x = root.getAttribute(ATTR[a]); if (x && GR.test(x)) { var x2 = tr(x); if (x2 !== x) root.setAttribute(ATTR[a], x2); } }
    }
    var tw = document.createTreeWalker(root, 5 /* SHOW_ELEMENT | SHOW_TEXT */, null), n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) { if (GR.test(n.nodeValue)) { var p = n.parentNode; if (p && (p.tagName === 'SCRIPT' || p.tagName === 'STYLE')) continue; var t2 = tr(n.nodeValue); if (t2 !== n.nodeValue) n.nodeValue = t2; } }
      else for (var b = 0; b < ATTR.length; b++) { var y = n.getAttribute(ATTR[b]); if (y && GR.test(y)) { var y2 = tr(y); if (y2 !== y) n.setAttribute(ATTR[b], y2); } }
    }
  }
  function start() {
    document.title = tr(document.title);
    walk(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') { var c = m.target.nodeValue; if (GR.test(c)) { var c2 = tr(c); if (c2 !== c) m.target.nodeValue = c2; } }
        else if (m.type === 'attributes') { var v = m.target.getAttribute(m.attributeName); if (v && GR.test(v)) { var v2 = tr(v); if (v2 !== v) m.target.setAttribute(m.attributeName, v2); } }
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
