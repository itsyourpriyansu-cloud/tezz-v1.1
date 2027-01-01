// The button for speaking, for the seller's helper: tap, speak up to 30 seconds, tap again. Then the words are typed for them.
// The sound goes to our own server, which keeps nothing. A page shows micButton() and puts ...micTaps(heard) into its `do`.
import { openSheet, say, tell } from './app.js'
import { html, icon } from './html.js'
import { No, postFile } from './net.js'

const LONGEST = 30, RATE = 16_000
const REST = { at: 'rest', left: LONGEST, level: 0 }
/** rest, asking (may we use the microphone?), on, reading. One recording at a time in the whole app. */
let now = REST

export const able = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext && window.OfflineAudioContext)
/** Nothing when this browser has no microphone. */
export const micButton = () => {
  if (!able()) return html``
  if (now !== REST && !now.el.isConnected) now = REST        // begun on a page that they left
  const on = now.at === 'on', reads = now.at === 'reading', waits = reads || now.at === 'asking'
  return html`<span class="speak" data-key="speak"><span class="ear" ${on ? '' : html`hidden`}><span class="number" role="timer" aria-label="${now.left} seconds left">0:${String(now.left).padStart(2, '0')}</span>
    <progress class="meter" max="1" value="${now.level}" aria-hidden="true"></progress></span>
    <button type="button" class="round mic" data-do="mic" aria-label="${reads ? 'Writing down what you said' : 'Speak'}" aria-pressed="${String(on)}" aria-disabled="${String(reads)}">
      ${waits ? html`<i class="spin"></i>` : icon(on ? 'check' : 'microphone')}</button></span>`
}
/** The taps of the button. `heard(c, text)` gets the words, and has to show them before anything happens. */
export const micTaps = heard => ({
  mic: c => {
    if (now.at === 'on') now.end()
    // While it is asking, the browser's question may have been overlooked. So another tap asks again.
    else if (now.at !== 'reading') speak(c, heard)           // nobody waits for it here, because the button has to work for the second tap
  },
})

async function speak(c, heard) {
  const me = now = { ...REST, at: 'asking', el: c.el }, away = () => now !== me || !c.el.isConnected
  let text, no, old
  try {
    if (!navigator.onLine) throw new No('OFFLINE', 'No internet right now. Please try again.')
    const sound = await record(c, me, away)
    if (!away()) {
      me.at = 'reading'
      c.draw()
      say('Writing down what you said')
      text = (await postFile(`/api/shops/${c.params.shop}/helper/hear`, await plainSound(sound), 'audio/wav')).text
    }
  } catch (err) { no = err } finally { old = now !== me; if (!old) now = REST }
  if (!c.el.isConnected) return                              // they are on another page, where these words mean nothing
  c.draw()
  if (old) return                                            // a newer tap, or another app, took its place
  if (no) return explain(no)
  if (text === undefined) return
  if (me.full) tell('30 seconds are over. This is what was heard.')
  try { await heard(c, text); c.draw() } catch (err) { tell(err.words ?? 'Something broke on this page. Please try again.') }
}

/** Records until the second tap, for 30 seconds at most. Leaving the page, or another app in front, ends it at once. */
export async function record(c, me, away) {
  const room = new AudioContext()                            // made during the tap, or an iPhone keeps it silent
  let mic, timer
  const close = () => mic?.getTracks().forEach(t => t.stop())
  const look = () => {
    if (!document.hidden && !away()) return false
    if (now === me) now = REST
    me.end?.()
    close()
    return true
  }
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, echoCancellation: true } })
    if (look()) return undefined
    const tape = new MediaRecorder(mic), parts = [], ear = room.createAnalyser(), wave = new Float32Array(ear.fftSize), began = performance.now()
    room.createMediaStreamSource(mic).connect(ear)
    room.resume().catch(() => {})
    const over = new Promise(done => { tape.onstop = done })
    tape.ondataavailable = e => parts.push(e.data)
    me.end = () => { if (tape.state !== 'inactive') tape.stop() }
    document.addEventListener('visibilitychange', look)
    timer = setInterval(() => {
      if (look()) return
      const left = Math.max(0, Math.ceil(LONGEST - (performance.now() - began) / 1000))
      ear.getFloatTimeDomainData(wave)
      me.level = Math.min(1, Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length) * 6).toFixed(2)
      me.hear?.(me.level)
      const meter = document.querySelector('.ear progress')
      if (meter) meter.value = me.level
      if (left !== me.left) { me.left = left; c.draw() }
      if (!left) { me.full = true; me.end() }
    }, 100)
    tape.start()
    me.at = 'on'
    c.draw()                                                 // a screen reader says "pressed". More words would be in the recording
    await over
    return new Blob(parts, { type: tape.mimeType })
  } finally {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', look)
    close()
    room.close().catch(() => {})
  }
}

/** What the browser recorded, in whatever form it likes, as a WAV: one channel, 16,000 steps a second, 16 bits. */
export async function plainSound(sound) {
  let steps
  try { steps = (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await sound.arrayBuffer())).getChannelData(0).subarray(0, RATE * LONGEST) } catch { /* a tap too short to hold anything */ }
  if (!steps?.length) throw new No('NOTHING_HEARD', 'Nothing was heard. Tap, speak, and tap again when you are done.')
  const bytes = steps.length * 2, head = new DataView(new ArrayBuffer(44)), word = (at, w) => [...w].forEach((l, i) => head.setUint8(at + i, l.charCodeAt(0)))
  word(0, 'RIFF'); head.setUint32(4, 36 + bytes, true); word(8, 'WAVEfmt '); head.setUint32(16, 16, true)
  head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, RATE, true); head.setUint32(28, RATE * 2, true)
  head.setUint16(32, 2, true); head.setUint16(34, 16, true); word(36, 'data'); head.setUint32(40, bytes, true)
  return new Blob([head, Int16Array.from(steps, x => Math.max(-1, Math.min(1, x)) * 32_767)], { type: 'audio/wav' })
}

function explain(err) {
  if (err.name === 'NotAllowedError') return openSheet({ title: 'The microphone is not allowed', view: howToAllow })
  const words = { NotFoundError: 'No microphone was found here. Please type it.', NotReadableError: 'Another app is using the microphone. Please close it, or type.' }
  tell(err.words ?? words[err.name] ?? 'The microphone did not work. Please type it.')
}
const howToAllow = () => html`<div class="stack"><p>Your browser does not let this page listen. You can change that:</p>
  ${matchMedia('(display-mode: standalone)').matches ? html`<ol class="stack"><li>1. Close this app and open it again. Tap the microphone and choose Allow.</li>
    <li>2. If it does not ask, on Android: hold the picture of this app on your home screen. Then App info, Permissions, Microphone, Allow.</li>
    <li>3. On an iPhone: open Settings, then Apps, Safari, Microphone, Allow.</li></ol>`
    : html`<ol class="stack"><li>1. Tap the small sign at the left of the address of this page.</li><li>2. Open Permissions or Website Settings.</li><li>3. Set Microphone to Allow, and tap the microphone here again.</li></ol>`}
  <p class="soft">You can always type instead.</p><button type="button" class="quiet" data-do="close">All right</button></div>`
