// Run: node check.mjs   Sentences become the right flow, forbidden flows cannot be turned on, and no cards lie on each other.
import assert from 'node:assert/strict'
import { addAnswer, addPublic, addQuiet, all, canAdd, check, layout, LIMITS, listen, newFlow, remove, tryAnswer, tryComment } from './flow.js'
const items = [{ id: 'chocolate-cake', title: 'Chocolate cake', price: '₹1,200' }, { id: 'diwali-hamper', title: 'Diwali hamper', price: '₹1,600' }, { id: 'truffle-box', title: 'Truffle box of 12', price: '₹650' }]
const posts = [{ id: 'p1', title: 'Chocolate cake for Riya', item: 'chocolate-cake' }, { id: 'p2', title: 'Diwali hampers are open', item: 'diwali-hamper' }, { id: 'p3', title: 'How we make truffles', item: 'truffle-box' }]
const shop = { posts, items, today: '2027-01-07', handle: 'ashabakes' }, hear = (t, f) => listen(t, f, shop)

// 1. one sentence, a whole flow: [sentence, posts, post, item, match, words]
const NEW = [
  ['When someone comments price on my new reel, send them the chocolate cake link', 'next', null, 'chocolate-cake', 'meaning', ['price']],
  ['Reply to everyone who comments link on my last post with the hamper link', 'chosen', 'p1', 'diwali-hamper', 'meaning', ['link']],
  ['If anyone comments "CAKE" on my latest reel send the chocolate cake link', 'chosen', 'p1', 'chocolate-cake', 'words', ['cake']],
  ['Auto reply on my Diwali post', 'chosen', 'p2', 'diwali-hamper', 'meaning', []],
  ['Set up comment to DM for the truffles video', 'chosen', 'p3', 'truffle-box', 'meaning', []],
  ['Answer every comment on all my posts with the chocolate cake link', 'all', null, 'chocolate-cake', 'every', []],
  ['Send the truffle box link to whoever comments price or link under my next post', 'next', null, 'truffle-box', 'meaning', ['price', 'link']],
  ['Jo bhi price likhe uske DM me chocolate cake ka link bhejo, naye reel par', 'next', null, 'chocolate-cake', 'meaning', ['price']],
  ['Naa kotha reel lo price ani comment chesina vallaki truffle box link pampu', 'next', null, 'truffle-box', 'meaning', ['price']],
  ['Only on Instagram: when people comment hamper on the Diwali post, send the hamper link', 'chosen', 'p2', 'diwali-hamper', 'words', ['hamper']],
  ['Create a flow for my latest post', 'chosen', 'p1', 'chocolate-cake', 'meaning', []],
  ['Comments on the truffles reel should get the truffle box price until Sunday', 'chosen', 'p3', 'truffle-box', 'meaning', []],
]
let right = 0
for (const [say, where, post, item, match, words] of NEW) {
  const r = hear(say), got = r.flow && [r.flow.start.posts, r.flow.start.post, r.flow.item, r.flow.start.match, r.flow.start.words]
  try { assert.deepEqual(got, [where, post, item, match, words]); assert(!r.ask); right++ } catch { console.log('WRONG', say, JSON.stringify(got), r.ask?.say ?? '') }
}
console.log(`${right} of ${NEW.length} sentences made the whole flow`); assert.equal(right, NEW.length)
assert.equal(hear(NEW[11][0]).flow.start.until, '2027-01-10'); assert.deepEqual(hear(NEW[9][0]).flow.start.where, ['instagram'])

// 2. something missing: one question. Not about flows at all: nothing happens.
assert.equal(hear('Send the chocolate cake link to people who comment price').ask.what, 'post')
assert.equal(hear('Reply by itself to comments on my next reel').ask.what, 'item')
for (const t of ['What is my income this month?', 'Hide the red velvet cake', 'Good morning']) assert(hear(t).unsure, t)

