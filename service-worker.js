// Service worker for the tuner: lets it be installed as an app, and keeps copies of its files so it also works
// offline once it has been opened online. Registered by index.html.
//
// It is "network first": whenever the network is available, every file is fetched fresh (checking with the server
// even if the browser has a recent copy), and a copy is saved. The saved copies are only used when the network
// can't be reached. So a new version of the site reaches people as soon as it is pushed, with no version numbers to
// update here, and the offline copy is simply whatever was last fetched.

// the name of the saved copies (the "cache"). Caches are shared with the other apps on www.alexdevine.com, so the name
// must be this app's own.
const CACHE_NAME = 'violinTuner';

// what the cache was called before. It is deleted, as its old copies would otherwise still be used when offline.
const OLD_CACHE_NAME = 'tuner';

// the files saved straight away when the service worker is installed, so the tuner works offline even if it is
// opened offline before every file has been fetched. Add any new files the page needs here.
const FILES = [
    './',
    'index.html',
    'pitch-detection.js',
    'manifest.webmanifest',
    'images/icon-192.png',
    'images/icon-512.png',
    'images/apple-touch-icon.png'
];

// when first installed (or when this file changes): save copies of all the files, and start working straight away
self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(FILES)));
    self.skipWaiting();
});

// delete the old cache, and take charge of any pages that are already open, without waiting for them to be reloaded
self.addEventListener('activate', event => {
    event.waitUntil(caches.delete(OLD_CACHE_NAME).then(() => self.clients.claim()));
});

// every request the page makes for one of the tuner's own files: fetch it fresh, save a copy, and fall back to the
// saved copy when offline
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
        return; // let the browser handle anything else as normal
    }
    event.respondWith(
        // "no-cache" checks with the server even if the browser has a recent copy of the file. The URL is used
        // rather than the request itself, as a page request can't be copied with different options.
        fetch(request.url, { cache: 'no-cache' })
            .then(response => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                }
                return response;
            })
            // offline: use the saved copy (ignoring anything after a "?" in the address)
            .catch(() => caches.match(request, { ignoreSearch: true }))
    );
});
