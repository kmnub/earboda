/* 인터넷이 없어도 열리게 한다.
   화면은 새 판을 먼저 찾고 안 되면 담아둔 것을 쓴다(네트워크 우선),
   글꼴·아이콘은 담아둔 것을 먼저 쓰고 뒤에서 갱신한다(캐시 우선).

   VERSION 은 index.html 의 APP_VERSION 과 같아야 한다. 둘 다 올려야
   새 판이 내려간다. */
var VERSION = "2026.12.21-17";
var V = "earboda-" + VERSION;
var CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-180.png", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(V)
      .then(function (c) { return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); })); })
  );
  // 기다리지 않고 바로 들어간다 — 쓰는 사람이 업데이트를 챙길 필요 없게
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (ks) { return Promise.all(ks.map(function (k) { return k === V ? null : caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (e) {
  var d = e.data || {};
  if (d.type === "SKIP_WAITING") self.skipWaiting();
  if (d.type === "VERSION" && e.source) e.source.postMessage({ type: "VERSION", version: VERSION });
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;

  // 토큰 발급은 절대 가로채지도 저장하지도 않는다. 임시키는 한 시간짜리다.
  if (new URL(req.url).pathname.indexOf("/api/") === 0) return;

  var isPage = req.mode === "navigate" ||
               req.destination === "document" ||
               (new URL(req.url).origin === location.origin && /\.html$/.test(new URL(req.url).pathname));

  if (isPage) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () {});
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) { return hit || caches.match("./index.html"); });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(V).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
