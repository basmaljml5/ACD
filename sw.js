const CACHE_NAME = 'filament-v8';

// Install event - skip caching for now to avoid errors
self.addEventListener('install', event => {
  console.log('SW installed');
  self.skipWaiting();
});

// Fetch event - just pass through, don't cache
self.addEventListener('fetch', event => {
  // Only handle local requests
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  // Skip videos
  if (url.pathname.includes('/videos/') ||
      url.pathname.endsWith('.mp4') ||
      url.pathname.endsWith('.webm')) return;

  // Pass through all local requests
  event.respondWith(fetch(event.request).catch(() => {
    return new Response('Offline', { status: 503 });
  }));
});

// Activate event
self.addEventListener('activate', event => {
  event.waitUntil(clients.claim());
});