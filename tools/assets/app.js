/* 오토툴즈 랩 무료 웹툴 — 공용 스크립트 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var won = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
  var num = function (v) { var n = parseFloat(String(v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; };
  var floor10 = function (n) { return Math.floor((n + 1e-6) / 10) * 10; };

  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var old = btn.textContent;
      btn.textContent = '복사됨 ✓';
      setTimeout(function () { btn.textContent = old; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  /* ───────────────────────── 1. 연봉 실수령액 ───────────────────────── */
  var TAX_CACHE = null;
  function taxTable() {
    if (TAX_CACHE) return TAX_CACHE;
    var raw = window.TAX_TABLE;
    if (!raw) return null;
    TAX_CACHE = { meta: raw, tax: raw.tax.split(',').map(Number) };
    return TAX_CACHE;
  }
  // 월 과세급여(원) → 간이세액표 구간 인덱스
  function taxRowIndex(wage) {
    if (wage < 1510000) return Math.max(0, Math.min(146, Math.floor((wage - 770000) / 5000)));
    if (wage < 3020000) return Math.max(147, Math.min(296, 147 + Math.floor((wage - 1510000) / 10000)));
    return Math.max(297, Math.min(645, 297 + Math.floor((wage - 3020000) / 20000)));
  }
  function tableIncomeTax(wage, family) {
    var t = taxTable();
    var fam = Math.max(1, Math.min(6, family | 0));
    if (!t) return 0;
    if (wage < 770000) return 0;
    var idx = taxRowIndex(wage);
    return t.tax[idx * 6 + (fam - 1)] || 0;
  }

  function initSalary() {
    var amount = $('s_amount'), dep = $('s_dependents'), kids = $('s_kids'), meal = $('s_meal');
    if (!amount) return;
    var buttons = document.querySelectorAll('[data-smode]');
    var mode = 'annual';
    Array.prototype.forEach.call(buttons, function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-smode');
        Array.prototype.forEach.call(buttons, function (x) { x.classList.toggle('on', x === b); });
        amount.value = mode === 'annual' ? '3600' : '300';
        calc();
      });
    });

    // 2026년 기준 근로자 부담 요율
    var RATE = { pension: 0.0475, health: 0.03595, ltcOfHealth: 0.1314, employ: 0.009 };
    var PENSION_MIN = 410000, PENSION_MAX = 6590000;
    var KID_CREDIT = [0, 12500, 29160, 54160];

    function floor10(n) { return Math.floor((n + 1e-6) / 10) * 10; }

    function calcOne(annualGross, family, kidCount, mealOn) {
      var nonTaxYear = mealOn ? 200000 * 12 : 0;
      var wage = Math.round(Math.max(0, annualGross - nonTaxYear) / 12);   // 월 과세급여

      var pensionBase = Math.min(Math.max(wage, PENSION_MIN), PENSION_MAX);
      var pension = floor10(pensionBase * RATE.pension);
      var health = floor10(wage * RATE.health);
      var ltc = floor10(health * RATE.ltcOfHealth);
      var employ = floor10(wage * RATE.employ);
      var insMonth = pension + health + ltc + employ;

      var incomeTax = tableIncomeTax(wage, family) - (KID_CREDIT[Math.min(3, kidCount | 0)] || 0);
      incomeTax = Math.max(0, incomeTax);
      var localTax = Math.floor(incomeTax * 0.1 / 10) * 10;

      var netMonth = wage - insMonth - incomeTax - localTax;
      return {
        wage: wage, pension: pension, health: health, ltc: ltc, employ: employ,
        insMonth: insMonth, incomeTax: incomeTax, localTax: localTax,
        netMonth: netMonth, netYear: netMonth * 12, taxMonth: incomeTax + localTax
      };
    }

    function calc() {
      var v = num(amount.value) * 10000;
      var family = parseInt(dep.value, 10) || 1;
      var kidsN = kids ? parseInt(kids.value, 10) || 0 : 0;
      var mealOn = meal.checked;
      var annual = mode === 'annual' ? v : v * 12;
      if (annual <= 0) {
        $('s_month_net').textContent = '—';
        $('s_year_net').textContent = '연봉을 입력해 주세요';
        return;
      }
      var r = calcOne(annual, family, kidsN, mealOn);
      $('s_month_net').textContent = won(r.netMonth);
      var extra = r.wage > 9980000 ? ' · 월 과세급여 1,000만원 초과는 표 마지막 구간 기준' : '';
      $('s_year_net').textContent = '연 실수령 ' + won(r.netYear) + '원 · 월 공제 ' + won(r.insMonth + r.taxMonth) + '원' + extra;
      $('s_b_gross').textContent = won(r.wage) + '원';
      $('s_b_pension').textContent = won(r.pension) + '원';
      $('s_b_health').textContent = won(r.health) + '원';
      $('s_b_ltc').textContent = won(r.ltc) + '원';
      $('s_b_employ').textContent = won(r.employ) + '원';
      $('s_b_tax').textContent = won(r.taxMonth) + '원';
      $('s_b_ins').textContent = won(r.insMonth + r.taxMonth) + '원';

      var rows = [3000, 4000, 5000, 6000, 8000, 10000];
      var html = '';
      rows.forEach(function (man) {
        var x = calcOne(man * 10000, family, kidsN, mealOn);
        html += '<tr><td>연봉 ' + won(man * 10000) + '원</td><td>' + won(x.netMonth) + '원</td><td>' + won(x.insMonth + x.taxMonth) + '원</td></tr>';
      });
      $('s_ref').innerHTML = html;
    }

    ['input', 'change'].forEach(function (ev) {
      amount.addEventListener(ev, calc);
      dep.addEventListener(ev, calc);
      if (kids) kids.addEventListener(ev, calc);
      meal.addEventListener(ev, calc);
    });
    calc();
  }

  /* ───────────────────────── 2. 더치페이 / 정산 ───────────────────────── */
  function initDutch() {
    var list = $('d_list');
    if (!list) return;
    var people = [
      { name: '나', paid: 0, ratio: 50 },
      { name: '친구', paid: 0, ratio: 50 }
    ];
    var ratioMode = false;

    var segs = document.querySelectorAll('[data-dmode]');
    Array.prototype.forEach.call(segs, function (b) {
      b.addEventListener('click', function () {
        ratioMode = b.getAttribute('data-dmode') === 'ratio';
        Array.prototype.forEach.call(segs, function (x) { x.classList.toggle('on', x === b); });
        $('d_ratio_hint').classList.toggle('hide', !ratioMode);
        render();
      });
    });

    function render() {
      list.innerHTML = '';
      people.forEach(function (p, i) {
        var box = document.createElement('div');
        box.className = 'person';
        var html = '<div class="prow">' +
          '<input type="text" value="' + (p.name || '').replace(/"/g, '&quot;') + '" placeholder="이름" data-f="name" data-i="' + i + '" aria-label="이름 ' + (i + 1) + '">' +
          (people.length > 2 ? '<button class="icon-btn" data-del="' + i + '" aria-label="삭제">×</button>' : '') +
          '</div><div class="row">' +
          '<div class="field" style="margin:0"><label>결제한 금액</label><div class="unit-wrap"><input type="number" inputmode="numeric" value="' + (p.paid || '') + '" placeholder="0" data-f="paid" data-i="' + i + '" aria-label="결제 금액 ' + (i + 1) + '"><span>원</span></div></div>' +
          (ratioMode ? '<div class="field" style="margin:0"><label>부담 비율</label><div class="unit-wrap"><input type="number" inputmode="numeric" value="' + (p.ratio || '') + '" placeholder="50" data-f="ratio" data-i="' + i + '" aria-label="부담 비율 ' + (i + 1) + '"><span>%</span></div></div>' : '') +
          '</div>';
        box.innerHTML = html;
        list.appendChild(box);
      });
      calc();
    }

    list.addEventListener('input', function (e) {
      var t = e.target;
      var i = t.getAttribute('data-i');
      if (i === null) return;
      var f = t.getAttribute('data-f');
      people[+i][f] = f === 'paid' || f === 'ratio' ? num(t.value) : t.value;
      calc();
    });
    list.addEventListener('click', function (e) {
      var d = e.target.getAttribute && e.target.getAttribute('data-del');
      if (d !== null && d !== undefined) {
        people.splice(+d, 1);
        render();
      }
    });
    $('d_add').addEventListener('click', function () {
      people.push({ name: '친구 ' + people.length, paid: 0, ratio: Math.round(100 / (people.length + 1)) });
      render();
    });
    $('d_reset').addEventListener('click', function () {
      people = [{ name: '나', paid: 0, ratio: 50 }, { name: '친구', paid: 0, ratio: 50 }];
      render();
    });

    function calc() {
      var total = people.reduce(function (s, p) { return s + (p.paid || 0); }, 0);
      var weights = ratioMode ? people.map(function (p) { return p.ratio || 0; }) : people.map(function () { return 1; });
      var wSum = weights.reduce(function (a, b) { return a + b; }, 0);
      if (wSum <= 0) weights = people.map(function () { return 1; }), wSum = people.length;

      $('d_total').textContent = won(total) + '원';
      $('d_count').textContent = people.length + '명';

      var dues = people.map(function (p, i) { return { name: p.name || ('참가자 ' + (i + 1)), paid: p.paid || 0, target: total * weights[i] / wSum }; });
      var diff = dues.map(function (d) { return { name: d.name, v: d.paid - d.target }; });

      var maxTarget = 0;
      dues.forEach(function (d) { if (d.target > maxTarget) maxTarget = d.target; });
      if (ratioMode) {
        $('d_per_label').textContent = '가장 많이 내는 사람';
        $('d_per').textContent = won(maxTarget) + '원';
      } else {
        $('d_per_label').textContent = '1인당';
        $('d_per').textContent = people.length ? won(total / people.length) + '원' : '—';
      }
      var detail = '';
      dues.forEach(function (d, i) {
        var gap = diff[i].v;
        detail += '<tr><td>' + d.name + '</td><td>' + won(d.target) + '원</td><td>' + won(d.paid || 0) + '원</td><td style="color:' + (gap < -1 ? '#D9694B' : (gap > 1 ? '#2E8B74' : '#6E7888')) + '">' +
          (Math.abs(gap) < 1 ? '0원' : (gap > 0 ? '+' : '−') + won(Math.abs(gap)) + '원') + '</td></tr>';
      });
      $('d_detail').innerHTML = detail;

      var creditors = diff.filter(function (x) { return x.v > 1; }).map(function (x) { return { name: x.name, v: x.v }; }).sort(function (a, b) { return b.v - a.v; });
      var debtors = diff.filter(function (x) { return x.v < -1; }).map(function (x) { return { name: x.name, v: -x.v }; }).sort(function (a, b) { return b.v - a.v; });

      var lines = [];
      var ci = 0, di = 0;
      var guard = 0;
      while (ci < creditors.length && di < debtors.length && guard++ < 200) {
        var amt = Math.min(creditors[ci].v, debtors[di].v);
        if (amt >= 1) lines.push({ from: debtors[di].name, to: creditors[ci].name, amt: Math.round(amt) });
        creditors[ci].v -= amt; debtors[di].v -= amt;
        if (creditors[ci].v < 1) ci++;
        if (debtors[di].v < 1) di++;
      }
      var box = $('d_lines');
      if (!lines.length) {
        box.innerHTML = '<div class="mini">지금은 정산할 금액이 없어요. 각자 결제한 금액을 넣어 주세요.</div>';
        $('d_copy').classList.add('hide');
        window.__dutchText = '';
      } else {
        box.innerHTML = lines.map(function (l) {
          return '<div class="split-line"><span>' + l.from + ' → ' + l.to + '</span><span class="amt">' + won(l.amt) + '원</span></div>';
        }).join('');
        $('d_copy').classList.remove('hide');
        window.__dutchText = lines.map(function (l) { return l.from + ' → ' + l.to + ' ' + won(l.amt) + '원'; }).join('\n');
      }
    }

    $('d_copy').addEventListener('click', function () { copyText(window.__dutchText || '', $('d_copy')); });
    render();
  }

  /* ───────────────────────── 3. 글자수·바이트 ───────────────────────── */
  function initTextCount() {
    var ta = $('t_text');
    if (!ta) return;

    function cp949Bytes(str) {
      var n = 0;
      for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c === 10) n += 1;
        else if (c < 0x80) n += 1;
        else if (c >= 0xD800 && c <= 0xDBFF) { n += 2; i++; }
        else n += 2;
      }
      return n;
    }
    var utf8 = function (s) {
      if (window.TextEncoder) return new TextEncoder().encode(s).length;
      return unescape(encodeURIComponent(s)).length;
    };

    function bars(len) {
      var targets = [[1000, '자기소개서 1,000자'], [2000, '자기소개서 2,000자'], [2200, '인스타그램 캡션 2,200자'], [280, 'X(트위터) 280자']];
      var html = '';
      targets.forEach(function (t) {
        var pct = Math.min(100, len / t[0] * 100);
        var over = len > t[0];
        html += '<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;font-size:12px;color:#6E7888">' +
          '<span>' + t[1] + '</span><span style="font-weight:700;color:' + (over ? '#D9694B' : '#2E8B74') + '">' + len + ' / ' + won(t[0]) + (over ? ' (초과)' : '') + '</span></div>' +
          '<div class="bar' + (over ? ' over' : '') + '"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>';
      });
      $('t_bars').innerHTML = html;
    }

    function calc() {
      var v = ta.value;
      var noSpace = v.replace(/\s/g, '');
      var noLine = v.replace(/\r?\n/g, '');
      var words = v.trim() ? v.trim().split(/\s+/).length : 0;
      var lines = v === '' ? 0 : v.split(/\r?\n/).length;
      var len = Array.from(v).length;

      $('t_all').textContent = won(len);
      $('t_nospace').textContent = won(Array.from(noSpace).length);
      $('t_noline').textContent = won(Array.from(noLine).length);
      $('t_words').textContent = won(words);
      $('t_lines').textContent = won(lines);
      $('t_utf8').textContent = won(utf8(v));
      $('t_cp949').textContent = won(cp949Bytes(v));
      bars(len);
    }
    ta.addEventListener('input', calc);
    $('t_clear').addEventListener('click', function () { ta.value = ''; calc(); ta.focus(); });
    $('t_paste').addEventListener('click', function () {
      if (!navigator.clipboard || !navigator.clipboard.readText) { ta.focus(); return; }
      navigator.clipboard.readText().then(function (t) { ta.value = t; calc(); }, function () { ta.focus(); });
    });
    calc();
  }

  /* ───────────────────────── 4. 숨은 구독료 ───────────────────────── */
  function initSubscription() {
    var list = $('sub_list');
    if (!list) return;

    var presets = [
      ['넷플릭스', 13500], ['유튜브 프리미엄', 14900], ['쿠팡 와우 멤버십', 7890], ['멜론 스트리밍', 10900],
      ['스포티파이 프리미엄', 10900], ['디즈니+', 9900], ['티빙', 13900], ['웨이브', 13900],
      ['네이버플러스 멤버십', 4900], ['배달의민족 배민클럽', 3990], ['ChatGPT Plus', 29000],
      ['밀리의 서재', 9900], ['리디셀렉트', 4900], ['노션 플러스', 15000], ['어도비 포토그래피', 11000],
      ['MS 365 퍼스널', 11900], ['iCloud+ 200GB', 3300], ['통신사 부가서비스', 5500]
    ];
    var items = presets.map(function (p) { return { name: p[0], price: p[1], on: false, waste: false }; });

    function render() {
      list.innerHTML = items.map(function (it, i) {
        return '<div class="subrow">' +
          '<label class="chk"><input type="checkbox" data-f="on" data-i="' + i + '"' + (it.on ? ' checked' : '') + ' aria-label="' + it.name + ' 구독 중"></label>' +
          '<span class="name">' + it.name + '</span>' +
          '<div class="price"><input type="number" inputmode="numeric" value="' + it.price + '" data-f="price" data-i="' + i + '" aria-label="' + it.name + ' 월 요금"></div>' +
          '<label class="chk waste"><input type="checkbox" data-f="waste" data-i="' + i + '"' + (it.waste ? ' checked' : '') + ' aria-label="' + it.name + ' 거의 안 씀">안 씀</label>' +
          '</div>';
      }).join('');
      calc();
    }

    list.addEventListener('change', function (e) {
      var t = e.target, i = t.getAttribute('data-i'), f = t.getAttribute('data-f');
      if (i === null) return;
      if (f === 'on') { items[+i].on = t.checked; }
      if (f === 'waste') { items[+i].waste = t.checked; if (t.checked) items[+i].on = true; }
      calc();
    });
    list.addEventListener('input', function (e) {
      var t = e.target, i = t.getAttribute('data-i'), f = t.getAttribute('data-f');
      if (i === null || f !== 'price') return;
      items[+i].price = num(t.value);
      calc();
    });

    function calc() {
      var total = 0, waste = 0, counted = 0;
      items.forEach(function (it) {
        if (!it.on) return;
        counted++;
        total += it.price;
        if (it.waste) waste += it.price;
      });
      $('sub_count').textContent = counted + '개';
      $('sub_month').textContent = won(total) + '원';
      $('sub_year').textContent = won(total * 12) + '원';
      $('sub_five').textContent = won(total * 12 * 5) + '원';
      $('sub_waste_month').textContent = won(waste) + '원';
      $('sub_waste_year').textContent = won(waste * 12) + '원';
      $('sub_waste_five').textContent = won(waste * 12 * 5) + '원';
      $('sub_waste_line').textContent = waste > 0
        ? '안 쓰는 구독 ' + won(waste) + '원/월 → 1년 ' + won(waste * 12) + '원, 5년 ' + won(waste * 60) + '원이 그냥 사라집니다.'
        : '‘안 씀’에 체크하면 1년·5년 낭비액을 바로 계산해 드려요.';
    }

    $('sub_add').addEventListener('click', function () {
      var name = prompt('구독 서비스 이름을 적어 주세요. (예: 헬스장 회원권)');
      if (!name) return;
      var price = num(prompt('월 요금(원)을 적어 주세요. 예: 9900', '9900'));
      items.push({ name: name.slice(0, 30), price: price, on: true, waste: false });
      render();
    });
    $('sub_reset').addEventListener('click', function () {
      items.forEach(function (it) { it.on = false; it.waste = false; });
      render();
    });
    render();
  }

  /* ───────────────────────── 5. SNS 줄바꿈 ───────────────────────── */
  function initSns() {
    var src = $('n_in');
    if (!src) return;
    var out = $('n_out');

    function convert() {
      var raw = src.value.replace(/\r\n?/g, '\n');
      var mode = document.querySelector('[data-nmode].on').getAttribute('data-nmode');
      var keepEnd = $('n_trim').checked;
      var squeeze = $('n_space').checked;
      var blankFix = $('n_blank').checked;

      var lines = raw.split('\n').map(function (l) {
        var s = squeeze ? l.replace(/[ \t]{2,}/g, ' ') : l;
        return keepEnd ? s.replace(/[ \t]+$/, '') : s;
      });

      var result;
      if (mode === 'oneline') {
        result = lines.map(function (l) { return l.trim(); }).filter(Boolean).join(' ');
      } else {
        var invisible = $('n_char').value === 'br' ? '\u2800' : '\u200B';
        result = lines.map(function (l) {
          if (blankFix && l.trim() === '') return '\u2800';
          if (mode === 'lines' && l !== '') return l + invisible;
          return l;
        }).join('\n');
        if (mode === 'lines') result = result.replace(/\u200B+$/g, '').replace(/\u2800+$/g, '');
      }
      out.value = result;
      var len = Array.from(result).length;
      $('n_count').textContent = won(len) + '자';
      $('n_from_len').textContent = Array.from(raw).length + '자';
    }

    src.addEventListener('input', convert);
    ['n_trim', 'n_space', 'n_blank', 'n_char'].forEach(function (id) { $(id).addEventListener('change', convert); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-nmode]'), function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(document.querySelectorAll('[data-nmode]'), function (x) { x.classList.toggle('on', x === b); });
        convert();
      });
    });
    $('n_copy').addEventListener('click', function () { copyText(out.value, $('n_copy')); });
    $('n_reset').addEventListener('click', function () { src.value = ''; convert(); src.focus(); });
    convert();
  }

  /* ───────────────────────── 6. QR 코드 ───────────────────────── */
  function initQr() {
    var input = $('q_text');
    if (!input) return;
    var canvas = $('q_canvas'), ctx = canvas.getContext('2d');
    var level = $('q_level');

    function draw() {
      var text = input.value.trim();
      var msg = $('q_msg');
      if (!text) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#F7F8FA';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        msg.textContent = '내용을 입력하면 QR 코드가 만들어집니다.';
        $('q_dl').classList.add('hide');
        return;
      }
      var qr;
      try {
        qr = QR.generate(text, level.value);
      } catch (e) {
        msg.textContent = e.message || 'QR 코드를 만들 수 없습니다.';
        $('q_dl').classList.add('hide');
        return;
      }
      var quiet = 4;
      var total = qr.size + quiet * 2;
      var scale = Math.floor(512 / total);
      var px = scale * total;
      canvas.width = px; canvas.height = px;
      canvas.style.width = '100%';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#111111';
      for (var y = 0; y < qr.size; y++) {
        for (var x = 0; x < qr.size; x++) {
          if (qr.modules[y][x]) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
        }
      }
      msg.innerHTML = '버전 ' + qr.version + ' · ' + qr.size + '×' + qr.size + ' 모듈 · 오류정정 ' + level.value + ' · <span style="color:#2E8B74;font-weight:700">오프라인 생성(서버 전송 없음)</span>';
      var dl = $('q_dl');
      dl.classList.remove('hide');
      dl.href = canvas.toDataURL('image/png');
      dl.download = 'qr-' + Date.now() + '.png';
    }
    input.addEventListener('input', draw);
    level.addEventListener('change', draw);
    Array.prototype.forEach.call(document.querySelectorAll('[data-qpreset]'), function (b) {
      b.addEventListener('click', function () {
        input.value = b.getAttribute('data-qpreset');
        draw();
      });
    });
    $('q_clear').addEventListener('click', function () { input.value = ''; draw(); input.focus(); });
    draw();
  }

  /* ─────────────────────── 7. 매장 예상 실수익·마진율 ─────────────────────── */
  function initMargin() {
    var rev = $('m_rev');
    if (!rev) return;
    var DAYS = 30;
    var mode = 'rate';
    var rateWrap = $('m_rate_wrap'), costWrap = $('m_cost_wrap');
    var rate = $('m_rate'), costIn = $('m_cost');
    var feeIn = $('m_fee'), rentIn = $('m_rent'), laborIn = $('m_labor'), goalIn = $('m_goal');

    function pct(n) { return (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '') + '%'; }
    function krw(n) { return (n < 0 ? '-' : '') + won(Math.abs(n)) + '원'; }
    function compact(n) {
      var a = Math.abs(n);
      if (a >= 100000000) return (a / 100000000).toFixed(a >= 1000000000 ? 0 : 1).replace(/\.0$/, '') + '억원';
      if (a >= 10000) return Math.round(a / 10000) + '만원';
      return won(a) + '원';
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-mmode]'), function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-mmode');
        Array.prototype.forEach.call(document.querySelectorAll('[data-mmode]'), function (x) {
          x.classList.toggle('on', x === b);
        });
        var s = num(rev.value);
        if (mode === 'rate') {
          rateWrap.style.display = '';
          costWrap.style.display = 'none';
          rate.value = (s > 0 && num(costIn.value) > 0) ? +(num(costIn.value) / s * 100).toFixed(1) : 0;
        } else {
          rateWrap.style.display = 'none';
          costWrap.style.display = '';
          costIn.value = Math.round(s * num(rate.value) / 100);
        }
        calc();
      });
    });

    function calc() {
      var sales = Math.max(0, num(rev.value));
      var rateV = Math.max(0, num(rate.value));
      var cogs = mode === 'rate' ? sales * rateV / 100 : Math.max(0, num(costIn.value));
      var feeRate = Math.max(0, num(feeIn.value));
      var fee = sales * feeRate / 100;
      var rent = Math.max(0, num(rentIn.value));
      var labor = Math.max(0, num(laborIn.value));
      var fixed = rent + labor;
      var variable = cogs + fee;
      var net = sales - variable - fixed;
      var margin = sales > 0 ? net / sales * 100 : 0;
      var cogsPct = sales > 0 ? cogs / sales * 100 : 0;
      var contrib = sales > 0 ? 1 - (variable / sales) : 0;

      $('m_net').textContent = won(net);
      $('m_net').style.color = net < 0 ? '#FF8E76' : '';
      $('m_margin').textContent = sales > 0 ? pct(margin) : '—';
      $('m_perday').textContent = krw(net / DAYS);
      $('m_b_sales').textContent = krw(sales);
      $('m_b_cogs').textContent = krw(cogs);
      $('m_cogs_pct').textContent = sales > 0 ? '(매출의 ' + pct(cogsPct) + ')' : '';
      $('m_b_fee').textContent = krw(fee);
      $('m_b_rent').textContent = krw(rent);
      $('m_b_labor').textContent = krw(labor);
      $('m_b_total').textContent = krw(variable + fixed);

      var total = Math.max(sales, 1);
      var varP = variable / total * 100, fixP = fixed / total * 100, netP = net / total * 100;
      $('m_leg_var').textContent = sales > 0 ? pct(varP) : '—';
      $('m_leg_fix').textContent = sales > 0 ? pct(fixP) : '—';
      $('m_leg_net').textContent = sales > 0 ? pct(netP) : '—';
      var bv = varP, bf = fixP, bn = netP;
      if (bv + bf > 100) { var sc = 100 / (bv + bf); bv *= sc; bf *= sc; bn = 0; }
      bn = Math.max(0, bn);
      $('m_bar_var').style.width = bv.toFixed(2) + '%';
      $('m_bar_fix').style.width = bf.toFixed(2) + '%';
      $('m_bar_net').style.width = bn.toFixed(2) + '%';

      var bepBar = $('m_bep_bar'), fill = $('m_bep_fill');
      if (contrib > 0.0001 && sales > 0) {
        var bepM = fixed / contrib, bepD = bepM / DAYS;
        $('m_bep_m').textContent = won(bepM);
        $('m_bep_d').textContent = won(bepD);
        var bepPct = bepM / sales * 100;
        fill.style.width = Math.min(100, bepPct).toFixed(2) + '%';
        bepBar.classList.toggle('over', sales < bepM);
        $('m_bep_line').innerHTML = sales >= bepM
          ? '지금 매출이 손익분기보다 <b>' + krw(sales - bepM) + '</b> 많습니다. 매출의 ' + Math.round(bepPct) + '%만 팔아도 본전입니다.'
          : '지금 매출은 손익분기보다 <b>' + krw(bepM - sales) + '</b> 모자랍니다. 하루 ' + krw((bepM - sales) / DAYS) + '을 더 팔아야 본전입니다.';
      } else {
        $('m_bep_m').textContent = '—';
        $('m_bep_d').textContent = '—';
        fill.style.width = '0%';
        bepBar.classList.remove('over');
        $('m_bep_line').innerHTML = sales > 0
          ? '원가율과 수수료율의 합이 100%를 넘어 <b>손익분기가 없습니다</b>. 팔수록 손해이니 원가나 수수료를 먼저 점검하세요.'
          : '매출을 입력하면 손익분기를 계산합니다.';
      }

      var goal = Math.max(0, num(goalIn.value));
      var badge = $('m_goal_badge');
      $('m_goal_show').textContent = goal > 0 ? krw(goal) : '미입력';
      if (contrib > 0.0001 && goal > 0 && sales > 0) {
        var needM = (fixed + goal) / contrib, needD = needM / DAYS;
        $('m_need_m').textContent = won(needM);
        $('m_need_d').textContent = won(needD);
        var gap = needM - sales;
        $('m_gap').textContent = (gap > 0 ? '' : '+') + compact(gap) + (gap > 0 ? ' 부족' : ' 여유');
        badge.textContent = gap > 0 ? '매출 ' + Math.ceil(gap / needM * 100) + '% 부족' : '이미 목표 달성';
        badge.className = 'tag ' + (gap > 0 ? 'bad' : 'ok');
        $('m_goal_line').innerHTML = gap > 0
          ? '지금 매출보다 <b>하루 ' + krw(gap / DAYS) + '</b>씩 더 팔면 월 ' + krw(goal) + '이 남습니다.'
          : '지금 매출이 목표에 필요한 매출보다 <b>' + krw(-gap) + '</b> 많습니다.';
      } else if (contrib > 0.0001 && goal > 0) {
        $('m_need_m').textContent = '—';
        $('m_need_d').textContent = '—';
        $('m_gap').textContent = '—';
        badge.textContent = '매출 입력 필요';
        badge.className = 'tag';
        $('m_goal_line').textContent = '매출을 입력하면 목표에 필요한 매출을 계산합니다.';
      } else {
        var needM2 = contrib > 0.0001 ? (fixed + goal) / contrib : 0;
        $('m_need_m').textContent = needM2 ? won(needM2) : '—';
        $('m_need_d').textContent = needM2 ? won(needM2 / DAYS) : '—';
        $('m_gap').textContent = '—';
        badge.textContent = needM2 ? '목표 미입력' : '계산 불가';
        badge.className = 'tag';
        $('m_goal_line').textContent = needM2
          ? '목표 순수익을 넣으면 필요한 하루 매출을 보여 줍니다. 지금은 ' + won(needM2) + '원(하루 ' + won(needM2 / DAYS) + '원)이면 본전입니다.'
          : '원가율과 수수료율의 합이 100%를 넘어 계산할 수 없습니다.';
      }

      function netAt(k) {
        var s = sales * k;
        var c = mode === 'rate' ? s * rateV / 100 : cogs;
        return s - c - (s * feeRate / 100) - fixed;
      }
      var rows = '';
      [0.8, 0.9, 1, 1.1].forEach(function (k) {
        var s = sales * k, n = netAt(k), r = s > 0 ? n / s * 100 : 0;
        var lab = k === 1 ? '지금 ' : (k < 1 ? '−' : '+') + Math.round(Math.abs(1 - k) * 100) + '% ';
        rows += '<tr' + (k === 1 ? ' class="on"' : '') + '><td>' + lab + won(s) + '원</td>'
          + '<td style="color:' + (n < 0 ? '#C0432B' : 'inherit') + '">' + krw(n) + '</td><td>' + (s > 0 ? pct(r) : '—') + '</td></tr>';
      });
      $('m_risk').innerHTML = rows;
    }

    Array.prototype.forEach.call([rev, rate, costIn, feeIn, rentIn, laborIn, goalIn], function (el) {
      el.addEventListener('input', calc);
      el.addEventListener('change', calc);
    });
    calc();
  }

  /* ─────────────────────── 8. 부가세·예상 세금 ─────────────────────── */
  var BRACKETS = [
    [14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000], [300000000, 0.38, 19940000], [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]
  ];
  var BR_LABEL = ['1,400만원 이하', '1,400만 ~ 5,000만원', '5,000만 ~ 8,800만원', '8,800만 ~ 1억 5,000만원',
                  '1억 5,000만 ~ 3억원', '3억 ~ 5억원', '5억 ~ 10억원', '10억원 초과'];

  function initBiztax() {
    var salesIn = $('b_sales');
    if (!salesIn) return;
    var type = 'normal', period = 'month';

    function krw(n) { return (n < 0 ? '-' : '') + won(Math.abs(n)) + '원'; }

    Array.prototype.forEach.call(document.querySelectorAll('[data-bmode]'), function (b) {
      b.addEventListener('click', function () {
        type = b.getAttribute('data-bmode');
        Array.prototype.forEach.call(document.querySelectorAll('[data-bmode]'), function (x) {
          x.classList.toggle('on', x === b);
        });
        calc();
      });
    });

    function bracketTable(idx) {
      var out = '';
      for (var i = 0; i < BRACKETS.length; i++) {
        out += '<tr' + (i === idx ? ' class="on"' : '') + '><td>' + BR_LABEL[i] + '</td><td>'
          + Math.round(BRACKETS[i][1] * 100) + '%</td></tr>';
      }
      $('b_brackets').innerHTML = out;
    }

    function calc() {
      var mult = period === 'month' ? 12 : (period === 'half' ? 2 : 1);
      var entered = Math.max(0, num(salesIn.value));
      var vatIncl = $('b_vat').checked;
      var annualEntered = entered * mult;
      var annualGross = vatIncl ? annualEntered : annualEntered * 1.1;
      var annualSupply = vatIncl ? annualEntered / 1.1 : annualEntered;
      var purGross = Math.max(0, num($('b_pur').value)) * mult;
      var purSupply = purGross / 1.1;
      var vr = parseInt($('b_ind').value, 10) || 15;
      var cardPct = Math.max(0, Math.min(100, num($('b_cardpct').value)));
      var expAnnual = Math.max(0, num($('b_exp').value));

      var salesTax, purCredit;
      if (type === 'normal') {
        salesTax = annualSupply * 0.10;
        purCredit = purSupply * 0.10;
        $('b_l_salestax').textContent = '매출세액 (공급가액 × 10%)';
        $('b_l_pur').textContent = '매입세액 (매입 공급가액 × 10%)';
      } else {
        salesTax = annualGross * vr / 100 * 0.10;
        purCredit = purGross * 0.005;
        $('b_l_salestax').textContent = '매출세액 (공급대가 × ' + vr + '% × 10%)';
        $('b_l_pur').textContent = '매입 공제 (매입액 × 0.5%)';
      }

      var raw = salesTax - purCredit;
      var before = Math.max(0, raw);
      var cardRaw = annualGross * cardPct / 100 * 0.013;
      var cardCredit = $('b_card').checked ? Math.min(cardRaw, 10000000) : 0;
      cardCredit = Math.min(cardCredit, before);
      var exempt = type === 'simple' && annualGross > 0 && annualGross < 48000000;
      var pay = exempt ? 0 : Math.max(0, before - cardCredit);

      $('b_pay').textContent = won(pay);
      $('b_sub').innerHTML = (type === 'normal' ? '일반과세자 · 6개월마다 신고' : '간이과세자 · 1월에 연 1회 신고')
        + '<br>6개월 기준 약 <b>' + won(pay / 2) + '원</b> · 연 매출(공급대가) <b>' + won(annualGross) + '원</b>'
        + (type === 'simple' ? ' · 부가가치율 ' + vr + '%' : '');
      $('b_b_gross').textContent = krw(annualGross);
      $('b_b_supply').textContent = krw(annualSupply);
      $('b_b_salestax').textContent = krw(salesTax);
      $('b_b_pur').textContent = (raw < 0 ? '' : '−') + won(purCredit) + '원';
      $('b_b_card').textContent = cardCredit > 0 ? '−' + won(cardCredit) + '원' : '0원';
      $('b_b_pay').textContent = krw(pay);

      var alerts = [];
      if (exempt) {
        alerts.push('연 매출(공급대가) 4,800만원 미만인 간이과세자라 <b>부가세 납부의무가 면제</b>됩니다(부가가치세법 제69조). 아래 표는 0원으로 표시했습니다.');
      }
      if (type === 'simple' && annualGross >= 104000000) {
        alerts.push('연 매출 1억 400만원 이상이라 <b>다음 해 7월 1일부터 일반과세자로 전환</b>됩니다(부가가치세법 시행령 제109조).');
      }
      if (type === 'normal' && annualGross > 0 && annualGross < 104000000) {
        alerts.push('이 매출 규모는 <b>간이과세자 기준(연 1억 400만원 미만)</b>에 해당합니다. 위에서 ‘간이과세자’를 눌러 납부액을 비교해 보세요.');
      }
      if (raw < 0) {
        alerts.push('매입세액이 매출세액보다 많아 약 <b>' + krw(-raw) + '</b> 환급이 예상됩니다. 카드 발행세액공제는 납부세액이 없어 반영하지 않았습니다.');
      }
      if ($('b_card').checked && cardRaw > 10000000) {
        alerts.push('카드·현금영수증 발행세액공제는 연 <b>1,000만원 한도</b>까지만 공제됩니다(부가가치세법 제46조).');
      }
      var box = $('b_alert');
      if (alerts.length) {
        box.innerHTML = alerts.join('<br>');
        box.classList.remove('hide');
      } else {
        box.innerHTML = '';
        box.classList.add('hide');
      }

      var netAnnual = annualSupply - purSupply - expAnnual;
      var taxable = Math.max(0, netAnnual);
      var bi = 0, brk = BRACKETS[0];
      for (var i = 0; i < BRACKETS.length; i++) {
        if (taxable <= BRACKETS[i][0]) { bi = i; brk = BRACKETS[i]; break; }
      }
      var incomeTax = taxable > 0 ? floor10(Math.max(0, taxable * brk[1] - brk[2])) : 0;
      var localTax = floor10(incomeTax * 0.1);

      $('b_net').textContent = won(netAnnual);
      $('b_net').style.color = netAnnual < 0 ? '#C0432B' : '';
      $('b_bracket').innerHTML = taxable > 0
        ? BR_LABEL[bi] + '<br><span style="font-size:12px;font-weight:600;color:#6E7888">세율 ' + Math.round(brk[1] * 100) + '%</span>'
        : '순이익 없음';
      $('b_i_supply').textContent = krw(annualSupply);
      $('b_i_pur').textContent = '−' + won(purSupply) + '원';
      $('b_i_exp').textContent = '−' + won(expAnnual) + '원';
      $('b_i_net').textContent = krw(netAnnual);
      $('b_i_tax').textContent = krw(incomeTax);
      $('b_i_local').textContent = krw(localTax);
      $('b_i_total').textContent = krw(incomeTax + localTax);
      bracketTable(taxable > 0 ? bi : -1);
    }

    $('b_period').addEventListener('change', function () { period = $('b_period').value; calc(); });
    Array.prototype.forEach.call([salesIn, $('b_pur'), $('b_cardpct'), $('b_exp')], function (el) {
      el.addEventListener('input', calc);
      el.addEventListener('change', calc);
    });
    ['b_vat', 'b_card'].forEach(function (id) { $(id).addEventListener('change', calc); });
    $('b_ind').addEventListener('change', calc);
    calc();
  }

  function boot() {
    initSalary();
    initDutch();
    initTextCount();
    initSubscription();
    initSns();
    initQr();
    initMargin();
    initBiztax();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
