/* عامل الخدمة: يعمل الصفحة دون اتصال بعد أول زيارة. آمن لأي استضافة ثابتة. */
var CACHE = 'ahmed-sadaqah-flat-v25';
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
var PUSH_BASE = 'https://ahmed-wird-push.ahmedsadaqah.workers.dev';
var PUSH_ACK_URL = PUSH_BASE + '/ack';
var PUSH_SUB_URL = PUSH_BASE + '/subscribe';
var PUSH_VAPID = 'BC5IxBm0RIu5j6epCub0fCRD5lId_Z-BZR6tVbatJbANtNmaLEuEpHE6I45K46s7_on5hFhqz4RI1Nm8Uk32-bA';
var IDS_CACHE = 'sj-push-ids';
var IDS_KEY = '/sj-push-ids.json';

/* معرّف الاشتراك ورمزه يُخزَّنان في كاش مشترك بين الصفحة وعامل الخدمة،
   حتى يستطيع العامل الإقرار بالاستلام ولو تعذّر فكّ حمولة الإشعار */
function readIds() {
  return caches.open(IDS_CACHE).then(function (c) {
    return c.match(IDS_KEY);
  }).then(function (res) {
    return res ? res.json() : null;
  }).catch(function () { return null; });
}
function writeIds(obj) {
  return caches.open(IDS_CACHE).then(function (c) {
    return c.put(IDS_KEY, new Response(JSON.stringify(obj), {headers: {'Content-Type': 'application/json'}}));
  }).catch(function () {});
}
function postJson(url, body) {
  return fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body)
  });
}
function pushAck(ids, ok, err) {
  if (!ids || !ids.id || !ids.token) return Promise.resolve();
  return postJson(PUSH_ACK_URL, {
    id: ids.id, token: ids.token, ver: CACHE, ok: ok, err: ok ? '' : String(err || '').slice(0, 120)
  }).catch(function () {});
}

self.addEventListener('message', function (event) {
  var d = event.data || {};
  if (d.type === 'push-ids' && d.id && d.token) {
    event.waitUntil(writeIds({id: d.id, token: d.token}));
  }
});

self.addEventListener('push', function (event) {
  var data = null, parseErr = '';
  try {
    data = event.data ? event.data.json() : null;
  } catch (e) {
    parseErr = 'payload: ' + ((e && e.message) || 'unreadable');
    data = null;
  }
  event.waitUntil(
    readIds().then(function (ids) {
      var use = (data && data.id && data.token) ? data : (ids || {});
      /* إقرار أولاً: وصول حدث push يُسجَّل حتى لو فشل العرض أو فكّ الحمولة */
      return pushAck(use, false, parseErr || 'received').then(function () {
        if (parseErr || !data) throw new Error(parseErr || 'no payload');
        return self.registration.showNotification(data.title || 'تذكير الورد', {
          body: data.body || 'وردك اليومي بانتظارك',
          tag: data.tag || 'wird',
          renotify: false,
          silent: true,
          requireInteraction: false,
          dir: 'rtl',
          lang: 'ar',
          icon: './icon-192.png',
          badge: './favicon-32.png',
          data: { url: data.url || './#/wird' }
        });
      }).then(function () {
        return pushAck(use, true, '');
      }).catch(function (err) {
        return pushAck(use, false, (err && err.message) || 'showNotification failed');
      });
    })
  );
});

/* تجديد الاشتراك تلقائياً إذا أبطله المتصفح */
self.addEventListener('pushsubscriptionchange', function (event) {
  event.waitUntil(
    readIds().then(function (ids) {
      var key = PUSH_VAPID;
      return self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlB64ToBytes(key)
      }).then(function (sub) {
        var j = sub.toJSON();
        if (!ids) return null;
        return postJson(PUSH_SUB_URL, {
          id: ids.id, token: ids.token, endpoint: j.endpoint,
          p256dh: j.keys.p256dh, auth: j.keys.auth,
          intervalMin: 120, quietStart: 23, quietEnd: 7, tz: 'Africa/Cairo'
        }).catch(function () {});
      }).catch(function () {});
    })
  );
});

function urlB64ToBytes(str) {
  var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  var bin = atob(s), out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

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
