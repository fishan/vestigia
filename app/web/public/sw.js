// Wakes up when there is a knock and asks the server what is new. It keeps nothing and does not answer for the pages.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('push', (event) => event.waitUntil((async () => {
  const items = await fetch('/api/v1/news').then((r) => (r.ok ? r.json() : { items: [] })).then((r) => r.items, () => [])
  await (items.length ? self.navigator.setAppBadge?.(items.length) : self.navigator.clearAppBadge?.())?.catch(() => {})
  // Browsers require a message for every knock, even if the news has been read meanwhile.
  await self.registration.showNotification('Vestigia', { body: items[0]?.text ?? '', tag: 'news', renotify: true, data: ['check', 'report'].includes(items[0]?.kind) ? '/#/admin/deaths' : '/', icon: '/icon-192.png' })
})()))
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    // An open page is only brought forward: somebody may be telling a story in it.
    if (open) return open.focus()
    return self.clients.openWindow(event.notification.data || '/')
  })())
})
