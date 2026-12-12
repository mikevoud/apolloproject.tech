

// 1. ΣΥΝΔΕΣΗ VRM: το token ΔΕΝ υπάρχει πια στη σελίδα. Η κλήση γίνεται μέσω του /api/vrm (Vercel Serverless).


function getCurrentLanguage() {
    // Ανίχνευση γλώσσας από το attribute του HTML ή από κλάση στο body
    const htmlLang = document.documentElement.lang || "";
    if (htmlLang.includes('en') || document.body.classList.contains('en')) return 'en';
    return 'el'; // Default στα Ελληνικά
}

// ==========================================================
// 2. ΔΙΑΧΕΙΡΙΣΗ ΔΕΔΟΜΕΝΩΝ (Με απόλυτο έλεγχο σφαλμάτων try/catch)
// ==========================================================
async function fetchVictronData() {
    const lang = getCurrentLanguage();

    // Ανίχνευση τοπικού περιβάλλοντος (file:// ή Live Server) για Mock Data
    if (window.location.protocol === 'file:' || window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
        console.log("Local Test Environment: Generating Safe Interface Previews.");
        const mockLive = {
            soc: { value: 92 }, battery_voltage: { value: 53.1 }, battery_current: { value: 18.5 },
            solar_power: { value: 2150 }, total_solar_yield: 8.2, consumption: { value: 680 },
            grid_power: { value: 0 }, temperature: 23.8
        };
        const mockStats = {
            total_consumption_7d: 154.3, total_solar_yield_7d: 122.1,
            peak_solar_power: 3150, battery_efficiency: 94.2
        };
        
        try { updateDashboard(mockLive, lang, 'demo'); } catch(e) { console.warn("Dashboard Error:", e); }
        try { processHistoricalStats(mockStats, lang); } catch(e) { console.warn("Stats Error:", e); }
        return;
    }

    // Live Feed & Stats Endpoints (Vercel Serverless Function: api/vrm.js)
    const liveUrl = "/api/vrm?type=live";
    const statsUrl = "/api/vrm?type=stats";

    try {
        const liveRes = await fetch(liveUrl);
        if (!liveRes.ok) {
            setVrmStatus('offline', lang);
            liveRes.clone().text().then(function (t) { console.warn('VRM /api/vrm?type=live → HTTP ' + liveRes.status, t.slice(0, 400)); });
        }
        if (liveRes.ok) {
            const liveData = await liveRes.json();
            
            // ΜΕΤΑΦΡΑΣΗ ΔΕΔΟΜΕΝΩΝ VICTRON LIVE FEED
            if (liveData && liveData.records) {
                const raw = liveData.records;
                
                // Φτιάχνουμε το flat αντικείμενο που περιμένει η updateDashboard σου
                const formattedRecords = {
                    soc: raw.soc || (raw.battery && raw.battery.soc) || 0,
                    battery_voltage: raw.battery_voltage || (raw.battery && raw.battery.voltage) || 0,
                    battery_current: raw.battery_current || (raw.battery && raw.battery.current) || 0,
                    solar_power: raw.solar_power || (raw.solar && raw.solar.power) || 0,
                    total_solar_yield: raw.total_solar_yield || (raw.solar && raw.solar.yield) || 0,
                    consumption: raw.consumption || (raw.consumption && raw.consumption.power) || 0,
                    grid_power: raw.grid_power || (raw.grid && raw.grid.power) || 0,
                    temperature: raw.temperature || 25, // Default τιμή αν λείπει
                    temp_left: raw.temp_left,
                    temp_right: raw.temp_right,
                    temp_multi: raw.temp_multi
                };

                updateDashboard(formattedRecords, lang);
            }
        }

        const statsRes = await fetch(statsUrl);
        if (statsRes.ok) {
            const statsData = await statsRes.json();
            if (statsData && statsData.records) {
                // Προσαρμογή ιστορικών στατιστικών
                let rawStats = statsData.records;
                if (Array.isArray(rawStats.daily)) window.vrmDaily = rawStats.daily;
                let totalCons = rawStats.consumption ? rawStats.consumption.reduce(function(a,b){ return a+(b.value||0); }, 0) : 0;
                let totalSol = rawStats.solar_yield ? rawStats.solar_yield.reduce(function(a,b){ return a+(b.value||0); }, 0) : 0;
                let peakSol = rawStats.peak_solar ? Math.max.apply(null, rawStats.peak_solar.map(function(o){ return o.value||0; })) : 0;
                
                // Αν τα δεδομένα έρχονται σε flat μορφή από εναλλακτικό endpoint
                if(!totalCons && rawStats.total_consumption_7d) totalCons = rawStats.total_consumption_7d;
                if(!totalSol && rawStats.total_solar_yield_7d) totalSol = rawStats.total_solar_yield_7d;
                if(!peakSol && rawStats.peak_solar_power) peakSol = rawStats.peak_solar_power;

                processHistoricalStats({
                    total_consumption_7d: totalCons,
                    total_solar_yield_7d: totalSol,
                    peak_solar_power: peakSol,
                    battery_efficiency: 93.5
                }, lang);
            }
        }
    } catch (error) {
        console.error('Victron API Fetch Suppressed Error:', error);
        setVrmStatus('offline', lang);
    }
}


