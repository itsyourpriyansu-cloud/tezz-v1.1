// Every "no" the app can say: its code, its HTTP number, and the words a person reads. One list for server, database and screens.
// The database raises the same codes. A test compares them, and refuses a code that nobody uses.

export const ERRORS = {
  // the request itself
  BAD_INPUT: [400, 'Please check this field.'],
  BAD_JSON: [400, 'This could not be read. Please try again.'],
  JSON_ONLY: [415, 'This could not be read. Please try again.'],
  TOO_BIG: [413, 'This is too large.'],
  NOT_FOUND: [404, 'This page is not here.'],
  OTHER_SITE: [403, 'Please do this on our own page.'],
  TOO_MANY_TRIES: [429, 'That was a lot of tries. Please wait a little.'],
  BUSY: [503, 'We are very busy right now. Please try again in a moment.'],
  SOMETHING_BROKE: [500, 'Something broke on our side. Nothing was saved. Please try again.'],

  // signing in
  LOGIN_NEEDED: [401, 'Please sign in first.'],
  CODE_ENDED: [410, 'This code is over. Please ask for a new one.'],
  WRONG_CODE: [422, 'That is not the right code.'],
  INDIA_ONLY: [422, 'We can send codes only to Indian numbers for now.'],
  CODES_USED_UP: [503, 'We cannot send more codes today. Please try again tomorrow.'],
  NOT_CONNECTED: [503, 'This is not connected yet.'],
  APP_CODE_NEEDED: [403, 'Please enter the code from your authenticator app.'],

  // who may do what
  NOT_YOUR_SHOP: [403, 'This shop is not on your list.'],
  OWNER_ONLY: [403, 'Only the owner of the shop can do this.'],
  LEVEL_TOO_LOW: [403, 'Your desk sign-in may only look.'],

  // the shop
  SHOP_NOT_FOUND: [404, 'There is no shop with this name.'],
  NAME_TAKEN: [409, 'This name is taken. Please choose another.'],
  NAME_CHANGED_TWICE: [409, 'A shop name can be changed twice a year.'],
  TOO_MANY_SHOPS: [409, 'You can have five shops.'],
  TOO_MANY_HELPERS: [409, 'A shop can have nine helpers.'],
  ALREADY_LIVE: [409, 'This shop is open already.'],
  NOT_LIVE_YET: [409, 'This shop is not open yet.'],
  NOT_READY: [409, 'A few things are still missing.'],
  NOTHING_TO_DECIDE: [409, 'This was decided already.'],
  NOT_TAKING_ORDERS: [409, 'This shop is not taking orders right now.'],

  // items and photos
  ITEM_NOT_FOUND: [404, 'This item is no longer for sale.'],
  PRICE_NEEDED: [409, 'Please add a price first.'],
  FOOD_MARK_NEEDED: [409, 'Please say if it is made with egg, first.'],
  TOO_MANY_ITEMS: [409, 'A shop can have 200 items.'],
  PHOTO_NOT_FOUND: [404, 'This photo is not here any more. Please add it again.'],
  NOT_A_PHOTO: [415, 'This is not a photo we can read. Please use JPG or PNG.'],
  PHOTO_TOO_LARGE: [413, 'This photo has too many pixels. Please use a smaller one.'],
  DISK_FULL: [503, 'We cannot take photos right now. We know about it.'],

  // ordering
  ANSWER_NEEDED: [422, 'One question is still open.'],
  PRICE_CHANGED: [409, 'The price has changed. Please look at the new total.'],
  NO_COURIER: [409, 'One of these items cannot be sent by courier.'],
  TOO_SOON: [409, 'That is too soon for this shop.'],
  TOO_FAR: [409, 'That is too far away. Please choose a day within a year.'],
  CLOSED_THAT_DAY: [409, 'The shop is closed on that day.'],
  OUTSIDE_HOURS: [409, 'The shop is closed at that hour.'],
  DAY_FULL: [409, 'That day is full. Please choose another.'],
  OUT_OF_STOCK: [409, 'There are not enough left.'],
  TOO_MANY_UNPAID: [409, 'Please pay or close your other open orders first.'],

  // an order
  LINK_NOT_FOUND: [404, 'This link does not open anything.'],
  LINK_ENDED: [410, 'This link is over. We can send you a new one.'],
  ORDER_NOT_FOUND: [404, 'This order is not here.'],
  ORDER_CHANGED: [409, 'Somebody changed this order just now. Please look again.'],
  BAD_ORDER_STEP: [409, 'This step is not possible now.'],
  DESIGN_NOT_APPROVED: [409, 'The buyer has not said yes to the design yet.'],
  TOO_LATE_TO_CANCEL: [409, 'Cancelling for free is over.'],
  TOO_LATE_TO_CHANGE: [409, 'This cannot be changed any more. Please write to the shop.'],
  QUESTION_OPEN: [409, 'One question is open already. Please wait for the answer.'],
  QUESTION_CLOSED: [409, 'This question is closed.'],
  SAME_DATE: [409, 'That is the same date.'],
  SAME_PRICE: [409, 'That is the same price.'],
  BELOW_PAID: [409, 'The new price is lower than what was paid.'],
  PRICE_NEEDS_BUYER_YES: [409, 'The buyer has to agree to a new price.'],
  BALANCE_DUE: [409, 'The rest has to be paid first.'],
  TOO_EARLY: [409, 'It is too early for this.'],
  NOT_FINISHED_YET: [409, 'You can do this when you have your order.'],
  ALREADY_REVIEWED: [409, 'You have left a review already. Thank you.'],

  // the work plan
  PLAN_CHANGED: [409, 'The plan has changed. Please look again.'],
  WORK_DONE: [409, 'This work is finished already.'],
  CANNOT_MOVE: [409, 'This work cannot move to that day.'],
  NOTHING_TO_UNDO: [409, 'There is nothing to take back.'],

  // prices on request
  QUOTE_ENDED: [410, 'This price is over. You can ask again.'],
  QUOTE_FROZEN: [409, 'A price that was sent cannot be changed.'],

  // money
  HOLD_ENDED: [410, 'We could not keep the day any longer. Please order again.'],
  ALREADY_PAID: [409, 'This is paid already.'],
  NOTHING_TO_PAY: [409, 'There is nothing to pay right now.'],
  PAYMENT_BEING_CHECKED: [409, 'The shop is still checking a payment.'],
  PAYMENT_UNDERWAY: [409, 'Please look at the open payments first. They went to the old UPI name.'],
  PAYMENT_NOT_FOUND: [404, 'This payment is not here.'],
  MORE_THAN_LEFT: [409, 'That is more than what is left to pay.'],
  MORE_THAN_PAID: [409, 'That is more than what was paid.'],
  REFUND_ONCE: [409, 'Money from this payment was given back already.'],
  TOO_LATE_TO_REFUND: [409, 'This is possible for 7 days after the handover.'],
  BAD_SIGNATURE: [401, 'This message is not signed correctly.'],
} as const satisfies Record<string, readonly [status: number, words: string]>

