// Every piece of news the app can tell, in one list: what it says on the page, what goes to a phone, and how loud it is.
// The database keeps only the event. Words are made when somebody looks, so no old price and no old name stands in them.

export type Tone = 'needs_you' | 'money' | 'buyer' | 'good' | 'trouble' | 'danger'
type Facts = { name: string; item: string; ref: string }
export type News = {
  tone: Tone
  label: string                                             // the small line
  title: (f: Facts) => string
  /** One line for the phone. Never a price, an address, a code or the words of a talk. Each is a template Meta has to approve. */
  phone?: (f: Facts & { shop: string }) => string
  button?: string
}

export const NEWS = {
  // ── for the shop ──
  message:        { tone: 'needs_you', label: 'New message', title: f => `${f.name} wrote`, phone: f => `For ${f.shop}: ${f.name} wrote to you.`, button: 'Open the chat' },
  danger:         { tone: 'danger', label: 'Somebody may be ill', title: f => `${f.name} says somebody feels ill`, phone: f => `For ${f.shop}: a buyer may be ill. Please read their message now.`, button: 'Read it now' },
  quote_asked:    { tone: 'needs_you', label: 'Price wanted', title: f => `${f.name} asks for a price`, phone: f => `For ${f.shop}: ${f.name} asks for a price.`, button: 'See the wish' },
  quote_refused:  { tone: 'good', label: 'Your price', title: f => `${f.name} said no to your price` },
  order_booked:   { tone: 'money', label: 'New order', title: f => `${f.name}'s order is booked`, phone: f => `For ${f.shop}: ${f.name} ordered ${f.item}, and it is booked.`, button: 'See the order' },
  rest_paid:      { tone: 'money', label: 'Paid in full', title: f => `${f.name} paid the rest`, phone: f => `For ${f.shop}: ${f.name} paid the rest, and ${f.item} is paid in full.`, button: 'See the order' },
  claimed:        { tone: 'needs_you', label: 'Look in your bank app', title: f => `${f.name} says they paid`, phone: f => `For ${f.shop}: ${f.name} says they paid by UPI. Look in your bank app, not at a screenshot.`, button: 'Check the payment' },
  claim_waiting:  { tone: 'needs_you', label: 'Still to check', title: f => `${f.name} waits for your answer about a payment`, phone: f => `For ${f.shop}: ${f.name} still waits. Is their UPI payment in your bank app?`, button: 'Check the payment' },
  buyer_cancelled:{ tone: 'trouble', label: 'Cancelled', title: f => `${f.name} cancelled`, phone: f => `For ${f.shop}: the order for ${f.item} from ${f.name} is cancelled. The day is free again.`, button: 'See the order' },
  give_back:      { tone: 'trouble', label: 'Money back', title: f => `Please send ${f.name} their money back`, phone: f => `For ${f.shop}: please send money back to ${f.name} from your UPI app.`, button: 'See how much' },
  change_asked:   { tone: 'needs_you', label: 'A change', title: f => `${f.name} wants something different`, phone: f => `For ${f.shop}: ${f.name} wants to change their order.`, button: 'See the change' },
  words_changed:  { tone: 'good', label: 'New words', title: f => `${f.name} changed the words` },
  date_yes:       { tone: 'good', label: 'New date', title: f => `${f.name} said yes to the new date` },
  date_no:        { tone: 'good', label: 'New date', title: f => `${f.name} keeps the old date` },
  date_no_answer: { tone: 'needs_you', label: 'No answer', title: f => `${f.name} did not answer. The old date stays`, phone: f => `For ${f.shop}: ${f.name} did not answer about the new date. The old date stays.`, button: 'See the order' },
  price_yes:      { tone: 'good', label: 'New price', title: f => `${f.name} said yes to the new price` },
  price_no:       { tone: 'good', label: 'New price', title: f => `${f.name} keeps the old price` },
  design_yes:     { tone: 'good', label: 'Design', title: f => `${f.name} likes the design` },
  design_no:      { tone: 'needs_you', label: 'Design', title: f => `${f.name} wants the design changed`, phone: f => `For ${f.shop}: ${f.name} wants the design changed.`, button: 'See what' },
  problem:        { tone: 'trouble', label: 'Something is wrong', title: f => `${f.name}: something is wrong with the order`, phone: f => `For ${f.shop}: ${f.name} says something is wrong with the order.`, button: 'Read it' },
  review:         { tone: 'good', label: 'Review', title: f => `${f.name} left a review` },
  shop_open:      { tone: 'good', label: 'Your shop', title: () => 'Your shop is open', phone: f => `Your shop ${f.shop} is open. Buyers can order now.`, button: 'Open my shop' },
  shop_not_open:  { tone: 'trouble', label: 'Your shop', title: () => 'Something is missing before we can open your shop', phone: f => `Your shop ${f.shop} is not open yet. Please see what is missing.`, button: 'See what is missing' },

  // ── for the buyer ──
  shop_wrote:     { tone: 'buyer', label: 'Message', title: () => 'The shop wrote to you', phone: f => `Hi ${f.name}, ${f.shop} sent you a message.`, button: 'Open the chat' },
  quote_sent:     { tone: 'buyer', label: 'Your price', title: f => `The price for ${f.item} is there`, phone: f => `Hi ${f.name}, ${f.shop} sent your price for ${f.item}. It is open for 48 hours.`, button: 'See the price' },
  booked:         { tone: 'buyer', label: 'Booked', title: () => 'Your order is booked', phone: f => `Hi ${f.name}, your order with ${f.shop} is booked. See the day and the hour there.`, button: 'See my order' },
  not_found:      { tone: 'trouble', label: 'Payment', title: () => 'The shop could not find your payment', phone: f => `Hi ${f.name}, ${f.shop} could not find your payment yet. Please look at your order.`, button: 'See my order' },
  paid_back:      { tone: 'buyer', label: 'Money back', title: () => 'Your money is on its way back', phone: f => `Hi ${f.name}, your money from ${f.shop} is on its way back.`, button: 'See my order' },
  please_check:   { tone: 'buyer', label: 'Soon', title: () => 'Is everything right with your order?', phone: f => `Hi ${f.name}, your order with ${f.shop} is soon. Please check the day, the hour and the words.`, button: 'Check my order' },
  date_asked:     { tone: 'buyer', label: 'Another day?', title: () => 'The shop asks for another day', phone: f => `Hi ${f.name}, ${f.shop} asks for another day. Without your yes, nothing changes.`, button: 'Answer' },
  date_moved:     { tone: 'buyer', label: 'New date', title: () => 'Your order has a new date', phone: f => `Hi ${f.name}, the new date for your order with ${f.shop} is saved, as you agreed.`, button: 'See my order' },
  price_asked:    { tone: 'buyer', label: 'New price?', title: () => 'The shop asks for a new price', phone: f => `Hi ${f.name}, ${f.shop} asks for a new price. Without your yes, nothing changes.`, button: 'Answer' },
  change_yes:     { tone: 'buyer', label: 'Your change', title: () => 'The shop said yes to your change', phone: f => `Hi ${f.name}, ${f.shop} said yes to your change.`, button: 'See my order' },
  change_no:      { tone: 'buyer', label: 'Your change', title: () => 'The shop cannot do your change', phone: f => `Hi ${f.name}, ${f.shop} cannot do your change. Your order stays as it was.`, button: 'See my order' },
  design_ready:   { tone: 'buyer', label: 'Design', title: () => 'Your design is ready to look at', phone: f => `Hi ${f.name}, the design from ${f.shop} is ready. They start after your yes.`, button: 'Look at it' },
  ready:          { tone: 'buyer', label: 'Ready', title: () => 'Your order is ready', phone: f => `Hi ${f.name}, your order with ${f.shop} is ready.`, button: 'See my order' },
  sent:           { tone: 'buyer', label: 'On its way', title: () => 'Your order is on its way', phone: f => `Hi ${f.name}, your order from ${f.shop} is on its way.`, button: 'See where' },
  cancelled:      { tone: 'buyer', label: 'Cancelled', title: () => 'Your order is cancelled', phone: f => `Hi ${f.name}, your order with ${f.shop} is cancelled. About your money: see your order.`, button: 'See my order' },
  lost_link:      { tone: 'buyer', label: 'Your order', title: () => 'Here is your order', phone: f => `Hi ${f.name}, here is your order with ${f.shop}, as you asked.`, button: 'See my order' },
} as const satisfies Record<string, News>

export type NewsEvent = keyof typeof NEWS
export const newsOf = (event: string): News | undefined => (NEWS as Record<string, News>)[event]

/** The sentence as Meta approves it, with numbered blanks, and which fact goes into each. Meta refuses a message with one blank too many. */
export function templateOf(news: News): { text: string; blanks: ('name' | 'shop' | 'item')[] } {
  const blanks: ('name' | 'shop' | 'item')[] = [], marked = news.phone!({ name: '{name}', shop: '{shop}', item: '{item}', ref: '' })
  return { text: marked.replace(/\{(name|shop|item)\}/g, (_, fact) => `{{${blanks.push(fact)}}}`), blanks }
}

/** The first word of a name that somebody typed. Only letters, because it goes into our own sentences. */
export const firstName = (name: string | null | undefined) => /^\p{L}[\p{L}\p{M}]{1,19}(?=\s|$)/u.exec(name?.trim() ?? '')?.[0]
