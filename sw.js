/* QuizSpill service worker: lets the app be installed on a phone and still open with a weak connection.
   Always tries the network first (so updates show up right away) and only falls back to the saved copy. */
const CACHE = 'quizspill-v2';   // bump to clear old saved copies after a big update

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // Firebase, AI, fonts: straight to the network
  if (url.pathname.startsWith('/__/')) return;                          // Google sign-in helper pages: never cache (their addresses carry sign-in codes)
  e.respondWith(
    fetch(req).then(res => {
      if (res.status === 200) {   // 206 = part of a video; the cache can't store those
        const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});
