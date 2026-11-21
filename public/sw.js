const CACHE = 'hartlink-shell-v3';
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll([
          '/',
          '/icons/icon-192.png',
          '/icons/icon-512.png',
          '/theme.js',
        ]),
      )
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE && key.startsWith('hartlink-shell-'))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    event.request.method !== 'GET'
  )
    return;
  if (event.request.mode === 'navigate' || url.pathname === '/theme.js') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(
              caches
                .open(CACHE)
                .then((cache) =>
                  cache.put(
                    url.pathname === '/theme.js' ? '/theme.js' : '/',
                    copy,
                  ),
                ),
            );
          }
          return response;
        })
        .catch(() =>
          caches.match(url.pathname === '/theme.js' ? '/theme.js' : '/'),
        ),
    );
    return;
  }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/'))
    event.respondWith(
      caches.match(event.request).then(
        (hit) =>
          hit ||
          fetch(event.request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              event.waitUntil(
                caches.open(CACHE).then(async (cache) => {
                  await cache.put(event.request, copy);
                  const keys = await cache.keys();
                  if (keys.length > 80)
                    await cache.delete(
                      keys.find((key) =>
                        new URL(key.url).pathname.startsWith('/assets/'),
                      ) || keys[0],
                    );
                }),
              );
            }
            return response;
          }),
      ),
    );
});
self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('Time for us', {
      body: 'Ready for a conversation together?',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'hartlink-weekly',
      data: { url: '/?conversation=1' },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clients) => {
        const url = new URL('/?conversation=1', self.location.origin).href;
        for (const client of clients) {
          if (new URL(client.url).origin === self.location.origin) {
            await client.navigate(url);
            return client.focus();
          }
        }
        return self.clients.openWindow(url);
      }),
  );
});
