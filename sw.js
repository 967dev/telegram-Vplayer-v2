const CACHE_NAME = 'sonic-glow-v21';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './back/monochrome.jpg',
    './settings.css',
    './logo1.png',
    './fox-adaptive.png',
    './fox-mask.png',
    './icon192.png',
    './js/customStations.js',
    './js/themes.js',
    './js/layout.js',
    './js/main.js',
    './js/stations.js',
    './js/settings.js',
    './js/clock.js',
    './js/radio.js',
    './js/backgrounds.js',
    './js/particles.min.js',
    './js/player.js',
    './js/equalizer.js',
    './js/ui.js',
    './js/db.js',
    './manifest.json',
    'https://cdn.tailwindcss.com',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
    'https://cdnjs.cloudflare.com/ajax/libs/color-thief/2.3.2/color-thief.umd.js',
    'https://telegram.org/js/telegram-web-app.js'
];

// Install Event
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// Activate Event
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter((key) => key.startsWith('sonic-glow-') && key !== CACHE_NAME).map((key) => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

// Fetch Event
self.addEventListener('fetch', (event) => {
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            return cachedResponse || fetch(event.request);
        })
    );
});
