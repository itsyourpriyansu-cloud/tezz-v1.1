// The shop's helper as a picture: a cat, a lion or a dog, with thirteen moods. A word always stands beside it. Never on a buyer's page.
import { FILES, html } from '../shared/html.js'

/** mood: [picture, rank]. A higher rank may interrupt at once, a calmer one waits until the last was seen. */
export const MOODS = {
  resting: ['idle', 0], hello: ['hello', 1], thinking: ['thinking', 1], writing: ['writing', 1], found: ['found', 2], money: ['happy', 2], celebrating: ['celebrating', 2],
  waiting: ['thinking', 2], unsure: ['confused', 2], asleep: ['sleepy', 2], listening: ['listening', 3], sorry: ['sorry', 3], careful: ['confused', 3],
}
export const SEEN = 600
/** Which mood to show now, when `wanted` comes `ms` after `now` began. */
export const nextMood = (now, wanted, ms) => MOODS[wanted][1] >= MOODS[now][1] || ms >= SEEN ? wanted : now

const src = (kind, name) => `${FILES}art/pets/${kind}-${name}.webp`
const two = (kind, name) => html`<img src="${src(kind, name)}" alt="" width="174" height="174"><img class="blink" src="${src(kind, `${name}-blink`)}" alt="" width="174" height="174">`
/** The face in the button. `h`: { pet, name, moves }. */
export const face = h => html`<span class="face-of ${h.moves ? 'moves' : ''}">${two(h.pet, 'face')}</span>`
/** The whole animal. Only one on a page. */
export const pet = (h, mood = 'resting') => html`<span class="pet ${h.moves ? 'moves' : ''} ${mood}" data-key="pet-${h.pet}-${mood}">${mood === 'resting' ? two(h.pet, 'idle') : html`<img src="${src(h.pet, MOODS[mood][0])}" alt="" width="400" height="400">`}</span>`
