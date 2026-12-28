// Wakes up when there is a knock and asks the server what is new. It keeps nothing and does not answer for the pages.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('push', (event) => event.waitUntil((async () => {
  const items = await fetch('/api/v1/news').then((r) => (r.ok ? r.json() : { items: [] })).then((r) => r.items, () => [])
  await (items.length ? self.navigator.setAppBadge?.(items.length) : self.navigator.clearAppBadge?.())?.catch(() => {})
  // Browsers require a message for every knock, even if the news has been read meanwhile.
  await self.registration.showNotification('Vestigia', { body: items[0]?.text ?? '', tag: 'news', renotify: true, icon: '/icon-192.png' })
})()))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (open) return open.focus()
    return self.clients.openWindow('/')
  })())
})
