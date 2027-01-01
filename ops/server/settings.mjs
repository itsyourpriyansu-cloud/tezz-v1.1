// Turns AWS's list of settings into the file the programs start with. Says names of wrong ones, never values.
// A new setting of the app gets a line here.
const KNOWN = { KEY_LINKS: 34, KEY_CODES: 34, KEY_LOCKS: 34, META_WHATSAPP_TOKEN: 16, META_WHATSAPP_PHONE_ID: 5, META_API_VERSION: 4,
  INSTAGRAM_APP_ID: 5, INSTAGRAM_APP_SECRET: 16, INSTAGRAM_HELLO: 16, META_APP_ID: 5, META_APP_SECRET: 16, META_FACEBOOK_LOGIN: 5, META_WHATSAPP_LOGIN: 5,
  CODES_A_DAY: 1, WHATSAPP_A_MONTH: 1, WHATSAPP_A_MONTH_FOR_A_SHOP: 1, FREE_DISK_MB: 1 }
const MUST = ['KEY_LINKS', 'KEY_CODES', 'KEY_LOCKS']

export function toFile(list, domain) {
  const given = list.map(p => [p.Name.split('/').at(-1), p.Value]), names = given.map(([n]) => n), wrong = []
  for (const [name, value] of given) {
    if (!Object.hasOwn(KNOWN, name)) wrong.push(`${name}: not known`)
    else if (value.length < KNOWN[name]) wrong.push(`${name}: too short`)
    else if (!/^[\x21-\x7e]+$/.test(value) || value.includes("'")) wrong.push(`${name}: has a space, a quote or a strange letter`)
  }
  for (const name of MUST) if (!names.includes(name)) wrong.push(`${name}: missing`)
  if (wrong.length) throw new Error(wrong.join('\n'))
  return [...given, ['SITE_URL', `https://${domain}`], ['SELLER_URL', `https://seller.${domain}`], ['DESK_URL', `https://desk.${domain}`]].map(([n, v]) => `${n}='${v}'\n`).join('')
}

if (import.meta.main) {
  let text = ''
  for await (const part of process.stdin) text += part
  try { process.stdout.write(toFile(JSON.parse(text).Parameters, process.argv[2])) } catch (err) { console.error(`STOP. ${err.message}`); process.exit(1) }
}
