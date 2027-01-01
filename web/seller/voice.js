// Speaking to the shop's helper, in a sheet: what it does with the voice, listening, turning it into words, and what to do when that did not work.
import { closeSheet, draw, openSheet } from '../shared/app.js'
import { html, icon } from '../shared/html.js'
import { able, plainSound, record } from '../shared/mic.js'
import { postFile } from '../shared/net.js'
import { main, sign } from '../shared/pieces.js'
import { pet } from './pet.js'

const KNOWN = 'voice-known', LONGEST = 30
const known = () => { try { return localStorage.getItem(KNOWN) } catch { return '1' } }
const BARS = [2, 4, 3, 6, 4, 8, 5, 7, 4, 7, 3, 8, 5, 3, 2], row = (kind, mark, title, words) => html`<li class="line">${sign(kind, mark)}<span class="grow"><b>${title}</b><small>${words}</small></span></li>`
/** What is seen: mood of the pet, the headline, a soft line, and what stands below. */
const LOOKS = {
  first: () => ['hello', 'Talk instead of typing', 'Your phone asks for the microphone next', html`<ul class="card list">${row('tap', 'microphone-fill', 'It opens only when you tap', 'It never listens by itself')}${row('money', 'shield-check-fill', 'Your voice is not kept', 'We turn it into words, then it is gone')}${row('needs', 'hand-palm-fill', 'Nothing changes without a tap', 'Also when you say yes')}</ul>`, 'Turn on the microphone'],
  ready: () => ['hello', 'What shall I do?', 'English or Hindi, up to 30 seconds', '', 'Tap and speak'],
  on: (h, me) => ['listening', `${h.name} listens`, 'English or Hindi, up to 30 seconds', html`<div class="waves" aria-hidden="true">${BARS.map((n, i) => html`<i class="w${n} c${i % 3}"></i>`)}</div><p class="small soft number" role="timer">0:${String(LONGEST - me.left).padStart(2, '0')}</p>`, 'I am done'],
  reading: () => ['thinking', 'One moment', 'Usually 1 or 2 seconds', ''],
  nothing: () => ['unsure', 'I heard nothing', 'Hold the phone a little closer', '', 'Say it again'],
  off: () => ['sorry', 'I cannot hear you', 'The microphone is off for this page', html`<p>${matchMedia('(display-mode: standalone)').matches ? 'Open the settings of your phone, then the app, then Microphone, then Allow.' : 'Tap the sign beside the web address, then Microphone, then Allow.'}</p>`, 'Try again'],
  broken: () => ['asleep', 'Voice does not work now', 'Typing works as soon as you are online. What you said was not kept.', '', 'Try again'],
}

/** `heard(text)`: gets the words, and has to show them before anything happens. `type()`: they would rather type. */
export function openVoice({ helper, shop, heard, type }) {
  const ui = { at: able() ? known() ? 'ready' : 'first' : 'broken', me: { left: LONGEST } }
  let turn = 0
  async function listen() {
    const mine = ++turn, me = ui.me = { left: LONGEST, hear: n => document.querySelector('.waves')?.style.setProperty('--loud', n) }, gone = () => mine !== turn || !document.querySelector('.voice')
    const at = state => { if (!gone()) { ui.at = state; draw() } }
    try {
      if (!navigator.onLine) return at('broken')
      const sound = await record({ draw: () => { if (me.at === 'on') ui.at = 'on'; draw() } }, me, gone)
      if (gone()) return
      try { localStorage.setItem(KNOWN, '1') } catch { /* a private window */ }
      at('reading')
      const { text } = await postFile(`/api/shops/${shop}/helper/hear`, await plainSound(sound), 'audio/wav')
      if (gone()) return
      closeSheet()
      await heard(text)
    } catch (err) { at(err.name === 'NotAllowedError' ? 'off' : err.code === 'NOTHING_HEARD' ? 'nothing' : 'broken') }
  }
  const stop = () => { turn++; ui.me.end?.() }
  openSheet({
    title: `Speak to ${helper.name}`, ui,
    view: () => { const [mood, title, soft, more, go] = LOOKS[ui.at](helper, ui.me); return html`<div class="voice stack" role="status">${pet(helper, mood)}<h2 class="h1">${title}</h2><p class="small soft">${soft}</p>${more}</div>
      ${go && main(go, { do: ui.at === 'on' ? 'done' : 'listen' })}<button type="button" class="quiet" data-do="type">${ui.at === 'on' ? 'Stop, I will type' : ui.at === 'reading' ? 'Stop' : 'I will type'}</button>` },
    do: { listen: () => { void listen() }, done: () => ui.me.end?.(), type: x => { stop(); x.closeSheet(); type?.() } },
  })
  if (ui.at === 'ready' && navigator.userActivation?.isActive) void listen()
}
