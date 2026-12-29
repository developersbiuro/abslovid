/* AbsloVid cross-origin isolation service worker.
   GitHub Pages cannot send COOP/COEP headers, so this worker adds them to
   same-origin responses. That makes the page crossOriginIsolated, which
   unlocks SharedArrayBuffer and the multi-threaded FFmpeg core (much
   faster encoding on multi-core devices).
   COEP "credentialless" is used so cross-origin CDN resources (Google
   Fonts, unpkg, jsDelivr) keep loading without CORP headers.
   No caching: every request goes to the network exactly as before. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return; /* CDN loads pass through */
  e.respondWith(
    fetch(req).then(function (res) {
      if (!res || res.type === "opaque" || res.status === 0) return res;
      var headers = new Headers(res.headers);
      headers.set("Cross-Origin-Opener-Policy", "same-origin");
      headers.set("Cross-Origin-Embedder-Policy", "credentialless");
      headers.set("Cross-Origin-Resource-Policy", "same-origin");
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers: headers
      });
    }).catch(function () { return fetch(req); })
  );
});