function setVrmStatus(mode, lang) {
    const el = document.getElementById('vrm-status');
    if (!el) return;
    const en = lang === 'en';
    const txt = { live: en ? 'Connected' : 'Σε σύνδεση', demo: en ? 'Demo data' : 'Δεδομένα επίδειξης', offline: en ? 'Offline' : 'Εκτός σύνδεσης' };
    el.innerText = txt[mode];
    el.style.color = '';
    el.className = 'vrm-value status-' + mode;
}

function updateDashboard(records, lang, mode) {
    setVrmStatus(mode || 'live', lang);

    // Ασφαλής έλεγχος ύπαρξης στοιχείων (DOM Check) πριν την εγγραφή τιμής
    var elem;
    if (records.soc && (elem = document.getElementById('vrm-soc'))) { const socV = Math.round(records.soc.value !== undefined ? records.soc.value : records.soc); elem.innerText = socV + '%'; const bar = document.getElementById('vrm-soc-bar'); if (bar) { bar.style.width = Math.min(100, Math.max(0, socV)) + '%'; bar.style.backgroundColor = socV < 20 ? '#ef4444' : (socV < 50 ? '#f97316' : '#10b981'); } }
    if (records.battery_voltage && records.battery_current && (elem = document.getElementById('vrm-batt-voltage'))) {
        var v = records.battery_voltage.value !== undefined ? records.battery_voltage.value : records.battery_voltage;
        var c = records.battery_current.value !== undefined ? records.battery_current.value : records.battery_current;
        elem.innerText = Number(v).toFixed(1) + " V | " + Number(c).toFixed(1) + " A";
    }
    if (records.solar_power && (elem = document.getElementById('vrm-solar'))) elem.innerText = Math.round(records.solar_power.value !== undefined ? records.solar_power.value : records.solar_power) + ' W';
    if (document.getElementById('vrm-solar-yield')) document.getElementById('vrm-solar-yield').innerText = lang === 'en' ? (records.total_solar_yield || 0) + " kWh today" : (records.total_solar_yield || 0) + " kWh σήμερα";
    if (records.consumption && (elem = document.getElementById('vrm-consumption'))) elem.innerText = Math.round(records.consumption.value !== undefined ? records.consumption.value : records.consumption) + ' W';
    if ((records.grid_power !== undefined || records.grid) && (elem = document.getElementById('vrm-grid'))) {
        var gp = records.grid_power !== undefined ? records.grid_power : (records.grid.value || 0);
        if (gp && typeof gp === 'object') gp = gp.value;
        elem.innerText = (isFinite(gp) ? Math.round(gp) : 0) + ' W';
    }
    if (records.temperature && (elem = document.getElementById('vrm-temp'))) elem.innerText = Number(records.temperature).toFixed(1) + " °C";

    // Θερμοκρασίες: Left 150/45, Right 150/45, Multiplus 6k5
    let maxT = null;
    [['temp_left', 'vrm-t-left', 41.2], ['temp_right', 'vrm-t-right', 39.8], ['temp_multi', 'vrm-t-multi', 47.5]].forEach(function (d) {
        let v = records[d[0]];
        if ((v === undefined || v === null) && mode === 'demo') v = d[2];
        const el = document.getElementById(d[1]);
        if (!el) return;
        if (v === undefined || v === null || isNaN(Number(v))) { el.innerText = 'n/a'; el.style.color = ''; return; }
        v = Number(v);
        el.innerText = v.toFixed(1) + ' °C';
        el.style.color = v >= 75 ? '#ef4444' : (v >= 60 ? '#f97316' : '');
        maxT = maxT === null ? v : Math.max(maxT, v);
    });
    const tStatus = document.getElementById('vrm-temp-status');
    if (tStatus) {
        const en = lang === 'en';
        if (maxT === null) tStatus.innerText = en ? 'No temperature data' : 'Χωρίς δεδομένα θερμοκρασίας';
        else if (maxT >= 75) tStatus.innerText = en ? 'High – check ventilation' : 'Υψηλή – ελέγξτε τον αερισμό';
        else if (maxT >= 60) tStatus.innerText = en ? 'Warm' : 'Ζεστή';
        else tStatus.innerText = en ? 'Normal' : 'Φυσιολογική';
    }
    
    const now = new Date();
    const timeStr = now.toLocaleTimeString(lang === 'en' ? 'en-US' : 'el-GR', { hour: '2-digit', minute: '2-digit' });
    if (document.getElementById('vrm-last-updated')) document.getElementById('vrm-last-updated').innerText = lang === 'en' ? "Updated: " + timeStr : "Ενημερώθηκε: " + timeStr;
}

