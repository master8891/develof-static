// 제작비 화면(/plans/) - 고른 상품과 선택에 따른 금액, 막대, 비교 구역, 제작 의뢰 주소
(function () {
  'use strict';
  var root = document.querySelector('[data-sale]');
  if (!root) return;
  // 금액(won)은 원. 빌드 때 값으로 시작하고 판매 서버 답을 받으면 바꿈
  var sale = JSON.parse(root.dataset.sale), say = sale.text;
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  function one(s) { return root.querySelector(s); }
  // 다른 언어의 금액 표기는 신청 화면(go_ko.js)과 같은 식
  function won(n) {
    if (say.won) return say.won.replace('{n}', n.toLocaleString('en-US'));
    return !n ? '0원' : n % 10000 ? n.toLocaleString('ko-KR') + '원' : (n / 10000).toLocaleString('ko-KR') + '만원';
  }
  function pick(name) { return one('[name=' + name + ']:checked').value; }
  function choice(name, value) { return one('[name=' + name + '][value=' + value + ']'); }
  function add(name, words) { one('[data-add=' + name + ']').textContent = words; }

  // 제작 의뢰 주소를 함께 받는 화면 안 단추와 맨 위 메뉴 단추. 채운 단추는 첫 화면 것 하나라 메뉴는 테두리
  var menu = document.querySelector('.top .btn');
  menu.classList.add('ghost');
  var links = all('[data-go]').concat(menu);

  // 바뀐 금액은 app.js 의 강조 표시와 함께
  function write(e, words) {
    if (e.textContent && e.textContent !== words && typeof glow === 'function') glow(e);
    e.textContent = words;
  }

  function draw() {
    var m = sale.won;
    // 준비 중인 3D 와 카드 결제는 고를 수 없음 - 신청 화면과 같은 기준
    [['three', 'render', 'none'], ['three', 'walk', 'none'], ['card', 'yes', 'no']].forEach(function (x) {
      var box = choice(x[0], x[1]);
      box.disabled = !!sale.soon[x[0] === 'card' ? 'card' : x[1]];
      if (box.disabled && box.checked) choice(x[0], x[2]).checked = true;
    });
    var kind = pick('kind'), shop = kind === 'shop';
    var three = shop ? 'none' : pick('three'), card = shop && pick('card') === 'yes', move = one('[name=move]').checked;
    var month = m[kind + '_month'], monthly = month > 0 && pick('cycle') === 'month';
    var total = m[kind] + (three === 'none' ? 0 : m[kind + '_' + three]) + (card ? m.card : 0) + (move ? m.move : 0);
    // 계약금 올림은 신청 화면(go_ko.js)과 같은 식
    var deposit = Math.ceil(total * sale.num.percent / 1000000) * 10000, year = monthly ? month * 12 : m[kind + '_year'];

    if (!shop) ['render', 'walk'].forEach(function (k) { add(k, sale.soon[k] ? say.soon : '+' + won(m[kind + '_' + k])); });
    add('card', sale.soon.card ? say.soon : '+' + won(m.card));
    if (month) {
      add('year', say.year.replace('{won}', won(m[kind + '_year'])));
      add('less', m[kind + '_save'] ? say.less.replace('{won}', won(m[kind + '_save'])) : '');
      add('month', say.month.replace('{won}', won(month)));
    }
    root.dataset.cycle = pick('cycle');
    choice('turn', pick('cycle')).checked = true;
    all('[data-only]').forEach(function (e) { e.hidden = e.dataset.only.split(' ').indexOf(kind) < 0; });

    var amounts = [deposit, total - deposit, year, year], top = Math.max.apply(null, amounts);
    all('[data-bar]').forEach(function (bar, i) {
      write(bar.querySelector('b'), won(amounts[i]));
      bar.querySelector('i').style.setProperty('--h', amounts[i] / top);
    });
    all('[data-later]').forEach(function (e) { e.textContent = monthly ? say.month.replace('{won}', won(month)) : say.upkeep; });
    write(one('[data-sum]'), won(total + year * 2));
    // 신청 화면이 #d= 에서 읽는 이름
    var to = say.go + '#d=' + btoa(JSON.stringify({ plan: kind, three: three, pay: card ? 'card' : 'bank', move: move, term: monthly ? 'month' : 'year' }));
    links.forEach(function (a) { a.setAttribute('href', to); });
  }

  // /api/offers 의 답. 계산에 필요한 값이 빠진 답은 버리고 빌드 때 값 유지
  function read(d) {
    function by(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0] || {}; }
    var next = { card: by(d.switches, 'card').price, move: by(d.switches, 'move').price };
    ['booking', 'shop', 'intro'].forEach(function (k) {
      var p = by(d.products, k);
      next[k] = p.price;
      next[k + '_year'] = p.second_year_yearly;
      next[k + '_month'] = p.second_year_monthly || 0;
      next[k + '_save'] = Math.max(next[k + '_month'] * 12 - next[k + '_year'], 0);
    });
    ['render', 'walk'].forEach(function (k) {
      var prices = by(d.three_d, k).prices || {};
      next['booking_' + k] = prices.booking;
      next['intro_' + k] = prices.intro;
    });
    if (Object.keys(next).some(function (k) { return typeof next[k] !== 'number'; }) || !(d.deposit_percent > 0)) return;
    var pg = d.pg_fees || {}, refund = d.refund || {};
    var more = { join: pg.join_fee, yearly: pg.yearly_fee }, count = { goods: (by(d.quantities, 'goods').included || {}).shop, rate: pg.rate_percent };
    (d.tiers || []).forEach(function (t) { more[t.id + '_month'] = t.monthly; more[t.id + '_year'] = t.yearly; more[t.id + '_save'] = t.monthly * 12 - t.yearly; more[t.id + '_twelve'] = t.monthly * 12; count[t.id + '_edits'] = t.edits; });
    Object.keys(more).forEach(function (k) { if (typeof more[k] === 'number') next[k] = more[k]; });
    Object.keys(next).forEach(function (k) { sale.won[k] = next[k]; });
    Object.keys(count).forEach(function (k) { if (typeof count[k] === 'number') sale.num[k] = count[k]; });
    sale.num.percent = d.deposit_percent;
    [].concat(d.three_d, d.switches, d.tiers || []).forEach(function (x) { sale.soon[x.id] = x.status === '준비 중'; });
    all('[data-v]').forEach(function (e) { e.textContent = won(sale.won[e.dataset.v]); });
    all('[data-n]').forEach(function (e) { e.textContent = sale.num[e.dataset.n].toLocaleString('ko-KR'); });
    all('[data-soon]').forEach(function (e) { e.hidden = !sale.soon[e.dataset.soon]; });
    all('[data-refund]').forEach(function (e) { var n = refund[e.dataset.refund]; if (typeof n === 'number') e.textContent = say.refund[n] || n + '%'; });
    draw();
  }

  root.addEventListener('change', function (e) {
    if (e && e.target && e.target.name === 'turn') choice('cycle', e.target.value).checked = true;  // 유지보수비 구역의 월, 1년 단추는 위 계산과 같은 선택
    draw();
  });
  addEventListener('pageshow', draw);  // 뒤로 가기로 되살아난 선택값과 금액 맞춤
  var asked = /[?&]plan=(booking|shop|intro)(&|$)/.exec(location.search);  // 첫 화면에서 고른 상품
  if (asked) choice('kind', asked[1]).checked = true;
  draw();
  // 움직임 줄이기와 데이터 절약에서는 사진만
  var film = one('video');
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches && !(navigator.connection && navigator.connection.saveData)) {
    film.src = film.dataset.src;
    var playing = film.play();
    if (playing) playing.catch(function () {});
  }
  fetch('/api/offers').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d) read(d); }).catch(function () {});
})();
