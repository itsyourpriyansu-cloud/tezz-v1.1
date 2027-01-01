// Signing in with a code, for buyers and sellers: a wrong code says how many tries are left, and too many tries say until when to wait.
import { draw } from '../shared/app.js'
import { html } from '../shared/html.js'
import { No } from '../shared/net.js'
import { send } from '../shared/pieces.js'
import { signInTaps } from '../shared/sign-in.js'
import { clockHour, count, hourKey } from '../shared/words.js'
import { showDigits } from './code-field.js'
import { told } from './rows.js'

const MINUTE = 60_000
export const hasFirstLink = () => location.hash.startsWith('#first=')
export const firstLinkForm = html`<form class="card" data-do="useLink"><p>This link signs you in once.</p>${send('Sign in')}</form>`
/** Undefined when nobody has to wait. */
export const waitNote = ({ until }) => until > Date.now() ? told('needs', 'clock-fill', `Please wait until ${clockHour(hourKey(until))}`, 'This keeps other people out of your account.') : undefined
export function codeTaps(after) {
  const taps = signInTaps(after)
  const asking = work => async c => {
    try { await work(c); c.ui.wrong = false } catch (err) {
      const wait = err.code === 'TOO_MANY_TRIES' && err.more.waitMinutes
      if (!wait) throw err
      Object.assign(c.ui, { until: Date.now() + wait * MINUTE, sentTo: undefined })
      setTimeout(draw, Math.min(wait, 60) * MINUTE + 1000)   // then the button comes back by itself
    }
  }
  return {
    ...taps, askCode: asking(taps.askCode), askAgain: asking(c => taps.askCode({ ...c, values: { phone: c.ui.phone } })),
    async enter(c) {
      try { await taps.enter(c) } catch (err) {
        if (err.code !== 'WRONG_CODE') throw err
        c.ui.wrong = true
        c.draw()
        showDigits()
        throw new No(err.code, err.more.triesLeft ? `That code does not fit. ${count(err.more.triesLeft, 'try', 'tries')} left.` : 'That code does not fit.', { field: 'code' })
      }
    },
  }
}
