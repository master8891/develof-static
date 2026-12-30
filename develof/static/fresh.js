(function () {
  'use strict';
  // 배포 전에 열어 둔 화면이나 보관된 옛 화면이면 새 화면으로 한 번 교체. 글을 쓰는 중이면 그대로 둠
  var typed = false;
  document.addEventListener('input', function () { typed = true; });
  function newer(at, mine, seen) { return Date.parse(at) - Date.parse(mine) > 3e5 && seen !== at; }
  function fresh() {
    if (document.hidden || typed || !window.fetch) return;
    fetch('/DEPLOY_STAMP?' + Date.now(), { method: 'HEAD' }).then(function (r) {
      var at = r.ok && r.headers.get('last-modified'), seen = sessionStorage.getItem('fresh');
      if (!at || typed || !newer(at, document.lastModified, seen)) return;
      sessionStorage.setItem('fresh', at); location.reload();
    }).catch(function () {});
  }
  fresh(); document.addEventListener('visibilitychange', fresh); addEventListener('pageshow', function (e) { if (e.persisted) fresh(); });
})();
