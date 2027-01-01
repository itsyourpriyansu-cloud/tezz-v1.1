// The real app on this computer, with a pretend bank, pretend phones and two shops. Only for looking and trying: npm run try
// Sign-in codes are written here in the window. The shops are filled in try-shops.ts.
import { watch } from 'node:fs'
import { startApp } from './app.ts'
import { fillBakery, fillGifts } from './try-shops.ts'
import { bag, BUYER, HELPER, openShop, order, OTHER, OWNER, paid, soon } from './world.ts'

// Two people can look at the same time: $env:TRY=2; npm run try   The second copy has its own port and its own data, and no AI models, because they need memory.
const second = process.env.TRY === '2', port = second ? 8797 : 8787
if (second) for (const [name, side] of [['SITE_URL', 'buyer'], ['SELLER_URL', 'seller'], ['DESK_URL', 'desk']] as const) process.env[name] = `http://${side}.localhost:${port}`
const app = await startApp(second ? 'thezeroapp_try_2' : 'thezeroapp_try', port, !second), models = second ? [] : (await import('../worker/meaning.ts')).startSmallModels()
process.on('exit', () => models.forEach(m => m.kill()))
console.log(models.length ? 'The small AI models are starting.' : 'Without the small AI models: their files are not in .local.')
const sendCode = app.phones.sendCode.bind(app.phones), sendAlert = app.phones.sendAlert.bind(app.phones)
app.phones.sendCode = async (phone, code) => { console.log(`code for ${phone}: ${code}`); await sendCode(phone, code) }
app.phones.sendAlert = async a => { console.log(`to ${a.to}: ${a.text}  ${a.link}`); return sendAlert(a) }

const cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery'), gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
await fillBakery(cakes)
await fillGifts(gifts)
await cakes.seller.post(`${cakes.at}/helpers`, { phone: HELPER, name: 'Meena' })

const buyer = app.visitor('buyer'), phone = (n: number) => `+9198000000${10 + n}`, paidAt: string[] = []
for (const [n, [name, day, hour, words]] of ([['Riya Sharma', 2, '17:00', 'Happy birthday Asha'], ['Arjun Rao', 2, '12:00', 'Congratulations Nikhil'], ['Sana Khan', 4, '18:00', 'Eid Mubarak'], ['Dev Patel', 6, '11:00', 'No words']] as const).entries()) {
  const at = await order(buyer, cakes, { name, phone: phone(n), day: soon(day), hour, items: [{ sizeId: cakes.size, answers: { choice_1: n % 2 ? 'Without egg' : 'With egg', words, ...(n ? {} : { allergy: 'My son is allergic to nuts' }) } }] })
  paidAt.push(at)
  if (n < 3) await paid(buyer, cakes, at)
}
await buyer.post(`${paidAt[3]}/bill`)
await buyer.post(`${paidAt[3]}/paid`, { ref: '412345678901' })
await buyer.post(`/api/shop/crumbstudio/prices`, { screenKey: crypto.randomUUID(), name: 'Kavya Nair', phone: BUYER, wish: 'A two tier cake with fresh flowers for 40 people, in pink and white', day: soon(12) })
await buyer.post(`/api/shop/crumbstudio/chat`, { name: 'Tara Iyer', phone: phone(8), text: 'Hi, can you make a cake without sugar?', key: crypto.randomUUID() })
for (const [n, name, text] of [[9, 'Meena Joshi', 'How much is the chocolate cake?'], [10, 'Arjun Nair', 'Hello, what time are you open?'], [11, 'Sana Khan', 'eggless milega kya?'], [12, 'Divya Menon', 'I feel so sad today']] as const)
  await buyer.post(`/api/shop/crumbstudio/chat`, { name, phone: phone(n), text, key: crypto.randomUUID() })
await buyer.post(`/api/shop/giftcorner/orders`, { ...bag(gifts, { handover: 'courier', day: soon(8), hour: undefined, shipTo: { name: 'Meera Das', address: '4 Park Street, Flat 2', city: 'Kolkata', pincode: '700016' } }), items: [{ sizeId: gifts.size, answers: { words: 'Meera' } }] })
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
await cakes.seller.post(`${cakes.at}/offers`, { name: 'New Year', kind: 'percent', value: 10, from: inDays(0), until: inDays(6) })
await cakes.seller.post(`${cakes.at}/offers`, { name: 'Hello', kind: 'rupees', value: 20_000, code: 'HELLO200', leastPaise: 100_000, from: inDays(0), until: inDays(30) })
// A seller's own domain, to look at: http://crumb.localhost:8787
app.names.answers.add('crumb.localhost')
await app.owner(`insert into store_domains (store_id, domain, way, code, state, on_at, next_check_at) select id, 'crumb.localhost', 'front', 'trytrytrytry', 'on', now(), now() + interval '1 day' from stores where handle = 'crumbstudio'`)

