// What kinds of shops there are, and how each works. This is the only file that knows them by name: a test makes sure.
// A new kind is one entry here, a check of its words by a real seller, and `open: true`.

export type Handover = 'pickup' | 'buyer_cab' | 'courier'
/** A detail the seller is asked for on an item. */
export type Detail = { key: string; name: string; hint?: string }
/** What every buyer of this kind of shop is asked. `must`: no order without an answer. */
/** `ask`: how the page asks for it. Without it there is a box to write in. */
export type Question = { key: string; name: string; must: boolean; max: number; hint?: string; none?: string; picks?: string[]; ask?: 'switch' | 'hour' }
export type Weight = { points: number; name: string }

export type ShopKind = {
  name: string
  open: boolean
  food: boolean                       // needs a food licence, the egg mark and the allergens
  dayIn: 'points' | 'orders'          // how the seller reads "a day holds 8"
  dayHolds: number
  noticeHours: number
  advancePercent: number
  handover: Handover[]
  designFirst: boolean
  wordsAtStart: boolean               // a new item asks for the words on it, until the seller says no
  opens: string
  closes: string
  makes: 'late' | 'early'             // food is made as late as possible, everything else as soon as possible
  details: Detail[]
  questions: Question[]
  weights: Weight[]
  steps: { name: string; steps: string[] }[]
  answers: { topic: string; question: string }[]
  hard: string[]                      // ideas for the seller's own questions, in the Excel file
}

/** The same question in every kind, for every item that takes words, so such an order without exact words cannot happen. */
const words = (name: string, hint: string): Question => ({ key: 'words', name, must: true, max: 120, hint, none: 'No words' })

export const KINDS: Record<string, ShopKind> = {
  bakery: {
    name: 'Bakery and home food', open: true, food: true, dayIn: 'points', dayHolds: 8, noticeHours: 24, advancePercent: 50,
    handover: ['pickup', 'buyer_cab'], designFirst: false, wordsAtStart: false, opens: '10:00', closes: '19:00', makes: 'late',
    details: [
      { key: 'serves', name: 'For how many people', hint: '8 to 10 people' },
      { key: 'keeps', name: 'Keeps for how long', hint: '2 days in the fridge' },
      { key: 'includes', name: 'What is included', hint: 'Candle and knife' },
      { key: 'travels', name: 'Travels by car', hint: 'Yes, for up to one hour' },
    ],
    questions: [
      words('Words on the cake', 'Exactly as it should be written'),
      { key: 'allergy', name: 'Is anybody allergic to something?', must: false, max: 200, hint: 'Only the shop reads this' },
      { key: 'party', name: 'When is the party?', must: false, max: 60, hint: 'So the shop knows how urgent it is', ask: 'hour' },
    ],
    weights: [
      { points: 1, name: 'Quick, like a half-kilo cake' },
      { points: 2, name: 'Normal, like a 2 kg cake' },
      { points: 4, name: 'Half a day, like a theme cake' },
      { points: 8, name: 'Nearly the whole day, like a wedding cake' },
    ],
    steps: [{ name: 'One step', steps: ['Make it'] }, { name: 'Two days', steps: ['Bake', 'Decorate'] }],
    answers: [
      { topic: 'eggless', question: 'Do you make it without egg?' },
      { topic: 'serves', question: 'How many people does 1 kg serve?' },
      { topic: 'delivery', question: 'Do you deliver? Where?' },
      { topic: 'keeping', question: 'How do I keep the cake until the evening?' },
      { topic: 'tasting', question: 'Can I taste it first?' },
      { topic: 'nuts', question: 'Do you use nuts in the same kitchen?' },
    ],
    hard: ['Can it travel 3 hours in a car?', 'Can you make it less sweet?', 'Is your kitchen fully vegetarian?', 'Can you copy a photo I send?', 'Can I pick it up before you open?'],
  },
  gifts: {
    name: 'Personalised gifts and hampers', open: true, food: false, dayIn: 'orders', dayHolds: 10, noticeHours: 72, advancePercent: 50,
    handover: ['pickup', 'courier'], designFirst: true, wordsAtStart: true, opens: '10:00', closes: '19:00', makes: 'early',
    details: [
      { key: 'includes', name: 'What is included', hint: 'Mug, card and a box' },
      { key: 'material', name: 'Material', hint: 'Ceramic' },
      { key: 'print', name: 'What can be printed', hint: 'One name, up to 12 letters' },
      { key: 'smallest', name: 'Smallest number', hint: '1, or 25 for offices' },
    ],
    questions: [
      words('Name or words on it', 'Exactly as it should be printed'),
      { key: 'occasion', name: 'What is it for?', must: false, max: 60, hint: 'A wedding, a birthday', picks: ['Birthday', 'Wedding', 'Baby'] },
      { key: 'note', name: 'A note to put in', must: false, max: 200, hint: 'In your words' },
      { key: 'hide_price', name: 'Hide the price in the parcel?', must: false, max: 20, ask: 'switch' },
    ],
    weights: [{ points: 1, name: 'One order' }, { points: 5, name: 'Half a day' }, { points: 10, name: 'The whole day' }],
    steps: [{ name: 'Usual', steps: ['Make it', 'Pack'] }, { name: 'With printing', steps: ['Get the parts', 'Print or engrave', 'Pack'] }],
    answers: [
      { topic: 'printing', question: 'Do you print any name or photo?' },
      { topic: 'design', question: 'Can I see it before you make it?' },
      { topic: 'other_cities', question: 'Do you send it to other cities?' },
      { topic: 'hide_price', question: 'Can you hide the price?' },
      { topic: 'breaks', question: 'What if it breaks on the way?' },
      { topic: 'office', question: 'Do you make 50 pieces for an office?' },
    ],
    hard: ['Does the print fade in the wash?', 'Can you put in a card I write myself?', 'Is it safe for small children?', 'Do you send abroad?', 'Can I send you my own design?'],
  },
}

/** What an allergic person must know. An empty list on an item means "the shop has not told us", never "none". */
export const ALLERGENS = ['gluten', 'milk', 'egg', 'nuts', 'peanuts', 'soy', 'sesame'] as const

export function kindOfShop(kind: string): ShopKind {
  const k = KINDS[kind]
  if (!k) throw new Error(`Unknown kind of shop ${kind}`)
  return k
}
export const openKinds = () => Object.entries(KINDS).filter(([, k]) => k.open).map(([key, k]) => ({ key, ...k }))