function processHistoricalStats(stats, lang) {
    const pct = stats.total_consumption_7d > 0 ? Math.round((stats.total_solar_yield_7d / stats.total_consumption_7d) * 100) : 0;
    
    if (document.getElementById('vrm-7d-cons')) document.getElementById('vrm-7d-cons').innerText = stats.total_consumption_7d.toFixed(1) + " kWh";
    if (document.getElementById('vrm-7d-solar-pct')) document.getElementById('vrm-7d-solar-pct').innerText = (pct > 100 ? 100 : pct) + "%";
    if (document.getElementById('vrm-7d-solar-kwh')) document.getElementById('vrm-7d-solar-kwh').innerText = stats.total_solar_yield_7d.toFixed(1) + " kWh";
    if (document.getElementById('vrm-peak-solar')) document.getElementById('vrm-peak-solar').innerText = stats.peak_solar_power + " W";
    if (document.getElementById('vrm-battery-eff')) document.getElementById('vrm-battery-eff').innerText = stats.battery_efficiency + "%";

    // Κλήση γραφημάτων μόνο αν οι συναρτήσεις είναι διαθέσιμες
    if (typeof renderEnergyChart === 'function') renderEnergyChart(lang);
    if (typeof renderStagesChart === 'function') renderStagesChart(lang);
}

// ==========================================================
// 3. ΑΣΦΑΛΗΣ ΕΝΣΩΜΑΤΩΣΗ ΣΤΑ ΚΟΥΜΠΙΑ TOOGLE ΤΟΥ SITE
// ==========================================================
function syncDashboardInteractivity() {
    // Αλλαγή γλώσσας: ξαναφορτώνουμε δεδομένα και γραφήματα στη νέα γλώσσα
    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.addEventListener('click', function () {
        setTimeout(function () {
            fetchVictronData();
            renderEnergyChart(getCurrentLanguage());
            renderStagesChart(getCurrentLanguage());
        }, 150);
    });

    // Αλλαγή θέματος: ξανασχεδιάζουμε μόνο τα γραφήματα
    const themeBox = document.getElementById('theme-toggle');
    if (themeBox) themeBox.addEventListener('change', function () {
        setTimeout(function () {
            renderEnergyChart(getCurrentLanguage());
            renderStagesChart(getCurrentLanguage());
        }, 50);
    });
}

// Εκτέλεση κατά τη φόρτωση
fetchVictronData();
syncDashboardInteractivity();

