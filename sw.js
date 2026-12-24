/* عامل الخدمة: يعمل الموقع دون اتصال بعد أول زيارة. آمن لأي استضافة ثابتة. */
var CACHE = 'ahmed-sadaqah-flat-v37';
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
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon-32.png',
  './card-ayah-boy.jpg',
  './ahmed-kaaba.jpg',
  './post-2021-04-02-al-imran.jpg',
  './post-2021-04-02-ramadan.jpg',
  './post-2021-05-02-quran-tasbih.jpg',
  './post-2021-10-05-corona.jpg',
  './post-2022-11-27-wasiyati.jpg',
  './post-2023-10-25-malak-almawt.jpg',
  './post-salawat-friday.jpg'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* جلب كل ملف بلا اعتماد على كاش المتصفح، حتى تصل النسخة الجديدة مع كل إصدار.
         ملف واحد يفشل لا يمنع تثبيت العامل ولا يمنع بقية الملفات. */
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
      /* كاش التلاوات المحفوظة (sj-audio-v1) يبقى كما هو: هو اختيار صاحب الجهاز */
      return Promise.all(keys.filter(function (k) {
        /* كاش التلاوات المحفوظة وكاش صفحات المصحف يبقيان */
        return k !== CACHE && k !== 'sj-audio-v1' && k !== 'sj-mushaf-v1';
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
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