// Instagram, which exists only here: three posts, one reply that is on, one that waits, and people who comment and write.
const ig = app.instagram, ago = (h: number) => new Date(Date.now() - h * 3_600_000)
const arrive = async ([raw, headers]: [Buffer, Record<string, string>]) => {
  for (let i = 0; i < 2; i++) { await app.owner(`update lanes set free_at = '-infinity'`); if (!i) await buyer.ask('POST', '/api/meta', raw, headers); await app.work() }
}
ig.feed = [{ id: 'p1', words: 'Chocolate cake for Riya', at: ago(20) }, { id: 'p2', words: 'Brownies for your Sunday', at: ago(70) }, { id: 'p3', words: 'How we make sugar flowers', at: ago(200) }]
ig.names.set('kiran', 'Kiran Joshi')
await cakes.seller.post(`${cakes.at}/instagram`, { code: 'try' })
const { flow } = await cakes.seller.post(`${cakes.at}/flows/listen`, { said: 'When someone comments price on my latest post, send them the chocolate cake link' })
flow.ways = [{ when: 'ask', about: 'eggless', text: 'Yes, we make it without egg.' }, { when: 'quiet', hours: 4, text: 'Hi {name}, do you still want {item}? You can choose your day here: {link}' }]
await cakes.seller.post(`${cakes.at}/flows/${(await cakes.seller.post(`${cakes.at}/flows`, { flow })).id}/on`, { no: 1 })
await cakes.seller.post(`${cakes.at}/flows`, { flow: { ...flow, post: 'p2', ways: [], message: 'Hi {name}! Follow me first, then you get {link}' } })
for (const [id, post, who, text] of [['c1', 'p1', 'kiran', 'Price please?'], ['c2', 'p1', 'neha.bakes', 'Price? My last cake came late and nobody answered me'], ['c3', 'p3', 'rohan_k', 'Do you deliver to Kondapur?'], ['c4', 'p1', 'asha.r', 'How much? My daughter is allergic to nuts']] as const) await arrive(ig.comment(id, post, who, text))
await arrive(ig.message('m1', 'kiran', 'eggless milega?'))
await arrive(ig.message('m2', 'kiran', 'Can you write Happy Anniversary on it?'))
ig.account = '17841400000000002'                             // so the gift shop can try to connect one too
ig.signInAt = state => `http://seller.localhost:8787/instagram?code=try&state=${state}`
// A Facebook Page and a WhatsApp number, in the same inbox.
const fb = app.facebook, wa = app.whatsapp, lata = { user: 'IN.1000000000001', phone: '+919000000077', name: 'Lata' }
fb.feed = [{ id: 'f1', words: 'Cupcakes for your office', at: ago(30) }]
fb.names.set('farah', 'Farah Ali')
await cakes.seller.post(`${cakes.at}/facebook`, { code: 'try' })
await cakes.seller.post(`${cakes.at}/whatsapp`, { code: 'try' })
await arrive(fb.comment('fc1', 'f1', 'farah', 'Do you deliver on Sunday?'))
await arrive(fb.message('fm1', 'farah', 'Can I get 24 cupcakes on Friday?'))
await arrive(wa.message('wm1', lata, 'Hello, is the chocolate cake eggless?'))
await arrive(wa.own('wm2', lata, 'Yes, always.'))
await arrive(wa.message('wm3', lata, 'Lovely. Can I have one tomorrow?'))
Object.assign(fb, { account: '100000000000002', signInAt: (state: string) => `http://seller.localhost:8787/facebook?code=try&state=${state}` })
Object.assign(wa, { account: '200000000000002', signInAt: (state: string) => `http://seller.localhost:8787/whatsapp?code=try&state=${state}` })
// Our own desk. Its second code changes every half minute, so it is written here each time somebody signs in there.
const DESK = '+919000000009', { deskPerson } = await import('../ops/server/desk-person.ts'), { appCode } = await import('../src/modules/people/app-code.ts')
const secret = await deskPerson({ query: async (sql, values) => ({ rows: await app.owner(sql, values) }) }, DESK, 'act'), plainCode = app.phones.sendCode
app.phones.sendCode = async (phone, code) => { await plainCode(phone, code); if (phone === DESK) console.log(`second code for the desk: ${appCode(secret, Math.floor(Date.now() / 30_000))}`) }
setInterval(() => void app.work().catch(console.error), 2000)
console.log(`\nBuyer   http://buyer.localhost:8787/crumbstudio\nOrder   http://buyer.localhost:8787${paidAt[0]!.replace('/api', '')}\nDomain  http://crumb.localhost:8787\nSeller  http://seller.localhost:8787, number ${OWNER} (owner) or ${HELPER} (helper)\nDesk    http://desk.localhost:8787, number ${DESK}\n`)

// A changed page is there after a reload, without a new start.
const { readPages } = await import('../src/http/pages.ts')
let soonAgain: NodeJS.Timeout | undefined
watch('web', { recursive: true }, () => { clearTimeout(soonAgain); soonAgain = setTimeout(() => { try { readPages() } catch { /* half written: the next change reads it again */ } }, 300) })
