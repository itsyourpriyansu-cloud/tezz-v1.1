// Keeps our own files on the phone, so the second visit loads only words and prices. Orders and talks are never kept here.
const KEEP = 'files-{{version}}'
const OFFLINE = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>No internet</title>
<h1>No internet</h1><p>Please look at your connection, and open this page again.</p></html>`

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(names => Promise.all(names.filter(n => n !== KEEP).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/files/')) e.respondWith(fromPhone(e.request))
  else if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'content-type': 'text/html; charset=utf-8' } })))
})
async function fromPhone(request) {
  const kept = await caches.match(request)
  if (kept) return kept
  const fresh = await fetch(request)
  // Only files of this release.
  if (fresh.ok && request.url.includes('/files/{{version}}/')) (await caches.open(KEEP)).put(request, fresh.clone())
  return fresh
}
