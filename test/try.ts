// The real app on this computer, with a pretend bank, pretend phones and two shops. Only for looking and trying: npm run try
// Sign-in codes are written here in the window. Photos come from .local/try-photos, if that folder is there.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { startApp } from './app.ts'
import { bag, BUYER, HELPER, openShop, order, OTHER, OWNER, paid, soon } from './world.ts'

const app = await startApp('thezeroapp_try', 8787)
const sendCode = app.phones.sendCode.bind(app.phones), sendAlert = app.phones.sendAlert.bind(app.phones)
app.phones.sendCode = async (phone, code) => { console.log(`code for ${phone}: ${code}`); await sendCode(phone, code) }
app.phones.sendAlert = async a => { console.log(`to ${a.to}: ${a.text}  ${a.link}`); return sendAlert(a) }

const cakes = await openShop(app, OWNER, 'crumbstudio', 'bakery'), gifts = await openShop(app, OTHER, 'giftcorner', 'gifts')
const folder = '.local/try-photos', photos = existsSync(folder) ? readdirSync(folder).filter(f => /\.(jpe?g|png)$/i.test(f)) : []
const upload = async (n: number) => {
  const file = photos[n % photos.length], type = { 'content-type': 'image/jpeg' }, small = `${folder}/small/${file}`
  if (!file) return []
  const { id } = (await cakes.seller.ask('POST', `${cakes.at}/photos?for=item`, readFileSync(`${folder}/${file}`), type)).data
  if (existsSync(small)) await cakes.seller.ask('PUT', `${cakes.at}/photos/${id}/small`, readFileSync(small), type)
  return [id as string]
}

const { id, sizes, ...first } = cakes.item
await cakes.seller.put(`${cakes.at}/items/${id}`, { ...first, sizes, about: 'Dark chocolate sponge with fresh cream.', allergens: ['gluten', 'milk', 'egg', 'nuts'], details: { serves: '8 to 10 people', keeps: '2 days in the fridge' }, photos: await upload(0) })
for (const [n, [title, pricePaise, foodMark, stock]] of ([['Brownie box of six', 48_000, 'egg', 12], ['Pista rose cake', 165_000, 'veg', null], ['Lemon tea cake', 65_000, 'egg', null], ['Butter cookies, 250 g', 24_000, 'veg', 0]] as const).entries()) {
  await cakes.seller.post(`${cakes.at}/items`, { title, live: true, foodMark, sizes: [{ pricePaise, stock }], photos: await upload(n + 1) })
}
await cakes.seller.post(`${cakes.at}/items`, { title: 'Wedding cake', live: true, foodMark: 'veg', fromPaise: 800_000, sizes: [], photos: await upload(5) })
await cakes.seller.put(`${cakes.at}/settings`, { about: 'Cakes for birthdays and weddings, made fresh at home in Jubilee Hills.', area: 'Jubilee Hills', instagram: 'crumbstudio', answers: [{ topic: 'eggless', question: 'Do you make it without egg?', answer: 'Yes, most of our cakes. It costs 100 rupees more.' }] })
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
await buyer.post(`/api/shop/giftcorner/orders`, { ...bag(gifts, { handover: 'courier', day: soon(8), hour: undefined, shipTo: { name: 'Meera Das', address: '4 Park Street, Flat 2', city: 'Kolkata', pincode: '700016' } }), items: [{ sizeId: gifts.size, answers: { words: 'Meera' } }] })
setInterval(() => void app.work().catch(console.error), 2000)
console.log(`\nBuyer   http://buyer.localhost:8787/crumbstudio\nOrder   http://buyer.localhost:8787${paidAt[0]!.replace('/api', '')}\nSeller  http://seller.localhost:8787, number ${OWNER} (owner) or ${HELPER} (helper)\n`)
