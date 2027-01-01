// One sentence of the seller: danger first, then yes, no and undo, then one job or several. Nothing changes here: it answers, proposes or asks.
import { inShop, many, one } from '../../core/db.ts'
import { today } from '../../core/time.ts'
import { expected } from '../../core/errors.ts'
import type { Member } from '../../http/route.ts'
import { CARE, inDanger } from '../../rules/danger.ts'
import { may } from '../../rules/rights.ts'
import { careWords, hearsDanger } from '../ai/index.ts'
import { decide, decideAll, JOBS, jobsOf, propose, type Shown } from './act.ts'
import { buyerIn, eventIn, guess, type Known, namesItem, type Never, rule, standsAlone } from './command.ts'
import { type Pick, type Reply } from './find.ts'
import { isWork } from './jobs-orders.ts'
import { questions } from './questions.ts'
import { split } from './split.ts'
import { plainWords } from './tongues.ts'
import { numbers, PERCENT, span } from './values.ts'

/** One thing that was said, with its job, its answer, or a question of ours. `say`: the sentence that a tapped row finishes. */
export type Part = Omit<Reply, 'text' | 'pick' | 'need'> & { say: string; text?: string; job?: string; flow?: string }
export type Answer = { text?: string; parts: Part[] }
/** What the next sentence may mean with "it", with a bare number, or with "yes". */
type About = { tool?: string; say?: string; pick?: Pick; need?: string; jobs?: string[] }

