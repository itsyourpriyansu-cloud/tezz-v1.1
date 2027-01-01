// Every setting of the app, read once and checked. No other file may read process.env: a test makes sure.
// A wrong or missing setting stops the start with its name. Its value is never shown.

const env = process.env
const wrong: string[] = []

const mode = env.NODE_ENV === 'production' ? 'live' : env.NODE_ENV === 'test' ? 'test' : undefined
if (!mode) wrong.push('NODE_ENV: say production or test')
const live = mode !== 'test'

function text(name: string, inTests: string): string {
  const value = env[name]
  if (!value && live) wrong.push(`${name}: missing`)
  return value || inTests
}
function number(name: string, usual: number, min: number, max: number): number {
  const value = env[name] === undefined ? usual : Number(env[name])
  if (!Number.isInteger(value) || value < min || value > max) wrong.push(`${name}: a whole number from ${min} to ${max}`)
  return value
}
function address(name: string, inTests: string): string {
  const value = text(name, inTests), url = URL.parse(value)
  if (!url || url.origin !== value || (live && url.protocol !== 'https:')) wrong.push(`${name}: an address like https://example.com, without a slash at the end`)
  return value
}

/** A key with its number. The highest number locks, all of them open. So a key can be changed without breaking what was locked before. */
export type Key = { no: number; secret: string }
/** Written as "1:secret" or "2:newer,1:older". */
function keys(name: string): Key[] {
  const list = text(name, `1:only-for-tests-${name.toLowerCase()}-0123456789`).split(',').map(part => {
    const [no = '', ...rest] = part.split(':')
    return { no: Number(no), secret: rest.join(':') }
  })
  const numbers = new Set(list.map(k => k.no))
  if (numbers.size !== list.length || list.some(k => !Number.isInteger(k.no) || k.no < 1 || k.no > 32_000 || k.secret.length < 32)) {
    wrong.push(`${name}: like 1:secret, each secret with at least 32 characters`)
  }
  return list.sort((a, b) => b.no - a.no)
}

export const settings = Object.freeze({
  live,
  port: number('PORT', 8787, 0, 65_535),
  databaseUrl: text('DATABASE_URL', 'postgres://app_user@127.0.0.1:55433/thezeroapp_test'),
  /** True only behind our own front door, which adds the visitor's address. */
  behindProxy: env.BEHIND_PROXY === '1',
  photoFolder: text('PHOTO_FOLDER', '.local/photos'),

  buyerSite: address('SITE_URL', 'http://buyer.localhost:8787'),
  sellerSite: address('SELLER_URL', 'http://seller.localhost:8787'),
  deskSite: address('DESK_URL', 'http://desk.localhost:8787'),

  // Three keys, so one that leaks does not open everything.
  linkKeys: keys('KEY_LINKS'),        // private links
  codeKeys: keys('KEY_CODES'),        // sign-in codes and pickup codes
  lockKeys: keys('KEY_LOCKS'),        // things we must read again, such as a shop's key at Meta

  // Meta, for messages to phones. Empty until the business account is ready: then no code can be sent, and the page says so.
  whatsappToken: env.META_WHATSAPP_TOKEN ?? '',
  whatsappPhoneId: env.META_WHATSAPP_PHONE_ID ?? '',
  metaVersion: env.META_API_VERSION ?? 'v23.0',

  // What one day or one month may cost at most.
  codesADay: number('CODES_A_DAY', 500, 1, 100_000),
  alertsAMonth: number('WHATSAPP_A_MONTH', 3_000, 0, 1_000_000),
  alertsAMonthForAShop: number('WHATSAPP_A_MONTH_FOR_A_SHOP', 300, 0, 100_000),
  /** Photos are refused when less than this is free, because the database is on the same disk. */
  freeDiskBytes: number('FREE_DISK_MB', live ? 3_000 : 0, 0, 1_000_000) * 1_000_000,

  /** Tests are faster than people. On the real site this is always 1. */
  limitTimes: live ? 1 : number('LIMIT_TIMES', 1, 1, 100_000),
  /** How often the worker looks for timers. Tests do not wait a minute. */
  timerMs: live ? 60_000 : number('TIMER_MS', 60_000, 50, 60_000),
})

if (wrong.length) throw new Error(`The settings are not right:\n${wrong.map(w => `  ${w}`).join('\n')}`)
