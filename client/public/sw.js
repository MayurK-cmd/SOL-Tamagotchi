// Service worker for Web Push notifications.
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data?.json() || {}; } catch {}

  const title = data.title || 'Crypto Tamagotchi';
  const options = {
    body: data.body || 'Your pet needs you!',
    tag: data.tag || 'crypto-tama',
    icon: '/favicon.ico',
    badge: '/favicon.ico'
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