export type ErrorCode = keyof typeof ERRORS
export const isCode = (code: string): code is ErrorCode => Object.hasOwn(ERRORS, code)

/** A "no" we expect. `more` tells the screen details, such as the new price. */
export class AppError extends Error {
  readonly code: ErrorCode
  readonly more: Record<string, unknown>
  constructor(code: ErrorCode, more: Record<string, unknown> = {}) {
    super(code)
    this.name = 'AppError'
    this.code = code
    this.more = more
  }
  get status(): number { return ERRORS[this.code][0] }
  get words(): string { return ERRORS[this.code][1] }
}

/** PostgreSQL's own numbers that mean "not now", and not "broken". */
const WAITED_TOO_LONG = new Set(['57014', '55P03', '40P01', '53300'])

/** Turns anything that was thrown into a "no" for the screen. Unknown ones give undefined, and are a fault of ours. */
export function expected(err: unknown): AppError | undefined {
  if (err instanceof AppError) return err
  const { code, message, constraint } = (err ?? {}) as { code?: string; message?: string; constraint?: string }
  const first = String(message ?? '').split(' ')[0]!
  if (code === 'P0001' && isCode(first)) return new AppError(first)
  if ((code && WAITED_TOO_LONG.has(code)) || message === 'timeout exceeded when trying to connect') return new AppError('BUSY')
  if (constraint === 'stores_handle_key') return new AppError('NAME_TAKEN')
  if (code === '23503') return new AppError('NOT_FOUND')       // it points to something that is not in this shop
  return undefined
}