// Αυτόματη ανανέωση ζωντανών τιμών κάθε 60'' (όχι τοπικά, όχι ξανασχεδίαση γραφημάτων)
if (!(window.location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(window.location.hostname))) {
    setInterval(async function () {
        try {
            const r = await fetch('/api/vrm?type=live');
            if (!r.ok) { setVrmStatus('offline', getCurrentLanguage()); return; }
            const j = await r.json();
            if (j && j.records) updateDashboard(j.records, getCurrentLanguage());
        } catch (e) { setVrmStatus('offline', getCurrentLanguage()); }
    }, 60000);
}
// Τα γραφήματα σχεδιάζονται πάντα, ανεξάρτητα από την απόκριση του API
renderEnergyChart(getCurrentLanguage());
renderStagesChart(getCurrentLanguage());
// ==========================================
// ΜΗΧΑΝΕΣ ΓΡΑΦΗΜΑΤΩΝ (APEXCHARTS) - ΚΟΜΜΑΤΙ 2
// ==========================================
function vrmIsLocal() {
    return window.location.protocol === 'file:' || ['localhost', '127.0.0.1'].indexOf(window.location.hostname) !== -1;
}

function renderEnergyChart(lang) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const en = lang === 'en';
    let cats = [], solar = [], battery = [], grid = [];

    if (Array.isArray(window.vrmDaily) && window.vrmDaily.length) {
        // ΠΡΑΓΜΑΤΙΚΑ δεδομένα από το VRM (kWh ανά ημέρα και ανά πηγή)
        window.vrmDaily.forEach(function (d) {
            cats.push(new Date(d.ts).toLocaleDateString(en ? 'en-GB' : 'el-GR', { weekday: 'short', day: 'numeric' }));
            solar.push(Number(d.solar) || 0);
            battery.push(Number(d.battery) || 0);
            grid.push(Number(d.grid) || 0);
        });
    } else if (vrmIsLocal()) {
        // Δεδομένα επίδειξης (μόνο τοπικά)
        cats = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        solar = [12.4, 15.1, 14.8, 16.2, 11.9, 13.5, 14.2];
        battery = [4.2, 3.8, 4.5, 3.1, 5.0, 4.4, 3.9];
        grid = [3.1, 2.4, 4.1, 1.2, 5.3, 2.1, 1.8];
    }

    const options = {
        series: [
            { name: en ? 'Solar (direct)' : 'ΦΒ (άμεσα)', data: solar },
            { name: en ? 'Battery' : 'Μπαταρία', data: battery },
            { name: en ? 'Grid' : 'Δίκτυο', data: grid }
        ],
        chart: {
            type: 'bar', height: 280, stacked: true,
            toolbar: { show: false }, background: 'transparent',
            foreColor: isDark ? '#94a3b8' : '#64748b'
        },
        colors: ['#fbbf24', '#10b981', '#a855f7'],
        plotOptions: { bar: { borderRadius: 4, columnWidth: '50%' } },
        xaxis: { categories: cats },
        yaxis: { labels: { formatter: function (v) { return v.toFixed(0); } } },
        tooltip: { y: { formatter: function (v) { return v.toFixed(1) + ' kWh'; } } },
        noData: { text: en ? 'No data yet' : 'Δεν υπάρχουν δεδομένα ακόμα' },
        legend: { position: 'top' },
        theme: { mode: isDark ? 'dark' : 'light' },
        grid: { borderColor: isDark ? '#334155' : '#e2e8f0' }
    };

    const chartDiv = document.getElementById('vrm-energy-chart');
    if (chartDiv && typeof ApexCharts !== 'undefined') {
        chartDiv.innerHTML = '';
        const chart = new ApexCharts(chartDiv, options);
        chart.render();
    }
}

