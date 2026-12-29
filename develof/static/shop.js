// 쇼핑몰 제작 화면(/shop/) - 관리자 페이지 그림 바꾸기, 제작비 계산, 고른 값을 신청 화면에 넘기기
(function () {
  'use strict';
  var root = document.querySelector('[data-sale]');
  if (!root) return;
  // 금액은 원. 빌드 때 값으로 시작하고 판매 서버 답을 받으면 바꿈. say 는 그 언어의 말
  var sale = JSON.parse(root.dataset.sale), say = sale.say, count = { goods: 0, page: 0 };
  var MONEY = ['base', 'card', 'card_total', 'goods_price', 'page_price', 'move', 'month', 'year', 'join', 'yearly', 'booking', 'holiday', 'domain'];
  function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
  function one(s) { return root.querySelector(s); }
  function num(text, n) { return text.replace('{n}', n); }
  function won(n) { return say.man && !(n % 10000) ? num(say.man, n / 10000) : num(say.won, n.toLocaleString('en-US')); }
  function step(k) { return k === 'goods' ? sale.goods_step : 1; }

  var tabs = all('[data-tab]'), pics = all('[data-pic]');
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x, j) { x.setAttribute('aria-pressed', String(i === j)); });
      pics.forEach(function (x, j) { x.classList.toggle('on', i === j); });
    });
  });

  // 계약금 계산은 신청 화면(go_ko.js)과 같은 식
  function draw() {
    var card = one('[name=pay]:checked').value === 'card', move = one('[name=move]').checked;
    var lines = [[say.shop, sale.base]], bundles = count.goods / sale.goods_step;
    if (card) lines.push([say.card, sale.card]);
    if (count.goods) lines.push([num(say.goods, count.goods), bundles * sale.goods_price]);
    if (count.page) lines.push([num(say.page, count.page), count.page * sale.page_price]);
    if (move) lines.push([say.move, sale.move]);
    var total = lines.reduce(function (n, x) { return n + x[1]; }, 0), deposit = Math.ceil(total * sale.percent / 1000000) * 10000;
    one('[data-lines]').innerHTML = lines.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + won(x[1]) + '</dd></div>'; }).join('');
    one('[data-total]').textContent = won(total);
    one('[data-dep]').textContent = won(deposit);
    one('[data-bal]').textContent = won(total - deposit);
    all('[data-q]').forEach(function (box) {
      var k = box.dataset.q, buttons = box.querySelectorAll('button');
      box.querySelector('output').textContent = k === 'goods' ? num(say.goods_n, sale.goods_in + count.goods) : num(say.page_n, count.page);
      buttons[0].disabled = !count[k];
      buttons[1].disabled = count[k] >= sale[k + '_top'];
    });
    // 신청 화면이 #d= 에서 읽는 이름, goods 는 묶음 수
    var href = say.go + '#d=' + btoa(JSON.stringify({ plan: 'shop', trade: 'flower', pay: card ? 'card' : 'bank', goods: bundles, page: count.page, move: move }));
    all('[data-sk-go]').forEach(function (a) { a.setAttribute('href', href); });
  }
  all('[data-q]').forEach(function (box) {
    var k = box.dataset.q;
    Array.prototype.forEach.call(box.querySelectorAll('button'), function (b, i) {
      b.addEventListener('click', function () {
        count[k] = Math.max(0, Math.min(sale[k + '_top'], count[k] + (i ? step(k) : -step(k))));
        draw();
      });
    });
  });
  root.addEventListener('change', draw);
  addEventListener('pageshow', draw);  // 뒤로 가기로 되살아난 선택값과 금액 맞춤
  draw();

  // /api/offers 의 답 가운데 화면에 쓰는 값. 계산에 필요한 값이 빠진 답은 버리고 빌드 때 값 유지
  function read(d) {
    function by(list, id) { return (list || []).filter(function (x) { return x.id === id; })[0] || {}; }
    var shop = by(d.products, 'shop'), goods = by(d.quantities, 'goods'), page = by(d.quantities, 'page'), pg = d.pg_fees || {}, refund = d.refund || {};
    var next = { base: shop.price, card: by(d.switches, 'card').price, move: by(d.switches, 'move').price, percent: d.deposit_percent,
      goods_price: goods.price, goods_step: goods.step, goods_in: (goods.included || {}).shop, page_price: page.price };
    if (Object.keys(next).some(function (k) { return typeof next[k] !== 'number'; }) || !(next.percent > 0) || !(next.goods_step > 0)) return;
    next.card_total = next.base + next.card;
    next.rest = 100 - next.percent;
    var more = { goods_top: goods.max && goods.max.shop - next.goods_in, page_top: page.max && page.max.shop, month: shop.second_year_monthly, year: shop.second_year_yearly,
      join: pg.join_fee, yearly: pg.yearly_fee, rate: pg.rate_percent, edits: by(d.tiers, 'care').edits, booking: by(d.products, 'booking').price };
    Object.keys(more).forEach(function (k) { if (typeof more[k] === 'number') next[k] = more[k]; });
    Object.keys(next).forEach(function (k) { sale[k] = next[k]; });
    all('[data-v]').forEach(function (e) { var k = e.dataset.v; e.textContent = MONEY.indexOf(k) >= 0 ? won(sale[k]) : sale[k]; });
    all('[data-refund]').forEach(function (e) { var n = refund[e.dataset.refund]; if (typeof n === 'number') e.textContent = say.refund[n] || n + '%'; });
    Object.keys(count).forEach(function (k) { count[k] = Math.min(sale[k + '_top'], Math.ceil(count[k] / step(k)) * step(k)); });
    draw();
  }
  fetch('/api/offers').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d) read(d); }).catch(function () {});
})();
