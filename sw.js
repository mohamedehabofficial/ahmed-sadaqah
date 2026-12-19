/* عامل الخدمة: يعمل الصفحة دون اتصال بعد أول زيارة. آمن لأي استضافة ثابتة. */
var CACHE = 'ahmed-sadaqah-flat-v23';
var CORE = [
  './index.html',
  './manifest.webmanifest',
  './quran-data.js',
  './reciters-data.js',
  './khutbah-data.js',
  './adhkar-data.js',
  './hadith-data.js',
  './duaa-data.js',
  './khutab-data.js',
  './tasbih-data.js',
  './mushaf-data.js',
  './photos.json',
  './amiri-400.woff2',
  './amiri-700.woff2',
  './scheherazade-new-400.woff2',
  './noto-sans-arabic-400.woff2',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* جلب كل ملف بلا اعتماد على كاش المتصفح، حتى تصل النسخة الجديدة مع كل إصدار */
      return Promise.all(CORE.map(function (u) {
        return fetch(u, { cache: 'reload' }).then(function (res) {
          if (res && res.ok) return cache.put(u, res);
        }).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});


/* الإشعارات: تذكير الورد — صامت، بلا اهتزاز، ويفتح الورد عند الضغط */
var PUSH_ACK_URL = 'https://ahmed-wird-push.ahmedsadaqah.workers.dev/ack';

function pushAck(data, ok, err) {
  if (!data || !data.id || !data.token) return Promise.resolve();
  return fetch(PUSH_ACK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: data.id, token: data.token, ver: CACHE, ok: ok, err: ok ? '' : String(err || '').slice(0, 120) })
  }).catch(function () {});
}

self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  var title = data.title || 'تذكير الورد';
  var body = data.body || 'وردك اليومي بانتظارك';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      tag: data.tag || 'wird',
      renotify: false,
      silent: true,
      requireInteraction: false,
      dir: 'rtl',
      lang: 'ar',
      icon: './icon-192.png',
      badge: './favicon-32.png',
      data: { url: data.url || './#/wird' }
    }).then(function () {
      return pushAck(data, true, '');
    }).catch(function (err) {
      return pushAck(data, false, (err && err.message) || 'showNotification failed');
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var target = (event.notification.data && event.notification.data.url) || './#/wird';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if ('focus' in c) {
          if (c.navigate && c.url.indexOf(self.registration.scope) === 0) { c.navigate(target).catch(function () {}); }
          return c.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // التلاوات والخطب وواجهة المواقيت تمر إلى الشبكة

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
