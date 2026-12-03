// FalPDF — Personal Utilities tools (category: personal)
// All processing happens in the browser. No API keys, no network calls.
(function () {
  'use strict';

  var R = window.FALPDF.register;

  /* ---------- shared helpers ---------- */
  function $(body, id) { return body.querySelector('#' + id); }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: (d == null ? 2 : d) });
  }
  function money(n) { return '$' + fmt(n, 2); }
  // Parse a <input type="date"> value as a LOCAL date (avoids UTC midnight shift).
  function parseDateInput(v) {
    if (!v) return null;
    var p = v.split('-');
    if (p.length !== 3) return null;
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(d.getTime()) ? null : d;
  }
  function dayStart(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function daysBetween(a, b) { return Math.round((dayStart(b) - dayStart(a)) / 86400000); }

  /* ================= 1. Age Calculator ================= */
  R({
    slug: 'age-calculator', name: 'Age Calculator', category: 'personal',
    desc: 'Calculate your exact age',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="age-calculator-dob">Date of birth</label>' +
        '<input type="date" id="age-calculator-dob" max="9999-12-31">' +
        '<button class="btn" id="age-calculator-btn">Calculate</button>' +
        '<p class="status" id="age-calculator-status"></p>' +
        '<div class="output" id="age-calculator-out">Enter your date of birth and press Calculate.</div>';
      var dobEl = body.querySelector('#age-calculator-dob');
      var out = body.querySelector('#age-calculator-out');
      var status = body.querySelector('#age-calculator-status');
      body.querySelector('#age-calculator-btn').addEventListener('click', function () {
        var dob = parseDateInput(dobEl.value);
        if (!dob) { ctx.toast(status, 'Please pick a valid date of birth.', false); return; }
        var today = dayStart(new Date());
        if (dob > today) { ctx.toast(status, 'Date of birth cannot be in the future.', false); return; }
        var y = today.getFullYear() - dob.getFullYear();
        var m = today.getMonth() - dob.getMonth();
        var d = today.getDate() - dob.getDate();
        if (d < 0) { m -= 1; var prev = new Date(today.getFullYear(), today.getMonth(), 0); d += prev.getDate(); }
        if (m < 0) { y -= 1; m += 12; }
        var totalDays = daysBetween(dob, today);
        var next = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
        if (next < today) next = new Date(today.getFullYear() + 1, dob.getMonth(), dob.getDate());
        var until = daysBetween(today, next);
        ctx.toast(status, 'Calculated.', true);
        out.textContent =
          'Your age: ' + y + ' years, ' + m + ' months, ' + d + ' days\n' +
          'Total days lived: ' + fmt(totalDays, 0) + ' days\n' +
          'Total months (approx): ' + fmt(totalDays / 30.44, 1) + '\n' +
          'Next birthday: ' + next.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
          (until === 0 ? ' — today! Happy birthday!' : ' — in ' + until + ' day' + (until === 1 ? '' : 's') + '.');
      });
    }
  });

  /* ================= 2. Percentage Calculator ================= */
  R({
    slug: 'percentage-calculator', name: 'Percentage Calculator', category: 'personal',
    desc: 'Calculate percentages easily',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="percentage-calculator-mode">Mode</label>' +
        '<select id="percentage-calculator-mode">' +
        '<option value="of">What is X% of Y?</option>' +
        '<option value="is">X is what % of Y?</option>' +
        '<option value="change">% increase / decrease from X to Y</option>' +
        '</select>' +
        '<div class="row"><div><label for="percentage-calculator-x" id="percentage-calculator-x-label">X (%)</label>' +
        '<input type="number" id="percentage-calculator-x" step="any" placeholder="e.g. 20"></div>' +
        '<div><label for="percentage-calculator-y" id="percentage-calculator-y-label">Y</label>' +
        '<input type="number" id="percentage-calculator-y" step="any" placeholder="e.g. 150"></div></div>' +
        '<button class="btn" id="percentage-calculator-btn">Calculate</button>' +
        '<p class="status" id="percentage-calculator-status"></p>' +
        '<div class="output" id="percentage-calculator-out">Pick a mode, enter two numbers and press Calculate.</div>';
      var mode = body.querySelector('#percentage-calculator-mode');
      var xL = body.querySelector('#percentage-calculator-x-label');
      var yL = body.querySelector('#percentage-calculator-y-label');
      var out = body.querySelector('#percentage-calculator-out');
      var status = body.querySelector('#percentage-calculator-status');
      function updateLabels() {
        if (mode.value === 'of') { xL.textContent = 'X (%)'; yL.textContent = 'Y'; }
        else if (mode.value === 'is') { xL.textContent = 'X'; yL.textContent = 'Y'; }
        else { xL.textContent = 'Old value (X)'; yL.textContent = 'New value (Y)'; }
      }
      mode.addEventListener('change', updateLabels);
      body.querySelector('#percentage-calculator-btn').addEventListener('click', function () {
        var x = num(body.querySelector('#percentage-calculator-x').value);
        var y = num(body.querySelector('#percentage-calculator-y').value);
        if (isNaN(x) || isNaN(y)) { ctx.toast(status, 'Please enter both numbers.', false); return; }
        var res;
        if (mode.value === 'of') {
          res = fmt(x, 2) + '% of ' + fmt(y, 2) + ' = ' + fmt(x * y / 100, 2);
        } else if (mode.value === 'is') {
          if (y === 0) { ctx.toast(status, 'Y cannot be zero for this mode.', false); return; }
          res = fmt(x, 2) + ' is ' + fmt(x / y * 100, 2) + '% of ' + fmt(y, 2);
        } else {
          if (x === 0) { ctx.toast(status, 'The old value cannot be zero for a % change.', false); return; }
          var ch = (y - x) / Math.abs(x) * 100;
          res = 'Change from ' + fmt(x, 2) + ' to ' + fmt(y, 2) + ': ' +
            fmt(Math.abs(ch), 2) + '% ' + (ch > 0 ? 'increase' : ch < 0 ? 'decrease' : 'no change') +
            ' (' + fmt(ch, 2) + '%)';
        }
        ctx.toast(status, 'Calculated.', true);
        out.textContent = res;
      });
    }
  });

  /* ================= 3. Discount Calculator ================= */
  R({
    slug: 'discount-calculator', name: 'Discount Calculator', category: 'personal',
    desc: 'Calculate discounts and final price',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><div><label for="discount-calculator-price">Original price</label>' +
        '<input type="number" id="discount-calculator-price" step="any" min="0" placeholder="e.g. 100"></div>' +
        '<div><label for="discount-calculator-pct">Discount (%)</label>' +
        '<input type="number" id="discount-calculator-pct" step="any" min="0" max="100" placeholder="e.g. 25"></div></div>' +
        '<button class="btn" id="discount-calculator-btn">Calculate</button>' +
        '<p class="status" id="discount-calculator-status"></p>' +
        '<div class="output" id="discount-calculator-out">Enter a price and a discount % and press Calculate.</div>';
      var out = body.querySelector('#discount-calculator-out');
      var status = body.querySelector('#discount-calculator-status');
      body.querySelector('#discount-calculator-btn').addEventListener('click', function () {
        var price = num(body.querySelector('#discount-calculator-price').value);
        var pct = num(body.querySelector('#discount-calculator-pct').value);
        if (isNaN(price) || isNaN(pct)) { ctx.toast(status, 'Please enter both the price and the discount %.', false); return; }
        if (price < 0) { ctx.toast(status, 'Price cannot be negative.', false); return; }
        if (pct < 0 || pct > 100) { ctx.toast(status, 'Discount % must be between 0 and 100.', false); return; }
        var saved = price * pct / 100;
        var finalPrice = price - saved;
        ctx.toast(status, 'Calculated.', true);
        out.textContent =
          'Original price: ' + money(price) + '\n' +
          'Discount (' + fmt(pct, 2) + '%): −' + money(saved) + '\n' +
          'Final price: ' + money(finalPrice) + '\n' +
          'You save: ' + money(saved) + ' (' + fmt(pct, 2) + '% off)';
      });
    }
  });

  /* ================= 4. EMI Calculator ================= */
  R({
    slug: 'emi-calculator', name: 'EMI Calculator', category: 'personal',
    desc: 'Calculate loan EMI',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><div><label for="emi-calculator-amount">Loan amount</label>' +
        '<input type="number" id="emi-calculator-amount" step="any" min="0" placeholder="e.g. 500000"></div>' +
        '<div><label for="emi-calculator-rate">Annual interest rate (%)</label>' +
        '<input type="number" id="emi-calculator-rate" step="any" min="0" placeholder="e.g. 9.5"></div>' +
        '<div><label for="emi-calculator-months">Tenure (months)</label>' +
        '<input type="number" id="emi-calculator-months" step="1" min="1" placeholder="e.g. 60"></div></div>' +
        '<button class="btn" id="emi-calculator-btn">Calculate</button>' +
        '<p class="status" id="emi-calculator-status"></p>' +
        '<div class="output" id="emi-calculator-out">Enter the loan amount, annual interest rate and tenure, then press Calculate.</div>';
      var out = body.querySelector('#emi-calculator-out');
      var status = body.querySelector('#emi-calculator-status');
      body.querySelector('#emi-calculator-btn').addEventListener('click', function () {
        var p = num(body.querySelector('#emi-calculator-amount').value);
        var annual = num(body.querySelector('#emi-calculator-rate').value);
        var n = num(body.querySelector('#emi-calculator-months').value);
        if (isNaN(p) || isNaN(annual) || isNaN(n)) { ctx.toast(status, 'Please fill in all three fields.', false); return; }
        if (p <= 0 || n <= 0) { ctx.toast(status, 'Loan amount and tenure must be greater than 0.', false); return; }
        if (annual < 0) { ctx.toast(status, 'Interest rate cannot be negative.', false); return; }
        if (Math.floor(n) !== n) { ctx.toast(status, 'Tenure must be a whole number of months.', false); return; }
        var r = annual / 1200; // monthly rate
        var emi = r === 0 ? p / n : p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
        var total = emi * n;
        ctx.toast(status, 'Calculated.', true);
        out.textContent =
          'Monthly EMI: ' + money(emi) + '\n' +
          'Total payment: ' + money(total) + '\n' +
          'Total interest: ' + money(total - p) + '\n' +
          'Loan amount: ' + money(p) + ' over ' + n + ' months at ' + fmt(annual, 2) + '% per year';
      });
    }
  });

  /* ================= 5. Unit Converter ================= */
  R({
    slug: 'unit-converter', name: 'Unit Converter', category: 'personal',
    desc: 'Convert length, weight, temperature and more',
    render: function (body, ctx) {
      // factor = how many base units one unit equals. Base: m / kg / m^2 / L.
      var CATS = {
        length: { label: 'Length', base: 'm', units: { 'Millimetres (mm)': 0.001, 'Centimetres (cm)': 0.01, 'Metres (m)': 1, 'Kilometres (km)': 1000, 'Inches (in)': 0.0254, 'Feet (ft)': 0.3048, 'Yards (yd)': 0.9144, 'Miles (mi)': 1609.344 } },
        weight: { label: 'Weight', base: 'kg', units: { 'Milligrams (mg)': 0.000001, 'Grams (g)': 0.001, 'Kilograms (kg)': 1, 'Tonnes (t)': 1000, 'Ounces (oz)': 0.028349523125, 'Pounds (lb)': 0.45359237, 'Stone (st)': 6.35029318 } },
        temperature: { label: 'Temperature', base: null, units: { 'Celsius (°C)': 'C', 'Fahrenheit (°F)': 'F', 'Kelvin (K)': 'K' } },
        area: { label: 'Area', base: 'm²', units: { 'Square centimetres (cm²)': 0.0001, 'Square metres (m²)': 1, 'Hectares (ha)': 10000, 'Square kilometres (km²)': 1000000, 'Square feet (ft²)': 0.09290304, 'Square yards (yd²)': 0.83612736, 'Acres': 4046.8564224, 'Square miles (mi²)': 2589988.110336 } },
        volume: { label: 'Volume', base: 'L', units: { 'Millilitres (mL)': 0.001, 'Litres (L)': 1, 'Cubic metres (m³)': 1000, 'Cubic centimetres (cm³)': 0.001, 'Cubic inches (in³)': 0.016387064, 'Cubic feet (ft³)': 28.316846592, 'US gallons (gal)': 3.785411784, 'US fluid ounces (fl oz)': 0.0295735295625, 'Cups (US)': 0.2365882365 } }
      };
      body.innerHTML =
        '<label for="unit-converter-cat">Category</label>' +
        '<select id="unit-converter-cat">' +
        Object.keys(CATS).map(function (k) { return '<option value="' + k + '">' + CATS[k].label + '</option>'; }).join('') +
        '</select>' +
        '<div class="row"><div><label for="unit-converter-from">From</label><select id="unit-converter-from"></select></div>' +
        '<div><label for="unit-converter-to">To</label><select id="unit-converter-to"></select></div></div>' +
        '<label for="unit-converter-value">Value</label>' +
        '<input type="number" id="unit-converter-value" step="any" placeholder="e.g. 10">' +
        '<button class="btn" id="unit-converter-btn">Convert</button>' +
        '<p class="status" id="unit-converter-status"></p>' +
        '<div class="output" id="unit-converter-out">Choose a category and units, enter a value and press Convert.</div>';
      var catEl = body.querySelector('#unit-converter-cat');
      var fromEl = body.querySelector('#unit-converter-from');
      var toEl = body.querySelector('#unit-converter-to');
      var out = body.querySelector('#unit-converter-out');
      var status = body.querySelector('#unit-converter-status');
      function fillUnits() {
        var units = Object.keys(CATS[catEl.value].units);
        var opts = units.map(function (u) { return '<option value="' + ctx.esc(u) + '">' + ctx.esc(u) + '</option>'; }).join('');
        fromEl.innerHTML = opts;
        toEl.innerHTML = opts;
        toEl.selectedIndex = units.length > 1 ? 1 : 0;
      }
      catEl.addEventListener('change', fillUnits);
      fillUnits();
      function toCelsius(v, u) { return u === 'C' ? v : u === 'F' ? (v - 32) * 5 / 9 : v - 273.15; }
      function fromCelsius(v, u) { return u === 'C' ? v : u === 'F' ? v * 9 / 5 + 32 : v + 273.15; }
      body.querySelector('#unit-converter-btn').addEventListener('click', function () {
        var v = num(body.querySelector('#unit-converter-value').value);
        if (isNaN(v)) { ctx.toast(status, 'Please enter a number to convert.', false); return; }
        var cat = CATS[catEl.value];
        var from = fromEl.value, to = toEl.value;
        var result;
        if (catEl.value === 'temperature') {
          if (from === 'K' && v < 0) { ctx.toast(status, 'Kelvin cannot be below 0.', false); return; }
          var c = toCelsius(v, cat.units[from]);
          if (to === 'K' && fromCelsius(c, 'K') < 0) { ctx.toast(status, 'That temperature is below absolute zero.', false); return; }
          result = fromCelsius(c, cat.units[to]);
        } else {
          result = v * cat.units[from] / cat.units[to];
        }
        ctx.toast(status, 'Converted.', true);
        out.textContent = fmt(v, 4) + ' ' + from + ' = ' + fmt(result, 4) + ' ' + to;
      });
    }
  });

  /* ================= 6. Date Difference Calculator ================= */
  R({
    slug: 'date-difference-calculator', name: 'Date Difference Calculator', category: 'personal',
    desc: 'Find days between two dates',
    render: function (body, ctx) {
      body.innerHTML =
        '<div class="row"><div><label for="date-difference-calculator-a">First date</label>' +
        '<input type="date" id="date-difference-calculator-a"></div>' +
        '<div><label for="date-difference-calculator-b">Second date</label>' +
        '<input type="date" id="date-difference-calculator-b"></div></div>' +
        '<button class="btn" id="date-difference-calculator-btn">Calculate</button>' +
        '<p class="status" id="date-difference-calculator-status"></p>' +
        '<div class="output" id="date-difference-calculator-out">Pick two dates and press Calculate.</div>';
      var out = body.querySelector('#date-difference-calculator-out');
      var status = body.querySelector('#date-difference-calculator-status');
      body.querySelector('#date-difference-calculator-btn').addEventListener('click', function () {
        var a = parseDateInput(body.querySelector('#date-difference-calculator-a').value);
        var b = parseDateInput(body.querySelector('#date-difference-calculator-b').value);
        if (!a || !b) { ctx.toast(status, 'Please pick both dates.', false); return; }
        var earlier = a <= b ? a : b;
        var later = a <= b ? b : a;
        var d = daysBetween(earlier, later);
        var weeks = Math.floor(d / 7), remDays = d % 7;
        var fmtDate = function (x) { return x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
        ctx.toast(status, 'Calculated.', true);
        out.textContent =
          'Earlier date: ' + fmtDate(earlier) + '\n' +
          'Later date: ' + fmtDate(later) + '\n' +
          (a.getTime() === b.getTime() ? 'Both dates are the same.\n' : '') +
          'Difference: ' + fmt(d, 0) + ' days\n' +
          'That is ' + weeks + ' week' + (weeks === 1 ? '' : 's') + (remDays ? ' and ' + remDays + ' day' + (remDays === 1 ? '' : 's') : '') + '\n' +
          'Approx: ' + fmt(d / 30.44, 1) + ' months, ' + fmt(d / 365.25, 2) + ' years';
      });
    }
  });

  /* ================= 7. Time Zone Converter ================= */
  R({
    slug: 'time-zone-converter', name: 'Time Zone Converter', category: 'personal',
    desc: 'Convert time between time zones',
    render: function (body, ctx) {
      var ZONES = ['UTC', 'Asia/Karachi', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Singapore',
        'Asia/Tokyo', 'Australia/Sydney', 'Europe/London', 'Europe/Paris', 'Europe/Berlin',
        'Africa/Cairo', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
        'America/Toronto', 'America/Sao_Paulo', 'Pacific/Auckland'];
      var opts = ZONES.map(function (z) { return '<option value="' + z + '">' + z + '</option>'; }).join('');
      body.innerHTML =
        '<label for="time-zone-converter-dt">Date and time</label>' +
        '<input type="datetime-local" id="time-zone-converter-dt">' +
        '<div class="row"><div><label for="time-zone-converter-from">From time zone</label><select id="time-zone-converter-from">' + opts + '</select></div>' +
        '<div><label for="time-zone-converter-to">To time zone</label><select id="time-zone-converter-to">' + opts + '</select></div></div>' +
        '<button class="btn" id="time-zone-converter-btn">Convert</button>' +
        '<p class="status" id="time-zone-converter-status"></p>' +
        '<div class="output" id="time-zone-converter-out">Enter a date/time, pick the two zones and press Convert.</div>' +
        '<p class="status">How it works: the time you enter is treated as wall-clock time in the "From" zone and converted with the browser\'s built-in Intl time-zone data (which includes daylight-saving rules). It is exact for ordinary times; around a DST change a wall-clock time can be ambiguous or not exist, in which case the nearest valid interpretation is used.</p>';
      var fromEl = body.querySelector('#time-zone-converter-from');
      var toEl = body.querySelector('#time-zone-converter-to');
      fromEl.value = 'Asia/Karachi';
      toEl.value = 'UTC';
      var out = body.querySelector('#time-zone-converter-out');
      var status = body.querySelector('#time-zone-converter-status');
      var dtf = function (tz) {
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
          hour: '2-digit', minute: '2-digit', hour12: false
        });
      };
      // Offset (ms) of tz at a given UTC instant, via Intl parts.
      function tzOffsetMs(utcMs, tz) {
        var parts = new Intl.DateTimeFormat('en-US', {
          timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
        }).formatToParts(new Date(utcMs));
        var p = {};
        parts.forEach(function (x) { p[x.type] = x.value; });
        var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
        return asUtc - utcMs;
      }
      // Convert a wall-clock time (given as ms since epoch, read as if UTC) in tz to a true UTC instant.
      function zonedWallToUtc(wallMs, tz) {
        var off = tzOffsetMs(wallMs, tz);
        var utc = wallMs - off;
        var off2 = tzOffsetMs(utc, tz);
        if (off2 !== off) utc = wallMs - off2; // second pass fixes DST-boundary cases
        return utc;
      }
      body.querySelector('#time-zone-converter-btn').addEventListener('click', function () {
        var raw = body.querySelector('#time-zone-converter-dt').value;
        if (!raw) { ctx.toast(status, 'Please pick a date and time.', false); return; }
        var m = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
        if (!m) { ctx.toast(status, 'Please enter a valid date and time.', false); return; }
        var wallMs = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
        var from = fromEl.value, to = toEl.value;
        var utcMs = zonedWallToUtc(wallMs, from);
        var instant = new Date(utcMs);
        ctx.toast(status, 'Converted.', true);
        out.textContent =
          'In ' + from + ': ' + dtf(from).format(instant) + '\n' +
          'In ' + to + ': ' + dtf(to).format(instant) + '\n' +
          'In UTC: ' + dtf('UTC').format(instant) + ' (UTC)';
      });
    }
  });

  /* ================= 8. Pomodoro Timer ================= */
  R({
    slug: 'pomodoro-timer', name: 'Pomodoro Timer', category: 'personal',
    desc: 'Focus timer: 25 min work, 5 min break',
    render: function (body, ctx) {
      var MODES = { work: { label: 'Work', secs: 25 * 60 }, short: { label: 'Short break', secs: 5 * 60 }, long: { label: 'Long break', secs: 15 * 60 } };
      body.innerHTML =
        '<p style="font-size:44px;font-weight:800;text-align:center;margin:8px 0 0" id="pomodoro-timer-display">25:00</p>' +
        '<p style="text-align:center;margin:0" class="status" id="pomodoro-timer-mode">Work — session 1 of 4</p>' +
        '<div style="text-align:center">' +
        '<button class="btn" id="pomodoro-timer-work">Work 25</button>' +
        '<button class="btn secondary" id="pomodoro-timer-short">Short break 5</button>' +
        '<button class="btn secondary" id="pomodoro-timer-long">Long break 15</button></div>' +
        '<div style="text-align:center">' +
        '<button class="btn" id="pomodoro-timer-start">Start</button>' +
        '<button class="btn secondary" id="pomodoro-timer-reset">Reset</button></div>' +
        '<p class="status" id="pomodoro-timer-status">Press Start to begin a 25-minute focus session.</p>' +
        '<div class="output" id="pomodoro-timer-out">Completed pomodoros: 0\nWork sessions in this cycle: 0 of 4 (a long break follows every 4th).</div>';
      var display = body.querySelector('#pomodoro-timer-display');
      var modeEl = body.querySelector('#pomodoro-timer-mode');
      var status = body.querySelector('#pomodoro-timer-status');
      var out = body.querySelector('#pomodoro-timer-out');
      var startBtn = body.querySelector('#pomodoro-timer-start');
      var mode = 'work', remaining = MODES.work.secs, timer = null, running = false;
      var completed = 0, cycle = 0;
      function show() {
        var mm = Math.floor(remaining / 60), ss = remaining % 60;
        display.textContent = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
        modeEl.textContent = MODES[mode].label + (mode === 'work' ? ' — session ' + (cycle + 1) + ' of 4' : '');
        out.textContent = 'Completed pomodoros: ' + completed +
          '\nWork sessions in this cycle: ' + cycle + ' of 4 (a long break follows every 4th).';
      }
      function beep() {
        try {
          var AC = window.AudioContext || window.webkitAudioContext;
          var ac = new AC();
          [0, 0.35].forEach(function (delay) {
            var o = ac.createOscillator(), g = ac.createGain();
            o.type = 'sine'; o.frequency.value = 880;
            g.gain.setValueAtTime(0.25, ac.currentTime + delay);
            g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + delay + 0.3);
            o.connect(g); g.connect(ac.destination);
            o.start(ac.currentTime + delay); o.stop(ac.currentTime + delay + 0.32);
          });
        } catch (e) { /* audio unavailable — timer still works */ }
      }
      function stopTimer() { if (timer) { clearInterval(timer); timer = null; } running = false; startBtn.textContent = 'Start'; }
      function setMode(m) {
        stopTimer();
        mode = m; remaining = MODES[m].secs;
        ctx.toast(status, MODES[m].label + ' selected (' + Math.round(MODES[m].secs / 60) + ' min). Press Start.', true);
        show();
      }
      function finish() {
        stopTimer();
        beep();
        if (mode === 'work') {
          completed += 1; cycle += 1;
          if (cycle >= 4) { cycle = 0; setMode('long'); ctx.toast(status, 'Work session finished! Pomodoro ' + completed + ' complete. Time for a long break.', true); }
          else { setMode('short'); ctx.toast(status, 'Work session finished! Pomodoro ' + completed + ' complete. Take a short break.', true); }
        } else {
          setMode('work');
          ctx.toast(status, 'Break over — ready for the next focus session.', true);
        }
        show();
      }
      startBtn.addEventListener('click', function () {
        if (running) { stopTimer(); ctx.toast(status, 'Paused at ' + display.textContent + '.', true); return; }
        running = true; startBtn.textContent = 'Pause';
        ctx.toast(status, MODES[mode].label + ' running…', true);
        timer = setInterval(function () {
          remaining -= 1;
          if (remaining <= 0) { remaining = 0; show(); finish(); return; }
          show();
        }, 1000);
      });
      body.querySelector('#pomodoro-timer-reset').addEventListener('click', function () {
        stopTimer(); remaining = MODES[mode].secs; show();
        ctx.toast(status, 'Timer reset to ' + Math.round(MODES[mode].secs / 60) + ' minutes.', true);
      });
      body.querySelector('#pomodoro-timer-work').addEventListener('click', function () { setMode('work'); });
      body.querySelector('#pomodoro-timer-short').addEventListener('click', function () { setMode('short'); });
      body.querySelector('#pomodoro-timer-long').addEventListener('click', function () { setMode('long'); });
      show();
    }
  });

  /* ================= 9. Text Case Converter ================= */
  R({
    slug: 'text-case-converter', name: 'Text Case Converter', category: 'personal',
    desc: 'Convert text case instantly',
    render: function (body, ctx) {
      body.innerHTML =
        '<label for="text-case-converter-input">Your text</label>' +
        '<textarea id="text-case-converter-input" placeholder="Type or paste text here…"></textarea>' +
        '<div>' +
        '<button class="btn" data-case="upper">UPPERCASE</button>' +
        '<button class="btn" data-case="lower">lowercase</button>' +
        '<button class="btn" data-case="title">Title Case</button>' +
        '<button class="btn" data-case="sentence">Sentence case</button>' +
        '<button class="btn" data-case="camel">camelCase</button>' +
        '<button class="btn" data-case="snake">snake_case</button>' +
        '<button class="btn secondary" id="text-case-converter-copy">Copy</button>' +
        '<button class="btn secondary" id="text-case-converter-download">Download .txt</button></div>' +
        '<p class="status" id="text-case-converter-status"></p>' +
        '<div class="output" id="text-case-converter-out">Words: 0 · Characters: 0 · Characters (no spaces): 0</div>';
      var input = body.querySelector('#text-case-converter-input');
      var out = body.querySelector('#text-case-converter-out');
      var status = body.querySelector('#text-case-converter-status');
      function updateCount() {
        var t = input.value;
        var words = t.trim() === '' ? 0 : t.trim().split(/\s+/).length;
        out.textContent = 'Words: ' + words + ' · Characters: ' + t.length +
          ' · Characters (no spaces): ' + t.replace(/\s/g, '').length;
      }
      function convert(kind) {
        var t = input.value;
        if (kind === 'upper') return t.toUpperCase();
        if (kind === 'lower') return t.toLowerCase();
        if (kind === 'title') return t.toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
        if (kind === 'sentence') {
          var s = t.toLowerCase();
          return s.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, function (c) { return c.toUpperCase(); });
        }
        if (kind === 'camel') {
          return t.toLowerCase().replace(/[^a-z0-9]+(.)/g, function (m, c) { return c.toUpperCase(); })
            .replace(/^[^a-z0-9]+/, '').replace(/[^a-z0-9]/g, '')
            .replace(/^./, function (c) { return c.toLowerCase(); });
        }
        if (kind === 'snake') {
          return t.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        }
        return t;
      }
      input.addEventListener('input', updateCount);
      body.querySelectorAll('[data-case]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!input.value) { ctx.toast(status, 'Enter some text first.', false); return; }
          input.value = convert(b.getAttribute('data-case'));
          updateCount();
          ctx.toast(status, 'Converted.', true);
        });
      });
      body.querySelector('#text-case-converter-copy').addEventListener('click', function () {
        if (!input.value) { ctx.toast(status, 'Nothing to copy.', false); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(input.value).then(
            function () { ctx.toast(status, 'Copied to clipboard.', true); },
            function () { ctx.toast(status, 'Copy failed — select the text and copy manually.', false); });
        } else {
          input.select();
          try { document.execCommand('copy'); ctx.toast(status, 'Copied to clipboard.', true); }
          catch (e) { ctx.toast(status, 'Copy failed — select the text and copy manually.', false); }
        }
      });
      body.querySelector('#text-case-converter-download').addEventListener('click', function () {
        if (!input.value) { ctx.toast(status, 'Nothing to download.', false); return; }
        ctx.downloadText(input.value, 'converted-text.txt', 'text/plain');
        ctx.toast(status, 'converted-text.txt is ready to download — rename it below and click Download.', true);
      });
      updateCount();
    }
  });

  /* ================= 10. Typing Speed Tester ================= */
  R({
    slug: 'typing-speed-tester', name: 'Typing Speed Tester', category: 'personal',
    desc: 'Test your typing speed (WPM)',
    render: function (body, ctx) {
      var SENTENCES = [
        'The quick brown fox jumps over the lazy dog near the quiet river.',
        'Practice makes perfect, so type a little every day to build speed and accuracy.',
        'The desert sun rises over golden dunes while travellers follow the old caravan road.',
        'A good story begins with a question and ends with a twist nobody saw coming.',
        'She opened the old map, traced the coastline with her finger, and smiled at the journey ahead.',
        'Learning to type well is like learning to play piano: slow and steady wins the race.',
        'The museum holds a thousand years of history behind glass, waiting for curious visitors.',
        'Rain fell softly on the rooftops as the city lights flickered on one by one.',
        'Every great builder starts with a single brick, a clear plan, and the courage to begin.',
        'The orchestra tuned their instruments while the audience settled into their seats in silence.'
      ];
      body.innerHTML =
        '<div class="output" id="typing-speed-tester-sentence" style="font-size:16px">Press Start to get a sentence.</div>' +
        '<label for="typing-speed-tester-input">Type the sentence above</label>' +
        '<textarea id="typing-speed-tester-input" placeholder="Press Start first…" disabled></textarea>' +
        '<div><button class="btn" id="typing-speed-tester-start">Start</button>' +
        '<button class="btn secondary" id="typing-speed-tester-finish">Finish</button>' +
        '<button class="btn secondary" id="typing-speed-tester-restart">Restart</button></div>' +
        '<p class="status" id="typing-speed-tester-status">Press Start, then type the sentence exactly as shown.</p>' +
        '<div class="output" id="typing-speed-tester-out">WPM: — · Accuracy: — · Time: 0.0s</div>';
      var sentenceEl = body.querySelector('#typing-speed-tester-sentence');
      var input = body.querySelector('#typing-speed-tester-input');
      var out = body.querySelector('#typing-speed-tester-out');
      var status = body.querySelector('#typing-speed-tester-status');
      var target = '', startedAt = null, finished = false, liveTimer = null;
      function pickSentence() {
        var s;
        do { s = SENTENCES[Math.floor(Math.random() * SENTENCES.length)]; } while (SENTENCES.length > 1 && s === target);
        return s;
      }
      function stats() {
        var typed = input.value;
        var correct = 0;
        for (var i = 0; i < typed.length && i < target.length; i++) if (typed[i] === target[i]) correct++;
        var mins = startedAt ? (Date.now() - startedAt) / 60000 : 0;
        var wpm = mins > 0 ? (correct / 5) / mins : 0;
        var acc = typed.length ? correct / typed.length * 100 : 100;
        return { correct: correct, wpm: wpm, acc: acc, secs: startedAt ? (Date.now() - startedAt) / 1000 : 0 };
      }
      function showLive() {
        var s = stats();
        out.textContent = 'WPM: ' + fmt(s.wpm, 1) + ' · Accuracy: ' + fmt(s.acc, 1) + '% · Time: ' + fmt(s.secs, 1) + 's';
      }
      function startTest() {
        target = pickSentence();
        sentenceEl.textContent = target;
        input.value = ''; input.disabled = false; input.focus();
        startedAt = null; finished = false;
        if (liveTimer) clearInterval(liveTimer);
        liveTimer = setInterval(function () { if (startedAt && !finished) showLive(); }, 250);
        ctx.toast(status, 'Timer starts on your first keystroke. Type the sentence exactly.', true);
        out.textContent = 'WPM: — · Accuracy: — · Time: 0.0s';
      }
      function finishTest(auto) {
        if (finished || !startedAt) {
          if (!startedAt) { ctx.toast(status, 'Start typing first — the timer has not started yet.', false); return; }
          return;
        }
        finished = true;
        if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
        input.disabled = true;
        var s = stats();
        out.textContent = (auto ? 'Finished — you typed the full sentence!\n' : 'Finished!\n') +
          'WPM: ' + fmt(s.wpm, 1) + ' · Accuracy: ' + fmt(s.acc, 1) + '% · Time: ' + fmt(s.secs, 1) + 's\n' +
          'Correct characters: ' + s.correct + ' of ' + target.length +
          (input.value.length < target.length ? ' (you typed ' + input.value.length + ' characters)' : '');
        ctx.toast(status, 'Done! WPM ' + fmt(s.wpm, 1) + ', accuracy ' + fmt(s.acc, 1) + '%. Press Restart for a new sentence.', true);
      }
      input.addEventListener('input', function () {
        if (finished) return;
        if (!startedAt) startedAt = Date.now();
        showLive();
        if (input.value.length >= target.length) finishTest(true);
      });
      body.querySelector('#typing-speed-tester-start').addEventListener('click', startTest);
      body.querySelector('#typing-speed-tester-restart').addEventListener('click', startTest);
      body.querySelector('#typing-speed-tester-finish').addEventListener('click', function () { finishTest(false); });
    }
  });

})();
