// The two shops of the try-out, filled like real ones. Photos come from .local/try-photos by their name. A photo that is not there is left out.
import { existsSync, readFileSync } from 'node:fs'
import type { Shop } from './world.ts'

const folder = '.local/try-photos', JPEG = { 'content-type': 'image/jpeg' }
async function photo({ seller, at }: Shop, name: string, what: 'item' | 'logo' = 'item') {
  const file = `${folder}/${name}.jpg`, small = `${folder}/small/${name}.jpg`
  if (!existsSync(file)) { console.log(`No photo ${file}`); return [] }
  const { id } = (await seller.ask('POST', `${at}/photos?for=${what}`, readFileSync(file), JPEG)).data
  if (existsSync(small)) await seller.ask('PUT', `${at}/photos/${id}/small`, readFileSync(small), JPEG)
  return [id as string]
}
const photos = async (shop: Shop, names: string[]) => { const ids = []; for (const n of names) ids.push(...await photo(shop, n)); return ids }
/** The first item was made when the shop opened. Everything else is new. */
async function fill(shop: Shop, [firstPhotos, first]: [string[], object], items: [names: string[], item: object][], settings: object, logo: string, cover: string) {
  const { id, ...now } = shop.item
  await shop.seller.put(`${shop.at}/items/${id}`, { ...now, ...first, photos: await photos(shop, firstPhotos) })
  for (const [names, item] of items) await shop.seller.post(`${shop.at}/items`, { live: true, ...item, photos: await photos(shop, names) })
  const [l] = await photo(shop, logo, 'logo'), [c] = await photo(shop, cover, 'logo')
  await shop.seller.put(`${shop.at}/settings`, { ...settings, ...l && { logo: l }, ...c && { cover: c } })
}
const eggless = { name: 'With or without egg', picks: [{ name: 'With egg' }, { name: 'Without egg', extraPaise: 10_000 }] }

export const fillBakery = (shop: Shop) => fill(shop,
  [['chocolate-cake', 'chocolate-cake-2', 'chocolate-cake-3'], { about: 'Dark chocolate sponge with fresh cream.', allergens: ['gluten', 'milk', 'egg', 'nuts'],
    details: { serves: '8 to 10 people', keeps: '2 days in the fridge', includes: 'Candle and knife', travels: 'Yes, for up to one hour' } }],
  [
    [['brownies'], { title: 'Brownie box of six', about: 'Dark, soft in the middle, with walnuts.', foodMark: 'egg', allergens: ['gluten', 'milk', 'egg', 'nuts'],
      details: { serves: '3 to 6 people', keeps: '4 days in a closed box' }, sizes: [{ pricePaise: 48_000, stock: 12 }] }],
    [['bento-cake'], { title: 'Small pink cake', about: 'A small vanilla cake for two, with your words on top.', takesWords: true, foodMark: 'veg', allergens: ['gluten', 'milk'],
      details: { serves: '2 people', keeps: '2 days in the fridge' }, sizes: [{ pricePaise: 65_000 }] }],
    [['cheesecake'], { title: 'Berry cheesecake', about: 'Baked cheesecake on a biscuit base, with berries.', foodMark: 'egg', allergens: ['gluten', 'milk', 'egg'],
      details: { serves: '8 people', keeps: '3 days in the fridge' }, sizes: [{ label: 'One slice', pricePaise: 22_000 }, { label: 'Whole', pricePaise: 165_000, points: 2 }] }],
    [['cookies'], { title: 'Pistachio cookies, nine', about: 'Baked in the morning, with chocolate and pistachio.', foodMark: 'veg', allergens: ['gluten', 'milk', 'nuts'],
      details: { keeps: '7 days in a closed box' }, sizes: [{ pricePaise: 54_000, stock: 0 }] }],
    [['bread-and-brownies'], { title: 'Bread and brownies', about: 'One sourdough bread and nine small brownies for a Sunday morning.', foodMark: 'egg', allergens: ['gluten', 'milk', 'egg'],
      details: { serves: '4 people', keeps: '2 days' }, sizes: [{ pricePaise: 72_000 }], choices: [eggless] }],
    [['party-cake'], { title: 'Two tier party cake', about: 'Made after your idea. Tell us the day and for how many people.', takesWords: true, foodMark: 'veg', allergens: ['gluten', 'milk'], fromPaise: 800_000, sizes: [] }],
  ],
  { about: 'Cakes for birthdays and weddings, made fresh at home in Jubilee Hills.', area: 'Jubilee Hills', instagram: 'crumbstudio',
    answers: [{ topic: 'eggless', question: 'Do you make it without egg?', answer: 'Yes, most of our cakes. It costs 100 rupees more.' }] },
  'bakery-logo', 'bakery-cover')

export const fillGifts = (shop: Shop) => fill(shop,
  [['name-mug'], { about: 'A white mug with one name in your colour.', details: { includes: 'Mug and a box', material: 'Ceramic', print: 'One name, up to 12 letters', smallest: '1, or 25 for offices' } }],
  [
    [['flower-hamper'], { title: 'Flower hamper', about: 'Dried flowers, a candle and a small bag of sweets, with a card in your words.', details: { includes: 'Flowers, candle, bag and card', smallest: '1' }, sizes: [{ pricePaise: 160_000 }], courierPaise: 15_000 }],
    [['ribbon-box'], { title: 'Ribbon box with a secret message', about: 'Scan the sticker on the lid to read your message.', details: { includes: 'Box, ribbon and sticker', print: 'A message up to 200 letters' }, sizes: [{ label: 'Small', pricePaise: 45_000 }, { label: 'Large', pricePaise: 75_000 }], courierPaise: 9_000 }],
    [['surprise-box'], { title: 'Surprise box', about: 'We fill it for the person you tell us about.', details: { smallest: '1' }, sizes: [{ pricePaise: 120_000 }], courierPaise: 12_000 }],
    [['photo-frame'], { title: 'Wooden photo frame', about: 'Your photo, with a name and a date cut into the wood.', details: { includes: 'Frame with glass', material: 'Mango wood', print: 'A name and a date' }, sizes: [{ label: '5 × 7 inches', pricePaise: 69_000 }, { label: '8 × 10 inches', pricePaise: 99_000 }], courierPaise: 10_000 }],
    [['key-rings'], { title: 'Key rings with a name', about: 'For guests, a class or an office.', details: { material: 'Steel', print: 'One name on each', smallest: '10' }, sizes: [{ label: 'Set of 10', pricePaise: 150_000 }, { label: 'Set of 25', pricePaise: 340_000 }], courierPaise: 8_000 }],
    [['wedding-boxes'], { title: 'Wedding boxes for guests', about: 'Small boxes with your names and your day. Tell us how many.', fromPaise: 1_250_000, sizes: [] }],
  ],
  { about: 'Gifts with a name on them, made by hand in Banjara Hills and sent all over India.', area: 'Banjara Hills',
    answers: [{ topic: 'design', question: 'Can I see it before you make it?', answer: 'Yes. We send you a picture first, and we start after your yes.' },
      { topic: 'other_cities', question: 'Do you send it to other cities?', answer: 'Yes, by courier to all of India. It takes 3 to 6 days.' }] },
  'gift-logo', 'gift-cover')
