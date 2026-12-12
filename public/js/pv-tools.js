/* ──────────────────────────────────────────────────────────────
   apolloproject.tech – κοινός πυρήνας υπολογισμών για τα εργαλεία των Οδηγών
   (MPPT, καλώδια, μπαταρία, inverter, απόσβεση). Χρησιμοποιείται και από τον
   «Σχεδιασμό συστήματος», ώστε όλα να βγάζουν τα ίδια αποτελέσματα.
   ────────────────────────────────────────────────────────────── */
(function (W) {
  'use strict';

  /* ---------- Victron SmartSolar MPPT ----------
     voc: μέγιστη τάση PV (απόλυτο μέγιστο σε κρύο) · i: μέγιστο ρεύμα φόρτισης ·
     isc: μέγιστο ρεύμα βραχυκυκλώματος PV · bat: τάσεις μπαταρίας που υποστηρίζει.
     Πηγή: εγχειρίδια/datasheets Victron (SmartSolar). Ελέγχετε πάντα το τρέχον datasheet. */
  var MPPT = [
    { m: '75/10', voc: 75, i: 10, isc: 13, bat: [12, 24] },
    { m: '75/15', voc: 75, i: 15, isc: 15, bat: [12, 24] },
    { m: '100/15', voc: 100, i: 15, isc: 15, bat: [12, 24] },
    { m: '100/20', voc: 100, i: 20, isc: 20, bat: [12, 24] },
    { m: '100/20-48V', voc: 100, i: 20, isc: 20, bat: [12, 24, 48] },
    { m: '100/30', voc: 100, i: 30, isc: 35, bat: [12, 24] },
    { m: '100/50', voc: 100, i: 50, isc: 60, bat: [12, 24] },
    { m: '150/35', voc: 150, i: 35, isc: 40, bat: [12, 24, 36, 48] },
    { m: '150/45', voc: 150, i: 45, isc: 50, bat: [12, 24, 36, 48] },
    { m: '150/60', voc: 150, i: 60, isc: 50, bat: [12, 24, 36, 48] },
    { m: '150/70', voc: 150, i: 70, isc: 50, bat: [12, 24, 36, 48] },
    { m: '150/85', voc: 150, i: 85, isc: 70, bat: [12, 24, 36, 48] },
    { m: '150/100', voc: 150, i: 100, isc: 70, bat: [12, 24, 36, 48] },
    { m: '250/60', voc: 250, i: 60, isc: 60, bat: [12, 24, 36, 48] },
    { m: '250/70', voc: 250, i: 70, isc: 70, bat: [12, 24, 36, 48] },
    { m: '250/85', voc: 250, i: 85, isc: 70, bat: [12, 24, 36, 48] },
    { m: '250/100', voc: 250, i: 100, isc: 70, bat: [12, 24, 36, 48] }
  ];

  /* Ονομαστική ισχύς PV ανά MPPT ≈ ρεύμα φόρτισης × τάση φόρτισης (≈1,2 × ονομαστική) – όπως στα datasheets Victron */
  function mpptNominal(model, vbat) { return model.i * vbat * 1.2; }

  /* Θερμοκρασία κελιού σε μέγιστη ηλιοφάνεια ≈ περιβάλλον + 30 °C */
  function stringCalc(p, nS, nP, tMin, tMax) {
    var bv = (p.bVoc || -0.3) / 100, bp = (p.gPmax || p.bVoc || -0.35) / 100;
    var vocCold = p.voc * nS * (1 + bv * (tMin - 25));
    var vmpHot = p.vmp * nS * (1 + bp * (tMax + 30 - 25));
    var vmpCold = p.vmp * nS * (1 + bv * (tMin - 25));
    var isc = p.isc * nP, power = p.pmax * nS * nP;
    return { vocCold: vocCold, vmpHot: vmpHot, vmpCold: vmpCold, isc: isc, imp: p.imp * nP, power: power };
  }

  /* Έλεγχος κάθε MPPT για μια συστοιχία. Επιστρέφει λίστα με status ok / warn / bad και λόγους. */
  function mpptCheck(arr, vbat) {
    return MPPT.filter(function (m) { return m.bat.indexOf(vbat) !== -1; }).map(function (m) {
      var nom = mpptNominal(m, vbat), reasons = [], st = 'ok';
      if (arr.vocCold > m.voc) { st = 'bad'; reasons.push('voc'); }
      if (arr.isc > m.isc) { st = 'bad'; reasons.push('isc'); }
      if (arr.vmpHot < vbat * 1.2 + 5) { st = 'bad'; reasons.push('vlow'); }
      var ratio = arr.power / nom;
      if (st === 'ok' && ratio > 1.3) { st = 'warn'; reasons.push('clip'); }
      if (st === 'ok' && arr.vocCold > m.voc - 5) { st = 'warn'; reasons.push('vocmargin'); }
      return { model: m, nominal: nom, ratio: ratio, status: st, reasons: reasons };
    });
  }

  /* Η «καλύτερη» επιλογή: ο μικρότερος που περνά χωρίς να κόβει πολύ (ratio ≤ 1,15) */
  function mpptBest(checks) {
    var ok = checks.filter(function (c) { return c.status === 'ok'; });
    var fit = ok.filter(function (c) { return c.ratio <= 1.15; });
    var pool = fit.length ? fit : ok.length ? ok : checks.filter(function (c) { return c.status === 'warn'; });
    pool.sort(function (a, b) { return a.nominal - b.nominal; });
    return pool[0] || null;
  }

  /* Αυτόματη πρόταση διάταξης: πόσα πάνελ σε σειρά/παράλληλα για Ν πάνελ σε ένα MPPT */
  function bestLayout(p, n, vbat, tMin, tMax) {
    var best = null;
    for (var s = 1; s <= n; s++) {
      if (n % s) continue;
      var par = n / s, a = stringCalc(p, s, par, tMin, tMax);
      var chk = mpptCheck(a, vbat), pick = mpptBest(chk);
      if (!pick) continue;
      var score = pick.nominal + (par - 1) * 400 + (pick.status === 'warn' ? 1e5 : 0); // λιγότερα παράλληλα strings = λιγότερα καλώδια και ασφάλειες
      if (!best || score < best.score) best = { series: s, parallel: par, arr: a, pick: pick, score: score };
    }
    return best;
  }

  /* ---------- Καλώδια (χαλκός) ----------
     Αντίσταση χαλκού στους 70 °C (θερμοκρασία λειτουργίας PVC): 0,0225 Ω·mm²/m.
     Επιτρεπόμενο ρεύμα: IEC 60364-5-52, μέθοδος C (στην επιφάνεια), PVC, 2 φορτωμένοι αγωγοί, 30 °C. */
  var RHO = 0.0225;
  var SIZES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
  var AMP = { 1.5: 19.5, 2.5: 27, 4: 36, 6: 46, 10: 63, 16: 85, 25: 112, 35: 138, 50: 168, 70: 213, 95: 258, 120: 299, 150: 344, 185: 392, 240: 461 };
  var FUSES = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 150, 160, 200, 250, 300, 315, 400, 500];

  function cableSize(o) { // o: { kind:'dc'|'ac1'|'ac3', v, i, len (μονή διαδρομή, m), drop (%) }
    var k = o.kind === 'ac3' ? Math.sqrt(3) : 2;
    var dVmax = o.v * o.drop / 100;
    var aDrop = k * o.len * o.i * RHO / dVmax;
    var byDrop = SIZES.filter(function (s) { return s >= aDrop; })[0] || null;
    var byAmp = SIZES.filter(function (s) { return AMP[s] >= o.i * 1.25; })[0] || null;
    var pick = byDrop && byAmp ? Math.max(byDrop, byAmp) : null;
    var fuseFor = function (sz) { return FUSES.filter(function (f) { return f >= o.i * 1.25 && f <= AMP[sz]; })[0] || null; };
    // Η ασφάλεια πρέπει να χωρά στο επιτρεπόμενο ρεύμα του καλωδίου· αλλιώς μεγαλύτερη διατομή
    while (pick && !fuseFor(pick)) pick = SIZES[SIZES.indexOf(pick) + 1] || null;
    var dv = pick ? k * o.len * o.i * RHO / pick : null;
    var fuse = pick ? fuseFor(pick) : null;
    return { minDrop: aDrop, byDrop: byDrop, byAmp: byAmp, size: pick, dv: dv, dropPct: dv != null ? dv / o.v * 100 : null,
      loss: dv != null ? dv * o.i * (o.kind === 'ac3' ? Math.sqrt(3) : 1) : null, amp: pick ? AMP[pick] : null, fuse: fuse };
  }

  /* ---------- Μπαταρία ---------- */
  function batterySize(o) { // { kwhDay, nightShare (0-1), days, dod (0-1), eff (0-1), v, cellAh }
    var need = o.kwhDay * (o.nightShare != null ? o.nightShare : 1) + o.kwhDay * Math.max(0, o.days - 1);
    var kwh = need / (o.dod * o.eff);
    var ah = kwh * 1000 / o.v;
    var cellV = 3.2, cells = Math.round(o.v / cellV);
    var packs = o.cellAh ? Math.ceil(ah / o.cellAh) : null;
    return { needKwh: need, kwh: kwh, ah: ah, cells: cells, packs: packs, packKwh: o.cellAh ? cells * cellV * o.cellAh / 1000 : null };
  }

  /* ---------- Inverter/φορτιστής Victron (MultiPlus-II) ---------- */
  /* Victron MultiPlus-II 230V, από τα εγχειρίδια/datasheets:
     w: συνεχής ισχύς στους 25 °C · idle: κατανάλωση χωρίς φορτίο (W) ·
     dcFuse / dcMm: συνιστώμενη ασφάλεια DC και διατομή καλωδίου μπαταρίας (0–5 m) · dcMm10: για 5–10 m ·
     acA: ρεύμα διακόπτη μεταφοράς (= ασφάλεια/διατομή γραμμών AC) · ds: datasheet */
  var DS_A = 'https://www.victronenergy.com/upload/documents/Datasheet-MultiPlus-II-inverter-charger-EN.pdf';
  var DS_K = 'https://www.victronenergy.com/upload/documents/Datasheet-MultiPlus-II-inverter-charger-4k-4k5-6k5-EN.pdf';
  var INV = [
    { m: 'MultiPlus-II 12/3000/120', va: 3000, w: 2400, v: 12, idle: 13, dcFuse: 400, dcMm: '2 × 50', dcMm10: '2 × 70', acA: 32, ds: DS_A },
    { m: 'MultiPlus-II 24/3000/70', va: 3000, w: 2400, v: 24, idle: 13, dcFuse: 300, dcMm: '50', dcMm10: '95', acA: 32, ds: DS_A },
    { m: 'MultiPlus-II 24/5000/120', va: 5000, w: 4000, v: 24, idle: 18, dcFuse: 400, dcMm: '2 × 50', dcMm10: '2 × 70', acA: 50, ds: DS_A },
    { m: 'MultiPlus-II 48/3000/35', va: 3000, w: 2400, v: 48, idle: 11, dcFuse: 125, dcMm: '35', dcMm10: '70', acA: 32, ds: DS_A },
    { m: 'MultiPlus-II 48/4k5/55', va: 4500, w: 4000, v: 48, idle: 20, dcFuse: 180, dcMm: '50', dcMm10: '70', acA: 32, ds: DS_K },
    { m: 'MultiPlus-II 48/5000/70', va: 5000, w: 4000, v: 48, idle: 18, dcFuse: 200, dcMm: '70', dcMm10: '120', acA: 50, ds: DS_A },
    { m: 'MultiPlus-II 48/6k5/100', va: 6500, w: 6000, v: 48, idle: 28, dcFuse: 250, dcMm: '70', dcMm10: '95', acA: 50, ds: DS_K },
    { m: 'MultiPlus-II 48/8000/110', va: 8000, w: 6400, v: 48, idle: 29, dcFuse: 300, dcMm: '2 × 50', dcMm10: '2 × 70', acA: 100, ds: DS_A },
    { m: 'MultiPlus-II 48/10000/140', va: 10000, w: 8000, v: 48, idle: 38, dcFuse: 400, dcMm: '2 × 50', dcMm10: '2 × 70', acA: 100, ds: DS_A },
    { m: 'MultiPlus-II 48/15000/200', va: 15000, w: 12000, v: 48, idle: 55, dcFuse: 600, dcMm: '2 × 95', dcMm10: '2 × 150', acA: 100, ds: DS_A }
  ];
  /* Διατομή χαλκού για το ρεύμα του διακόπτη μεταφοράς (γραμμές AC in/out) */
  var AC_MM = { 32: 6, 50: 10, 100: 25 };

  /* Σύνδεσμοι κατασκευαστή */
  var LINKS = {
    mpptPage: 'https://www.victronenergy.com/solar-charge-controllers',
    mpptPage150: 'https://www.victronenergy.com/solar-charge-controllers/smartsolar-150-35',
    mpptDs: 'https://www.victronenergy.com/upload/documents/Datasheet-BlueSolar-and-SmartSolar-charge-controller-overview-EN.pdf',
    mpptDs150: 'https://www.victronenergy.com/upload/documents/Datasheet-SmartSolar-charge-controller-MPPT-150-35-&-150-45-EN.pdf',
    invPage: 'https://www.victronenergy.com/inverters-chargers/multiplus-ii',
    cerbo: 'https://www.victronenergy.com/communication-centres/cerbo-gx'
  };
  function mpptLinks(m) { var x = m.m === '150/35' || m.m === '150/45'; return { page: x ? LINKS.mpptPage150 : LINKS.mpptPage, ds: x ? LINKS.mpptDs150 : LINKS.mpptDs }; }
  function invLinks(inv) { return { page: LINKS.invPage, ds: inv && inv.ds ? inv.ds : DS_A }; }
  /* HTML: «Datasheet ↗ · Victron ↗» */
  function linkHtml(l, dsTxt, pageTxt) {
    return '<span class="tl-links"><a href="' + l.ds + '" target="_blank" rel="noopener">' + (dsTxt || 'Datasheet') + ' ↗</a> · <a href="' + l.page + '" target="_blank" rel="noopener">' + (pageTxt || 'Victron') + ' ↗</a></span>';
  }

  /* Δικό μου πάνελ: κοινό για MPPT και σχεδιασμό (localStorage) */
  var MYKEY = 'apollo_mypanel_v1';
  function myPanel() { try { return JSON.parse(localStorage.getItem(MYKEY) || 'null'); } catch (e) { return null; } }
  function saveMyPanel(p) { try { localStorage.setItem(MYKEY, JSON.stringify(p)); } catch (e) {} }

  function inverterPick(peakW, vbat) {
    var need = peakW * 1.25;
    var list = INV.filter(function (x) { return x.v === vbat; });
    return list.filter(function (x) { return x.w >= need; })[0] || list[list.length - 1] || null;
  }
  /* Τάση συστήματος από την ισχύ */
  function suggestVoltage(pvW, peakW) { var p = Math.max(pvW, peakW); return p <= 800 ? 12 : p <= 1600 ? 24 : 48; }

  /* ---------- Απόσβεση ---------- */
  function payback(o) { // { cost, kwp, yieldKwp, selfUse(0-1), price, feed, rise(%), degr(%), maint, years, battYear, battCost }
    var rows = [], cum = -o.cost, pb = null;
    for (var y = 1; y <= o.years; y++) {
      var prod = o.kwp * o.yieldKwp * Math.pow(1 - o.degr / 100, y - 1);
      var pr = o.price * Math.pow(1 + o.rise / 100, y - 1), fd = o.feed * Math.pow(1 + o.rise / 100, y - 1);
      var save = prod * o.selfUse * pr + prod * (1 - o.selfUse) * fd - o.maint - (o.battYear && y === o.battYear ? o.battCost : 0);
      var prev = cum; cum += save;
      if (pb === null && cum >= 0) pb = y - 1 + (save > 0 ? -prev / save : 0);
      rows.push({ y: y, prod: prod, save: save, cum: cum });
    }
    return { rows: rows, payback: pb, total: cum };
  }

  W.PVT = { MPPT: MPPT, INV: INV, AC_MM: AC_MM, LINKS: LINKS, mpptLinks: mpptLinks, invLinks: invLinks, linkHtml: linkHtml, myPanel: myPanel, saveMyPanel: saveMyPanel, SIZES: SIZES, AMP: AMP, mpptNominal: mpptNominal, stringCalc: stringCalc, mpptCheck: mpptCheck,
    mpptBest: mpptBest, bestLayout: bestLayout, cableSize: cableSize, batterySize: batterySize, inverterPick: inverterPick,
    suggestVoltage: suggestVoltage, payback: payback };
})(window);