const LIMITS = { read: 0.35, write: 0.45 }, REMEMBER = `interval '30 minutes'`
export const EXAMPLES = ['What is today?', 'Who waits for a reply?', 'Close on Sunday', 'Remind me to buy ribbon tomorrow at 11']
const YES = /^(?:yes|yeah|ok|okay|confirm|do it|go ahead|send|send it|ha+n?|kar do|avunu|cheyandi|sare)(?: (?:please|ji|andi|do it|send it|confirm))*\W*$/i
const NO = /^(?:no|nahi|na|vaddu|cancel|stop|don'?t|leave it|rehne do|mat karo)(?: (?:it|ji|thanks|please|thank you))*\W*$/i, UNDO = /^(?:please )?(?:undo|take (?:it|that) back|wapas karo)\b/i
const IT = /\b(?:it|its|that|this|same|iska|uska|isko|usko|ise|use|daani|daanni|deeni|adi|idi)\b/i
const FEEL: [RegExp, string][] = [
  [/^(?:thanks?|thank you|dhanyavaad|shukriya|thank u|nandri|dhanyavadalu)\b/i, 'You are welcome.'],
  [/^(?:hi|hello|hey|namaste|namaskar(?:am)?|good (?:morning|evening))\b[^?]{0,20}$/i, 'Hello. What shall we do?'],
  [/\bhow are you\b|\bkais[ei] ho\b/i, 'All is well with me, thank you. How is the shop today?'],
  [/\bi(?: am|'m| feel)? (?:so |very |really )?(?:sad|tired|lonely|stressed|low|exhausted)\b|\b(?:thak ga\w+|udaas|pareshan) (?:hoon|hu|ho)\b/i,
    'I am sorry. That sounds hard. The shop can wait a few minutes. Is there somebody you can talk to today?'],
  [/\bi(?: am|'m| feel) (?:so |very |really )?(?:happy|proud|excited)\b|\bkhush (?:hoon|hu)\b/i, 'That is wonderful. Enjoy it.'],
  [/\bjoke\b/i, 'Why did the cake go to the doctor? It was feeling crumby.'],
]
const NEVER: Record<Never, [text: string, to: string, words: string]> = {
  back: ['I never send money back. You do that yourself, on the order.', '/orders', 'Open the orders'],
    cancel: ['I never cancel an order. You do that yourself, on the order, and see first what the buyer gets back.', '/orders', 'Open the orders'],
  close_shop: ['I never close a shop for good. To take a break, use the settings.', '/settings', 'Open the settings'],
    upi: ['I never touch where your money goes. You change that yourself.', '/settings', 'Open the settings'],
  phone: ['I do not give out phone numbers of buyers. You find the number on the order.', '/orders', 'Open the orders'],
    offer_on: ['I never turn on an offer. You read it, and turn it on yourself.', '/offers', 'Open the offers'],
  flow_on: ['I never turn automatic replies on or off. You do that yourself.', '/flows', 'Open the automatic replies'],
    delete: ['I delete nothing in your shop. I can hide an item, or you delete it on its page.', '/items', 'Open the items'],
  cash: ['I never write down money. You do that yourself, on the order.', '/orders', 'Open the orders'],
}
const PAGES: Record<string, [string, string, string]> = { comments: ['Your comments are on their own page.', '/comments', 'Open the comments'],
  quote: ['You name a price for a wish on its page.', '/prices', 'Open the wishes'], answers: ['These are your saved answers.', '/settings/answers', 'Open the answers'] }
const link = ([text, to, words]: readonly [string, string, string]): Reply => ({ text, link: { to, words } })
/** A question never becomes a change: "Is the brownie 350?" is answered. */
const ASKED: Record<string, string> = { set_price: 'items', set_stock: 'stock', hide_item: 'items', show_item: 'items', order_start: 'order_status', order_ready: 'order_status',
  move_order: 'order_status', set_shop: 'capacity', task_done: 'task_list' }

/** "10% offer for Valentine's Day": the offer page opens with it. It is never turned on here. */
function offer(plain: string): Reply {
  const q = new URLSearchParams(), percent = PERCENT.exec(plain), code = /\bcode\s+([A-Z0-9]{4,12})\b/i.exec(plain)?.[1], clean = code ? plain.replace(code, ' ') : plain,
    least = /\b(?:above|over|from|minimum|more than)\s*(?:₹|rs\.?)?\s*(\d[\d,]*)/i.exec(clean)?.[1]?.replace(/,/g, ''),
      value = percent ? Number(percent[1]) : numbers(least ? clean.replace(/\b(?:above|over|from|minimum|more than)\s*(?:₹|rs\.?)?\s*\d[\d,]*/i, ' ') : clean)[0]
  const free = /\bfree (?:courier|delivery|shipping)\b|\b(?:courier|delivery|shipping) free\b/i.test(plain), event = eventIn(plain, today()), until = event ? undefined : span(clean)?.to
  q.set('kind', free ? 'courier' : percent ? 'percent' : value ? 'rupees' : 'percent')
  if (!free && value) q.set('value', String(Math.round(value)))
  for (const [k, v] of Object.entries({ event: event?.name, on: event?.day, until: until && until >= today() ? until : undefined, code: code?.toUpperCase(), least })) if (v) q.set(k, v)
  return { text: 'I filled in the offer. Nothing is turned on: you read it and turn it on there.', link: { to: `/offers/new?${q}`, words: 'Open the offer' } }
}

const wordsOf = (titles: string[]) => titles.flatMap(t => t.match(/[A-Za-z]{3,}/g) ?? [])
/** A new name in the sentence is not "it" any more. */
function forget(last: Pick, plain: string, known: Known): Pick {
  const { item, size, mean: _, work: __, order, chat, ...rest } = last
  return { ...rest, ...(namesItem(plain, known) ? {} : { item, size }), ...(buyerIn(plain, known) ? {} : { order, chat }) }
}
/** One sentence with one job. `tool`: what an answer to our question belongs to. */
async function oneThing(me: Member, say: string, known: Known, pick: Pick, last: Pick | undefined, tool?: string): Promise<{ part: Part; about: About }> {
  const plain = plainWords(say, known.names, wordsOf(known.items)), it = IT.test(plain) && !Object.keys(pick).length ? forget(last ?? {}, plain, known) : {}, slots = { ...it, ...pick }
  let found = tool ? { tool, chance: 1 } : rule(say, known, it) ?? await guess(say, plain)
  const asks = /\?\s*$/.test(plain) || /^\s*(?:is|are|was|were|how|what|which|who|when)\b/i.test(plain)
  if (!tool && found.chance < 1 && asks && ASKED[found.tool]) found = { ...found, tool: ASKED[found.tool]! }
  if (found.tool === 'remind' && buyerIn(plain, known)) found = { ...found, tool: 'reply' }
  if (found.tool === 'customer' && buyerIn(plain, known)) found = { ...found, tool: 'order_status' }
  if (pick.mean) found = { tool: pick.mean === 'stock' ? 'set_stock' : 'set_price', chance: 1 }
  if (found.tool === 'move_order' && isWork(plain) || pick.work) found = { ...found, tool: 'move_work' }
  const sure = found.chance >= (Object.hasOwn(JOBS, found.tool) ? found.tool.startsWith('set_') && numbers(plain).length === 1 ? LIMITS.read : LIMITS.write : LIMITS.read),
    no = (found as { never?: Never }).never
  const answer = async (): Promise<Reply | { job: string; pick?: Pick }> => {
    if (found.tool === 'never' && sure) return no ? link(NEVER[no])
      : { text: 'I do not do this one. Money back, cancelling, deleting, bank details and phone numbers stay in your own hands.', link: { to: '/orders', words: 'Open the orders' } }
    if (!sure) return unsure(say)
    if (found.tool === 'offer' && buyerIn(plain, known)) return { text: 'An offer is for everybody. Another price for one buyer is asked on the order.',
      link: { to: '/orders', words: 'Open the orders' } }
    if (found.tool === 'offer') return may(me.role, 'edit_shop') ? offer(plain) : { text: 'Only the owner of the shop can make an offer.' }
    if (Object.hasOwn(questions, found.tool)) { const q = questions[found.tool]!; return may(me.role, q.right) ? q.answer({ me, plain, raw: say, pick: slots })
      : { text: 'Only the owner of the shop can see this.' } }
    if (Object.hasOwn(JOBS, found.tool)) return propose(found.tool, { me, plain, raw: say, pick: slots })
    return PAGES[found.tool] ? link(PAGES[found.tool]!) : found.tool === 'help'
      ? { text: 'You can say it in your own words. Nothing changes before you tap.', choices: EXAMPLES.map(e => ({ label: e, say: e })) } : unsure(say)
  }
  if (found.tool === 'flow') return { part: { say, text: 'I can write this automatic reply down for you. You read it and turn it on there.', link: { to: '/flows/new', words: 'Write it down' },
    flow: say }, about: {} }
  const r = await answer(), picked = { ...slots, ...r.pick }, about: About = { tool: found.tool, say, pick: picked }
  if ('job' in r) return { part: { say, job: r.job }, about: { ...about, jobs: [r.job] } }
  const { need, pick: _, choices, ...rest } = r
  return { part: { say, ...rest, choices: choices?.map(c => c.pick ? { ...c, pick: { ...r.pick, ...c.pick } } : c) }, about: { ...about, need } }
}
/** When the words are not clear, somebody who is not well must still be heard. */
async function unsure(say: string): Promise<Reply> {
  if (say.length > 12 && (await hearsDanger(say)).hurt) return { text: careWords() }
  return { text: 'I am not sure what you want, so I did nothing. You can ask like this:', choices: EXAMPLES.map(e => ({ label: e, say: e })) }
}

export type Talk = { id: number; asked: string; answer: Answer; jobs: Shown[] }
export async function ask(me: Member, text: string, pick: Pick, spoken: boolean): Promise<Talk> {
  const { known, last } = await inShop(me.storeId, async db => ({
    // shortcut: the newest 3,000 buyers. An older one is still found by the whole name, when it is typed in English letters.
    known: (await one<Known>(db, `select array(select split_part(btrim(name), ' ', 1) from customers where store_id = current_shop() group by 1 order by max(created_at) desc limit 3000) names,
      array(select title from offerings where store_id = current_shop() and gone_at is null) items, array(select title from tasks where store_id = current_shop() and done_at is null order by created_at limit 200) tasks`))!,
    last: (await one<{ about: About | null }>(db, `select about from helper_talk where store_id = current_shop() and user_id = $1 and at > now() - ${REMEMBER} order by id desc limit 1`, [me.userId]))?.about ?? undefined,
  }), true)
  const { answer, about } = await think(me, text, pick, spoken, known, last), ids = answer.parts.flatMap(p => p.job ?? [])
  const id = await inShop(me.storeId, db => one<{ id: number }>(db, 'insert into helper_talk (store_id, user_id, asked, answer, about) values (current_shop(), $1, $2, $3, $4) returning id',
    [me.userId, text, JSON.stringify(answer), about ? JSON.stringify(about) : null]))
  return { id: id!.id, asked: text, answer, jobs: await jobsOf(me, ids) }
}
async function think(me: Member, text: string, pick: Pick, spoken: boolean, known: Known, last?: About): Promise<{ answer: Answer; about?: About }> {
  const only = (words: string, about = last) => ({ answer: { text: words, parts: [] }, about }), hurt = inDanger(text), plain = plainWords(text, known.names, wordsOf(known.items)).trim(),
    tapped = Object.keys(pick).length > 0
  if (hurt) return only(CARE[hurt])
  if (!tapped && (YES.test(plain) || UNDO.test(plain) || NO.test(plain))) {
    // A noisy shop can sound like a yes. So a voice may stop something, and only a tap does it.
    if (spoken && !NO.test(plain)) return only('Please tap the button for this one. I never change or send anything on a spoken word.')
    const jobs = last?.jobs?.length ? await jobsOf(me, last.jobs) : [], tap = NO.test(plain) ? 'no' : YES.test(plain) ? 'yes' : 'undo'
    if (tap === 'undo') {
      const j = jobs.find(x => x.canUndo)
      if (!j) return only('I found nothing that I could take back. Please look at the list of what was done.')
      const no = await decide(me, j.id, 'undo').then(() => undefined, err => { const e = expected(err); if (!e) throw err; return e.words })
      if (no) return only(no)
      return { answer: { text: 'Taken back.', parts: [{ say: text, job: j.id }] }, about: last }
    }
    const open = jobs.filter(j => j.state === 'waiting' && (tap === 'no' || jobs.length === 1 || !j.look)).map(j => j.id)
    if (!open.length) return only(tap === 'no' ? 'All right. Nothing was changed.' : 'Nothing waits for a yes.', undefined)
    await decideAll(me, open, tap)
    return { answer: { text: tap === 'no' ? 'All right. Nothing was changed.' : undefined, parts: tap === 'no' ? [] : open.map(job => ({ say: text, job })) }, about: last }
  }
  // An answer to our own question finishes the sentence before. A new clear sentence, or a question, drops it.
  if (!tapped && last?.need !== undefined && last.tool && last.say) {
    const words = last.need === ': ', fresh = standsAlone(text, known, 'words') || (!words && rule(text, known)), short = text.split(/\s+/).length <= 6,
      g = fresh || words || !short || numbers(plain).length ? undefined : await guess(text, plain)
    if (!fresh && (words || (short && !/\?\s*$/.test(plain) && (!g || g.tool === last.tool || (g.chance < 0.75 && (span(plain) || text.split(/\s+/).length <= 3)))))) {
      const r = await oneThing(me, `${last.say}${last.need}${text}`.slice(0, 1000), known, last.pick ?? {}, undefined, last.tool)
      return { answer: { parts: [r.part] }, about: r.about }
    }
  }
  const pieces = tapped ? [text] : split(text, known)
  if (pieces.length === 1 && !tapped && !rule(text, known)) { const feel = FEEL.find(([r]) => r.test(plain)); if (feel) return only(feel[1]) }
  const parts: Part[] = []
  let about: About = { pick: last?.pick }
  // One after the other, so "and hide it" knows what was said before.
  for (const piece of pieces) { const r = await oneThing(me, piece, known, pick, about.pick); parts.push(r.part); about = { ...r.about, jobs: [...about.jobs ?? [], ...r.about.jobs ?? []] } }
  return { answer: { parts }, about: pieces.length > 1 ? { ...about, need: undefined } : about }
}
export const talkOf = async (me: Member, before: number | null): Promise<Talk[]> => {
  const rows = await inShop(me.storeId, db => many<Omit<Talk, 'jobs'>>(db, `select id, asked, answer from helper_talk where store_id = current_shop() and user_id = $1 and ($2::bigint is null or id < $2) order by id desc limit 20`, [me.userId, before]), true)
  const jobs = await jobsOf(me, rows.flatMap(r => r.answer.parts.flatMap(p => p.job ?? [])))
  return rows.reverse().map(r => ({ ...r, jobs: jobs.filter(j => r.answer.parts.some(p => p.job === j.id)) }))
}
