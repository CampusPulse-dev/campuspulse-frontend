/* Only public wallet shells and versioned application assets. Never API responses or uploads. */
const WALLET_CACHE = 'cp-wallet-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const wallet =
    event.request.mode === 'navigate' && /^\/tickets(?:\/[^/]+)?\/?$/.test(url.pathname);
  const door =
    event.request.mode === 'navigate' && /^\/organizer\/door\/[^/]+\/?$/.test(url.pathname);
  const asset = url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/brand/');
  if (!wallet && !door && !asset) return;
  event.respondWith(
    (async () => {
      try {
        const response = await fetch(event.request);
        if (response.ok && asset) {
          const cache = await caches.open(WALLET_CACHE);
          await cache.put(event.request, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(wallet || door ? url.pathname : event.request);
        return (
          cached ||
          new Response('Open your ticket online once to save it for offline access.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain' },
          })
        );
      }
    })(),
  );
});
function readPush(event) {
  if (!event.data) return {};
  try {
    const parsed = event.data.json();
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    // A plain-text payload still deserves a visible notification.
    return { body: event.data.text() };
  }
}
self.addEventListener('push', (event) => {
  const data = readPush(event);
  const href =
    typeof data.href === 'string' && data.href.startsWith('/') && !data.href.startsWith('//')
      ? data.href
      : '/notifications';
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(
        typeof data.title === 'string' && data.title ? data.title : 'CampusPulse',
        {
          body: typeof data.body === 'string' && data.body ? data.body : 'You have an update.',
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          data: { href },
        },
      );
      // Open tabs refresh their unread badge immediately instead of waiting for the next poll.
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const tab of tabs) tab.postMessage({ type: 'cp:push-received' });
    })(),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const href = event.notification.data?.href || '/notifications';
  event.waitUntil(
    (async () => {
      const target = new URL(href, self.location.origin).href;
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = tabs.find((tab) => new URL(tab.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        if ('navigate' in existing) return existing.navigate(target);
        return undefined;
      }
      return self.clients.openWindow(target);
    })(),
  );
});