function renderStagesChart(lang) {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const en = lang === 'en';
    let values = [], labels = [], colors = [];

    const st = window.vrmStages;
    if (st && (st.bulk + st.absorption + st.float + st.other) > 0) {
        // ΠΡΑΓΜΑΤΙΚΑ δεδομένα: ώρες σε κάθε στάδιο τις τελευταίες 24 ώρες
        const items = [
            [st.bulk, en ? 'Bulk Charging' : 'Φόρτιση Bulk', '#06b6d4'],
            [st.absorption, en ? 'Absorption' : 'Απορρόφηση (Absorption)', '#fbbf24'],
            [st.float, en ? 'Float State' : 'Συντήρηση (Float)', '#10b981'],
            [st.other, en ? 'Other (storage/equalize)' : 'Άλλο (storage/equalize)', '#a855f7']
        ];
        items.forEach(function (it) {
            if (it[0] > 0) { values.push(Math.round(it[0] * 100) / 100); labels.push(it[1]); colors.push(it[2]); }
        });
    } else if (vrmIsLocal()) {
        values = [50, 35, 15];
        labels = [en ? 'Bulk Charging' : 'Φόρτιση Bulk', en ? 'Absorption' : 'Απορρόφηση (Absorption)', en ? 'Float State' : 'Συντήρηση (Float)'];
        colors = ['#06b6d4', '#fbbf24', '#10b981'];
    }

    const options = {
        series: values,
        chart: { type: 'donut', height: 280, background: 'transparent', foreColor: isDark ? '#94a3b8' : '#64748b' },
        labels: labels,
        colors: colors,
        legend: { position: 'bottom' },
        tooltip: { y: { formatter: function (v) { return v.toFixed(1) + (en ? ' h' : ' ώρες'); } } },
        dataLabels: { formatter: function (v) { return Math.round(v) + '%'; } },
        noData: { text: en ? 'No data yet' : 'Δεν υπάρχουν δεδομένα ακόμα' },
        theme: { mode: isDark ? 'dark' : 'light' },
        stroke: { show: false }
    };

    const chartDiv = document.getElementById('vrm-stages-chart');
    if (chartDiv && typeof ApexCharts !== 'undefined') {
        chartDiv.innerHTML = '';
        const chart = new ApexCharts(chartDiv, options);
        chart.render();
    }
}

async function fetchStages() {
    if (vrmIsLocal()) return;
    try {
        const r = await fetch('/api/vrm?type=stages');
        if (!r.ok) return;
        const j = await r.json();
        if (j && j.success && j.records) {
            window.vrmStages = j.records;
            renderStagesChart(getCurrentLanguage());
        }
    } catch (e) { console.warn('Charge stages fetch failed:', e); }
}


// ==========================================================
// ΚΑΙΡΟΣ & ΠΡΟΒΛΕΨΗ ΠΑΡΑΓΩΓΗΣ (Open-Meteo, δωρεάν, χωρίς κλειδί)
// ==========================================================
// >>> ΑΛΛΑΞΤΕ ΤΙΣ ΤΡΕΙΣ ΤΙΜΕΣ ΠΑΡΑΚΑΤΩ ΜΕ ΤΑ ΔΙΚΑ ΣΑΣ <<<
const SITE_LAT = 37.93;            // γεωγραφικό πλάτος της εγκατάστασης
const SITE_LON = 23.63;            // γεωγραφικό μήκος της εγκατάστασης
// Δύο πεδία ΦΒ. Ο συντελεστής f[] (Ιαν..Δεκ) εφαρμόζεται στην ΟΡΙΖΟΝΤΙΑ ακτινοβολία του Open-Meteo και
// περιλαμβάνει: κλίση/προσανατολισμό, σκιάσεις από τα γύρω κτίρια, θερμοκρασία, ρύπανση, καλωδίωση, MPPT.
// (Μοντέλο: Πειραιάς, 9 x STP245 Ανατολικά κλίση 20% + 12 x STP245 Δυτικά κλίση 15%.
//  Γύρω κτίρια: Δ 15 μ. σε 1 μ., Β 19 μ. σε 1 μ., Α ~17 μ. σε 15 μ., Ν 19 μ. σε 30 μ.)
const PV_ARRAYS = [
    { name: 'West', el: 'Δυτικά', peakEn: 'afternoon', peakEl: 'απόγευμα', kwp: 2.940, f: [0.22, 0.34, 0.35, 0.34, 0.32, 0.30, 0.30, 0.32, 0.33, 0.34, 0.30, 0.11] },
    { name: 'East', el: 'Ανατολικά', peakEn: 'morning', peakEl: 'πρωί', kwp: 2.205, f: [0.22, 0.36, 0.38, 0.38, 0.37, 0.35, 0.35, 0.36, 0.37, 0.36, 0.30, 0.11] }
];
// Διόρθωση από πραγματικές μετρήσεις: μετά από 1-2 εβδομάδες βάλτε  (πραγματική παραγωγή VRM) / (εκτίμηση της σελίδας)
const PV_CALIBRATION = 1.0;

