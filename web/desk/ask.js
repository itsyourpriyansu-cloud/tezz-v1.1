// What all pages of the desk share: asking the server, who may change something, and the reason before every change.
import { openSheet, tell } from '../shared/app.js'
import { html } from '../shared/html.js'
import { get, No } from '../shared/net.js'
import { field, send } from '../shared/pieces.js'

let me
export const myName = () => me?.name
/** Who did it, at the start of a sentence. Somebody without a name is known by the last digits. */
export const byWhom = who => who === me?.name ? 'You' : who.replace(/^ends in/, 'The number that ends in')
/** Asks for a page. Without the second code it is the same as not signed in. `may`: this person can change something. */
export async function look(path) {
  try {
    const [data, who] = await Promise.all([get(path), me ?? get('/api/me')])
    me = who
    return { ...Array.isArray(data) ? { rows: data } : data, may: me.level === 'act' }
  } catch (err) {
    me = undefined                                           // it may have been taken away, or somebody else signs in
    if (err instanceof No && err.code === 'APP_CODE_NEEDED') throw new No('LOGIN_NEEDED', err.words, err.more)
    throw err
  }
}
export const KEPT = 'Kept in the log with your name.'
/** A change without a reason does not go out. */
export function because(values) {
  if ((values.reason ?? '').trim().length < 3) throw new No('BAD_INPUT', 'Please write a reason.', { field: 'reason' })
  return values.reason
}
/** The reason is asked for each time, and stands in the log for ever. */
export const change = (c, title, words, button, work, { colour = '', ask = 'Reason', hint = KEPT, done = 'Done' } = {}) => openSheet({
  title, view: () => html`<form class="stack" data-do="yes"><p>${words}</p>${field('reason', ask, { long: true, most: 300, hint })}${send(button, { colour })}
    <button class="quiet" type="button" data-do="close">Not now</button></form>`,
  do: { async yes(x) { await work(because(x.values)); await c.reload(); tell(done); x.closeSheet() } },
})

/** The names of the two switches. */
export const SWITCH = { ready_replies: 'Written replies', automatic_replies: 'Automatic replies' }
export const SWITCH_SAYS = { ready_replies: 'We prepare them and a seller sends them.', automatic_replies: 'They go out by themselves.' }
export const STATE = { draft: ['', 'Not open yet'], live: ['money', 'Open'], paused: ['needs', 'On a break'], suspended: ['stop', 'Stopped'] }
