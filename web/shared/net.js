// Talking to our server. Every "no" comes back with words a person can read.
export class No extends Error {
  constructor(code, words, more = {}) { super(code); this.code = code; this.words = words; this.more = more }
}
const LOST = () => new No('OFFLINE', navigator.onLine ? 'No answer came. Please try again, nothing is done twice.' : 'No internet right now. Please try again.')

async function ask(method, path, body, type) {
  let res
  try {
    res = await fetch(path, { method, body, headers: type ? { 'content-type': type } : {}, signal: AbortSignal.timeout(method === 'GET' ? 20_000 : 60_000) })
  } catch { throw LOST() }
  let data
  try { data = await res.json() } catch { throw new No('SOMETHING_BROKE', 'Something broke on our side. Please try again.') }
  if (!res.ok) throw new No(data.error, data.words, { ...data, status: res.status })
  return data
}
const json = method => (path, body = {}) => ask(method, path, JSON.stringify(body), 'application/json')
export const get = path => ask('GET', path)
export const post = json('POST'), put = json('PUT'), del = json('DELETE')

/** A whole file, as it is. */
export const postFile = (path, file, type = 'application/octet-stream') => ask('POST', path, file, type)

/** Makes a photo small on the phone first. That saves the buyer's data, and the place where it was taken is gone. */
export async function sendPhoto(path, file, card) {
  const id = (await ask('POST', path, await smaller(file, 1600, .82), 'image/jpeg')).id
  // The cards show this one. Should it fail, they show the large one, so nobody has to hear of it.
  if (card) try { await ask('PUT', card(id), await smaller(file, 480, .72), 'image/jpeg') } catch { /* see above */ }
  return id
}
async function smaller(file, most, quality) {
  let small
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' }), by = Math.min(1, most / Math.max(picture.width, picture.height))
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(picture.width * by), height: Math.round(picture.height * by) }), pen = canvas.getContext('2d')
    pen.fillStyle = '#fff'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
    small = await new Promise(done => canvas.toBlob(done, 'image/jpeg', quality))
  } catch { /* the phone cannot read it */ }
  if (!small) throw new No('NOT_A_PHOTO', 'This is not a photo we can read. Please use JPG or PNG.')
  return small
}

/** After signing out nothing about the person stays on the phone. */
export function forget() { try { localStorage.clear() } catch { /* nothing was kept */ } }

/** A new number for "this one tap". The same tap, sent twice, is done once. */
export const newKey = () => crypto.randomUUID()
/** The same words again keep their number. Changed words are something new, or the server would answer with the old ones. */
export function keyFor(ui, ...said) {
  const now = JSON.stringify(said)
  if (ui.said !== now) Object.assign(ui, { said: now, key: newKey() })
  return ui.key
}