let lastWeather = null;

function wmoInfo(code, lang) {
    const en = lang === 'en';
    if (code === 0) return { icon: '☀️', text: en ? 'Clear sky' : 'Καθαρός ουρανός' };
    if (code === 1) return { icon: '🌤️', text: en ? 'Mostly clear' : 'Κυρίως αίθριος' };
    if (code === 2) return { icon: '⛅', text: en ? 'Partly cloudy' : 'Μερικώς νεφελώδης' };
    if (code === 3) return { icon: '☁️', text: en ? 'Overcast' : 'Συννεφιά' };
    if (code === 45 || code === 48) return { icon: '🌫️', text: en ? 'Fog' : 'Ομίχλη' };
    if (code >= 51 && code <= 57) return { icon: '🌦️', text: en ? 'Drizzle' : 'Ψιχάλες' };
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { icon: '🌧️', text: en ? 'Rain' : 'Βροχή' };
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { icon: '❄️', text: en ? 'Snow' : 'Χιόνι' };
    if (code >= 95) return { icon: '⛈️', text: en ? 'Thunderstorm' : 'Καταιγίδα' };
    return { icon: '🌡️', text: '--' };
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
}

function renderWeather(d, lang) {
    if (!d || !d.current || !d.daily) return;
    const en = lang === 'en';
    const cur = d.current;
    const w = wmoInfo(cur.weather_code, lang);

    setText('wx-now-temp', Number(cur.temperature_2m).toFixed(1) + ' °C');
    setText('wx-now-desc', w.icon + ' ' + w.text + ' · ' + (en ? 'Clouds ' : 'Νέφωση ') + Math.round(cur.cloud_cover) + '%');
    setText('wx-now-rad', Math.round(cur.shortwave_radiation) + ' W/m²');

    const dayNames = en ? ['Today', 'Tomorrow'] : ['Σήμερα', 'Αύριο'];

    // 1ο πέρασμα: υπολογισμός ανά ημέρα και ανά πεδίο
    const days = [];
    let maxVal = 0.001;
    for (let i = 0; i < 3; i++) {
        if (d.daily.time[i] === undefined) continue;
        const dayDate = new Date(d.daily.time[i] + 'T12:00:00');
        const month = dayDate.getMonth();
        // MJ/m² -> kWh/m² (÷3.6), μετά kWp x μηνιαίος συντελεστής κάθε πεδίου
        const kwhPerM2 = d.daily.shortwave_radiation_sum[i] / 3.6;
        const fields = PV_ARRAYS.map(function (a) {
            return kwhPerM2 * a.kwp * a.f[month] * PV_CALIBRATION;
        });
        fields.forEach(function (v) { if (v > maxVal) maxVal = v; });
        days.push({
            title: i < 2 ? dayNames[i] : dayDate.toLocaleDateString(en ? 'en-GB' : 'el-GR', { weekday: 'long' }),
            w: wmoInfo(d.daily.weather_code[i], lang),
            sun: d.daily.sunshine_duration[i] / 3600,
            tmin: Math.round(d.daily.temperature_2m_min[i]),
            tmax: Math.round(d.daily.temperature_2m_max[i]),
            fields: fields
        });
    }

    // 2ο πέρασμα: δημιουργία καρτών
    let html = '';
    days.forEach(function (day) {
        let total = 0;
        let rows = '';
        PV_ARRAYS.forEach(function (a, k) {
            const v = day.fields[k];
            total += v;
            const cls = a.name === 'East' ? 'east' : 'west';
            const name = en ? a.name : a.el;
            const peak = en ? a.peakEn : a.peakEl;
            rows += '<div class="wx-field">'
                + '<div class="wx-field-row"><span class="wx-field-name">' + name
                + '<span class="wx-field-sub">' + a.kwp.toFixed(1) + ' kWp · ' + peak + '</span></span>'
                + '<span class="wx-field-val">' + v.toFixed(1) + ' kWh</span></div>'
                + '<div class="wx-bar ' + cls + '"><span style="width:' + Math.round(v / maxVal * 100) + '%"></span></div>'
                + '</div>';
        });
        html += '<div class="wx-day">'
            + '<div class="wx-day-head"><div class="wx-day-icon">' + day.w.icon + '</div><div>'
            + '<div class="wx-day-title">' + day.title + '</div>'
            + '<div class="wx-day-meta">' + day.w.text + ' · ' + day.sun.toFixed(1) + (en ? ' h sun · ' : ' ώρες ήλιος · ')
            + day.tmin + '–' + day.tmax + ' °C</div></div></div>'
            + rows
            + '<div class="wx-total"><span>' + (en ? 'Total' : 'Σύνολο') + '</span>'
            + '<span class="wx-total-val">' + total.toFixed(1) + ' kWh</span></div>'
            + '</div>';
    });
    const container = document.getElementById('wx-days');
    if (container) container.innerHTML = html;
}