// 3. the next sentence changes the same flow
let f = hear(NEW[0][0]).flow
const next = t => { const r = hear(t, f); assert(r.flow, `${t}: ${JSON.stringify(r)}`); f = r.flow; return r }
next('If they ask about eggless, say Yes, free of charge'); next('Remind them after 4 hours if they did not order'); next('Stop it on Sunday'); next('Agar delivery pooche to bolo Haan, Kondapur mein ₹80')
assert.deepEqual(f.steps.at(-1).ways.map(w => w.when), ['ask', 'quiet', 'ask', 'else']); assert.equal(f.steps.at(-1).ways[0].steps[0].text, 'Yes, free of charge'); assert.equal(f.steps.at(-1).ways[2].steps[0].text, 'Haan, Kondapur mein ₹80'); assert.equal(f.start.until, '2027-01-10')
assert.match(hear('If they ask about sizes, say half kg and 1 kg', f).no, /already 4/)
next('If they ask about eggless, say Yes, ₹50 more'); assert.equal(f.steps.at(-1).ways.length, 4)
assert.deepEqual(check(f, [], shop.today).filter(x => x.stop), [])
next('Turn on for Facebook only'); assert.deepEqual(f.start.where, ['facebook'])
next('No public reply please'); assert(!f.steps.some(s => s.kind === 'public'))
assert(hear('Stop it', f).off); assert(hear('Turn it on', f).on, 'the screen then shows the words, it does not turn on')
// 4. what must be refused
assert.match(hear('Only send the link if they follow me first', f).no, /forbidden/); assert.match(hear('If they ask about nuts, say it is safe', f).no, /allerg/i); assert.match(hear('Remind them after 2 days', f).no, /24 hours/)

const good = hear(NEW[0][0]).flow, bad = (change, words) => { const x = structuredClone(good); change(x); assert(check(x, [], shop.today).some(p => p.stop && words.test(p.say)), `not refused: ${words}`) }
assert.deepEqual(check(good, [], shop.today), [])
const say = text => x => { x.steps[0].text = text }
for (const t of ['Follow us first, then you get the link {link}', 'Like and share to get the price', 'If you follow us I send the link']) bad(say(t), /forbidden/)
bad(say('Buy here: bit.ly/x www.other.com'), /own page/); bad(say('Nut free, safe for kids'), /Allerg/); bad(say('Hi {nmae}'), /do not know/); bad(say(' '), /missing/); bad(say('క'.repeat(400)), /too long/)
bad(x => { x.steps.splice(1, 0, { id: 'm2', kind: 'message', text: 'One more' }) }, /Only one private/); bad(x => { x.item = null }, /Choose the item/); bad(x => { x.start.posts = null }, /Choose the post/); bad(x => { x.start.until = '2027-01-01' }, /already over/); bad(x => { x.start.match = 'words'; x.start.words = [] }, /one word/); bad(x => { addQuiet(x, 30) }, /24 hours/)
assert(check(good, [{ ...good, name: 'Old one' }], shop.today).some(p => /already answers/.test(p.say)), 'two flows on one post')
assert(check((x => (x.steps[0].text = 'Hi, ₹1,200 {link}', x))(structuredClone(good)))[0].stop === false, 'a typed price is a hint, not a stop')
assert.deepEqual(check((x => (x.steps[0].text += '\nFollow us for new cakes.', x))(structuredClone(good)), [], shop.today), [], 'a friendly line after the link is fine')

// 5. trying it
assert.equal(tryComment(good, 'kitne ka hai', shop).to, 'buyer'); assert.match(tryComment(good, 'Price?', shop).says, /Hi Riya! Chocolate cake is ₹1,200.*ashabakes\/chocolate-cake/); assert.equal(tryComment(good, 'So beautiful', shop).to, 'you'); assert.equal(tryComment(good, 'This is priceless', shop).to, 'you')
assert.deepEqual(tryComment(good, 'price? last cake made my son sick', shop).path, ['start', 'guard']); assert.match(tryAnswer(f, 'eggless milega?', shop).says, /₹50/); assert.equal(tryAnswer(f, 'Can I come at 5?', shop).to, 'mimi'); assert.equal(tryAnswer(f, 'does it have nuts', shop).to, 'you')
assert(!/\{\w+\}/.test(tryComment(good, 'price', shop).says), 'a blank stayed open')

// 6. the map: nothing lies on anything, every card is joined, and taking ways away brings the simple end back
const big = structuredClone(good); addAnswer(big, 'size', 'Half and one kilo'); addAnswer(big, 'eggless', 'Yes'); addQuiet(big)
assert.deepEqual(canAdd(big), []); const m = layout(big)
for (const l of [m, layout(big, 288), layout(big, 720)]) for (const a of l.nodes) for (const b of l.nodes) if (a !== b) assert(a.x + a.w <= b.x + .01 || b.x + b.w <= a.x + .01 || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} lies on ${b.id}`)
for (const n of m.nodes) assert(n.id === 'start' || m.lines.filter(l => l[1] === n.id).length === 1, `${n.id} is not joined once`)
for (const w of big.steps.at(-1).ways.slice(0, -1)) remove(big, w.id)
assert.equal(big.steps.at(-1).kind, 'mimi'); assert(all(big.steps).length <= LIMITS.steps); remove(big, big.steps[0].id); assert.equal(big.steps[0].kind, 'message', 'the first message cannot be taken away')
remove(big, big.steps[1].id); addPublic(big); assert.equal(big.steps[1].kind, 'public')
console.log('ok')
