// What waits for an hour: one reminder, and "I answer soon". When the hour comes, it goes only if it still makes sense.
import { type Db, did, inShop, one, pool } from '../../core/db.ts'
import { nothingOpen } from '../ai/index.ts'
import { accountOf, queue } from '../instagram/index.ts'
import { mayRobot, onNow, personIsHere, recipes } from './store.ts'

type Job = { id: string; store_id: string; tries: number; about: { chat: string; message: string; remind?: string; away?: true } }
/** False when there is none. */
export async function doNextLater(): Promise<boolean> {
  const job = await one<Job>(pool, `select * from take_job('auto')`)
  if (!job) return false
  // Their question still waits for the seller. "Do you still want it?" would be rude.
  const open = Boolean(job.about.remind) && !await nothingOpen(job.store_id, job.about.chat)
  await inShop(job.store_id, async db => {
    const outcome = open ? 'QUESTION_OPEN' : await due(db, job.about)
    await db.query('update jobs set done_at = now(), outcome = $2 where id = $1', [job.id, outcome])
  })
  return true
}

async function due(db: Db, { chat, message, remind }: Job['about']): Promise<string> {
  const t = await one<{ account_id: string; last: string; waits: boolean; person: string }>(db, `select t.account_id, (select id from messages where chat_id = t.id and who = 'buyer' order by seq desc limit 1) last,
    not exists (select from messages x where x.chat_id = t.id and x.who = 'shop' and x.seq > (select seq from messages where id = $2)) waits, c.there_id person from chats t join customers c on c.id = t.customer_id where t.id = $1`, [chat, message]), account = t && await accountOf(db, t.account_id)
  if (!account?.on || !t) return 'GONE'
  if (t.last !== message) return 'THEY_WROTE_AGAIN'
  if (await personIsHere(db, chat) || !await mayRobot(db, t.person)) return 'QUIET'
  if (!remind) {
    const words = (await recipes(db)).away
    if (!words || !t.waits || await did(db, `select from outbox where chat_id = $1 and auto = 'away' and created_at > now() - interval '12 hours'`, [chat])) return 'NOT_NEEDED'
    await queue(db, 'talk', { account: account.id, chat, auto: 'away', body: words, once: `away:${message}` })
    return 'SENT_ON'
  }
  const run = await one<{ flow_id: string }>(db, 'select flow_id from flow_runs where id = $1', [remind]), on = run && await onNow(db, run.flow_id), way = on?.flow.ways.find(w => w.when === 'quiet')
  if (!way || on!.over) return 'STOPPED'
  if (await did(db, `select from orders where run_id = $1 and state not in ('expired', 'cancelled')`, [remind])) return 'ORDERED'
  await queue(db, 'talk', { account: account.id, chat, run: remind, auto: 'reminder', body: way.text, once: `remind:${remind}` })
  return 'SENT_ON'
}