async function fetchWeather() {
    const url = 'https://api.open-meteo.com/v1/forecast'
        + '?latitude=' + SITE_LAT + '&longitude=' + SITE_LON
        + '&current=temperature_2m,cloud_cover,shortwave_radiation,weather_code'
        + '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunshine_duration,shortwave_radiation_sum'
        + '&timezone=auto&forecast_days=3';
    try {
        const res = await fetch(url);
        if (!res.ok) return;
        lastWeather = await res.json();
        renderWeather(lastWeather, getCurrentLanguage());
    } catch (e) {
        console.warn('Open-Meteo fetch failed:', e);
    }
}

// Συμπτυσσόμενες ενότητες (στο κινητό κλείνουν όλες εκτός από τα γραφήματα)
(function () {
    const dash = document.querySelector('.vrm-custom-dashboard');
    if (!dash) return;
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    dash.querySelectorAll('.vrm-section-divider').forEach(function (h) {
        const body = document.createElement('div');
        body.className = 'vrm-section-body';
        let n = h.nextElementSibling;
        while (n && !n.classList.contains('vrm-section-divider')) {
            const next = n.nextElementSibling;
            body.appendChild(n);
            n = next;
        }
        h.after(body);
        h.setAttribute('role', 'button');
        h.setAttribute('tabindex', '0');
        if (mobile && !body.querySelector('.vrm-charts-grid')) h.classList.add('collapsed');
        const toggle = function () { h.classList.toggle('collapsed'); window.dispatchEvent(new Event('resize')); };
        h.addEventListener('click', toggle);
        h.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });
})();

// Εφέ φόρτωσης: οι τιμές που δείχνουν "--" αναβοσβήνουν ελαφρά μέχρι να έρθουν δεδομένα
function refreshSkeleton() {
    const st = document.getElementById('vrm-status');
    const offline = st && st.classList.contains('status-offline');
    document.querySelectorAll('.vrm-value, .temp-val').forEach(function (el) {
        el.classList.toggle('skeleton', !offline && el.textContent.indexOf('--') !== -1);
    });
}
refreshSkeleton();
const vrmDash = document.querySelector('.vrm-custom-dashboard');
if (vrmDash) new MutationObserver(refreshSkeleton).observe(vrmDash, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });

