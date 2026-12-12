
// ==========================================================
// Shades & Production Calculator - page logic
// The physics lives in pv_model.js (window.PVModel). This file only handles the form and the results.
// ==========================================================
(function () {
    'use strict';

    var M = window.PVModel;
    var root = document.getElementById('calcRoot');
    if (!M || !root) { console.error('pv_model.js not loaded'); return; }

    var STORE = 'apollo_calc_v1';
    var MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MON_EL = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μάι', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'];
    var COLORS = ['#fbbf24', '#f97316', '#10b981', '#3b82f6', '#a855f7', '#ef4444', '#06b6d4', '#84cc16'];

    // ---------- small helpers ----------
    function $(id) { return document.getElementById(id); }
    function L(en, el) { return '<span class="lang-en">' + en + '</span><span class="lang-el">' + el + '</span>'; }
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function jsq(s) { return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }
    function pn(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }
    function fmt(n, d) {
        if (!isFinite(n)) return '–';
        return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
    }
    function isGreek() { return document.documentElement.getAttribute('lang') === 'el'; }
    function applyLang(el) {
        if (!el) return;
        var gr = isGreek();
        el.querySelectorAll('.lang-el').forEach(function (e) { e.style.display = gr ? 'inline' : 'none'; });
        el.querySelectorAll('.lang-en').forEach(function (e) { e.style.display = gr ? 'none' : 'inline'; });
    }
    function setHtml(id, html) { var el = $(id); if (el) { el.innerHTML = html; applyLang(el); } }

    // ---------- state (saved in this browser only) ----------
    function cleanField(f) {
        return { name: String(f.name || 'Field'), wp: pn(f.wp, 0), azimuth: pn(f.azimuth, 180), tilt: pn(f.tilt, 0), tiltUnit: f.tiltUnit === 'deg' ? 'deg' : 'percent' };
    }
    function cleanBld(b) {
        return { name: String(b.name || 'Building'), azimuth: pn(b.azimuth, 0), height: pn(b.height, 0), distance: pn(b.distance, 10), span: pn(b.span, 130), width: pn(b.width, 0) };
    }
    function loadState() {
        var s = M.copyDefaults();
        try {
            var o = JSON.parse(localStorage.getItem(STORE) || 'null');
            if (o && typeof o === 'object') {
                ['site', 'losses'].forEach(function (sec) {
                    if (o[sec]) Object.keys(s[sec]).forEach(function (k) { var v = parseFloat(o[sec][k]); if (isFinite(v)) s[sec][k] = v; });
                });
                if (o.climate) ['ghi', 'tmin', 'tmax', 'soiling'].forEach(function (k) {
                    if (Array.isArray(o.climate[k]) && o.climate[k].length === 12) {
                        s.climate[k] = o.climate[k].map(function (v, i) { v = parseFloat(v); return isFinite(v) ? v : s.climate[k][i]; });
                    }
                });
                if (Array.isArray(o.fields) && o.fields.length) s.fields = o.fields.map(cleanField);
                if (Array.isArray(o.buildings)) s.buildings = o.buildings.map(cleanBld);
            }
        } catch (e) { /* storage unavailable or corrupt: use defaults */ }
        return s;
    }
    function saveState() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* ignore */ } }

    var state = loadState();
    var lastRes = null;

    // ---------- form specs ----------
    var SITE_SPEC = [
        { k: 'latitude', en: 'Latitude (°)', el: 'Γεωγραφικό πλάτος (°)', step: 0.01, min: -66, max: 66, hEn: 'North positive, south negative (valid −66…66).', hEl: 'Βορράς θετικό, νότος αρνητικό (ισχύει −66…66).' },
        { k: 'panelHeight', en: 'Panel height above ground (m)', el: 'Ύψος πάνελ από το έδαφος (m)', step: 0.1, min: 0, hEn: 'Roof height + mounting. Buildings lower than this do not shade the panels.', hEl: 'Ύψος στέγης + στήριξη. Κτίρια χαμηλότερα δεν σκιάζουν τα πάνελ.' },
        { k: 'baseSkyline', en: 'General skyline elevation (°)', el: 'Γενικό ύψος ορίζοντα (°)', step: 0.5, min: 0, max: 30, hEn: 'Trees, distant buildings, hills in all directions.', hEl: 'Δέντρα, μακρινά κτίρια, λόφοι προς όλες τις κατευθύνσεις.' },
        { k: 'albedo', en: 'Ground reflectance (albedo)', el: 'Ανακλαστικότητα εδάφους (albedo)', step: 0.01, min: 0, max: 1, hEn: '0.2 typical, 0.6+ for snow.', hEl: '0.2 τυπικά, 0.6+ για χιόνι.' },
        { k: 'calibration', en: 'Calibration factor', el: 'Συντελεστής βαθμονόμησης', step: 0.01, min: 0.1, max: 3, hEn: '1.00 = pure model. After measuring, set it to real yield ÷ modelled yield.', hEl: '1.00 = καθαρό μοντέλο. Μετά από μετρήσεις βάλτε πραγματική ÷ υπολογισμένη παραγωγή.' }
    ];
    var LOSS_SPEC = [
        { k: 'wiring', en: 'Wiring + mismatch (%)', el: 'Καλωδίωση + ασυμφωνία (%)', step: 0.1, min: 0, max: 30 },
        { k: 'converter', en: 'Charger / inverter efficiency (%)', el: 'Απόδοση φορτιστή / inverter (%)', step: 0.1, min: 50, max: 100 },
        { k: 'ageing', en: 'Module ageing (%)', el: 'Γήρανση πάνελ (%)', step: 0.5, min: 0, max: 50 },
        { k: 'tempCoeff', en: 'Temperature coefficient (%/°C)', el: 'Θερμοκρασιακός συντελεστής (%/°C)', step: 0.01, min: -1, max: 0 },
        { k: 'u0', en: 'Heat loss constant U0 (W/m²K)', el: 'Σταθερά θερμικών απωλειών U0 (W/m²K)', step: 0.5, min: 5, max: 60, hEn: 'About 20 for panels close to an insulated roof, 29 for open racks.', hEl: 'Περίπου 20 για πάνελ κοντά σε μονωμένη στέγη, 29 για ανοιχτή βάση.' },
        { k: 'u1', en: 'Wind term U1 (W/m²K per m/s)', el: 'Όρος ανέμου U1 (W/m²K ανά m/s)', step: 0.5, min: 0, max: 20 },
        { k: 'wind', en: 'Average wind (m/s)', el: 'Μέσος άνεμος (m/s)', step: 0.5, min: 0, max: 20 },
        { k: 'iamB0', en: 'Incidence-angle constant b0', el: 'Σταθερά γωνίας πρόσπτωσης b0', step: 0.01, min: 0, max: 0.3 },
        { k: 'diffuseIam', en: 'Diffuse-light angle factor', el: 'Συντελεστής γωνίας διάχυτου φωτός', step: 0.01, min: 0.5, max: 1 },
        { k: 'lowLight', en: 'Extra loss in weak light (%)', el: 'Επιπλέον απώλεια σε χαμηλό φως (%)', step: 0.5, min: 0, max: 30 }
    ];

    function attr(sp) { return (sp.step !== undefined ? ' step="' + sp.step + '"' : '') + (sp.min !== undefined ? ' min="' + sp.min + '"' : '') + (sp.max !== undefined ? ' max="' + sp.max + '"' : ''); }
    function val(v) { return isFinite(v) ? v : ''; }

    // ---------- render: inputs ----------
    function renderGrid(id, sec, spec, obj) {
        var h = '';
        spec.forEach(function (sp) {
            h += '<div class="calc-field"><label>' + L(sp.en, sp.el) + '</label>' +
                '<input type="number" data-sec="' + sec + '" data-k="' + sp.k + '" value="' + val(obj[sp.k]) + '"' + attr(sp) + '>' +
                (sp.hEn ? '<small class="hint">' + L(sp.hEn, sp.hEl) + '</small>' : '') + '</div>';
        });
        setHtml(id, h);
    }

    function tiltEq(f) {
        var t = Math.max(0, pn(f.tilt, 0));
        return f.tiltUnit === 'percent' ? '≈ ' + fmt(Math.atan(t / 100) * 180 / Math.PI, 1) + '°' : '≈ ' + fmt(Math.tan(Math.min(t, 89.9) * Math.PI / 180) * 100, 1) + ' %';
    }

    function renderFields() {
        var h = '<div class="tbl-scroll"><table class="calc-table"><thead><tr>' +
            '<th>' + L('Name', 'Όνομα') + '</th><th>' + L('Power (Wp)', 'Ισχύς (Wp)') + '</th><th>' + L('Direction (°)', 'Κατεύθυνση (°)') + '</th>' +
            '<th>' + L('Tilt', 'Κλίση') + '</th><th></th><th></th><th></th></tr></thead><tbody>';
        state.fields.forEach(function (f, i) {
            h += '<tr>' +
                '<td><input type="text" class="w-name" data-sec="field" data-i="' + i + '" data-k="name" value="' + esc(f.name) + '"></td>' +
                '<td><input type="number" data-sec="field" data-i="' + i + '" data-k="wp" value="' + val(f.wp) + '" step="5" min="0"></td>' +
                '<td class="nowrap"><input type="number" data-sec="field" data-i="' + i + '" data-k="azimuth" value="' + val(f.azimuth) + '" step="1" min="0" max="360" style="width:80px"> <span class="compass" id="cf' + i + '">' + M.compassLabel(f.azimuth) + '</span></td>' +
                '<td><input type="number" data-sec="field" data-i="' + i + '" data-k="tilt" value="' + val(f.tilt) + '" step="0.5" min="0" style="width:80px"></td>' +
                '<td><select data-sec="field" data-i="' + i + '" data-k="tiltUnit"><option value="percent"' + (f.tiltUnit === 'percent' ? ' selected' : '') + '>%</option><option value="deg"' + (f.tiltUnit === 'deg' ? ' selected' : '') + '>°</option></select></td>' +
                '<td class="info-cell" id="te' + i + '">' + tiltEq(f) + '</td>' +
                '<td><button type="button" class="icon-btn" data-act="rm-field" data-i="' + i + '" title="Remove">✕</button></td></tr>';
        });
        h += '</tbody></table></div><div class="hint" id="fieldsTotal"></div>';
        setHtml('fieldsWrap', h);
        updateFieldsTotal();
    }
    function updateFieldsTotal() {
        var t = state.fields.reduce(function (a, f) { return a + Math.max(0, pn(f.wp, 0)); }, 0);
        var el = $('fieldsTotal');
        if (el) { el.innerHTML = L('Total installed power: ', 'Συνολική εγκατεστημένη ισχύς: ') + '<b>' + fmt(t) + ' Wp</b> (' + fmt(t / 1000, 2) + ' kWp)'; applyLang(el); }
    }

    function renderBuildings() {
        var h = '<div class="tbl-scroll"><table class="calc-table"><thead><tr>' +
            '<th>' + L('Name', 'Όνομα') + '</th><th>' + L('Direction (°)', 'Κατεύθυνση (°)') + '</th><th>' + L('Height (m)', 'Ύψος (m)') + '</th>' +
            '<th>' + L('Distance (m)', 'Απόσταση (m)') + '</th><th>' + L('Span (°)', 'Άνοιγμα (°)') + '</th><th>' + L('Width (m)', 'Πλάτος (m)') + '</th>' +
            '<th>' + L('Seen at', 'Φαίνεται σε') + '</th><th>' + L('Covers', 'Καλύπτει') + '</th><th></th></tr></thead><tbody>';
        state.buildings.forEach(function (b, i) {
            h += '<tr>' +
                '<td><input type="text" class="w-name" data-sec="bld" data-i="' + i + '" data-k="name" value="' + esc(b.name) + '"></td>' +
                '<td class="nowrap"><input type="number" data-sec="bld" data-i="' + i + '" data-k="azimuth" value="' + val(b.azimuth) + '" step="1" min="0" max="360" style="width:80px"> <span class="compass" id="cb' + i + '">' + M.compassLabel(b.azimuth) + '</span></td>' +
                '<td><input type="number" data-sec="bld" data-i="' + i + '" data-k="height" value="' + val(b.height) + '" step="0.5" min="0" style="width:80px"></td>' +
                '<td><input type="number" data-sec="bld" data-i="' + i + '" data-k="distance" value="' + val(b.distance) + '" step="0.5" min="0" style="width:80px"></td>' +
                '<td><input type="number" data-sec="bld" data-i="' + i + '" data-k="span" value="' + val(b.span) + '" step="5" min="1" max="360" style="width:80px"></td>' +
                '<td><input type="number" data-sec="bld" data-i="' + i + '" data-k="width" value="' + val(b.width) + '" step="1" min="0" style="width:80px"></td>' +
                '<td class="info-cell" id="be' + i + '">–</td><td class="info-cell" id="bs' + i + '">–</td>' +
                '<td><button type="button" class="icon-btn" data-act="rm-bld" data-i="' + i + '" title="Remove">✕</button></td></tr>';
        });
        h += '</tbody></table></div>';
        setHtml('bldWrap', h);
    }

    function updateClimTotal() {
        var el = $('climTotal');
        if (!el) return;
        var t = 0; for (var m = 0; m < 12; m++) t += pn(state.climate.ghi[m], 0) * M.MONTH_DAYS[m];
        el.innerHTML = L('Yearly horizontal irradiation: ', 'Ετήσια οριζόντια ακτινοβολία: ') + '<b>' + fmt(t) + ' kWh/m²</b>';
        applyLang(el);
    }
    function renderClimate() {
        var h = '<div class="tbl-scroll"><table class="calc-table"><thead><tr><th>#</th><th>' + L('Month', 'Μήνας') + '</th>' +
            '<th>' + L('GHI (kWh/m²/day)', 'GHI (kWh/m²/ημέρα)') + '</th><th>' + L('Min °C', 'Ελάχ. °C') + '</th><th>' + L('Max °C', 'Μέγ. °C') + '</th><th>' + L('Soiling %', 'Ρύπανση %') + '</th></tr></thead><tbody>';
        for (var m = 0; m < 12; m++) {
            h += '<tr><td>' + (m + 1) + '</td><td>' + L(MON_EN[m], MON_EL[m]) + '</td>';
            [['ghi', 0.01, 0], ['tmin', 0.1, -40], ['tmax', 0.1, -40], ['soiling', 0.5, 0]].forEach(function (c) {
                h += '<td><input type="number" data-sec="clim" data-i="' + m + '" data-k="' + c[0] + '" value="' + val(state.climate[c[0]][m]) + '" step="' + c[1] + '" min="' + c[2] + '" style="width:90px"></td>';
            });
            h += '</tr>';
        }
        h += '</tbody></table></div><div class="hint" id="climTotal"></div>';
        setHtml('climWrap', h);
        updateClimTotal();
    }

    function renderAllInputs() {
        renderGrid('siteGrid', 'site', SITE_SPEC, state.site);
        renderFields();
        renderBuildings();
        renderClimate();
        renderGrid('lossGrid', 'loss', LOSS_SPEC, state.losses);
    }

    // ---------- validation ----------
    function validate() {
        var m = [];
        var lat = pn(state.site.latitude, NaN);
        if (!isFinite(lat) || Math.abs(lat) > 66) m.push(['Latitude must be between −66° and 66°.', 'Το γεωγραφικό πλάτος πρέπει να είναι μεταξύ −66° και 66°.']);
        if (!state.fields.length) m.push(['Add at least one PV field.', 'Προσθέστε τουλάχιστον ένα πεδίο Φ/Β.']);
        state.fields.forEach(function (f) {
            if (!(pn(f.wp, 0) > 0)) m.push(['PV field "' + f.name + '" has no power (Wp).', 'Το πεδίο "' + f.name + '" δεν έχει ισχύ (Wp).']);
            if (f.tiltUnit === 'deg' && pn(f.tilt, 0) > 90) m.push(['Tilt of "' + f.name + '" is above 90°.', 'Η κλίση του "' + f.name + '" είναι πάνω από 90°.']);
        });
        state.buildings.forEach(function (b) {
            if (!(pn(b.distance, 0) > 0)) m.push(['Building "' + b.name + '" needs a distance above 0 m.', 'Το κτίριο "' + b.name + '" χρειάζεται απόσταση μεγαλύτερη από 0 m.']);
        });
        if (state.climate.ghi.every(function (v) { return !(pn(v, 0) > 0); })) m.push(['All monthly irradiation values are zero.', 'Όλες οι μηνιαίες τιμές ακτινοβολίας είναι μηδέν.']);
        return m;
    }
    function showMessages(list) {
        setHtml('calcMsg', list.map(function (x) { return '<div>⚠ ' + L(esc(x[0]), esc(x[1])) + '</div>'; }).join(''));
    }

    // ---------- results ----------
    function niceCeil(v) {
        if (!(v > 0)) return 1;
        var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), f = v / p;
        return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    }

    function barChartSvg(res) {
        var W = 720, H = 300, ml = 56, mr = 10, mt = 14, mb = 30, pw = W - ml - mr, ph = H - mt - mb;
        var top = niceCeil(Math.max.apply(null, res.months.map(function (m) { return m.kwh; })));
        var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Monthly production">';
        for (var t = 0; t <= 4; t++) {
            var y = mt + ph - ph * t / 4;
            s += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" stroke-opacity="0.15"/>' +
                '<text class="svg-txt" x="' + (ml - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + fmt(top * t / 4, top < 4 ? 1 : 0) + '</text>';
        }
        var slot = pw / 12, bw = slot * 0.62;
        res.months.forEach(function (m, i) {
            var x = ml + slot * i + (slot - bw) / 2, yb = mt + ph;
            res.fields.forEach(function (f, k) {
                var v = f.months[i].kwh, hh = ph * v / top;
                yb -= hh;
                s += '<rect x="' + x.toFixed(1) + '" y="' + yb.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0, hh).toFixed(1) + '" fill="' + COLORS[k % COLORS.length] + '" rx="2"><title>' + esc(f.name) + ' · ' + (i + 1) + ': ' + fmt(v, 0) + ' kWh</title></rect>';
            });
            s += '<text class="svg-txt" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + (i + 1) + '</text>';
        });
        return s + '<text class="svg-txt" x="' + (ml - 8) + '" y="10" text-anchor="end">kWh</text></svg>';
    }

    function skySvg(res) {
        var W = 720, H = 300, ml = 40, mr = 10, mt = 10, mb = 28, pw = W - ml - mr, ph = H - mt - mb;
        var X = function (az) { return ml + az / 360 * pw; };
        var Y = function (el) { return mt + ph - el / 90 * ph; };
        var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Horizon and sun paths">';
        [0, 30, 60, 90].forEach(function (e) {
            s += '<line x1="' + ml + '" x2="' + (W - mr) + '" y1="' + Y(e) + '" y2="' + Y(e) + '" stroke="currentColor" stroke-opacity="0.15"/><text class="svg-txt" x="' + (ml - 6) + '" y="' + (Y(e) + 4) + '" text-anchor="end">' + e + '°</text>';
        });
        [['N', 0], ['E', 90], ['S', 180], ['W', 270], ['N', 360]].forEach(function (a) {
            s += '<line x1="' + X(a[1]) + '" x2="' + X(a[1]) + '" y1="' + mt + '" y2="' + (mt + ph) + '" stroke="currentColor" stroke-opacity="0.15"/><text class="svg-txt" x="' + X(a[1]) + '" y="' + (H - 8) + '" text-anchor="middle">' + a[0] + '</text>';
        });
        // horizon from buildings
        var p = res.horizon.profile, d = 'M' + X(0) + ',' + Y(0);
        for (var a = 0; a <= 360; a++) d += ' L' + X(a).toFixed(1) + ',' + Y(p[a % 360]).toFixed(1);
        d += ' L' + X(360) + ',' + Y(0) + ' Z';
        s += '<path d="' + d + '" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-opacity="0.6"/>';
        // sun paths
        [[355, '#38bdf8'], [80, '#fbbf24'], [172, '#f97316']].forEach(function (sp) {
            var pts = M.sunPath(res.model.site.latitude, sp[0], 0.2), seg = '', prev = null;
            pts.forEach(function (q) {
                if (q.el <= 0) { prev = null; return; }
                if (prev === null || Math.abs(q.az - prev) > 180) seg += ' M'; else seg += ' L';
                seg += X(q.az).toFixed(1) + ',' + Y(q.el).toFixed(1); prev = q.az;
            });
            s += '<path d="' + seg + '" fill="none" stroke="' + sp[1] + '" stroke-width="2.2"/>';
        });
        // PV field directions
        res.fields.forEach(function (f, k) {
            var x = X(((f.azimuth % 360) + 360) % 360);
            s += '<line x1="' + x + '" x2="' + x + '" y1="' + mt + '" y2="' + (mt + ph) + '" stroke="' + COLORS[k % COLORS.length] + '" stroke-width="2" stroke-dasharray="5 4"/>';
        });
        return s + '</svg>';
    }

    function snippetText(res) {
        var lines = ['const PV_ARRAYS = ['];
        res.fields.forEach(function (f, i) {
            var az = ((f.azimuth % 360) + 360) % 360;
            var pk = az < 150 ? ['morning', 'πρωί'] : (az > 210 && az < 360 ? ['afternoon', 'απόγευμα'] : ['midday', 'μεσημέρι']);
            lines.push("    { name: '" + jsq(f.name) + "', el: '" + jsq(f.name) + "', peakEn: '" + pk[0] + "', peakEl: '" + pk[1] + "', kwp: " + f.kwp.toFixed(3) +
                ', f: [' + f.months.map(function (m) { return m.factor.toFixed(2); }).join(', ') + '] }' + (i < res.fields.length - 1 ? ',' : ''));
        });
        lines.push('];');
        return lines.join('\n');
    }

    function csvText(res) {
        var rows = [['Month', 'Days', 'GHI kWh/m2/day'].concat(res.fields.map(function (f) { return f.name + ' kWh'; }), ['Total kWh', 'kWh/day'])];
        res.months.forEach(function (m, i) {
            rows.push([m.month, m.days, m.ghi].concat(res.fields.map(function (f) { return f.months[i].kwh.toFixed(1); }), [m.kwh.toFixed(1), m.kwhPerDay.toFixed(2)]));
        });
        rows.push(['Year', 365, ''].concat(res.fields.map(function (f) { return f.yearKwh.toFixed(0); }), [res.yearKwh.toFixed(0), (res.yearKwh / 365).toFixed(2)]));
        return rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n');
    }

    function renderResults(res) {
        lastRes = res;
        var nF = res.fields.length;
        if (!nF) { setHtml('results', '<p class="hint">' + L('Add a PV field to see results.', 'Προσθέστε ένα πεδίο Φ/Β για να δείτε αποτελέσματα.') + '</p>'); return; }

        var lostW = res.fields.reduce(function (a, f) { return a + f.yearKwh * (1 - f.shading); }, 0);
        var shadeLoss = res.yearKwh > 0 ? lostW / res.yearKwh : 0;

        var h = '<div class="rcards">' +
            card(L('Yearly production', 'Ετήσια παραγωγή'), fmt(res.yearKwh) + ' kWh', fmt(res.yearKwh / 365, 1) + ' kWh ' + '/ ' + '24h', true) +
            card(L('Specific yield', 'Ειδική απόδοση'), fmt(res.specificYield) + ' kWh/kWp', fmt(res.kwp, 2) + ' kWp') +
            card(L('Light lost to buildings', 'Φως που χάνεται λόγω κτιρίων'), fmt(shadeLoss * 100) + ' %', '') +
            card(L('Open sky visible', 'Ορατός ουρανός'), fmt(res.horizon.skyView * 100) + ' %', '') + '</div>';

        // per-field cards
        h += '<div class="rcards">';
        res.fields.forEach(function (f, k) {
            h += '<div class="rcard" style="border-left-color:' + COLORS[k % COLORS.length] + '"><div class="lbl">' + esc(f.name) + ' · ' + fmt(f.wp) + ' Wp · ' + M.compassLabel(f.azimuth) + ' ' + fmt(f.tiltDeg, 1) + '°</div>' +
                '<div class="val">' + fmt(f.yearKwh) + ' kWh</div>' +
                '<div class="sub">' + (res.yearKwh > 0 ? fmt(f.yearKwh / res.yearKwh * 100) : '0') + ' % · ' + fmt(f.specificYield) + ' kWh/kWp<br>' +
                L('Shading loss ', 'Απώλεια σκίασης ') + fmt((1 - f.shading) * 100) + ' % · PR ' + fmt(f.pr, 2) + '</div></div>';
        });
        h += '</div>';

        // monthly table
        h += '<h3 class="res-h">' + L('Monthly production (kWh)', 'Μηνιαία παραγωγή (kWh)') + '</h3>' +
            '<div class="tbl-scroll"><table class="calc-table res-table"><thead><tr><th>#</th><th>' + L('Month', 'Μήνας') + '</th><th class="num">' + L('Days', 'Ημέρες') + '</th><th class="num">GHI</th>';
        res.fields.forEach(function (f) { h += '<th class="num">' + esc(f.name) + '</th>'; });
        h += '<th class="num">' + L('Total', 'Σύνολο') + '</th><th class="num">kWh/' + L('day', 'ημ.') + '</th></tr></thead><tbody>';
        res.months.forEach(function (m, i) {
            h += '<tr><td>' + m.month + '</td><td>' + L(MON_EN[i], MON_EL[i]) + '</td><td class="num">' + m.days + '</td><td class="num">' + fmt(m.ghi, 2) + '</td>';
            res.fields.forEach(function (f) { h += '<td class="num">' + fmt(f.months[i].kwh) + '</td>'; });
            h += '<td class="num total">' + fmt(m.kwh) + '</td><td class="num">' + fmt(m.kwhPerDay, 1) + '</td></tr>';
        });
        h += '</tbody><tfoot><tr><td></td><td>' + L('Year', 'Έτος') + '</td><td class="num">365</td><td class="num"></td>';
        res.fields.forEach(function (f) { h += '<td class="num">' + fmt(f.yearKwh) + '</td>'; });
        h += '<td class="num total">' + fmt(res.yearKwh) + '</td><td class="num">' + fmt(res.yearKwh / 365, 1) + '</td></tr></tfoot></table></div>' +
            '<div class="hint">' + L('GHI = horizontal irradiation in kWh/m² per day (your input). Production values are in kWh per month.', 'GHI = οριζόντια ακτινοβολία σε kWh/m² ανά ημέρα (δική σας τιμή). Οι τιμές παραγωγής είναι σε kWh ανά μήνα.') + '</div>';

        // chart
        h += '<h3 class="res-h">' + L('Production by month', 'Παραγωγή ανά μήνα') + '</h3><div class="legend">' +
            res.fields.map(function (f, k) { return '<span><i style="background:' + COLORS[k % COLORS.length] + '"></i>' + esc(f.name) + '</span>'; }).join('') + '</div>' +
            '<div class="svg-wrap">' + barChartSvg(res) + '</div>';

        // detail per field
        h += '<h3 class="res-h">' + L('Details per field', 'Αναλυτικά ανά πεδίο') + '</h3>';
        res.fields.forEach(function (f, k) {
            h += '<details class="calc-details" style="margin-bottom:10px"><summary><i style="display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:8px;background:' + COLORS[k % COLORS.length] + '"></i>' + esc(f.name) + '</summary>' +
                '<div class="tbl-scroll"><table class="calc-table res-table"><thead><tr><th>#</th><th class="num">' + L('Tilt/direction gain', 'Κέρδος κλίσης/κατεύθυνσης') + '</th><th class="num">' + L('Light surviving buildings', 'Φως που περνά από τα κτίρια') + '</th>' +
                '<th class="num">PR</th><th class="num">kWh/kWp/' + L('day', 'ημ.') + '</th><th class="num">' + L('Forecast factor', 'Συντελεστής πρόβλεψης') + '</th><th class="num">kWh</th></tr></thead><tbody>';
            f.months.forEach(function (m) {
                h += '<tr><td>' + m.month + '</td><td class="num">' + fmt(m.orientation * 100) + ' %</td><td class="num">' + fmt(m.shading * 100) + ' %</td><td class="num">' + fmt(m.pr, 2) +
                    '</td><td class="num">' + fmt(m.kwhPerKwpDay, 2) + '</td><td class="num">' + fmt(m.factor, 2) + '</td><td class="num">' + fmt(m.kwh) + '</td></tr>';
            });
            h += '</tbody><tfoot><tr><td>' + L('Year', 'Έτος') + '</td><td class="num">' + fmt(f.orientation * 100) + ' %</td><td class="num">' + fmt(f.shading * 100) + ' %</td><td class="num">' + fmt(f.pr, 2) +
                '</td><td class="num"></td><td class="num">' + fmt(f.factor, 2) + '</td><td class="num">' + fmt(f.yearKwh) + '</td></tr></tfoot></table></div></details>';
        });
        h += '<div class="hint">' + L(
            '<b>Tilt/direction gain</b>: light on the tilted panel (no buildings) compared with a flat surface. <b>Light surviving buildings</b>: the share of that light the buildings do not block. <b>PR</b>: performance ratio after shading (heat, dirt, wiring, converter, ageing). <b>Forecast factor</b>: kWh per kWp for each kWh/m² of horizontal irradiation, the value used by the weather forecast on the home page.',
            '<b>Κέρδος κλίσης/κατεύθυνσης</b>: φως στο κεκλιμένο πάνελ (χωρίς κτίρια) σε σχέση με οριζόντια επιφάνεια. <b>Φως που περνά από τα κτίρια</b>: το ποσοστό αυτού του φωτός που δεν μπλοκάρουν τα κτίρια. <b>PR</b>: λόγος απόδοσης μετά τη σκίαση (θερμότητα, σκόνη, καλωδίωση, μετατροπέας, γήρανση). <b>Συντελεστής πρόβλεψης</b>: kWh ανά kWp για κάθε kWh/m² οριζόντιας ακτινοβολίας, η τιμή που χρησιμοποιεί η πρόγνωση καιρού στην αρχική σελίδα.') + '</div>';

        // sky diagram
        h += '<h3 class="res-h">' + L('Horizon and sun paths', 'Ορίζοντας και τροχιές του ήλιου') + '</h3><div class="legend">' +
            '<span><i style="background:rgba(128,128,128,.5)"></i>' + L('Buildings (horizon)', 'Κτίρια (ορίζοντας)') + '</span>' +
            '<span><i style="background:#f97316"></i>' + L('Sun 21 Jun', 'Ήλιος 21 Ιουν') + '</span>' +
            '<span><i style="background:#fbbf24"></i>' + L('Sun 21 Mar/Sep', 'Ήλιος 21 Μαρ/Σεπ') + '</span>' +
            '<span><i style="background:#38bdf8"></i>' + L('Sun 21 Dec', 'Ήλιος 21 Δεκ') + '</span>' +
            res.fields.map(function (f, k) { return '<span><i style="background:' + COLORS[k % COLORS.length] + '"></i>' + esc(f.name) + ' ' + L('direction', 'κατεύθυνση') + '</span>'; }).join('') + '</div>' +
            '<div class="svg-wrap">' + skySvg(res) + '</div>' +
            '<div class="hint">' + L('Where a sun path runs below the grey area, the direct light is blocked by the buildings at that time of year.', 'Όπου η τροχιά του ήλιου περνά κάτω από τη γκρι περιοχή, το άμεσο φως μπλοκάρεται από τα κτίρια εκείνη την εποχή.') + '</div>';

        // export
        h += '<h3 class="res-h">' + L('Use the results', 'Χρήση των αποτελεσμάτων') + '</h3>' +
            '<div class="action-bar" style="margin-bottom:12px"><button type="button" class="btn secondary small" data-act="csv">' + L('Download CSV', 'Λήψη CSV') + '</button></div>' +
            '<div class="hint" style="margin-bottom:6px">' + L('To use these factors in the solar forecast on the home page, replace the <b>PV_ARRAYS</b> block in <b>index.html</b> with this text:', 'Για να χρησιμοποιήσει η πρόγνωση ηλιακής παραγωγής της αρχικής σελίδας αυτούς τους συντελεστές, αντικαταστήστε το μπλοκ <b>PV_ARRAYS</b> στο <b>index.html</b> με αυτό το κείμενο:') + '</div>' +
            '<textarea class="snippet" id="snippet" readonly spellcheck="false"></textarea>' +
            '<div class="action-bar" style="margin-top:8px"><button type="button" class="btn secondary small" data-act="copy">' + L('Copy', 'Αντιγραφή') + '</button><span class="hint" id="copyNote" style="margin:0"></span></div>';

        setHtml('results', h);
        var ta = $('snippet'); if (ta) ta.value = snippetText(res);
    }
    function card(lbl, v, sub, big) {
        return '<div class="rcard' + (big ? ' big' : '') + '"><div class="lbl">' + lbl + '</div><div class="val">' + v + '</div>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '</div>';
    }

    function updateBuildingInfo(res) {
        res.horizon.buildings.forEach(function (b, i) {
            var e = $('be' + i), s = $('bs' + i);
            if (e) e.textContent = (b.elevation > 0 ? '+' : '') + fmt(b.elevation, 1) + '°';
            if (s) s.textContent = fmt(b.span, 0) + '° ' + (b.elevation <= res.model.site.baseSkyline ? '(' + (isGreek() ? 'δεν σκιάζει' : 'no shading') + ')' : '');
        });
    }

    function calculate() {
        showMessages(validate());
        var res;
        try { res = M.run(state); }
        catch (e) { console.error(e); setHtml('calcMsg', '<div>⚠ ' + L('Calculation failed. Please check the inputs.', 'Ο υπολογισμός απέτυχε. Ελέγξτε τις τιμές.') + '</div>'); return; }
        renderResults(res);
        updateBuildingInfo(res);
    }

    // ---------- events ----------
    var timer = null;
    function schedule() { clearTimeout(timer); timer = setTimeout(function () { saveState(); calculate(); }, 200); }

    function onInput(e) {
        var t = e.target, sec = t.dataset && t.dataset.sec;
        if (!sec) return;
        var k = t.dataset.k, i = parseInt(t.dataset.i, 10);
        var isText = (k === 'name' || k === 'tiltUnit');
        var v = isText ? t.value : parseFloat(t.value);
        if (sec === 'site') state.site[k] = v;
        else if (sec === 'loss') state.losses[k] = v;
        else if (sec === 'clim') { state.climate[k][i] = v; updateClimTotal(); }
        else if (sec === 'field') {
            state.fields[i][k] = v;
            if (k === 'azimuth') { var c = $('cf' + i); if (c) c.textContent = M.compassLabel(pn(v, 0)); }
            if (k === 'tilt' || k === 'tiltUnit') { var te = $('te' + i); if (te) te.textContent = tiltEq(state.fields[i]); }
            if (k === 'wp') updateFieldsTotal();
        } else if (sec === 'bld') {
            state.buildings[i][k] = v;
            if (k === 'azimuth') { var cb = $('cb' + i); if (cb) cb.textContent = M.compassLabel(pn(v, 0)); }
        }
        schedule();
    }
    root.addEventListener('input', onInput);
    root.addEventListener('change', onInput);

    root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (!b) return;
        var act = b.dataset.act, i = parseInt(b.dataset.i, 10);
        if (act === 'calc') { saveState(); calculate(); var a = $('resultsAnchor'); if (a && a.scrollIntoView) a.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        else if (act === 'reset') { state = M.copyDefaults(); renderAllInputs(); saveState(); calculate(); }
        else if (act === 'add-field') { state.fields.push({ name: 'Field ' + (state.fields.length + 1), wp: 2000, azimuth: 180, tilt: 30, tiltUnit: 'deg' }); renderFields(); schedule(); }
        else if (act === 'rm-field') { state.fields.splice(i, 1); renderFields(); schedule(); }
        else if (act === 'add-bld') { state.buildings.push({ name: 'Building ' + (state.buildings.length + 1), azimuth: 180, height: 15, distance: 20, span: 90, width: 0 }); renderBuildings(); schedule(); }
        else if (act === 'rm-bld') { state.buildings.splice(i, 1); renderBuildings(); schedule(); }
        else if (act === 'copy') {
            var ta = $('snippet'), note = $('copyNote');
            if (!ta) return;
            ta.select();
            var done = false;
            try { done = document.execCommand('copy'); } catch (err) { done = false; }
            if (!done && navigator.clipboard) { navigator.clipboard.writeText(ta.value).then(function () { if (note) note.textContent = isGreek() ? 'Αντιγράφηκε.' : 'Copied.'; }, function () { }); }
            else if (note) note.textContent = done ? (isGreek() ? 'Αντιγράφηκε.' : 'Copied.') : (isGreek() ? 'Επιλέχθηκε: πατήστε Ctrl+C.' : 'Selected: press Ctrl+C.');
        } else if (act === 'csv' && lastRes) {
            try {
                var blob = new Blob(['﻿' + csvText(lastRes)], { type: 'text/csv;charset=utf-8' });
                var url = URL.createObjectURL(blob), a2 = document.createElement('a');
                a2.href = url; a2.download = 'production_monthly.csv';
                document.body.appendChild(a2); a2.click(); document.body.removeChild(a2);
                setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            } catch (err) { console.warn('CSV download failed', err); }
        }
    });

    // dynamic text follows the language button
    var langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.addEventListener('click', function () {
        setTimeout(function () {
            ['siteGrid', 'fieldsWrap', 'bldWrap', 'climWrap', 'lossGrid', 'results', 'calcMsg'].forEach(function (id) { applyLang($(id)); });
            if (lastRes) updateBuildingInfo(lastRes);
        }, 30);
    });

    // ---------- start ----------
    renderAllInputs();
    calculate();
})();
