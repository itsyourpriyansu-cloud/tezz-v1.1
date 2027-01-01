// Runs beside the web server: everything that has to happen without anybody looking at a page.
import { healthPool, pool, requireWall } from '../src/core/db.ts'
import { info, kindOf, problem } from '../src/core/log.ts'
import { settings } from '../src/core/settings.ts'
import { listenToNext } from '../src/modules/ai/index.ts'
import { doNextLater, readNext, sendNext } from '../src/modules/flows/index.ts'
import { renewKeys } from '../src/modules/instagram/index.ts'
import { askBank, sendNextRefund } from '../src/modules/money/index.ts'
import { sendNextAlert } from '../src/modules/news/index.ts'
import { runTimers } from '../src/modules/orders/index.ts'
import { deleteOldPhotos } from '../src/modules/photos/index.ts'
import { lookAtNextDomain } from '../src/modules/shops/index.ts'

await requireWall()

/** Repeats one kind of work. The next round begins only when the last one is over, and a fault ends the round, not the worker. */
const loops: { stop: () => Promise<void> }[] = []
function every(ms: number, name: string, work: () => Promise<void>) {
  let running: Promise<void> | undefined, timer: NodeJS.Timeout, stopped = false
  const round = () => {
    running = work().catch(err => problem(`${name}_failed`, kindOf(err))).then(() => { running = undefined; if (!stopped) timer = setTimeout(round, ms) })
  }
  timer = setTimeout(round, 0)
  loops.push({ stop: async () => { stopped = true; clearTimeout(timer); await running } })
}

every(settings.timerMs, 'timers', async () => {
  await pool.query(`insert into beats values ('worker', now()) on conflict (part) do update set at = excluded.at`)
  await runTimers()
})
every(15_000, 'ask_bank', askBank)                           // alone, so a slow bank stops nothing else
every(2_000, 'alerts', async () => { while (await sendNextAlert()); })
every(2_000, 'listen', async () => { while (await listenToNext()); })
every(1_000, 'instagram_read', async () => { while (await readNext()); })
every(1_000, 'instagram_send', async () => { while (await sendNext()); })
every(5_000, 'later', async () => { while (await doNextLater()); })
every(3_600_000, 'instagram_keys', renewKeys)
every(10_000, 'domains', async () => { while (await lookAtNextDomain()); })
every(5_000, 'refunds', async () => { while (await sendNextRefund()); })
every(3_600_000, 'clean_up', async () => {
  const gone = (await pool.query<{ id: string }>('select delete_old() id')).rows.map(r => r.id)
  await deleteOldPhotos(gone)
  if (gone.length) info('photos_deleted', { count: gone.length })
})

info('worker_started')
process.on('uncaughtException', err => { problem('crashed', kindOf(err)); setTimeout(() => process.exit(1), 500) })
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, async () => {
  await Promise.all(loops.map(l => l.stop()))
  await Promise.all([pool.end(), healthPool.end()])
  info('worker_stopped')
  process.exit(0)
})
