(function () {
  'use strict';
  var root = document.documentElement, body = document.body;
  var LANG = body.dataset.lang || 'ko', HOME = body.dataset.home || '/';
  // 없는 업종의 광고 주소(404 화면)는 업종 구분 없는 신청 화면으로, 꼬리 값 유지
  if (/^https?:\/\/[^\/?#]+\/go\/[^?#]/.test(document.URL || '') && body.dataset.page !== 'go') return location.replace('/go/' + location.search + location.hash);
  var ACCOUNTS = 'https://accounts.develof.com', CLIENT = 'develof';
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
             set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
             del: function (k) { try { localStorage.removeItem(k); } catch (e) {} } };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtDate(s) { try { return new Date(s).toLocaleDateString(LANG); } catch (e) { return ''; } }
  // 값이 바뀐 칸을 잠깐 노랗게. 움직임이 아니라 색이라 움직임 줄이기 설정에서도 표시
  window.glow = function (e) {
    var on = { backgroundColor: '#ffe08a', boxShadow: '0 0 0 6px #ffe08a', borderRadius: '6px' };
    if (e && e.animate) e.animate([on, Object.assign({ offset: .4 }, on), { boxShadow: '0 0 0 6px transparent', borderRadius: '6px' }], { duration: 1800, easing: 'ease-out' });
  };
  function qs(sel, el) { return (el || document).querySelector(sel); }
  function qsa(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }

  // ── 화면 모드: 'light' | 'dark' | 'system' (localStorage 'theme', 고른 적 없으면 밝게) ──
  var scheme = null;  // 기기 설정 - '기기 설정대로'를 고른 경우에만 확인
  function themeMode() { return LS.get('theme') || 'light'; }
  function showTheme() {
    var m = themeMode();
    if (m === 'system' && !scheme) { scheme = matchMedia('(prefers-color-scheme: dark)'); if (scheme.addEventListener) scheme.addEventListener('change', showTheme); }
    if (m === 'dark' || (m === 'system' && scheme.matches)) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    qsa('[data-theme-picker] input').forEach(function (r) { r.checked = r.value === m; });
  }
  qsa('[data-theme-picker] input').forEach(function (r) { r.addEventListener('change', function () { LS.set('theme', r.value); showTheme(); }); });
  showTheme();

  // ── 언어 고르기와 계정 메뉴 - 바깥을 누르거나 Esc 로 닫음 ──
  if (qs('.util .lang')) {
    document.addEventListener('click', function (e) { qsa('.lang[open],.me[open]').forEach(function (d) { if (!d.contains(e.target)) d.open = false; }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') qsa('.lang[open],.me[open]').forEach(function (d) { d.open = false; d.firstElementChild.focus(); }); });
  }

  // ── DEVELOF Accounts SSO (Authorization Code + PKCE, 기존 Flutter 앱과 같은 흐름) ──
  var APP = typeof Mirisan !== 'undefined';  // 등산 커뮤니티 안드로이드 앱 안의 화면
  var auth = {
    access: LS.get('dv_access'), refresh: LS.get('dv_refresh'), user: null,
    redirectUri: function () { return location.origin + '/auth/callback'; },  // accounts 화이트리스트와 동일(슬래시 없음)
    random: function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a); },
    start: function (back) {
      var verifier = auth.random(48), state = (APP ? 'app.' : '') + auth.random(24);  // 등산 앱은 휴대폰 브라우저에서 로그인하고 앱으로 복귀
      LS.set('dv_verifier', verifier); LS.set('dv_state', state); LS.set('dv_return', typeof back === 'string' ? back : location.pathname + location.search);
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (h) {
        var u = ACCOUNTS + '/authorize?client_id=' + CLIENT + '&redirect_uri=' + encodeURIComponent(auth.redirectUri()) +
          '&state=' + state + '&code_challenge=' + b64url(new Uint8Array(h)) + '&code_challenge_method=S256';
        location.href = u;
      });
    },
    complete: function () {
      var p = new URLSearchParams(location.search), code = p.get('code'), state = p.get('state');
      var saved = LS.get('dv_state'), verifier = LS.get('dv_verifier');
      LS.del('dv_state'); LS.del('dv_verifier');
      if (!code || !verifier || state !== saved) return Promise.reject(new Error('state'));
      var form = new URLSearchParams({ grant_type: 'authorization_code', code: code, code_verifier: verifier, client_id: CLIENT, redirect_uri: auth.redirectUri() });
      return fetch(ACCOUNTS + '/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { auth.apply(d); });
    },
    apply: function (d) {
      auth.access = d.access_token || null; auth.refresh = d.refresh_token || null; auth.user = d.user || auth.user;
      if (auth.access) LS.set('dv_access', auth.access); else LS.del('dv_access');
      if (auth.refresh) LS.set('dv_refresh', auth.refresh); else LS.del('dv_refresh');
    },
    doRefresh: function () {
      if (!auth.refresh) return Promise.reject(new Error('no refresh'));
      return fetch(ACCOUNTS + '/api/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: auth.refresh }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { auth.apply(d); });
    },
    logout: function () {
      var rt = auth.refresh;
      auth.access = auth.refresh = auth.user = null; LS.del('dv_access'); LS.del('dv_refresh');
      if (rt) fetch(ACCOUNTS + '/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: rt }) }).catch(function () {});
      renderAuth();
    },
    // 토큰을 붙여 호출, 401 이면 한 번 갱신 후 재시도
    fetch: function (url, opt) {
      opt = opt || {}; opt.headers = Object.assign({}, opt.headers || {});
      if (auth.access) opt.headers.Authorization = 'Bearer ' + auth.access;
      return fetch(url, opt).then(function (r) {
        if (r.status !== 401 || !auth.refresh) return r;
        return auth.doRefresh().then(function () { opt.headers.Authorization = 'Bearer ' + auth.access; return fetch(url, opt); },
          function () { auth.access = null; LS.del('dv_access'); return r; });
      });
    },
    me: function () {
      if (!auth.access) return Promise.resolve(null);
      return auth.fetch('/api/auth/me').then(function (r) { return r.ok ? r.json() : null; }).then(function (u) { auth.user = u; return u; }).catch(function () { return null; });
    }
  };
  function b64url(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function renderAuth() {
    var on = !!auth.user;
    qsa('[data-auth="login"]').forEach(function (e) { e.hidden = on; });
    qsa('[data-auth="account"],[data-auth="logout"]').forEach(function (e) { e.hidden = !on; });
    qsa('.who').forEach(function (e) { e.textContent = on ? (auth.user.display_name || auth.user.email) : ''; });
    qsa('.login-hint').forEach(function (e) { e.hidden = on; });
    qsa('form.comment, form.compose').forEach(function (e) { e.hidden = !on; });
    qsa('.settings .signed').forEach(function (e) { e.hidden = !on; });
    qsa('.settings .guest').forEach(function (e) { e.hidden = on; });
    var adm = on && /admin/.test(auth.user.role || '');
    qsa('option[data-admin]').forEach(function (o) { o.hidden = !adm; });
    qsa('[data-auth="mine"]').forEach(function (e) { e.hidden = !on; });
    qsa('[data-auth="admin"]').forEach(function (e) { e.hidden = !adm; });
    if (body.classList) body.classList.toggle('signed', on);
  }
  qsa('[data-auth="login"]').forEach(function (e) { e.addEventListener('click', function (ev) { ev.preventDefault(); auth.start(); }); });
  qsa('[data-auth="logout"]').forEach(function (e) { e.addEventListener('click', auth.logout); });
  renderAuth();
  var ready = auth.me().then(function () { renderAuth(); if (!auth.user && APP && location.search === '?login') auth.start('/hike/'); });

  // /auth/callback/
  var cb = qs('.auth-callback');
  if (cb && !APP && /[?&]state=app\./.test(location.search)) {
    var app = 'mirisan://auth' + location.search, go = document.createElement('a');
    go.className = 'btn primary'; go.href = app; go.textContent = '등산 커뮤니티 앱으로 돌아가기'; qs('.wait', cb).replaceWith(go);
    location.href = app;
  } else if (cb) {
    auth.complete().then(function () { return auth.me(); }).then(function () {
      var back = LS.get('dv_return') || cb.dataset.home; LS.del('dv_return');
      if (/auth\/callback/.test(back)) back = cb.dataset.home;
      history.replaceState(null, '', location.pathname); location.replace(back);
    }).catch(function () { qs('.wait', cb).hidden = true; qs('.fail', cb).hidden = false; });
  }

  // 광고 소재 이름표(?ad=walk) - 문의를 보낼 때까지 보관. 이 파일이 없는 3D 샘플로 들어온 손님은 이전 화면 주소에서 확인
  var here = document.URL || '', from = document.referrer || '', AD = /[?&]ad=([^&#]+)/;
  var ad = AD.exec(here) || (from.split('/')[2] === here.split('/')[2] && AD.exec(from));
  if (ad) LS.set('dv_ad', /^(walk|booking|cost)$/.test(ad[1]) ? ad[1] : 'etc');

  // 온 곳 - 처음 들어온 화면에서 기억, 판단 식은 go_ko.js 의 arrived() 와 같음. 광고 주소만 처음 값을 덮고, 로그인 화면에서 돌아온 것은 제외
  function arrived() {
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('dv_from')); } catch (e) {}
    try {
      var q = new URLSearchParams(location.search), ref = from ? new URL(from) : null;
      var campaign = (q.get('ad') || q.get('utm_campaign') || LS.get('dv_ad') || '').replace(/_/g, '-').slice(0, 40);
      if (!/^[A-Za-z0-9-]+$/.test(campaign)) campaign = '';
      // 네이버와 구글 광고의 자동 추적값은 있는지만 확인, 값은 저장과 전송 제외
      var source = campaign || /^(cpc|paid|ad)/i.test(q.get('utm_medium') || '') || q.has('n_media') || q.has('n_ad') || q.has('gclid') ? 'ad'
        : !ref || ref.origin === ACCOUNTS ? ''
        : ref.host === location.host ? (/^\/(?:[a-z]{2}\/)?space\//.test(ref.pathname) ? 'sample3d' : '')
        : /(^|\.)(google|naver|daum|bing)\./.test(ref.host) ? 'search' : 'referral';
      if (source && (source === 'ad' || !saved)) {
        saved = { source: source, campaign: campaign || null };
        sessionStorage.setItem('dv_from', JSON.stringify(saved));
      }
    } catch (e) {}
    return saved || { source: 'other', campaign: null };
  }
  arrived();

  // 바닥글의 사업자 정보 한 줄 - 판매가 열렸을 때만
  var seller = document.getElementById('seller');
  if (seller) fetch('/api/offers').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.open || !d.seller) return;
    var names = seller.dataset.labels.split('|');
    seller.textContent = ['company', 'owner', 'biz_no', 'mail_order_no', 'address', 'contact'].map(function (k, i) { return d.seller[k] ? names[i] + ' ' + d.seller[k] : ''; }).filter(Boolean).join(', ');
    seller.hidden = false;
  }).catch(function () {});

  // ── 문의 폼 ──
  var cf = document.getElementById('contact');
  if (cf) cf.addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = qs('.msg', cf), btn = qs('button', cf);
    // 궁금한 점은 비워도 됨, 서버는 내용 칸이 필수라 정해 둔 글로 채움
    var data = { name: cf.name.value.trim(), email: cf.email.value.trim(), company: cf.company.value.trim() || null, message: cf.message.value.trim() || cf.dataset.blank, locale: LANG };
    msg.className = 'msg';
    var phone = /^\+?[\d\s().-]{8,24}$/.test(data.email) && data.email.replace(/\D/g, '').length >= 8;
    if (!data.name || !(phone || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email))) { msg.className = 'msg bad'; msg.textContent = cf.dataset.invalid; return; }
    var came = arrived();
    data.source = came.source; data.campaign = came.campaign;
    var line = '\n출처: ' + came.source + (came.campaign ? ', ' + came.campaign : '');  // 문의함에서 보이도록 내용에도 표시
    var tag = LS.get('dv_ad') ? '\n[광고 소재] ' + LS.get('dv_ad') : '';  // 서버에 소재 칸이 없어 내용 끝 줄로 전달
    if (data.message.length + line.length + tag.length <= 5000) data.message += line;
    if (data.message.length + tag.length <= 5000) data.message += tag;
    btn.disabled = true;
    fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { if (r.status !== 201) throw new Error(r.status); msg.className = 'msg ok'; msg.textContent = cf.dataset.ok; cf.reset(); LS.del('dv_ad'); })
      .catch(function () { msg.className = 'msg bad'; msg.textContent = cf.dataset.err; })
      .finally(function () { btn.disabled = false; });
  });

  // 알림 구독의 주소와 암호화 열쇠 - 열쇠가 있어야 서버가 알림에 글을 담음
  function device(sub) {
    var keys = (sub.toJSON && sub.toJSON().keys) || {};
    return { endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth };
  }
  // 열쇠 없이 등록했던 기기 - 설정이나 관리 화면을 열 때 기존 구독을 한 번 다시 보냄
  if (qs('.settings') || qs('.inbox')) ready.then(function () {
    var sw = navigator.serviceWorker;
    if (!sw || !sw.getRegistration || !auth.user || !/admin/.test(auth.user.role || '')) return;
    sw.getRegistration('/').then(function (reg) { return reg && reg.pushManager && reg.pushManager.getSubscription(); }).then(function (sub) {
      if (sub) return auth.fetch('/api/contact/push', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(device(sub)) });
    }).catch(function () {});
  });

  // ── 관리 화면의 문의함(관리자만) ──
  var ib = qs('.inbox');
  if (ib) ready.then(function () {
    if (!auth.user || !/admin/.test(auth.user.role || '')) return;
    ib.hidden = false;
    var items = qs('.items', ib), note = qs('.msg', ib);
    function send(url, method, body) {
      return auth.fetch(url, { method: method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    }
    function fail() { note.className = 'msg bad'; note.textContent = ib.dataset.error; }
    var rows = [], sending = {};  // sending: 다시 보내는 중인 문의 번호
    function say(kind, text) { note.className = 'msg' + (kind ? ' ' + kind : ''); note.textContent = text; }
    function hush() { if (note.textContent !== ib.dataset.ios) say('', ''); }
    function phones(n) {
      var line = qs('.phones', ib), howto = qs('.howto', ib);
      line.hidden = false; line.className = n ? 'phones' : 'phones bad';
      line.textContent = n ? ib.dataset.phones.replace('{n}', n) : ib.dataset.nophone;
      howto.hidden = !!n;
      qs('span', howto).hidden = note.textContent === ib.dataset.ios;  // 같은 안내의 중복 방지
    }
    // 알림이 가지 않은 문의의 상태, 실패 이유, 마지막 시도
    function alertRow(x) {
      var more = [];
      if (x.notify_state === 'failed') more.push(ib.dataset[x.notify_error] || ib.dataset.other);
      if (x.notify_at) more.push(ib.dataset.last + ' ' + new Date(x.notify_at).toLocaleString(LANG, { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }));
      if (x.notify_attempts) more.push(ib.dataset.tries.replace('{n}', x.notify_attempts));
      return '<div class="alert"><span class="chip ' + x.notify_state + '">' + esc(ib.dataset[x.notify_state]) + '</span> ' + esc(more.join(', ')) + '</div>';
    }
    function draw() {
      var open = rows.filter(function (x) { return x.status !== 'done'; });
      items.innerHTML = open.length ? '' : '<p class="sub">' + esc(ib.dataset.empty) + '</p>';
      open.forEach(function (x) {
        var el = document.createElement('div'), unsent = /^(failed|no_device|pending)$/.test(x.notify_state), again = unsent && x.resend_url, busy = sending[x.id];
        el.className = 'cmt' + (unsent ? ' unsent ' + x.notify_state : '');
        var href = (x.email.indexOf('@') > 0 ? 'mailto:' : 'tel:') + x.email;
        el.innerHTML = '<div class="meta">' + esc(x.name) + (x.company ? ', ' + esc(x.company) : '') + ', ' + fmtDate(x.created_at) +
          ', <a class="more" href="' + esc(href) + '">' + esc(x.email) + '</a>' + (x.notify_state === 'sent' ? ', ' + esc(ib.dataset.sent) : '') + '</div>' +
          (unsent ? alertRow(x) : '') + '<p>' + esc(x.message) + '</p><button type="button" class="btn ghost small done">' + esc(ib.dataset.done) + '</button>' +
          (again ? ' <button type="button" class="btn small resend"' + (busy ? ' disabled' : '') + '>' + esc(busy ? ib.dataset.sending : ib.dataset.resend) + '</button>' : '');
        qs('.done', el).addEventListener('click', function () {
          send('/api/contact/' + x.id, 'PATCH', { status: 'done' }).then(function () {
            if (note.textContent === ib.dataset.error) note.textContent = '';
            loadInbox();
          }).catch(fail);
        });
        if (again) qs('.resend', el).addEventListener('click', function () { resend(x); });
        items.appendChild(el);
      });
    }
    function resend(x) {
      if (sending[x.id]) return;
      sending[x.id] = true; hush(); draw();
      auth.fetch(x.resend_url, { method: 'POST' }).then(function (r) {
        if (r.status === 409) { say('', ib.dataset.sending); return null; }  // 서버가 이미 보내는 중
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (d) {
        if (!d) return;
        rows = rows.map(function (y) { return y.id === d.id ? d : y; });
        if (d.notify_state === 'no_device') phones(0);
      }).catch(fail).then(function () { delete sending[x.id]; draw(); });
    }
    function testPush(url, btn) {
      var label = btn.textContent;
      btn.disabled = true; btn.textContent = ib.dataset.sending; hush();
      auth.fetch(url, { method: 'POST' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
        phones(d.count);
        if (d.ok) say('ok', ib.dataset.testok);
        else say('bad', ib.dataset.testfail + ': ' + (ib.dataset[d.error] || ib.dataset.other));
      }).catch(function () { say('bad', ib.dataset.testfail + ': ' + ib.dataset.error); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    }
    function loadInbox() {
      auth.fetch('/api/contact').then(function (r) {
        if (!r.ok) throw new Error(r.status);
        // 폰 수와 시험 알림 주소는 응답 헤더, 옛 서버에는 없음
        var count = r.headers && r.headers.get('X-Push-Devices'), url = r.headers && r.headers.get('X-Push-Test-Url');
        if (count != null) phones(Number(count));
        if (url) { var t = qs('[data-test]', ib); t.hidden = false; t.onclick = function () { testPush(url, t); }; }
        return r.json();
      }).then(function (all) {
        rows = all; draw();
        if (window.adTable) window.adTable(qs('.ads'), all);
      }).catch(function () { items.innerHTML = '<p class="msg bad">' + esc(ib.dataset.error) + '</p>'; });  // 빈 문의함과 구분
    }
    loadInbox();
    // 아이폰 브라우저 탭은 웹 푸시 미지원, 홈 화면에 추가한 앱에서만 등록 가능
    if (navigator.standalone === false && !window.PushManager) { qs('[data-push]', ib).hidden = true; note.textContent = ib.dataset.ios; }
    qs('[data-push]', ib).addEventListener('click', function () {
      note.className = 'msg'; note.textContent = '';
      Promise.resolve().then(function () { return Notification.requestPermission(); }).then(function (p) {
        if (p !== 'granted') throw new Error(p);
        return navigator.serviceWorker.register('/sw.js');
      }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
        return auth.fetch('/api/contact/push').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
          if (!d.key) throw new Error('key');
          var opt = { userVisibleOnly: true, applicationServerKey: d.key };
          // 서버 키가 바뀐 기기만 이전 구독 해지 후 다시 구독, 그 밖의 실패는 기존 구독 유지
          return reg.pushManager.subscribe(opt).catch(function (e) {
            if (e.name !== 'InvalidStateError') throw e;
            return reg.pushManager.getSubscription().then(function (old) {
              if (!old) throw e;
              return old.unsubscribe().then(function () { return reg.pushManager.subscribe(opt); });
            });
          });
        });
      }).then(function (sub) { return send('/api/contact/push', 'POST', device(sub)); })
        .then(function () { note.className = 'msg ok'; note.textContent = ib.dataset.ok; loadInbox(); })
        .catch(function () { note.className = 'msg bad'; note.textContent = ib.dataset.fail; });
    });
  });

  // ── 신청과 구독 화면(/clients/) - 관리자에게만 자료 요청 ──
  var board = document.getElementById('board');
  if (board) ready.then(function () {
    if (auth.user && /admin/.test(auth.user.role || '')) window.clientsBoard(board, auth.fetch, auth.user);
    else if (auth.user) qs('.denied', board).hidden = false;
  });

  // ── 내 사이트(/my/) - 로그인한 사람의 것만. 토큰이 남았는데 확인 실패면 연결 실패 ──
  var mine = document.getElementById('my');
  if (mine) ready.then(function () { window.myBoard(mine, auth.fetch, auth.user, !auth.user && !!auth.access); });

  // ── 커뮤니티 공통 ──
  function labels(el) { return JSON.parse(el.dataset.labels); }
  function catChip(L, p) {
    var hill = p.category === 'hike' && L.hills && Object.prototype.hasOwnProperty.call(L.hills, p.product) ? ' <span class="chip muted">' + esc(L.hills[p.product]) + '</span>' : '';
    return '<span class="chip' + (p.category === 'notice' ? '' : ' muted') + '">' + esc(L[p.category] || p.category) + '</span>' + hill;
  }
  // 닉네임 앞 등산 배지 - 그림은 hike-3d 의 tools/publish.py 가 /hike/badge/ 에 올림
  function who(L, x) {
    var b = x.badges || [], name = esc(x.author_name);
    if (!b.length) return name;
    return '<a class="hiker" href="/hike/?badge&u=' + (+x.author_id) + '">' + b.map(function (d) {
      var label = d.name + (d.mode === 'line' ? ', ' + L.webRecord : '');
      return '<img src="/hike/badge/' + encodeURIComponent(d.id) + (d.mode === 'line' ? '-w' : '') + '.svg" width="26" height="26" alt="' + esc(label) + '" title="' + esc(label) + '">';
    }).join('') + '<b>' + name + '</b></a>';
  }
  function likeBtn(L, p) {
    return '<button type="button" class="like' + (p.liked_by_me ? ' on' : '') + '" data-id="' + p.id + '" aria-label="' + esc(L.likes) + '">♥ <span>' + (p.likes || 0) + '</span></button>';
  }
  function toggleLike(btn, L) {
    if (!auth.user) { alert(L.loginLike); return; }
    auth.fetch('/api/community/posts/' + btn.dataset.id + '/like', { method: 'POST' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { btn.classList.toggle('on', !!d.liked); qs('span', btn).textContent = d.likes != null ? d.likes : qs('span', btn).textContent; })
      .catch(function () {});
  }

  // 목록 /community/, /hiking/ (data-cat 으로 분류 고정)
  var c = qs('.community');
  if (c) {
    var L = labels(c), list = qs('.posts', c), st = qs('.status', c), postUrl = c.dataset.postUrl;
    var cat = c.dataset.cat || '', prod = '', sort = 'hot', q = '', page = 1, SIZE = 20, shown = 0, turn = 0;  // turn: 조건이 바뀐 횟수, 이전 조건의 늦은 응답 구분용
    function renderPosts(items) {
      items.forEach(function (p) {
        var el = document.createElement('article'); el.className = 'post';
        el.innerHTML = '<div class="row"><h3>' + (p.pinned ? '<span class="chip">' + esc(L.notice) + '</span> ' : catChip(L, p) + ' ') +
          '<a href="' + postUrl + '?id=' + p.id + '">' + esc(p.title) + '</a></h3>' +
          '<span class="meta">' + who(L, p) + ', ' + fmtDate(p.created) + (p.comments ? ', ' + esc(L.comments) + ' ' + p.comments : '') + '</span></div>' +
          '<p>' + esc(p.body) + '</p><div class="row acts">' + likeBtn(L, p) + '</div>';
        qs('.like', el).addEventListener('click', function () { toggleLike(this, L); });
        list.appendChild(el);
      });
    }
    function load() {
      var mine = turn;
      st.textContent = '…';
      var u = '/api/community/posts?sort=' + sort + '&size=' + SIZE + '&page=' + page + (cat ? '&category=' + cat : '') + (prod ? '&product=' + prod : '') + (prod && climbed && climbed.getAttribute('aria-pressed') === 'true' ? '&climbed=true' : '') + (q ? '&q=' + encodeURIComponent(q) : '');
      auth.fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
        if (mine !== turn) return;
        var items = d.items || d; renderPosts(items); shown += items.length; page += 1;
        if (!shown) { st.textContent = !q && c.dataset.empty || ((cat || q) ? L.emptyFiltered : L.empty); return; }
        if (items.length < SIZE) { st.textContent = L.end; return; }
        st.innerHTML = '<button type="button">' + esc(L.more) + '</button>'; qs('button', st).addEventListener('click', load);
      }).catch(function () { if (mine !== turn) return; st.innerHTML = esc(L.error) + ' <button type="button">' + esc(L.retry) + '</button>'; qs('button', st).addEventListener('click', load); });
    }
    function reset() { turn += 1; page = 1; shown = 0; list.innerHTML = ''; load(); }
    qsa('.tabs button[data-cat]', c).forEach(function (b) { b.addEventListener('click', function () {
      qsa('.tabs button[data-cat]', c).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); cat = b.dataset.cat; reset(); }); });
    qsa('.tabs button[data-sort]', c).forEach(function (b) { b.addEventListener('click', function () {
      qsa('.tabs button[data-sort]', c).forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); sort = b.dataset.sort; reset(); }); });
    var si = qs('.search', c), timer;
    si.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { q = si.value.trim(); reset(); }, 350); });
    // 산 고르기(/hiking/) - 누른 산의 글만, 다시 누르면 전체. 주소의 m 값은 목록에 있는 산만 인정
    var hills = qsa('.hills a', c), climbed = qs('.climbed', c);  // climbed: 고른 산에 오른 사람의 글만
    if (climbed) climbed.addEventListener('click', function () { climbed.setAttribute('aria-pressed', climbed.getAttribute('aria-pressed') !== 'true'); reset(); });
    function pick(id) {
      prod = id; climbed.hidden = !id; climbed.setAttribute('aria-pressed', 'false');
      hills.forEach(function (a) { if (a.dataset.m === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      qs('.cover a[href^="/hike/"]').href = '/hike/' + (id ? '?m=' + id : '');
      qs('.cover a[href^="/community/write/"]').href = '/community/write/?cat=hike' + (id ? '&m=' + id : '');
    }
    hills.forEach(function (a) {
      a.addEventListener('click', function (e) {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); pick(prod === a.dataset.m ? '' : a.dataset.m);
        history.replaceState(null, '', location.pathname + (prod ? '?m=' + prod : '')); reset();
      });
    });
    if (hills.length) {
      var want = new URLSearchParams(location.search).get('m');
      hills.forEach(function (a) { if (a.dataset.m === want) { pick(want); a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft; } });
    }
    ready.then(reset);
  }

  // 상세 /community/post/?id=N
  var cp = qs('.community-post');
  if (cp) {
    var LP = labels(cp), id = new URLSearchParams(location.search).get('id'), detail = qs('.detail', cp), cm = qs('.comments', cp), form = qs('form.comment', cp);
    function renderComments(arr) {
      cm.innerHTML = arr.length ? arr.map(function (x) {
        return '<div class="cmt"><div class="meta">' + who(LP, x) + ', ' + fmtDate(x.created) + '</div><p>' + esc(x.body) + '</p></div>';
      }).join('') : '<p class="sub">' + esc(LP.commentEmpty) + '</p>';
    }
    function loadPost() {
      auth.fetch('/api/community/posts/' + id).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (p) {
        document.title = p.title + ' | DEVELOF';
        detail.innerHTML = '<div class="row"><span>' + (p.pinned ? '<span class="chip">' + esc(LP.notice) + '</span> ' : '') + catChip(LP, p) + '</span>' +
          '<span class="meta">' + who(LP, p) + ', ' + fmtDate(p.created) + '</span></div><h1>' + esc(p.title) + '</h1>' +
          '<div class="body">' + esc(p.body).replace(/\n/g, '<br>') + '</div><div class="row acts">' + likeBtn(LP, p) + '<span class="meta">' + esc(LP.comments) + ' ' + (Array.isArray(p.comments) ? p.comments.length : p.comments || 0) + '</span></div>';
        qs('.like', detail).addEventListener('click', function () { toggleLike(this, LP); });
        renderComments(p.comments_list || p.comments_items || (Array.isArray(p.comments) ? p.comments : []));
      }).catch(function () { detail.innerHTML = '<p class="sub">' + esc(LP.notFound) + '</p>'; form.hidden = true; });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = qs('.msg', form), btn = qs('button', form), text = form.body.value.trim();
      if (!text) return; btn.disabled = true; msg.className = 'msg'; msg.textContent = '';
      auth.fetch('/api/community/posts/' + id + '/comments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ body: text }) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); form.reset(); loadPost(); })
        .catch(function () { msg.className = 'msg bad'; msg.textContent = LP.commentFailed; })
        .finally(function () { btn.disabled = false; });
    });
    if (id) ready.then(loadPost); else detail.innerHTML = '<p class="sub">' + esc(LP.notFound) + '</p>';
  }

  // 글쓰기 /community/write/
  var cw = qs('.community-write');
  if (cw) {
    var LW = labels(cw), wf = qs('form.compose', cw), hill = wf.hill;
    if (hill) {  // 등산 분류에선 제품 칸 대신 산 고르기 칸
      var sync = function () { var on = wf.category.value === 'hike'; hill.closest('.field').hidden = !on; wf.product.closest('.field').hidden = on; };
      var sp0 = new URLSearchParams(location.search), m = sp0.get('m');
      if (sp0.get('cat') === 'hike') {
        wf.category.value = 'hike';
        if (qsa('option', hill).some(function (o) { return o.value === m; })) hill.value = m;
        qs('.pagehead .back').href = '/hiking/' + (hill.value ? '?m=' + hill.value : '');
      }
      wf.category.addEventListener('change', sync); sync();
    }
    wf.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = qs('.msg', wf), btn = qs('button', wf);
      var data = { title: wf.title.value.trim(), body: wf.body.value.trim(), category: wf.category.value, product: (wf.category.value === 'hike' ? hill.value : wf.product.value) || null };
      if (!data.title || !data.body) return;
      btn.disabled = true; msg.className = 'msg'; msg.textContent = '';
      auth.fetch('/api/community/posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (p) { msg.className = 'msg ok'; msg.textContent = LW.postOk; location.href = cw.dataset.postUrl + '?id=' + p.id; })
        .catch(function () { msg.className = 'msg bad'; msg.textContent = LW.postFailed; btn.disabled = false; });
    });
  }

  // /package/ 수수료 계산기
  var fc = qs('.feecalc');
  if (fc) {
    var fee = function () {
      var v = qsa('input', fc).map(function (i) { return Math.min(Math.max(+i.value || 0, 0), +i.max); });
      var m = v[0] * v[1] / 100;
      qsa('[data-rate]', fc).forEach(function (e) { e.textContent = (Math.round(m * e.dataset.rate * 10) / 10).toLocaleString('ko-KR') + '만원'; });
    };
    fc.addEventListener('input', fee); fee();
  }

  // 영상 칸 크기에 맞는 판 선택 - AV1 을 읽는 기기에는 AV1, 읽다가 실패하면 원본으로 한 번 더
  var av1 = !!document.createElement('video').canPlayType('video/mp4; codecs="av01.0.08M.08"');
  function feed(v, m) {
    var src = v.dataset['src' + m], has = (v.dataset['has' + m] || '').split(' '), full = +v.dataset['full' + m] || 0;
    var need = Math.max(v.clientWidth, v.clientHeight * (m ? .8 : v.closest('.h-show') ? 3.67 : 1.78)) * Math.min(window.devicePixelRatio || 1, 2);
    var w = full, kind = '';
    var soft = src.indexOf('/package/') > 0 && !v.closest('[data-clips]') ? .7 : .95;  // 글자가 있는 화면 촬영은 또렷하게, 풍경은 조금 작아도 차이 없음
    [960, 640].forEach(function (n) { if (n >= need * soft && (has.indexOf(n + 'h') >= 0 || (av1 && has.indexOf(n + 'a') >= 0))) w = n; });
    if (av1 && has.indexOf(w + 'a') >= 0) kind = '.av1';
    var pick = full ? src.replace('.mp4', (w < full ? '.w' + w : '') + kind + '.mp4') : src;
    if (pick !== src) v.addEventListener('error', function back(e) { e.stopImmediatePropagation(); var on = !v.paused; v.src = src; if (on) v.play().then(function () { v.classList.add('on'); }, function () {}); }, { once: true, capture: true });
    v.src = pick;
  }

  // 첫 장면과 옆 사진 칸 - 영상이 있으면 재생, 움직임 줄이기에서는 정지
  qsa('[data-slides]').forEach(function (h) {
    var v = qs('video', h), hold = qs('.hold', h);
    var run = !matchMedia('(prefers-reduced-motion:reduce)').matches && !(navigator.connection && navigator.connection.saveData);
    function play() {
      if (!v.getAttribute('src')) feed(v, '');
      var p = v.play(); if (p) p.then(function () { v.classList.add('on'); }, function () {});
    }
    function sync() {
      if (v) { if (run && !document.hidden) play(); else v.pause(); }
      if (!hold) return;
      hold.hidden = !v;
      hold.setAttribute('aria-pressed', run); hold.setAttribute('aria-label', LANG !== 'ko' ? (run ? 'pause' : 'play') : run ? '영상 멈춤' : '영상 재생');
    }
    if (hold) hold.addEventListener('click', function () { run = !run; sync(); });
    document.addEventListener('visibilitychange', sync);
    sync();
  });

  // 체험하기 단추 - 가게 이름 칸으로 내려가 바로 입력. 휴대폰에서는 자판이 화면을 가려 내려가기만
  qsa('[data-try]').forEach(function (a) { a.addEventListener('click', function () { if (matchMedia('(hover:hover)').matches) setTimeout(function () { qs('.mk-name').focus({ preventScroll: true }); }); }); });

  // 이름과 업종을 고르면 바뀌는 시안 - 화면에 가까워지면 틀을 받고, 고른 값은 제작 의뢰 주소의 # 뒤에 담음
  var mk = qs('[data-mk]');
  if (mk && 'ResizeObserver' in window) (function () {
    var frames = qsa('iframe', mk), name = qs('.mk-name', mk), go = qs('[data-mk-go]', mk), see = qs('[data-mk-see]', mk), wait;
    function draw() {
      var kind = qs('[name=mk]:checked', mk), k = kind.value, color = qs('[name=mkc]:checked', mk).value, mine = name.value.trim(), plan = mk.dataset.mk || '';
      var add = plan || k === 'etc' ? 'price' : k === 'flower' || k === 'tteok' ? 'goods' : 'book';  // 기본 홈페이지에는 예약과 주문 칸이 없음
      var picked = qs('[name=mkl]:checked', mk), logo = picked ? picked.value : undefined;  // 고르기 전에는 주소에서 제외
      mk.style.setProperty('--pt', color);
      frames.forEach(function (f) {
        var w = f.contentWindow;
        if (!w || typeof w.render !== 'function') return;
        w.render({ name: mine || name.placeholder, trade: k, color: color, logo: logo, concept: 'wide', blocks: ['about', 'photos', add, 'map'] }); f.classList.add('on');
        if (typeof w.logoSvg === 'function') qsa('[name=mkl]', mk).forEach(function (r) { r.nextElementSibling.innerHTML = w.logoSvg(mine || name.placeholder, r.value); });
      });
      go.href = go.pathname + '#d=' + btoa(unescape(encodeURIComponent(JSON.stringify({ name: mine, trade: k, color: color, plan: plan, logo: logo }))));
      if (see) see.href = kind.dataset.see, see.textContent = kind.dataset.name + ' ' + see.dataset.say;
    }
    function fit() {
      frames.forEach(function (f) { var b = f.parentNode, z = b.clientWidth / f.dataset.w; if (!z) return; f.style.width = f.dataset.w + 'px'; f.style.height = b.clientHeight / z + 'px'; f.style.transform = 'scale(' + z + ')'; });
    }
    mk.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(draw, 60); });
    frames.forEach(function (f) { f.addEventListener('load', draw); });
    new ResizeObserver(fit).observe(qs('.mk-view', mk));
    new IntersectionObserver(function (es, me) { if (!es.some(function (e) { return e.isIntersecting; })) return; me.disconnect(); frames.forEach(function (f) { f.src = f.dataset.src; }); }, { rootMargin: '500px' }).observe(mk);
    fit(); draw();
    // 시안 주소 복사 - 가게 이름이 없으면 입력 칸으로, 복사를 막은 브라우저는 주소를 창에 표시
    var copy = qs('[data-mk-copy]', mk), back;
    copy.addEventListener('click', function () {
      if (!name.value.trim()) return name.focus();
      draw();
      Promise.resolve().then(function () { return navigator.clipboard.writeText(go.href); }).then(function () {
        copy.textContent = copy.dataset.done; clearTimeout(back); back = setTimeout(function () { copy.textContent = copy.dataset.say; }, 2000);
      }, function () { prompt(copy.dataset.say, go.href); });
    });
    // 맨 위 가게 이름 칸 - 단추나 엔터로 시안 칸에 옮겨 적음
    var top = qs('.h-name'), start = qs('.h-go [data-try]');
    if (!top) return;
    start.addEventListener('click', function () { if (top.value.trim()) { name.value = top.value; draw(); } });
    top.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); top.blur(); start.click(); } });
  })();

  // /package/ 손님 화면과 사장님 화면 눌러 보기 - 가까워지면 받고, 업종을 고르면 두 화면 교체
  var tp = qs('[data-tp]');
  if (tp && 'ResizeObserver' in window) (function () {
    var frames = qsa('iframe', tp), near = false;
    function pick() {
      var kind = qs('[name=tp]:checked', tp);
      tp.dataset.show = qs('[name=tpw]:checked', tp).value;
      frames.forEach(function (f) {
        var u = kind.dataset[f.dataset.who];
        qs('a', f.closest('figure')).href = u;
        if (near && f.dataset.now !== u) { f.dataset.now = u; f.classList.remove('on'); f.contentWindow.location.replace(u); }
      });
    }
    frames.forEach(function (f) {
      f.addEventListener('load', function () {
        var d = f.contentDocument, bar = d && qs('a[href$="/package/"]', d);
        if (!f.dataset.now || !d) return;
        if (bar) { bar.parentNode.remove(); d.documentElement.style.setProperty('--bar', '0px'); }  // 샘플 위의 안내 줄
        d.addEventListener('click', function (e) { var a = e.target.closest('a[href]'); if (a && a.pathname.indexOf('/space/')) a.target = '_blank'; }, true);
        f.classList.add('on');
      });
      new ResizeObserver(function () { var b = f.parentNode, z = b.clientWidth / 390; if (z) { f.style.height = b.clientHeight / z + 'px'; f.style.transform = 'scale(' + z + ')'; } }).observe(f.parentNode);
    });
    tp.addEventListener('change', pick);
    new IntersectionObserver(function (es, me) { if (es.some(function (e) { return e.isIntersecting; })) { me.disconnect(); near = true; pick(); } }, { rootMargin: '400px' }).observe(tp);
  })();

  // 다음 화면 미리 받기. Cloudflare 는 저장본이 10초를 넘기면 미리 받기를 503 으로 거절하므로, 내용 없는 요청으로 새로 만들게 한 뒤 받음
  var ahead = {};
  function warm(links) {
    links.forEach(function (a) {
      var u = a.pathname + a.search;
      if (a.origin !== location.origin || a.pathname === location.pathname || !/\/$/.test(a.pathname) || /^\/(clients|my|draft|api|blog|space|cdn-cgi)\//.test(u) || ahead[u]) return;
      ahead[u] = 1;
      (function ask(left) {  // 새 저장본(HIT, 8초 안쪽)이 된 것을 확인하고 받음
        fetch(u, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
          var kept = r.headers.get('cf-cache-status');
          if (!r.ok || !left) return;
          if (kept && (kept !== 'HIT' || +r.headers.get('age') > 7)) return setTimeout(ask, 400, left - 1);
          var s = document.createElement('script'); s.type = 'speculationrules'; s.textContent = JSON.stringify({ prefetch: [{ source: 'list', urls: [u], eagerness: 'immediate' }] }); document.head.append(s);
        }).catch(function () {});
      })(8);
    });
  }
  if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules') && !(navigator.connection && navigator.connection.saveData)) {
    addEventListener('load', function () { warm(qsa('.top nav.main a, .top a.btn')); });
    document.addEventListener('pointerover', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) warm([a]); });
  }

  // 보일 때만 도는 영상 하나 - 움직임 줄이기와 데이터 절약에서는 사진
  qsa('video[data-play]').forEach(function (v) {
    var m = v.dataset.srcM && matchMedia('(max-width:600px)').matches ? 'M' : '';  // 휴대폰 폭에서는 세로 영상
    if (m) v.poster = v.dataset.posterM;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || (navigator.connection && navigator.connection.saveData)) return;
    new IntersectionObserver(function (es) {
      if (!es[es.length - 1].isIntersecting) return v.pause();
      if (!v.getAttribute('src')) feed(v, m);
      var p = v.play(); if (p) p.catch(function () {});
    }, { threshold: .25 }).observe(v);
  });

  // 첫 화면 영상 - 여러 공간이 차례로 이어짐
  var sp = qs('.splash,[data-reel]');
  qsa('.splash,[data-reel]').forEach(function (sp) {
    var all = qsa('.reel video,[data-clips] video', sp), slots = []; all.forEach(function (v) { if ('alt' in v.dataset) slots[slots.length - 1].push(v); else slots.push([v]); });  // 한 차례를 나눠 쓰는 영상은 한 바퀴마다 교대
    var clips = slots.map(function (s) { return s[0]; }), tabs = qsa('.chapters button,[data-tabs] button', sp), hold = qs('.hold', sp), walkNow = qs('.walk-now', sp);
    var points = qsa('[data-points] ul', sp), sample = qs('[data-sample]', sp), retry = +sp.dataset.reel || 3000;  // 장면마다 한 줄, 첫 화면의 샘플 단추, 못 받은 영상을 넘기는 시간
    var small = matchMedia('(max-width:' + (sp.dataset.narrow || 600) + 'px)').matches, at = 0, seen = true;
    var run = !matchMedia('(prefers-reduced-motion:reduce)').matches && !(navigator.connection && navigator.connection.saveData);
    function load(v) { if (v.getAttribute('src')) return; v.poster = small && v.dataset.posterM || v.dataset.poster; feed(v, small && v.dataset.srcM ? 'M' : ''); }
    function mark() { hold.setAttribute('aria-pressed', run); hold.setAttribute('aria-label', run ? '영상 멈춤' : '영상 재생'); }
    function sync() {
      var v = clips[at], on = run && seen && !document.hidden && !qs('.walkbox[open]');
      if (on && v.error) { v.removeAttribute('src'); load(v); }  // 미리 받다가 실패한 영상은 차례가 되면 다시 받고, 또 실패하면 다음으로
      if (on) { var p = v.play(); if (p) p.catch(function (e) { if (e.name === 'NotAllowedError') { run = false; mark(); } }); } else v.pause();
    }
    function show(i) {
      clips[at].pause(); at = (i + clips.length) % clips.length;
      var s = slots[at]; if (s.length > 1) { if (s.seen) s.push(s.shift()); s.seen = true; clips[at] = s[0]; tabs[at].dataset.id = s[0].dataset.id; tabs[at].lastChild.textContent = s[0].dataset.name; }
      var v = clips[at]; load(v); try { v.currentTime = 0; } catch (e) {}
      all.forEach(function (c) { c.classList.toggle('on', c === v); });
      points.forEach(function (u, n) { u.classList.toggle('on', n === at); });
      tabs.forEach(function (t, n) { t.setAttribute('aria-current', n === at); t.firstChild.style.setProperty('--p', n < at ? '100%' : '0%'); });
      if (walkNow) walkNow.dataset.walk = tabs[at].dataset.id;
      if (sample) sample.href = tabs[at].dataset.href || '/space/' + tabs[at].dataset.id + '/';
      if (sample && tabs[at].dataset.go) sample.textContent = tabs[at].dataset.go;
      tick(); sync();
    }
    function tick() {
      var v = clips[at], k = v.duration ? v.currentTime / v.duration : 0;
      tabs[at].firstChild.style.setProperty('--p', k * 100 + '%');
      if (points[at]) { var rows = points[at].children, now = Math.min(rows.length - 1, Math.floor(k * rows.length)); for (var r = 0; r < rows.length; r++) rows[r].classList.toggle('now', r === now); }  // 장면 길이가 모두 같음
      if (k > .5 && run) { var n = clips[(at + 1) % clips.length]; if (!n.getAttribute('src')) { n.preload = 'auto'; load(n); } }
    }
    all.forEach(function (v) { v.addEventListener('ended', function () { if (v === clips[at]) show(at + 1); }); v.addEventListener('error', function () { if (v === clips[at] && run) setTimeout(function () { if (v === clips[at] && run) show(at + 1); }, retry); }); });
    tabs.forEach(function (t, n) { t.addEventListener('click', function () { show(n); }); });
    hold.addEventListener('click', function () { run = !run; mark(); sync(); });
    document.addEventListener('visibilitychange', sync); document.addEventListener('walkbox', sync);
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: small ? .45 : 0 }).observe(sp);
    (function draw() { if (seen && run) tick(); requestAnimationFrame(draw); })();
    mark(); show(0);
  });

  // 한 칸에서 번갈아 보이는 두 가게 - 영상이 끝나거나 6초마다 교대, 누르거나 올려 둔 동안은 그대로
  var turns = qsa('.turn');
  function hidden(v) { var s = v.closest('.turn>.shot'); return !!s && !s.classList.contains('now'); }
  function flip(t, n) {
    var shots = qsa('.shot', t), pips = qsa('.pips button', t);
    if (n === undefined) n = shots[0].classList.contains('now') ? 1 : 0;
    shots.forEach(function (s, i) { s.classList.toggle('now', i === n); if (i !== n) qsa('video', s).forEach(function (v) { v.pause(); }); });
    pips.forEach(function (p, i) { p.setAttribute('aria-pressed', i === n); });
    t.since = Date.now(); document.dispatchEvent(new Event('turn'));
  }
  turns.forEach(function (t, n) {
    t.since = Date.now() + n * 3000; t.keep = false;
    qsa('.pips button', t).forEach(function (p, i) { p.addEventListener('click', function () { t.keep = true; flip(t, i); }); });
  });
  function held(t) { return t.keep || t.matches(':hover') || t.contains(document.activeElement); }
  if (turns.length && !matchMedia('(prefers-reduced-motion:reduce)').matches) setInterval(function () {
    var hold = qs('.splash .hold'); if (document.hidden || (hold && hold.getAttribute('aria-pressed') === 'false')) return;
    turns.forEach(function (t) { if (Date.now() - t.since > 6000 && !held(t) && !qsa('video', t).some(function (v) { return !v.paused; })) flip(t); });
  }, 1000);

  // 액자 속 영상 - 화면에 보일 때만 재생, 모음에서는 하나씩 차례로
  if (qs('.shot video,.cover video')) (function () {
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches || (navigator.connection && navigator.connection.saveData);
  var narrow = matchMedia('(max-width:600px)').matches, rolls = [], paused = still;
  function roll(box, list) {
    var at = 0, seen = false;
    function go(i) {
      for (var k = 0; k < list.length && hidden(list[i]); k++) i = (i + 1) % list.length;
      if (i !== at) { list[at].pause(); list[at].classList.remove('on'); at = i; }
      var v = list[at]; if (paused || !seen || document.hidden || qs('.walkbox[open]')) { v.pause(); return; }
      if (!v.getAttribute('src')) feed(v, '');
      var p = v.play(); if (p) p.then(function () { v.classList.add('on'); }, function () {});
    }
    list.forEach(function (v, i) {
      v.loop = list.length === 1;
      v.addEventListener('ended', function () { try { v.currentTime = 0; } catch (e) {} if (i === at) go((i + 1) % list.length); var t = v.closest('.turn'); if (t && !held(t)) flip(t); });
      v.addEventListener('error', function () { if (i === at && list.length > 1) setTimeout(function () { if (i === at) go((i + 1) % list.length); }, 2000); });
      var a = v.closest('.shot'); if (a && list.length > 1) a.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && i !== at) go(i); });
    });
    new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; go(at); }, { threshold: .3 }).observe(box);
    rolls.push(function () { go(at); });
  }
  // 휴대폰 - 화면 가운데에 가장 가까운 영상 하나만 재생. 스크롤이 잠깐 멈춘 뒤에 골라 지나친 영상은 내려받지 않음
  function single(list) {
    var now = null, wait = 0;
    function pick() {
      var h = innerHeight, w = innerWidth, best = null, far = 1e9, s = sp && sp.getBoundingClientRect();
      if (!paused && !document.hidden && !qs('.walkbox[open]') && !(s && Math.min(s.bottom, h) - Math.max(s.top, 0) > s.height * .45)) list.forEach(function (v) {
        if (hidden(v)) return;
        var r = v.getBoundingClientRect(), seen = Math.max(0, Math.min(r.right, w) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, h) - Math.max(r.top, 0));
        if (!r.width || seen < r.width * r.height * .6) return;
        var d = Math.abs((r.top + r.bottom) / 2 - h * .45) + Math.abs((r.left + r.right - w) / 2) * 1.5;
        if (d < far) { far = d; best = v; }
      });
      if (now && now !== best) { now.pause(); now.classList.remove('on'); }
      now = best; if (!best) return;
      if (!best.getAttribute('src')) feed(best, best.dataset.srcM ? 'M' : '');
      var p = best.play(); if (p) p.then(function () { if (now === best) best.classList.add('on'); }, function () {});
    }
    function later() { clearTimeout(wait); wait = setTimeout(pick, 260); }
    list.forEach(function (v) { var t = v.closest('.turn'); v.loop = !t; if (t) v.addEventListener('ended', function () { if (held(t)) { v.currentTime = 0; v.play(); } else flip(t); }); });
    addEventListener('scroll', later, { passive: true, capture: true }); addEventListener('resize', later); rolls.push(pick); later();
  }
  if (narrow) single(qsa('.shot video,.cover video').filter(function (v) { return !('still' in v.dataset); }));
  else if ('IntersectionObserver' in window) {
    qsa('.mosaic,.shots3,.shots4').forEach(function (b) { var l = qsa('video', b); if (l.length) roll(b, l); });
    qsa('.cover .in,.duo .shot,.kit .shot,.front>.wrap>.shot,.contact-side .shot,.go .shot').forEach(function (b) { var l = qsa('video', b); if (l.length) roll(b, l); });
  }
  function rerun() { rolls.forEach(function (f) { f(); }); }
  document.addEventListener('visibilitychange', rerun); document.addEventListener('walkbox', rerun); document.addEventListener('turn', rerun);
  var holds = qsa('.cover .in>.hold');
  function markHold() { holds.forEach(function (b) { b.setAttribute('aria-pressed', !paused); b.setAttribute('aria-label', paused ? '영상 재생' : '영상 멈춤'); }); }
  holds.forEach(function (b) { b.addEventListener('click', function () { paused = !paused; markHold(); rerun(); }); }); markHold();
  if (sp) qs('.hold', sp).addEventListener('click', function () { paused = this.getAttribute('aria-pressed') !== 'true'; rerun(); });
  })();

  // 화면을 떠나지 않고 3D 걷기
  var box = null;
  function closeWalk(back) { if (!box) return; var b = box; box = null; b.close(); b.remove(); root.style.overflow = ''; document.dispatchEvent(new Event('walkbox')); if (back) history.back(); }
  var walkers = qsa('[data-walk]');
  walkers.forEach(function (e) { e.addEventListener('click', function () {
    if (box) return;
    var name = e.dataset.title || '3D 걸어보기';  // 다른 언어 화면은 단추에 담긴 이름
    box = document.createElement('dialog'); box.className = 'walkbox'; box.setAttribute('aria-label', name);
    var x = document.createElement('button'), f = document.createElement('iframe');
    x.type = 'button'; x.textContent = e.dataset.close || '닫기'; x.addEventListener('click', function () { closeWalk(true); });
    f.title = name; f.src ='/space/' + e.dataset.walk + '/#live'; f.addEventListener('load', function () { f.focus(); });
    box.append(x, f); body.append(box); box.addEventListener('cancel', function (ev) { ev.preventDefault(); closeWalk(true); });
    box.showModal(); root.style.overflow = 'hidden'; history.pushState({ walk: 1 }, ''); document.dispatchEvent(new Event('walkbox'));
  }); });
  if (walkers.length) addEventListener('popstate', function () { closeWalk(false); });
  if (walkers.length) addEventListener('message', function (e) { if (box && e.origin === location.origin && e.data === 'space:close') closeWalk(true); });
})();
