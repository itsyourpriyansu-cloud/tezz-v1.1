// The heart on an item. Kept on this phone, and with the person once they signed in.
import { html, icon } from '../shared/html.js'
import { tell } from '../shared/app.js'
import { del, get, No, post } from '../shared/net.js'
import { forgetMe, keepSaved, keepSignedIn, me, savedHere, saveMe, signedIn } from './store.js'

const MOST = 100
export const heart = i => {
  const on = savedHere().includes(i.id)
  return html`<button type="button" class="round heart" data-do="heart" data-id="${i.id}" aria-pressed="${String(on)}" aria-label="Save ${i.title}">${icon(on ? 'heart-fill' : 'heart')}</button>`
}
export const heartTaps = {
  async heart(c) {
    const { id } = c.set, on = !savedHere().includes(id)
    const put = yes => { const others = savedHere().filter(x => x !== id); keepSaved(yes ? [id, ...others].slice(0, MOST) : others) }
    put(on)
    c.draw()
    if (signedIn()) try { await (on ? post('/api/saved', { items: [id] }) : del(`/api/saved/${id}`)) } catch (err) {
      const over = err instanceof No && err.code === 'LOGIN_NEEDED'
      if (over) forgetMe()                                   // what is left here belongs to the person who was signed in
      put(over ? on : !on)
      c.draw()
      if (!over) throw err
    }
    if (on) tell(signedIn() ? 'Saved' : 'Saved on this phone')
  },
}
/** Right after signing in: the hearts of this phone join the ones of the person, and the bag knows their address. */
export async function arrived() {
  if (signedIn()) forgetMe()                                 // another person signed in meanwhile, in another tab
  try {
    const { phoneEnds } = await get('/api/me')
    if (!(me().phone ?? '').replace(/\D/g, '').endsWith(phoneEnds)) saveMe({})       // somebody else ordered on this phone before
    keepSaved((await post('/api/saved', { items: savedHere() })).items)
    keepSignedIn(true)                                       // only now, so hearts that did not arrive are sent again later
    const { ship } = await get('/api/my-address')
    if (ship && !me().ship) saveMe({ ...me(), ship })
  } catch { /* they are signed in all the same, and the hearts stay on this phone */ }
}