// Συμπτυσσόμενες ενότητες: Διάγραμμα, Click & Design, Εξαρτήματα, Βήματα Υλοποίησης (κλειστές στην αρχή)
(function () {
    const names = ['System Architecture Diagram', 'Victron Click & Design System', 'System Integration Steps'];
    const group = []; // μόνο ένα κουτί ανοιχτό τη φορά
    document.querySelectorAll('.vault-title').forEach(function (t) {
        const en = t.querySelector('.lang-en');
        if (!en || names.indexOf(en.textContent.trim()) === -1) return;
        const body = document.createElement('div');
        body.className = 'collapse-body';
        const parent = t.parentElement;
        if (parent.classList.contains('ap-card')) {
            let n = t.nextSibling;
            while (n) { const nx = n.nextSibling; body.appendChild(n); n = nx; }
            parent.appendChild(body);
        } else {
            const cont = parent.nextElementSibling; // το πλέγμα των βημάτων μετά τον τίτλο
            if (!cont || !cont.classList.contains('container')) return;
            // Κουτί ίδιο με τα υπόλοιπα: τίτλος + πλέγμα μέσα σε ap-card
            const card = document.createElement('div');
            card.className = 'ap-card';
            card.style.cssText = 'border-left: 5px solid var(--victron-orange); padding: 25px;';
            parent.appendChild(card);
            card.appendChild(t);
            t.style.marginBottom = '20px';
            parent.style.marginBottom = '40px';
            cont.style.margin = '0';
            cont.style.padding = '0';
            body.appendChild(cont);
            card.appendChild(body);
        }
        t.classList.add('collapsible-title');
        t.setAttribute('role', 'button');
        t.setAttribute('tabindex', '0');
        const set = function (open) {
            t.classList.toggle('collapsed', !open);
            body.style.display = open ? '' : 'none';
            t.setAttribute('aria-expanded', open ? 'true' : 'false');
        };
        const openOnly = function () { group.forEach(function (g) { if (g.t !== t) g.set(false); }); set(true); };
        const toggle = function () { if (t.classList.contains('collapsed')) openOnly(); else set(false); };
        group.push({ t: t, set: set });
        body._open = openOnly;
        set(false);
        t.addEventListener('click', toggle);
        t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });

    // Αν ένας σύνδεσμος της sidebar (#...) δείχνει μέσα σε κλειστή ενότητα, την ανοίγουμε
    function openFor(el) { const b = el && el.closest && el.closest('.collapse-body'); if (b && b._open) b._open(); }
    document.addEventListener('click', function (e) {
        const a = e.target.closest && e.target.closest('a[href^="#"]');
        if (a && a.getAttribute('href').length > 1) openFor(document.getElementById(a.getAttribute('href').slice(1)));
    });
    if (location.hash.length > 1) openFor(document.getElementById(location.hash.slice(1)));
})();

// Live Telemetry: συμπτυσσόμενο κουτί, κλειστό στην αρχή
(function () {
    const dash = document.querySelector('.vrm-custom-dashboard');
    const t = dash && dash.querySelector(':scope > .component-title');
    if (!t) return;
    const body = document.createElement('div');
    body.className = 'collapse-body';
    let n = t.nextSibling;
    while (n) { const nx = n.nextSibling; body.appendChild(n); n = nx; }
    dash.appendChild(body);
    t.classList.add('collapsible-title');
    t.setAttribute('role', 'button');
    t.setAttribute('tabindex', '0');
    const set = function (open) {
        t.classList.toggle('collapsed', !open);
        body.style.display = open ? '' : 'none';
        t.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            // τα γραφήματα δεν μπορούν να μετρηθούν όσο η ενότητα είναι κρυφή: τα ξανασχεδιάζουμε
            setTimeout(function () {
                const lang = getCurrentLanguage();
                renderEnergyChart(lang);
                renderStagesChart(lang);
            }, 50);
        }
    };
    body._open = function () { set(true); };
    set(true); // Live Telemetry: ανοιχτό στην αρχή
    t.addEventListener('click', function () { set(t.classList.contains('collapsed')); });
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(t.classList.contains('collapsed')); } });
})();

fetchStages();
setInterval(fetchStages, 10 * 60 * 1000);
fetchWeather();
setInterval(fetchWeather, 30 * 60 * 1000); // ανανέωση κάθε 30 λεπτά

// Αλλαγή γλώσσας: ξαναγράφουμε τα κείμενα του καιρού χωρίς νέα κλήση
const langBtnWx = document.getElementById('lang-toggle');
if (langBtnWx) langBtnWx.addEventListener('click', function () {
    setTimeout(function () { if (lastWeather) renderWeather(lastWeather, getCurrentLanguage()); }, 150);
});
