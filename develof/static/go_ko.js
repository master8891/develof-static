// 13개 언어 제작 의뢰 화면 - 왼쪽 고르기, 가운데 시안, 오른쪽 금액. 문구는 go.ko.* 를 언어별로 받음
(function () {
  'use strict';
  var form = document.getElementById('apply');
  if (!form) return;
  var said = form.dataset, built = JSON.parse(decodeURIComponent(said.sale)), text = built.text, K = built.ko;  // K: go.ko.* 문구, text.won 과 text.memo 는 다른 언어에만
  var PLANS = built.ids.plans, QTY = built.ids.qty, THREE = built.ids.three, SWITCHES = ['card', 'move'];
  var LOOKS = built.design, TRADES = built.trades, COLOR = '#0F6B4A', NEED = { booking: 'book', shop: 'goods' };
  var BLOCKS = ['about', 'photos', 'book', 'price', 'map'], WORDS = ['title', 'sub', 'about'];
  // 고친 글의 이름(업종/항목) - 왼쪽 칸의 셋과 시안에서만 고치는 가격, 상품, 질문
  var MARK = /^([a-z]+)\/(title|sub|about|faq[0-3]|price\d[0-2]|goods\d[01])$/;
  var CALLS = ['tel', 'kakao', 'sms', 'email', 'insta'], TABS = ['kind', 'look', 'text', 'info', 'more'];
  var LINKS = Object.keys(built.ids.links);  // 숙소가 함께 쓰는 예약 사이트. 값은 [사이트 이름, 금액 줄의 이름]
  var LINES = ['plan', 'three_d', 'space', 'card', 'goods', 'page'].concat(LINKS, 'move');
  // 배치 화면(/space/editor/)이 브라우저에 남기는 배치의 이름과, 주문에 담는 길이 상한
  var PLOT = 'space-editor', PLOT_MAX = 8000;
  // 문의 글의 길이 상한(서버 contact.py 의 message)과 시안에서만 고치는 글의 이름 - 읽는 사람은 관리자
  var MESSAGE_MAX = 5000, EDITS = ['price', 'goods', 'faq'], FIELDS = { price: ['이름', '설명', '금액'], goods: ['이름', '금액'] };
  // price: 판매 자료. 받기 전과 못 받은 때는 빌드 때 넣은 값. sale: loading | open | closed | down, fixed: 409 로 받은 서버 합계
  var price = read(built.offers), sale = 'loading', seller = null, fixed = null, way = 'apply', sent = false, busy = false, last = '', requestId = '', account = '';
  var owners = [], limit = null, bizPicked = false;
  // 업종이나 상품이 정해졌는지 - 정해지기 전에는 금액 대신 안내 문구
  var known = !!said.plan;
  // 업종을 손님이나 주소가 골랐는지 - 고르기 전의 S.trade 는 시안의 예시
  var traded = !!said.plan;
  // 상품을 손님이나 주소가 직접 골랐는지 - 업종에 딸려 온 상품은 '다른 가게'로 바꾸면 다시 물음
  var planned = false;
  // 고른 값 - 시안 링크에 담는 것
  var LOGOS = { bold: '굵은 글자', seal: '첫 글자 도장', line: '테두리 글자' };  // 첫 화면에서 고른 로고 시안. 이름은 문의 글용
  var S = { name: '', logo: '', trade: said.trade, plan: said.plan, concept: 'wide', color: COLOR, three: said.three, pay: 'bank', move: false, links: [],
    space: 0, goods: 0, page: 0, blocks: BLOCKS.slice(), term: 'year', show: ['tel', 'kakao'], text: {},
    craft: said.craft === '1' };  // 공방 주소나 공방 샘플로 온 '다른 가게' - 업종 칸은 '공방'
  // 가게 정보 - 이 화면의 기억과 신청 요청의 본문에만. 링크, 주소창, 브라우저 보관에서 제외
  var I = {};
  // 화면 칸마다 서버 칸 이름, 서버 오류 글의 칸 이름, 형식
  var SHOP = { tel: ['phone', '연락처'], kakao: ['kakao', '카카오톡 채널', 'link'], sms: ['sms', '문자'], email: ['email', '메일', 'email'],
    insta: ['insta', '인스타그램', 'link'], addr: ['address', '주소'], hours: ['hours', '영업시간'], owner: ['owner', '대표자'],
    bizno: ['biz_no', '사업자등록번호', 'bizno'], mailorder: ['mail_order_no', '통신판매업 신고번호'], bank: ['bank', '은행'],
    holder: ['account_holder', '예금주'], account: ['account_no', '계좌번호', 'account'],
    web: ['domain', '원하는 주소(도메인)'], alarm: ['alerts', '카톡과 문자 알림'] };
  var used = { booking: 'pension', shop: 'flower' };  // 상품을 바꿀 때 돌아갈 업종
  used[TRADES[said.trade].plan] = said.trade;
  var photo = '', size = typeof innerWidth === 'number' && innerWidth <= 760 ? 'phone' : 'pc', screen = 'site', spot, painted = '', before = 0, at = 'kind';
  var shown = {}, moving = {};  // 금액 움직임의 마지막 값
  var thumbWait;  // 작은 시안을 잠시 뒤에 다시 그리는 예약

  function one(s) { return form.querySelector(s); }
  function all(s) { return Array.prototype.slice.call(form.querySelectorAll(s)); }
  function val(name) { return one('[name=' + name + ']').value.trim(); }
  function koWon(n) { return !n ? '0원' : n % 10000 ? n.toLocaleString('ko-KR') + '원' : (n / 10000).toLocaleString('ko-KR') + '만원'; }
  function won(n) { return text.won ? text.won.replace('{n}', n.toLocaleString('en-US')) : koWon(n); }
  function fill(s, values) { return s.replace(/\{(\w+)\}/g, function (m, k) { return values[k]; }); }
  function put(name, value) { all('[data-sum="' + name + '"]').forEach(function (e) { e.textContent = value; }); }
  function set(selector, value) { one(selector).textContent = value; }
  // 움직임 줄이기 설정이거나 그릴 수 없는 곳은 바로 바뀜
  function still() { return typeof matchMedia !== 'function' || typeof requestAnimationFrame !== 'function' || matchMedia('(prefers-reduced-motion:reduce)').matches; }
  function hit(e, box) { if (typeof glow === 'function') glow(box ? e.closest(box) : e); }  // app.js 의 바뀐 칸 강조
  function money(name, value) {
    var from = shown[name];
    function write(n) { put(name, n ? won(n) : ''); }
    if (from === value && moving[name]) return;
    shown[name] = value;
    if (from && value && from !== value) all('[data-sum="' + name + '"]').forEach(function (e) { hit(e); });
    moving[name] = !!(from && value && from !== value && !still());
    if (!moving[name]) { write(value); return; }
    var start = null;
    requestAnimationFrame(function step(now) {
      if (shown[name] !== value) return;
      if (start === null) start = now;
      var k = Math.min(1, (now - start) / 480);
      write(k < 1 ? Math.round((from + (value - from) * (1 - Math.pow(1 - k, 4))) / 10000) * 10000 : value);
      if (k < 1) requestAnimationFrame(step); else moving[name] = false;
    });
  }
  // 합계가 바뀌면 차액을 잠깐 표시
  function diff(total) {
    var d = before && total ? total - before : 0, e = one('[data-diff]');
    before = total;
    if (!d) return;
    e.textContent = (d > 0 ? '+' : '-') + won(Math.abs(d));
    if (e.animate && !still()) e.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none', offset: .2 },
      { opacity: 1, transform: 'none', offset: .75 }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 1700, easing: 'ease-out' });
  }

  // /api/offers 의 답을 화면 모양으로. 화면에 있는 항목이 빠진 답은 실패 처리
  function read(d) {
    function byId(list, field) { var out = {}; list.forEach(function (x) { out[x.id] = field ? x[field] : x; }); return out; }
    var next = { items: byId(d.products), plans: byId(d.products, 'price'), qty: byId(d.quantities), switches: byId(d.switches),
      three: {}, percent: d.deposit_percent, tiers: d.tiers || [], pg: d.pg_fees || null };
    d.three_d.forEach(function (x) { next.three[x.id] = { plans: x.prices, space: x.space_price, status: x.status, name: x.name }; });
    var missing = [[PLANS, next.plans], [QTY, next.qty], [THREE, next.three], [SWITCHES, next.switches]]
      .some(function (x) { return x[0].some(function (k) { return x[1][k] === undefined; }); });  // 0원은 정상 값
    if (missing || !(next.percent > 0)) throw new Error('offers');
    return next;
  }
  // 서버가 '준비 중'으로 답한 항목
  function soon(x) { return !!x && x.status === '준비 중'; }
  function allowed(k, id) { var x = price.switches[k]; return !!x && !soon(x) && (!x.plans || x.plans.indexOf(id) >= 0); }
  // 예약 사이트 연결은 숙소만. 아직 옵션이 없는 옛 서버에서는 숨김
  function stays() { return S.plan === 'booking' && TRADES[S.trade].stay; }
  function linkable(k) { return stays() && allowed(k, S.plan); }
  function linked() { return LINKS.filter(function (k) { return S.links.indexOf(k) >= 0 && linkable(k); }); }
  function label(x, fallback) { return (!text.won && x && x.name) || fallback; }  // 서버 이름은 한국어
  function item() { return S.plan ? price.items[S.plan] : null; }
  // 포함 수량을 뺀 추가 수량 - 묶음 단위로 올리고 최대까지
  function extra(k, n) {
    var rule = price.qty[k], plan = S.plan in rule.included ? S.plan : Object.keys(rule.included)[0];
    return n > 0 ? Math.min(Math.ceil(n / rule.step) * rule.step, rule.max[plan] - rule.included[plan]) : 0;
  }
  // 수량 한 묶음의 금액 - 3D 공간은 고른 3D 를 따름
  function unit(k) { return k === 'space' ? price.three[S.three].space : price.qty[k].price; }
  // 가게 이름 14자 - 글자 단위
  function cut(s) { return Array.from(String(s || '')).slice(0, 14).join(''); }

  // 준비 중인 상품과 3D 는 눌러도 링크로 와도 고를 수 없음
  function gate() {
    if (S.plan && soon(price.items[S.plan])) S.plan = '';
    if (soon(price.three[S.three])) S.three = 'none';
  }
  // 고른 상품에 맞게 정리: 업종은 상품에 맞는 것만, 예약은 달력, 쇼핑몰은 상품이 꼭 들어가고 3D 는 쇼핑몰에 없음
  function tidy() {
    if (S.plan && S.plan !== 'intro' && TRADES[S.trade].plan) {  // '다른 가게'는 어느 상품에나 맞음
      if (TRADES[S.trade].plan !== S.plan) S.trade = used[S.plan];
      used[S.plan] = S.trade;
    }
    if (S.plan && !(S.plan in price.three[S.three].plans)) S.three = 'none';
    if (!S.plan || !allowed('card', S.plan)) S.pay = 'bank';
    if (!(item() && item().second_year_monthly)) S.term = 'year';
    var need = NEED[S.plan || (known ? '' : TRADES[S.trade].plan)];  // 고르기 전에는 예시 업종의 내용 순서 유지
    var b = S.blocks.filter(function (x) { return (x !== 'book' && x !== 'goods') || x === need; });
    if (need && b.indexOf(need) < 0) b.splice(1, 0, need);
    if (S.three === 'none') b = b.filter(function (x) { return x !== 'three'; });
    else if (b.indexOf('three') < 0) b.splice(1, 0, 'three');
    S.blocks = b;
  }

  // 고른 것의 줄별 이름과 금액, 합계 - 서버 계산과 같은 식
  function picked() {
    var id = known ? S.plan : '', lines = {}, total = 0, values = [], quantities = {}, added = [];
    function line(k, name, n) { lines[k] = [name, n]; total += n; }
    var planName = id ? label(price.items[id], text.plan[id]) : '';
    var threeName = S.three === 'none' ? text.nothree : label(price.three[S.three], text.three[S.three]);
    if (id) {
      line('plan', planName, price.plans[id]);
      if (price.three[S.three].plans[id]) line('three_d', threeName, price.three[S.three].plans[id]);
      QTY.forEach(function (k) {
        var rule = price.qty[k], n = S[k], each = unit(k);
        if (!(id in rule.included) || !n || !each) return;
        line(k, fill(K['add.' + k], { n: n }), Math.ceil(n / rule.step) * each);
        quantities[k] = rule.included[id] + n;
        added.push([k, n]);
      });
      if (S.pay === 'card') { line('card', label(price.switches.card, text.card), price.switches.card.price); values.push('card'); }
      linked().forEach(function (k) { line(k, label(price.switches[k], built.ids.links[k][1]), price.switches[k].price); values.push(k); });
      if (S.move && allowed('move', id)) { line('move', K.move, price.switches.move.price); values.push('move'); }
    }
    var deposit = Math.ceil(total * price.percent / 1000000) * 10000;
    return { id: id, planName: planName, threeName: threeName, lines: lines, values: values, quantities: quantities, added: added,
      sums: fixed || { total: total, deposit: deposit, balance: total - deposit, monthly: 0 } };
  }
  // 둘째 해 운영비의 표시
  function laterText(words, money) {
    var x = item();
    if (!x || !x.second_year_yearly) return '';
    return S.term === 'month' ? fill(words.month, { won: money(x.second_year_monthly) }) : fill(words.year, { won: money(x.second_year_yearly) });
  }
  function later() { return laterText({ month: K['later.month'], year: K['later.year'] }, won); }

  // 문의 글에 담는 고른 것의 이름 - 읽는 사람이 관리자라 어느 언어 화면이든 한국어
  function memo(p) {
    var m = text.memo, say = m || text;
    function name(k) { return m ? m.name[k] : p.lines[k][0]; }
    return {
      plan: m ? m.name[p.id] : p.planName,
      pay: m ? m.name[S.pay] : S.pay === 'card' ? text.card : text.bank,
      three: m ? m.name[S.three] : p.threeName,
      names: p.values.map(name),
      added: p.added.map(function (x) { return fill(m ? m.add[x[0]] : K['add.' + x[0]], { n: x[1] }); }),
      later: laterText(m ? m.later : { month: K['later.month'], year: K['later.year'] }, koWon),
      trade: say.trade, concept: say.concept, block: say.block, nothing: m ? m.nothing : said.nothing,
    };
  }
  // 지금 업종의 고친 글 - 첫 화면 글 한 줄, 시안에서만 고치는 가격, 상품, 질문은 이름과 함께 한 줄씩
  function edits() {
    function flat(s) { return s.replace(/\s*\n\s*/g, ' '); }  // 손님 글의 줄바꿈이 다른 항목으로 보이지 않게
    function mine(k) { return S.text[S.trade + '/' + k]; }
    var first = WORDS.map(mine).filter(Boolean).map(flat);
    var rows = [];
    Object.keys(S.text).sort().forEach(function (key) {
      var parts = key.split('/'), m = /^(faq|price|goods)(\d)(\d?)$/.exec(parts[1]);
      if (parts[0] !== S.trade || !m) return;
      var i = +m[2], title = m[1] === 'faq' ? (i % 2 ? '답 ' : '질문 ') + (Math.floor(i / 2) + 1)
        : (m[1] === 'price' ? '가격 ' : '상품 ') + (i + 1) + ' ' + FIELDS[m[1]][+m[3]];
      rows.push([EDITS.indexOf(m[1]), title + ': ' + flat(S.text[key])]);
    });
    rows.sort(function (a, b) { return a[0] - b[0]; });  // 가격, 상품, 질문 순서
    return (first.length ? ['첫 화면 글: ' + first.join(' / ')] : []).concat(rows.map(function (r) { return r[1]; }));
  }
  // 긴 고친 글은 뒤에서 자름 - 맨 끝의 출처, 동의, 광고 소재 줄은 항상 남김
  function compose(body, tail) {
    var end = '\n' + tail.join('\n'), head = body.join('\n'), room = MESSAGE_MAX - end.length;
    if (head.length > room) head = head.slice(0, room).replace(/[\uD800-\uDBFF]$/, '');  // 반쪽 글자 제외
    return head + end;
  }

  // 시안 화면(/go/sample/)에 넘기는 값. 가게 정보는 큰 시안에만
  function state(more) {
    var words = {};
    Object.keys(S.text).forEach(function (key) { var m = key.split('/'); if (m[0] === S.trade) words[m[1]] = S.text[key]; });
    var s ={ name: S.name || text.ourshop, logo: S.logo, trade: S.trade, concept: S.concept, color: S.color, three: S.three,
      pay: S.pay, page: S.page, blocks: S.blocks, photo: photo, edit: true, text: words };
    for (var k in more) s[k] = more[k];
    return s;
  }
  function filled() {
    var tel = S.show.indexOf('tel') >= 0 ? I.tel : '', mail = S.show.indexOf('email') >= 0 ? I.email : '';
    var values = { owner: I.owner, bizno: I.bizno, mailorder: S.plan === 'shop' ? I.mailorder : '', addr: I.addr, tel: tel, mail: mail };
    var foot = Object.keys(values).filter(function (k) { return values[k]; }).map(function (k) { return [K['foot.' + k], values[k]]; });
    return { foot: foot, map: { addr: I.addr, tel: tel, hours: I.hours }, call: S.show.map(function (k) { return K['call.' + k]; }) };
  }
  function render(frame, s, focus) { var w = frame && frame.contentWindow; if (w && w.render) return w.render(s, focus); }
  function thumbs() { all('[data-k]').forEach(function (f) { render(f, state({ concept: f.dataset.k, blocks: [], edit: false })); }); }
  // 긴 글은 200자까지
  function clip(s) { return Array.from(s).slice(0, 200).join(''); }
  // 비우거나 보기 글과 같아지면 지움
  function note(k, v, base) {
    var key = S.trade + '/' + k;
    if (!v.trim() || v === base) delete S.text[key]; else S.text[key] = clip(v);
  }
  // 왼쪽 칸 - 지금 치고 있는 칸은 그대로
  function fields() {
    WORDS.forEach(function (k) {
      var box = one('[data-x="' + k + '"]'), mine = S.text[S.trade + '/' + k];
      if (document.activeElement !== box) box.value = mine === undefined ? built.words[S.trade][k] : mine;
    });
  }
  // 시안에서 직접 고친 글 - 왼쪽 칸과 같은 값. 큰 시안은 다음에 다시 그림
  globalThis.typed = function (k, v, base) {
    note(k, v, base);
    fields();
    painted = '';
    if (typeof setTimeout !== 'function') return;
    clearTimeout(thumbWait);
    thumbWait = setTimeout(thumbs, 500);
  };
  // 시안을 실제 폭으로 그리고 칸에 맞게 줄임. 줄인 비율을 돌려줌
  function fit() {
    var stage = one('[data-stage]'), box = one('[data-fit]'), frame = one('[data-frame]');
    var thumb = all('[data-k]')[0], p = thumb && thumb.parentNode;
    if (p && p.clientWidth) one('[data-looks]').style.setProperty('--k', p.clientWidth / 1200);
    if (!stage.clientWidth) return 1;
    var narrow = innerWidth <= 760, phone = size === 'phone', h = stage.clientHeight - (phone && !narrow ? 28 : 0), W = phone ? 390 : 1200;
    var full = phone && !narrow ? Math.min(stage.clientWidth, h * .52) : stage.clientWidth, z = Math.min(1, full / W), w = phone && narrow ? Math.min(full, 390) : full;
    box.style.width = w + 'px';
    box.style.height = h + 'px';
    frame.style.width = w / z + 'px';
    frame.style.height = h / z + 'px';
    frame.style.transform = 'scale(' + z + ')';
    stage.classList.toggle('phone', phone);
    return z;
  }
  // 배치 화면은 열기만 해도 배치를 남김 - 처음 연 때의 값과 달라진 것만 손님이 고친 배치
  function opened() {
    try {
      var first = localStorage.getItem(PLOT);
      if (first && !sessionStorage.getItem('dv_plot')) sessionStorage.setItem('dv_plot', first);
    } catch (e) {}
  }
  function edited() {
    try {
      var first = sessionStorage.getItem('dv_plot'), now = localStorage.getItem(PLOT);
      return first && now && now !== first && now.length <= PLOT_MAX ? now : '';
    } catch (e) { return ''; }
  }
  // 같은 값이면 다시 그리지 않음 - 영상이 처음으로 돌아가는 것 방지
  function paint() {
    var plot = !text.won && S.three === 'walk' && S.trade === 'pension';  // 3D 배치는 걷는 펜션만, 배치 화면은 한국어만 있음
    one('[data-what]').hidden = !plot;
    if (!plot) screen = 'site';
    var editor = one('[data-editor]');
    editor.hidden = screen !== 'plot';
    one('[data-sizes]').hidden = screen === 'plot';
    if (screen === 'plot' && !editor.getAttribute('src')) { editor.onload = opened; editor.src = '/space/editor/'; }
    all('[data-screen]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.screen === screen)); });
    all('[data-size]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.size === size)); });
    set('[data-viewnote]', screen === 'plot' ? text.plotnote : K.sample);
    var z = fit(), s = state(filled());
    s.z = z;
    var key = JSON.stringify(s);
    if (key === painted && !spot) return;
    // 시안에서 글을 치는 중이라 건너뛴 그림은 다음에 다시
    painted = render(one('[data-frame]'), s, spot) === false ? '' : key;
    spot = undefined;
    thumbs();
  }
  // 연락처와 끝 화면 옆의 고른 시안
  function shots() {
    all('[data-shot]').forEach(function (box) {
      var frame = box.firstChild;
      function shrink() {
        var k = box.clientWidth / 1200;
        if (!k) return;
        frame.style.height = box.clientHeight / k + 'px';
        frame.style.transform = 'scale(' + k + ')';
        render(frame, state({ edit: false }));
      }
      if (frame) { shrink(); return; }
      frame = document.createElement('iframe');
      frame.tabIndex = -1;
      frame.title = text.frame;
      frame.onload = shrink;
      frame.src = said.sample;
      box.appendChild(frame);
    });
  }
  // 왼쪽 다섯 묶음 가운데 하나
  var gone = {};
  function tab(k) {
    if (at !== k) gone[at] = true;
    at = k;
    all('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === k)); b.tabIndex = b.dataset.tab === k ? 0 : -1; });
    TABS.forEach(function (x) { one('#p-' + x).hidden = x !== k; });
    // 단추 이름은 다음에 할 일. 마지막 묶음에서는 제작 의뢰 단추만 남음
    var next = TABS[TABS.indexOf(k) + 1];
    if (form.toggleAttribute) form.toggleAttribute('data-last', !next);
    all('[data-fwd]').forEach(function (b) { b.textContent = next ? K['do.' + next] || fill(K.next, { name: K['tab.' + next] }) : K.again; });
    walk();
  }
  // 지나온 묶음 표시와 맨 위 진행 막대. 종류는 고른 뒤에만 마친 것
  function walk() {
    var n = 0;
    all('[data-tab]').forEach(function (b) {
      var k = b.dataset.tab, done = k === 'kind' ? traded && !!S.plan && (k !== at || !!gone[k]) : !!gone[k];
      b.setAttribute('data-done', String(done));
      n += done;
    });
    one('[data-roadbox]').style.setProperty('--p', one('#pick').hidden ? 1 : Math.max(n / TABS.length, .1));
  }

  // 원하는 주소 찾기 - 늦게 온 답은 버리고, 확인 못 한 주소는 고를 수 있게 둠
  var turn = 0;
  function forget(words) {
    turn++;
    one('[data-webs]').hidden = true;
    all('[name=end]').forEach(function (e) { e.checked = false; e.value = ''; });
    set('[data-webnote]', words);
    draw();
  }
  function find() {
    var name = val('web').toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, '').split('.')[0];
    if (!/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(name)) { forget(K['web.bad']); return; }
    forget(K['web.wait']);
    var mine = turn;
    fetch('/api/domains?name=' + name)
      .then(function (r) { if (r.status !== 200) throw r.status; return r.json(); })
      .catch(function () { return ['com', 'co.kr', 'kr'].map(function (end) { return { domain: name + '.' + end, free: null }; }); })
      .then(function (list) {
        if (mine !== turn) return;
        all('[data-end]').forEach(function (row, i) {
          var x = list[i], box = row.querySelector('input');
          row.querySelector('b').textContent = x.domain;
          row.querySelector('small').textContent = K[x.free ? 'web.free' : x.free === false ? 'web.used' : 'web.ask'];
          box.value = x.domain;
          box.disabled = x.free === false;
        });
        one('[data-webs]').hidden = false;
        set('[data-webnote]', K[list.some(function (x) { return x.free !== false; }) ? 'web.pick' : 'web.none']);
      });
  }
  // 고른 주소와 알림을 신청에 담을 값으로. 기본 홈페이지는 보낼 알림이 없음
  function wants() {
    var end = one('[name=end]:checked');
    I.web = end ? end.value : '';
    I.alarm = one('[name=alarm]').checked && S.plan !== 'intro' ? 'yes' : '';
    return [I.web, I.alarm && K['k.alarm']].filter(Boolean);
  }

  // 들어온 경로 - 광고 주소 우선, 같은 사이트 안에서 옮겨 다녀도 처음 값 유지
  function arrived() {
    var q = new URLSearchParams(location.search), ad = null, saved = null, ref = null;
    try { ad = localStorage.getItem('dv_ad'); } catch (e) {}
    try { saved = JSON.parse(sessionStorage.getItem('dv_from')); } catch (e) {}
    try { ref = new URL(document.referrer); } catch (e) {}
    var campaign = (q.get('ad') || q.get('utm_campaign') || ad || '').replace(/_/g, '-').slice(0, 40);
    if (!/^[A-Za-z0-9-]+$/.test(campaign)) campaign = '';
    // 네이버와 구글 광고의 자동 추적값은 있는지만 확인, 값은 저장과 전송 제외
    var source = campaign || /^(cpc|paid|ad)/i.test(q.get('utm_medium') || '') || q.has('n_media') || q.has('n_ad') || q.has('gclid') ? 'ad'
      : !ref ? ''
      : ref.host === location.host ? (/^\/(?:[a-z]{2}\/)?space\//.test(ref.pathname) ? 'sample3d' : '')
      : /(^|\.)(google|naver|daum|bing)\./.test(ref.host) ? 'search' : 'referral';
    if (source && (source === 'ad' || !saved)) {
      saved = { source: source, campaign: campaign || null };
      try { sessionStorage.setItem('dv_from', JSON.stringify(saved)); } catch (e) {}
    }
    return saved || { source: 'other', campaign: null };
  }

  function ready() { return sale !== 'loading'; }
  function buying() { return way === 'buy' && sale === 'open'; }
  // 서버가 한국어로 주는 구분 이름을 화면 언어로 바꿈
  function ownerName(o) { return (text.owners && text.owners[o.id]) || o.name; }
  // 구분 고르기 칸 - 이미 고른 값은 유지
  function listOwners() {
    var box = one('[name=owner_kind]'), was = box.value;
    box.length = 1;
    owners.forEach(function (o) { box.add(new Option(ownerName(o), o.id)); });
    box.value = was;
  }
  // 개인이 못 사는 것을 고르면 개인을 막고 이유 표시
  function checkOwner(p, buy) {
    var box = one('[name=owner_kind]'), stop = false, name = '';
    if (buy && limit) stop = limit.plans.indexOf(p.id) >= 0 || p.values.some(function (k) { return limit.options.indexOf(k) >= 0; });
    Array.prototype.forEach.call(box.options, function (o) { o.disabled = stop && o.value === limit.kind; });
    if (stop && box.value === limit.kind) box.value = '';
    owners.forEach(function (o) { if (limit && o.id === limit.kind) name = ownerName(o); });
    one('[data-owner]').hidden = !buy || !owners.length;
    set('[data-owner-why]', stop ? name + ': ' + (text.why || limit.reason) + ', ' + (text.consult || limit.consult) : '');
  }
  // 사업자등록번호를 지금 넣는지 - 서버가 그 구분에서 받는 때만 고를 수 있음
  function bizNow() {
    var kind = val('owner_kind');
    var can = owners.some(function (o) { return o.id === kind && (o.fields || []).some(function (f) { return f.key === 'biz_no'; }); });
    if (!can) one('[name=info_when][value=later]').checked = true;
    var now = can && one('[name=info_when][value=now]').checked;
    one('[data-whenbiz]').hidden = !buying() || !can;  // 사업자 구분을 고르기 전과 개인에게는 고를 것이 없음
    one('[data-now]').hidden = !can;
    one('[data-bizno]').hidden = !now;
    return now;
  }
  // 숫자 10자리와 마지막 검증 자리 - 서버의 확인과 같은 식
  function validBiz(no) {
    if (!/^\d{10}$/.test(no)) return false;
    var total = [1, 3, 7, 1, 3, 7, 1, 3, 5].reduce(function (s, w, i) { return s + w * no[i]; }, Math.floor(no[8] * 5 / 10));
    return (total + +no[9]) % 10 === 0;
  }

  // 왼쪽 칸의 고른 표시와 금액
  function options() {
    var id = S.plan, sell = known ? id : '';  // sell: 금액을 보여 줄 상품
    PLANS.forEach(function (k) {
      var r = one('[name=plan][value=' + k + ']');
      r.checked = id === k;
      r.disabled = soon(price.items[k]);
      set('[data-label="' + k + '"]', label(price.items[k], text.plan[k]));
      set('[data-won="' + k + '"]', known ? won(price.plans[k]) : '');
    });
    set('[data-inc]', price.qty.goods.included.shop);
    LOOKS.trades.forEach(function (k) { one('[name=trade][value=' + k + ']').checked = traded && S.trade === k; });
    LOOKS.concepts.forEach(function (k) { one('[name=concept][value=' + k + ']').checked = S.concept === k; });
    all('[name=tone]').forEach(function (e) { e.checked = e.value === S.color; });
    all('[name=part]').forEach(function (e) { e.checked = S.blocks.indexOf(e.value) >= 0; });
    THREE.forEach(function (k) {
      var r = one('[name=three][value=' + k + ']'), v = sell ? price.three[k].plans[sell] : 0;
      r.checked = S.three === k;
      r.disabled = soon(price.three[k]);
      set('[data-add="' + k + '"]', v ? '+' + won(v) : '');
    });
    one('[data-three]').hidden = id === 'shop';
    one('[data-payrow]').hidden = !sell || sell === 'intro';
    var sold = !!sell && allowed('card', sell);
    one('[name=pay][value=bank]').checked = S.pay === 'bank';
    one('[name=pay][value=card]').checked = S.pay === 'card';
    one('[name=pay][value=card]').disabled = !sold;
    one('[data-soon]').hidden = sold;
    one('[data-review]').hidden = !sold;
    set('[data-cardwon]', sold ? '+' + won(price.switches.card.price) : '');
    one('[data-toss]').hidden = S.pay !== 'card';
    one('[data-pg]').hidden = !price.pg;
    if (price.pg) set('[data-pg]', fill(K.pg, { join: won(price.pg.join_fee), year: won(price.pg.yearly_fee), rate: price.pg.rate_percent }));
    one('[name=option][value=move]').checked = S.move;
    one('[data-links]').hidden = !known || !stays();
    one('[data-linksoon]').hidden = LINKS.some(linkable);
    LINKS.forEach(function (k) {
      one('[data-link="' + k + '"]').hidden = !linkable(k);
      one('[name=option][value=' + k + ']').checked = S.links.indexOf(k) >= 0;
      set('[data-linkwon="' + k + '"]', price.switches[k] ? '+' + won(price.switches[k].price) : '');
    });
    set('[data-movewon]', known ? won(price.switches.move.price) : '');
    QTY.forEach(function (k) {
      var rule = price.qty[k], n = S[k], each = unit(k), on = !!sell && sell in rule.included && !!each;
      one('[data-row="' + k + '"]').hidden = !on;
      if (on) set('[data-hint="' + k + '"]', fill(K['hint.' + k], { n: rule.included[id], step: rule.step, won: won(each) }));
      set('[data-count="' + k + '"]', n);
      one('[data-step="' + k + '"][data-by="-1"]').disabled = !n;
      one('[data-step="' + k + '"][data-by="1"]').disabled = extra(k, n + rule.step) === n;
    });
    var store = one('[name=store]');
    if (document.activeElement !== store) store.value = S.name;
    fields();
    all('[name=show]').forEach(function (e) { e.checked = S.show.indexOf(e.value) >= 0; });
    CALLS.forEach(function (k) { all('[data-contact="' + k + '"]').forEach(function (e) { e.hidden = S.show.indexOf(k) < 0; }); });
    one('[data-mail]').hidden = id !== 'shop';
    one('[data-acc]').hidden = id === 'intro';
    set('[data-biznote]', K[id === 'shop' ? 'biznote.shop' : 'biznote.other']);
    set('[data-accnote]', K[id === 'shop' ? 'accnote.shop' : 'accnote.other']);
    if (!bizPicked) one('[name=biz]').value = !traded ? '' : S.craft && S.trade === 'etc' ? built.craft : TRADES[S.trade].biz;
  }

  // 맨 위 진행 순서와 금액 옆의 무료 항목
  var walked = false;
  function road(p, id) {
    var box = one('[data-roadbox]'), added = null, shop = id === 'shop';
    var alarm = !!id && id !== 'intro' && one('[name=alarm]').checked;
    var sites = linked();
    var on = { photo: !shop, goods: shop, three: !!p.lines.three_d, link: !!sites.length, card: !!p.lines.card, alarm: alarm };
    Object.keys(on).forEach(function (k) {
      var e = one('[data-road="' + k + '"]');
      if (e.hidden && on[k]) added = e;
      e.hidden = !on[k];
    });
    one('[data-gift="talk"]').hidden = !id || S.show.indexOf('kakao') < 0;
    // 좁은 화면에서 새로 생긴 칸이 보이게 이동
    if (walked && added) box.scrollLeft = added.offsetLeft - box.clientWidth / 2 + added.offsetWidth / 2;
    walked = true;
  }
  // 지금 할 칸. 신청을 보내면 계약금 차례
  function stand(k) {
    all('[data-road]').forEach(function (e) {
      var here = e.dataset.road === k;
      e.className = !here && k === 'pay' && e.dataset.road === 'apply' ? 'gk-past' : '';
      if (here) e.setAttribute('aria-current', 'step'); else e.removeAttribute('aria-current');
    });
  }

  // 고른 것, 금액, 판매 상태, 시안을 한 번에 갱신
  function draw() {
    gate();
    tidy();
    var p = picked(), s = p.sums, id = p.id, open = sale === 'open', buy = buying(), x = id ? item() : null;
    options();
    set('[data-head]', id ? fill(K['h.plan'], { name: text.plan[id] }) : K.h);
    one('[data-wait]').hidden = one('[data-barwait]').hidden = known;
    if (!known) ['[data-wait]', '[data-barwait]'].forEach(function (q) { set(q, K[traded ? 'plan.wait' : 'price.wait']); });
    ['[data-priced]', '[data-dues]', '[data-vat]', '[data-more]'].forEach(function (q) { one(q).hidden = !known; });
    set('[data-mine]', fill(K[id === 'shop' ? 'shopname' : 'homename'], { name: S.name || text.ourshop }));
    LINES.forEach(function (k) {
      var row = p.lines[k], box = one('[data-line="' + k + '"]');
      box.hidden = !row;
      if (row) { set('[data-title="' + k + '"]', row[0]); set('[data-amt="' + k + '"]', won(row[1])); }
    });
    one('[data-inalarm]').hidden = one('[data-inadmin]').hidden = id === 'intro';
    all('[data-pct]').forEach(function (e) { e.textContent = price.percent; });
    money('total', id && s.total);
    money('deposit', id && s.deposit);
    money('balance', id && s.balance);
    diff(id ? s.total : 0);
    // 정식 가격 - 고른 옵션까지 더한 금액, 판매 금액이 정식 가격으로 오르면 숨김
    var more = id ? built.regular[id] - price.plans[id] : 0;
    one('[data-was]').hidden = !(more > 0);
    set('[data-was] b', more > 0 ? fill(built.regular.text, { won: won(s.total + more) }) : '');
    // 공개한 뒤 운영비 - 판매 자료에 둘째 해 금액이 없으면 숨김
    var year = x && x.second_year_yearly, month = x && x.second_year_monthly, after = id ? later() : '';
    one('[data-after]').hidden = !year;
    one('[data-firstyear]').hidden = !(x && x.year_included);
    set('[data-free]', K.free);
    put('later', after);
    one('[data-termbox]').hidden = !month;
    all('[data-term]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.term === S.term)); });
    if (month) {
      set('[data-termwon="year"]', fill(K['later.year'], { won: won(year) }));
      set('[data-termwon="month"]', fill(K['later.month'], { won: won(month) }));
      // 월 결제의 1년 합계에 줄, 그 옆에 아끼는 금액
      set('[data-termsum]', month * 12 > year ? won(month * 12) : '');
      set('[data-termsub="year"]', month * 12 > year ? fill(K['term.year'], { won: won(month * 12 - year) }) : '');
    }

    var chosen = Object.keys(p.lines).map(function (k) { return p.lines[k][0]; });
    if (id === 'shop' && S.pay !== 'card') chosen.push(text.bank);
    one('[data-alarmrow]').hidden = S.plan === 'intro';
    road(p, id);
    walk();
    put('chosen', chosen.concat(fill(K.look, { name: text.concept[S.concept] }), wants()).join(', '));
    var spoken = id ? fill(K.say, { total: won(s.total), deposit: won(s.deposit), balance: won(s.balance) }) + (after ? fill(K.saylater, { later: after }) : '') : '';
    if (one('[data-say]').textContent !== spoken) set('[data-say]', spoken);

    one('[data-way="buy"]').hidden = !open;
    var apply = one('[data-way="apply"]');
    apply.textContent = open ? text.draft : text.apply;
    apply.className = open ? 'btn ghost' : 'btn';
    all('[data-way]').forEach(function (e) { e.ariaDisabled = String(!ready()); });
    one('[data-order]').ariaDisabled = String(!ready());  // 아래 막대의 단추
    one('[data-quickbuy]').hidden = !open;  // 좁은 화면 제목 줄의 주문 - 묶음을 다 넘기지 않고 주문 화면으로
    one('[data-barbuy]').hidden = !open;
    one('[data-barapply]').hidden = open;
    all('[data-state]').forEach(function (e) { e.hidden = open || sale === 'closed' || !known; });
    all('[data-loading]').forEach(function (e) { e.hidden = sale !== 'loading'; });
    all('[data-down]').forEach(function (e) { e.hidden = sale !== 'down'; });
    all('[data-retry]').forEach(function (e) { e.hidden = sale !== 'down'; });
    one('[data-seller]').hidden = !open;
    if (open) ['company', 'owner', 'biz_no', 'mail_order_no', 'address', 'contact'].forEach(function (k) { set('[data-s="' + k + '"]', seller[k]); var row = one('[data-s="' + k + '"]').parentNode; if (row) row.hidden = !seller[k]; });
    all('[data-buy]').forEach(function (e) { e.hidden = !buy; });
    checkOwner(p, buy);
    bizNow();
    var btn = one('[type=submit]');
    btn.textContent = buy && id ? fill(text.order, { won: won(s.deposit) }) : open ? text.draft : text.apply;
    btn.disabled = busy || !ready();
    paint();
  }

  // 기본 홈페이지는 모든 업종의 상품이라 업종을 눌러도 유지
  function trade(k) { S.trade = k; S.plan = S.plan === 'intro' ? 'intro' : TRADES[k].plan || (planned ? S.plan : ''); known = !!S.plan; traded = true; }
  // 링크와 주소의 값은 남이 만든 값이라 아는 값만 받음. 수량 goods 는 묶음 수
  function take(g) {
    if (LOOKS.trades.indexOf(g.trade) >= 0) trade(g.trade);
    if (PLANS.indexOf(g.plan) >= 0) { S.plan = g.plan; known = planned = true; }
    if (LOOKS.concepts.indexOf(g.concept) >= 0) S.concept = g.concept;
    if (THREE.indexOf(g.three) >= 0) S.three = g.three;
    if (/^#[0-9a-f]{6}$/i.test(g.color)) S.color = g.color;
    if (typeof g.name === 'string') S.name = cut(g.name);
    if (Object.keys(LOGOS).indexOf(g.logo) >= 0) S.logo = g.logo;
    if (g.pay === 'card') S.pay = 'card';
    if (g.move) S.move = true;
    if (Array.isArray(g.links)) S.links = LINKS.filter(function (k) { return g.links.indexOf(k) >= 0; });
    if (g.term === 'month') S.term = 'month';
    if (g.way === 'buy') way = 'buy';
    if (typeof g.craft === 'boolean') S.craft = g.craft;
    QTY.forEach(function (k) { S[k] = extra(k, (+g[k] || 0) * (k === 'goods' ? price.qty.goods.step : 1)); });
    function only(list, ok) { return list.filter(function (x, i) { return ok.indexOf(x) >= 0 && list.indexOf(x) === i; }); }
    if (Array.isArray(g.show)) S.show = only(g.show, CALLS);
    if (Array.isArray(g.blocks)) S.blocks = only(g.blocks, LOOKS.parts);
    Object.keys(g.text || {}).filter(function (key) {
      var m = MARK.exec(key);
      return m && LOOKS.trades.indexOf(m[1]) >= 0 && typeof g.text[key] === 'string';
    }).slice(0, 60).forEach(function (key) { S.text[key] = clip(g.text[key]); });
  }
  // #d= 링크(/shop/, /package/, 시안 링크 복사)
  function shared() {
    if (location.hash.indexOf('#d=') !== 0) return false;
    try { take(JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3))))) || {}); } catch (e) {}
    gate();
    tidy();
    keep('');
    return true;
  }
  // 예전 링크 - 주소의 ? 뒤 값
  function restore() {
    if (shared()) return;
    var q = new URLSearchParams(location.search), g = {};
    ['plan', 'trade', 'concept', 'color', 'logo', 'three', 'term', 'way', 'space', 'page'].forEach(function (k) { if (q.has(k)) g[k] = q.get(k); });
    // 3D 샘플의 의뢰 링크 - biz 는 샘플의 업종, walk 는 걸어 보는 3D
    var biz = q.get('biz');
    if (biz && !g.trade) { g.trade = { hair: 'salon', studio: 'gym', craft: 'etc', workshop: 'etc' }[biz] || biz; g.plan = g.plan || 'booking'; }
    if (g.trade) g.craft = g.trade === 'etc' && (biz === 'craft' || biz === 'workshop');
    if (q.get('walk') === '1') g.three = g.three || 'walk';
    if (q.has('store')) g.name = q.get('store');
    if (q.get('card') === '1') g.pay = 'card';
    if (q.get('move') === '1') g.move = true;
    if (q.has('links')) g.links = q.get('links').split(',');
    if (q.has('goods')) g.goods = q.get('goods') / price.qty.goods.step;
    if (q.has('blocks')) g.blocks = q.get('blocks').split(',');
    take(g);
  }
  // 고른 것은 주소에 남김 - 새로고침과 뒤로 가기에 유지. 광고 값 등 다른 항목은 그대로
  function keep(hash) {
    var q = new URLSearchParams(location.search);
    ['plan', 'way', 'three', 'trade', 'concept', 'color', 'logo', 'blocks', 'term', 'pay', 'care', 'app', 'photo', 'domain', 'links', 'biz', 'walk'].concat(QTY, SWITCHES).forEach(function (k) { q.delete(k); });
    if (q.has('store')) { if (S.name) q.set('store', S.name); else q.delete('store'); }
    if (known && S.plan) q.set('plan', S.plan);
    if (traded) q.set('trade', S.trade);
    if (S.craft && S.trade === 'etc') q.set('biz', 'craft');
    if (S.concept !== 'wide') q.set('concept', S.concept);
    if (S.color !== COLOR) q.set('color', S.color);
    if (S.logo) q.set('logo', S.logo);
    if (S.blocks.join() !== BLOCKS.join()) q.set('blocks', S.blocks.join());
    q.set('three', S.three);
    QTY.forEach(function (k) { if (S[k]) q.set(k, S[k]); });
    if (S.pay === 'card') q.set('card', '1');
    if (S.move) q.set('move', '1');
    if (S.links.length) q.set('links', S.links.join());
    if (S.term === 'month') q.set('term', 'month');
    if (way === 'buy') q.set('way', 'buy');
    if (hash === undefined) hash = location.hash.indexOf('#d=') === 0 ? '' : location.hash;
    history.replaceState(history.state, '', (String(q) ? '?' + q : location.pathname || '') + hash);
  }
  // 시안 링크 - 고른 값만. 가게 정보, 사람 이름과 전화, 사진은 제외
  function link() {
    var o = {};
    ['name', 'logo', 'trade', 'plan', 'concept', 'color', 'three', 'pay', 'move', 'links', 'space', 'page', 'blocks', 'term', 'show', 'text', 'craft'].forEach(function (k) { o[k] = S[k]; });
    o.goods = S.goods / price.qty.goods.step;
    if (!traded) o.trade = '';  // 예시 업종은 고른 값이 아니라서 링크에서 제외
    if (!known) o.plan = '';
    return (location.origin || '') + (location.pathname || '') + '#d=' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
  }

  function load() {
    sale = 'loading';
    draw();
    // 답이 없는 요청도 '다시 받기' 단추가 나오게 시간 제한
    var wait = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(10000) } : {};
    return fetch('/api/offers', wait)
      .then(function (r) { if (r.status !== 200) throw r.status; return r.json(); })
      .then(function (d) {
        price = read(d);
        seller = d.seller;
        owners = d.owner_kinds || [];
        limit = d.personal_limit || null;
        listOwners();
        sale = d.open && seller && d.refund.ver === built.ver ? 'open' : 'closed';
        QTY.forEach(function (k) { S[k] = extra(k, S[k]); });
      })
      .catch(function () { price = read(built.offers); sale = 'down'; })
      .then(draw);
  }

  // 주소 # 뒤의 단계 하나만 표시 - 휴대폰의 뒤로 가기가 앞 단계로 이동
  function show() {
    var want = location.hash.slice(1), id = want === 'info' || want === 'done' ? want : 'pick';
    if (sent && id === 'info') id = 'done';
    if (!sent && id === 'done') id = 'pick';
    var early = id === 'info' && !(traded && S.plan);
    if (early) { id = 'pick'; tab('kind'); }
    if ((want === 'info' || want === 'done') && id !== want) history.replaceState(history.state, '', '#' + (id === 'pick' ? 'start' : id));
    ['pick', 'info', 'done'].forEach(function (s) { one('#' + s).hidden = s !== id; });
    if (id === 'info') split(todo());
    stand(id === 'done' ? 'pay' : 'apply');
    if (want === 'plans') tab('kind');
    if (id === 'pick') {
      var head = (want === 'options' || want === 'plans') && one('#options');
      if (head && head.scrollIntoView) head.scrollIntoView();
      if (want === 'start') scrollTo(0, 0);
      if (early) ask();
      paint();
    } else {
      scrollTo(0, 0);
      var h = one('#' + id + ' h2');
      if (h && h.focus) h.focus({ preventScroll: true });
      if (id === 'info') { var shop = one('[name=shop]'); if (!shop.value) shop.value = S.name; }
      shots();
    }
    document.dispatchEvent(new Event('turn'));  // app.js 가 보이는 영상만 다시 재생
  }

  // 업종이나 상품을 고르기 전의 신청 - 보내지 않고 그 질문으로
  function ask() {
    bill(false);
    tab('kind');
    set(traded ? '[data-planwhy]' : '[data-tradewhy]', K[traded ? 'plan.first' : 'trade.first']);
    var q = one(traded ? '#plans' : '[data-trades]');
    one('[data-panes]').scrollTop = traded ? q.offsetTop : 0;
    if (typeof innerWidth === 'number' && innerWidth <= 900 && q.scrollIntoView) q.scrollIntoView();
    else scrollTo(0, 0);
    var first = one(traded ? '[name=plan][value=' + PLANS[0] + ']' : '[name=trade][value=' + LOOKS.trades[0] + ']');
    if (first.focus) first.focus({ preventScroll: true });
  }

  function say(kind, words) { var m = one('.send-msg'); m.className = 'msg send-msg' + (kind ? ' ' + kind : ''); m.textContent = words; }
  function plain(words) { return words.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''); }  // 적은 말의 띄어쓰기와 문장 부호 제외
  // 아이디나 https 없는 주소로 적은 인스타그램은 보낼 값만 주소로 맞춤
  function profile(value) {
    var m = /^(?:www\.)?instagram\.com\/(\w.*)$/i.exec(value) || /^@?(\w[\w.]*)$/.exec(value);
    return m ? 'https://instagram.com/' + m[1] : value;
  }
  // 신청에 담는 가게 정보 - 화면에 보이는 칸의 적은 값과 고른 업종의 고친 글
  function shopInfo() {
    var out = {}, texts = {};
    Object.keys(SHOP).forEach(function (k) {
      var off = (CALLS.indexOf(k) >= 0 && S.show.indexOf(k) < 0) || (k === 'mailorder' && S.plan !== 'shop')
        || (S.plan === 'intro' && (k === 'bank' || k === 'holder' || k === 'account'));
      if (I[k] && !off) out[SHOP[k][0]] = k === 'insta' ? profile(I[k]) : I[k];
    });
    Object.keys(S.text).forEach(function (key) { if (key.split('/')[0] === S.trade) texts[key] = S.text[key]; });
    if (Object.keys(texts).length) out.texts = texts;
    return out;
  }
  // 서버가 거절한 칸. 오류 글의 모양은 '칸 이름: ...' 이나 '칸 이름 형식 오류'
  function refused(detail, info) {
    if (!info || typeof detail !== 'string') return '';
    return Object.keys(SHOP).filter(function (k) {
      var name = SHOP[k][1];
      return info[SHOP[k][0]] && (detail.indexOf(name + ':') === 0 || detail === name + ' 형식 오류');
    })[0];
  }
  // 그 칸 옆에 이유를 적고 가게 정보 묶음으로 이동
  function wrong(k, detail) {
    set('[data-why="' + k + '"]', K[detail.indexOf('폐업') > 0 ? 'bad.closed' : detail.indexOf(':') < 0 && SHOP[k][2] ? 'bad.' + SHOP[k][2] : 'bad.long']);
    say('', '');
    tab('info');
    history.replaceState(history.state, '', '#options');
    show();
    var box = one('[data-i="' + k + '"]');
    if (box.focus) box.focus();
  }
  function random() { return Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return (b + 256).toString(16).slice(1); }).join(''); }

  // 고른 것에 따라 사장님이 직접 할 일
  function todo() {
    return { talk: S.show.indexOf('kakao') >= 0 && !I.kakao, mail: S.plan === 'shop' && !I.mailorder, card: S.plan === 'shop' && S.pay === 'card', alarm: S.plan !== 'intro' && !!one('[name=alarm]').checked,
      link: linked().length > 0, cal: linked().some(function (k) { return k !== 'naver'; }) };
  }
  function split(on) { all('[data-job]').forEach(function (e) { e.hidden = !on[e.dataset.job]; }); }

  // 끝 화면 - 주문은 낼 금액과 계좌, 의뢰는 번호와 순서
  function done(r) {
    var jobs = todo();
    split(Object.assign({ talk: jobs.talk, link: jobs.link, cal: jobs.cal }, r.jobs));
    var order = r.order, to = order && order.account;
    sent = true;
    set('[data-no]', r.no);
    one('[data-no-row]').hidden = !r.no;  // 옛 서버는 신청 번호 없음
    all('[data-done-buy]').forEach(function (e) { e.hidden = !order; });
    all('[data-done-apply]').forEach(function (e) { e.hidden = !!order; });
    set('[data-due]', won(order ? order.deposit : r.deposit));
    set('[data-rest]', won(order ? order.balance : r.balance));
    if (order) {
      account = to ? to.account_no : '';
      set('[data-account]', to ? to.bank + ' ' + to.account_no + ' (' + to.account_holder + ')' : text.noaccount);
      one('[data-copy]').hidden = !to;
      set('[data-payer]', r.payer);
    }
    all('[data-for]').forEach(function (u) { u.hidden = u.dataset.for !== r.kind; });
    // 진행 보기는 계정에 남은 신청에만 - 비로그인이나 지난 토큰의 신청은 계정에 없음
    var token = null;
    try { token = localStorage.getItem('dv_access'); } catch (err) {}
    one('[data-track]').hidden = true;
    if (token) fetch('/api/auth/me', { headers: { Authorization: 'Bearer ' + token } })
      .then(function (res) { one('[data-track]').hidden = res.status !== 200; }).catch(function () {});
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy || sent || !ready()) return;
    if (!traded) { ask(); return; }
    var p = picked(), buy = buying(), name = val('name'), shop = val('shop'), phone = val('phone'), biz = val('biz'), site = val('site');
    var ok = /^\+?[\d\s().-]{8,24}$/.test(phone) && phone.replace(/\D/g, '').length >= 8;
    var gaps = [['name', !name], ['shop', !shop], ['phone', !ok], ['agree', !one('[name=agree]').checked], ['order', buy && !one('[name=order]').checked]]
      .map(function (x) { var box = one('[name=' + x[0] + ']'); box.ariaInvalid = x[1] ? 'true' : null; return x[1] && box; }).filter(Boolean);
    if (!p.id || gaps.length) { say('bad', buy ? text.invalid : said.invalid); if (gaps[0] && gaps[0].focus) gaps[0].focus(); return; }  // 빠진 첫 칸으로 이동
    if (buy && plain(val('sure')) !== plain(K['deal.word'])) { say('bad', fill(K['deal.bad'], { word: K['deal.word'] })); return; }
    var owner = buy && owners.length ? val('owner_kind') : '';
    if (buy && owners.length && !owner) { say('bad', text.noowner); return; }
    var bizNo = buy && bizNow() ? val('biz_no').replace(/[ -]/g, '') : '';
    if (buy && bizNow() && !validBiz(bizNo)) { say('bad', text.badbiz); return; }
    var from = arrived(), ad = null;
    if (text.memo) biz = text.memo.biz[biz] || biz;  // 다른 언어 화면의 업종 값은 이름표
    var w = memo(p), nothing = w.nothing;
    try { ad = localStorage.getItem('dv_ad'); } catch (err) {}
    Object.keys(SHOP).forEach(function (k) { set('[data-why="' + k + '"]', ''); });
    // 옛 서버는 새 항목을 버리므로 고른 내용을 문의 글에도 담음. 가게 정보는 제외. 광고 소재 줄은 맨 끝
    var body = [(buy ? '[바로 구매] ' : '[제작 의뢰] ') + w.plan,
      p.id === 'shop' ? '결제: ' + w.pay : '3D: ' + w.three,
      '옵션: ' + (w.names.join(', ') || nothing), '추가 수량: ' + (w.added.join(', ') || nothing), '처음 한 번: ' + koWon(p.sums.total),
      '2년 차부터 유지보수비: ' + (w.later || nothing), '업종: ' + (biz || nothing), '쓰는 주소: ' + (site || nothing),
      '바라는 점: ' + (val('wish').replace(/\s+/g, ' ') || nothing),
      '시안: ' + [w.trade[S.trade], w.concept[S.concept], S.color].concat(S.logo ? '로고 ' + LOGOS[S.logo] : []).join(', '),
      '내용 순서: ' + (S.blocks.map(function (x) { return w.block[x]; }).join(', ') || nothing)].concat(edits());
    var message = compose(body, ['출처: ' + from.source + (from.campaign ? ', ' + from.campaign : ''), '개인정보 동의: ' + said.ver]
      .concat(ad ? ['[광고 소재] ' + ad.slice(0, 200)] : []));
    var data = { name: name, email: phone, company: shop, message: message, locale: said.lang || 'ko', plan: p.id, options: p.values, three_d: S.three,
      biz: biz || null, source: from.source, campaign: from.campaign, agree: true, agreed_ver: said.ver };
    // 시안 값 - 올려 본 사진은 안 보냄. 3D 배치는 걷는 펜션에서 고친 것만
    data.design = { trade: S.trade, concept: S.concept, color: S.color, blocks: S.blocks.slice(), name: S.name || cut(shop),
      layout: !text.won && S.trade === 'pension' && S.three === 'walk' ? edited() : '' };
    var info = shopInfo();
    if (Object.keys(info).length) data.shop_info = info;
    data.term = S.term === 'month' ? 'monthly' : 'yearly';  // 운영비 내는 방법
    if (Object.keys(p.quantities).length) data.quantities = p.quantities;
    if (buy) { data.buy = true; data.total = p.sums.total; data.monthly = p.sums.monthly; data.refund_ver = built.ver; if (owner) data.owner_kind = owner; if (bizNo) data.info = { biz_no: bizNo };
      data.terms_ver = built.terms; data.sure = fill(K['deal.fill'], { word: val('sure').trim() }); data.portfolio = !one('[name=hide]').checked; }
    var key = JSON.stringify(data);
    if (key !== last) { last = key; requestId = random(); }  // 같은 내용의 다시 누름은 한 건
    data.request_id = requestId;
    busy = true;
    draw();
    say('', said.sending);
    // 로그인한 사람의 신청은 계정에 남겨 내 홈페이지에서 진행 확인
    var headers = { 'content-type': 'application/json' }, token = null;
    try { token = localStorage.getItem('dv_access'); } catch (err) {}
    if (token) headers.Authorization = 'Bearer ' + token;
    fetch('/api/contact', { method: 'POST', headers: headers, body: JSON.stringify(data) })
      .then(function (r) {
        if (r.status === 201) return r.json().catch(function () { return {}; });
        if (r.status === 409 || r.status === 422) return r.json().catch(function () { return {}; }).then(function (d) { throw { status: r.status, detail: d.detail }; });
        throw { status: r.status };
      })
      .then(function (d) {
        var sel = one('[name=biz]'), chosen = sel.options[sel.selectedIndex];
        var result = { no: d.apply_no || '', order: d.order || null, payer: name, deposit: p.sums.deposit, balance: p.sums.balance, jobs: todo(),
          kind: p.id === 'shop' ? 'shop' : chosen ? chosen.dataset.photos : 'any' };
        // 새로고침해도 주문 번호와 계좌가 남게 보관
        try { sessionStorage.setItem('dv_done', JSON.stringify(result)); } catch (err) {}
        say('', '');
        // 신청이 끝난 가게 정보는 화면 기억과 칸에서 삭제
        one('[name=alarm]').checked = false;
        one('[name=web]').value = '';
        forget(K['web.note']);
        I = {};
        last = painted = '';
        Object.keys(SHOP).forEach(function (k) { one('[data-i="' + k + '"]').value = ''; });
        done(result);
        try { localStorage.removeItem('dv_ad'); sessionStorage.removeItem('dv_from'); } catch (err) {}
        location.replace('#done');
      })
      .catch(function (err) {
        var status = err && err.status;
        if (status === 409 && err.detail && err.detail.total > 0) {  // 새 합계를 보이고 동의를 다시 받음
          fixed = err.detail;
          one('[name=order]').checked = false;
          say('bad', text.changed);
          load();
        } else if (status === 403 && buy) {
          sale = 'closed';
          say('bad', text.closed);
        } else {
          var k = status === 422 && refused(err.detail, data.shop_info);
          if (k) wrong(k, err.detail); else say('bad', status === 429 ? said.busy : said.err);
        }
      })
      .finally(function () { busy = false; draw(); });
  });

  // 고른 것을 바꾸면 409 의 합계는 버리고 다시 계산, 주문 내용 동의도 다시 받음. 보여 줄 칸이 있으면 배치 화면에서 시안으로
  function redo(focus) {
    spot = focus;
    if (focus) screen = 'site';
    fixed = null;
    one('[name=order]').checked = false;
    gate();
    tidy();
    keep();
    draw();
  }
  // 시안만 다시 그리기
  function peek(focus) { spot = focus; screen = 'site'; paint(); }
  // 시안 안에서 누른 칸 단추
  globalThis.change = function (id, m) {
    var b = S.blocks, i = b.indexOf(id), j = i + (m === 'up' ? -1 : 1);
    if (i < 0) return;
    if (m === 'off') { b.splice(i, 1); if (id === 'three') S.three = 'none'; }
    else if (b[j]) { b[i] = b[j]; b[j] = id; }
    redo(m === 'off' ? undefined : id);
  };
  // 카카오톡에서 복사한 주소는 앞이 없거나 http 라서 https 로 맞춤
  function channel(value) { return value.trim().replace(/^(?:https?:\/\/)?(?=(?:pf|open)\.kakao\.com\/)/i, 'https://'); }
  // 채널 주소 받는 방법 - 한국어 화면에만 있음
  var guide = document.getElementById('talk-help'), opener = one('[data-talk]');
  if (guide && guide.showModal && opener) {
    var paste = guide.querySelector('#tk-url'), bad = guide.querySelector('[data-tkbad]');
    opener.addEventListener('click', function () { paste.value = I.kakao || ''; bad.textContent = ''; guide.showModal(); guide.scrollTop = 0; });
    guide.addEventListener('click', function (e) {
      if (e.target === guide || e.target.closest('[data-tkclose]')) guide.close();
      else if (e.target.closest('[data-tkput]')) {
        var found = channel(paste.value), box = one('[data-i="kakao"]');
        if (!/^https:\/\/(pf\.kakao\.com\/_|open\.kakao\.com\/)\w+/i.test(found)) { bad.textContent = bad.dataset.tkbad; paste.focus(); return; }
        box.value = found;
        box.dispatchEvent(new Event('input', { bubbles: true }));
        guide.close();
      }
    });
  }
  // 고르기 단계의 Enter 가 숨은 주문 단추를 누르는 것 방지, 묶음 이름은 화살표로 이동
  form.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !one('#pick').hidden) { e.preventDefault(); if (e.target.name === 'web') find(); }
    var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], k = e.target.dataset && e.target.dataset.tab;
    if (!d || !k) return;
    var next = TABS[(TABS.indexOf(k) + d + TABS.length) % TABS.length];
    tab(next);
    one('#t-' + next).focus();
    paint();
  });
  form.addEventListener('input', function (e) {
    var t = e && e.target;
    if (!t) return;
    if (t.ariaInvalid) t.ariaInvalid = null;
    var d = t.dataset || {};
    if (t.name === 'store') { S.name = cut(t.value.trim()); redo('hero'); }
    else if (t.name === 'own') { S.color = t.value; redo(); }
    else if (t.name === 'web') { if (!one('[data-webs]').hidden || turn) forget(K['web.note']); }
    else if (d.x) {
      note(d.x, t.value, built.words[S.trade][d.x]);
      peek(d.x === 'about' ? 'about' : 'hero');
    } else if (d.i) {
      I[d.i] = d.i === 'kakao' ? channel(t.value) : t.value.trim();
      set('[data-why="' + d.i + '"]', '');
      peek(d.i === 'addr' || d.i === 'hours' ? 'map' : 'foot');
    }
  });
  form.addEventListener('change', function (e) {
    var t = e && e.target, name = t && t.name;
    if (name === 'plan') { S.plan = t.value; known = planned = true; set('[data-planwhy]', ''); redo(NEED[t.value] || 'hero'); }
    else if (name === 'three') { S.three = t.value; redo(t.value === 'none' ? undefined : 'three'); }
    else if (name === 'trade') { trade(t.value); S.craft = bizPicked = false;set('[data-tradewhy]', ''); set('[data-planwhy]', ''); redo('hero'); }
    else if (name === 'concept') { S.concept = t.value; redo('hero'); }
    else if (name === 'tone') { S.color = t.value; redo(); }
    else if (name === 'pay') { S.pay = t.value; redo('goods'); }
    else if (name === 'option') {
      if (t.value === 'move') S.move = t.checked;
      else S.links = LINKS.filter(function (k) { return k === t.value ? t.checked : S.links.indexOf(k) >= 0; });
      redo();
    }
    else if (name === 'part') {
      S.blocks = S.blocks.filter(function (x) { return x !== t.value; });
      if (t.checked) S.blocks.push(t.value);
      redo(t.checked ? t.value : undefined);
    }
    else if (name === 'show') {
      S.show = S.show.filter(function (x) { return x !== t.value; });
      if (t.checked) S.show.push(t.value);
      redo();
    }
    else if (name === 'mine') {
      if (photo) URL.revokeObjectURL(photo);
      photo = t.files && t.files[0] ? URL.createObjectURL(t.files[0]) : '';
      one('[data-photonote]').hidden = !photo;
      peek('hero');
    }
    else if (name === 'biz') bizPicked = true;
    else if (['owner_kind', 'info_when', 'end', 'alarm'].indexOf(name) >= 0) draw();
  });
  // 좁은 화면의 금액 자세히
  function bill(on) {
    var box = one('[data-bill]'), b = one('[data-open]');
    if (!box.classList) return;
    if (on === undefined) on = !box.classList.contains('open');
    box.classList.toggle('open', on);
    b.setAttribute('aria-expanded', String(on));
    b.textContent = on ? K.close : K.more;
  }
  form.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-size],[data-screen],[data-step],[data-tab],[data-fwd],[data-term],[data-open],[data-more],[data-order]');
    if (!b) return;
    var d = b.dataset;
    if (d.size) { size = d.size; paint(); }
    else if (d.screen) { screen = d.screen; paint(); }
    else if (d.step) { S[d.step] = extra(d.step, S[d.step] + d.by * price.qty[d.step].step); redo(d.step === 'space' ? 'three' : d.step === 'goods' ? 'goods' : 'hero'); }
    else if (d.term) { S.term = d.term; redo(); }
    else if (d.tab || 'fwd' in d) {
      tab(d.tab || TABS[(TABS.indexOf(at) + 1) % TABS.length]);
      one('[data-panes]').scrollTop = 0;
      var opts = one('.gk-opts');
      if (typeof innerWidth === 'number' && innerWidth <= 900 && opts.scrollIntoView) opts.scrollIntoView();
      painted = '';
      paint();
    }
    else if ('order' in d) one(sale === 'open' ? '[data-way="buy"]' : '[data-way="apply"]').click();
    else bill();
  });
  one('[data-share]').addEventListener('click', function () {
    var b = one('[data-share]'), address = link();
    history.replaceState(history.state, '', address);  // 복사가 안 되는 기기는 주소창에서 복사
    function told(words) { b.textContent = words; if (typeof setTimeout === 'function') setTimeout(function () { b.textContent = K.share; }, 2200); }
    Promise.resolve().then(function () { return navigator.clipboard.writeText(address); })
      .then(function () { told(text.shared); }, function () { told(text.sharefail); });
  });
  // 시안 화면이 늦게 열리면 그때 그림
  all('[data-frame],[data-k]').forEach(function (f) { f.addEventListener('load', function () { painted = ''; paint(); }); });
  var wait;
  addEventListener('resize', function () {
    if (typeof setTimeout !== 'function') return;
    clearTimeout(wait);
    wait = setTimeout(function () { painted = ''; if (one('#pick').hidden) shots(); else paint(); }, 120);
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') bill(false); });
  addEventListener('pointerdown', function (e) { if (e.target.closest && !e.target.closest('[data-bill],.gk-bar')) bill(false); });
  [['[data-way="buy"]', 'buy'], ['[data-way="apply"]', 'apply'], ['[data-quickbuy]', 'buy']].forEach(function (x) {
    var w = x[1];
    one(x[0]).addEventListener('click', function (e) {
      if (!ready()) { e.preventDefault(); return; }
      if (!traded || !S.plan) { e.preventDefault(); ask(); paint(); return; }
      way = w; say('', ''); bill(false); keep(); draw();
    });
  });
  // 좁은 화면의 '연락처 남기기' - 바로 구매 주소로 온 경우에도 신청으로. 이동은 링크의 #info
  one('[data-quick]').addEventListener('click', function () { way = 'apply'; say('', ''); bill(false); keep(); draw(); });
  all('[data-retry]').forEach(function (b) { b.addEventListener('click', load); });
  one('[data-find]').addEventListener('click', find);
  one('[data-copy]').addEventListener('click', function () {
    var b = one('[data-copy]');
    navigator.clipboard.writeText(account).then(function () { b.textContent = text.copied; });
  });
  addEventListener('hashchange', function () { bill(false); if (linked()) draw(); show(); });
  addEventListener('pageshow', draw);  // 되살아난 선택값과 합계 맞춤
  arrived();
  restore();
  if (location.hash === '#done') {
    var kept = null;
    try { kept = JSON.parse(sessionStorage.getItem('dv_done')); } catch (e) {}
    if (kept) done(kept);
  }
  tab('kind');
  load();
  show();
})();
