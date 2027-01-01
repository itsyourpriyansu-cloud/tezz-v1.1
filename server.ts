// Starts the web server.
import { healthPool, pool } from './src/core/db.ts'
import { info, kindOf, problem } from './src/core/log.ts'
import { startServer } from './src/http/server.ts'

const running = await startServer()
info('server_started', { port: running.port })
// One fault that nobody caught is written down. The program ends and is started again, because nobody knows what state it is in.
process.on('uncaughtException', err => { problem('crashed', kindOf(err)); setTimeout(() => process.exit(1), 500) })
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, async () => {
  await running.stop()
  await Promise.all([pool.end(), healthPool.end()])
  info('server_stopped')
  process.exit(0)
})
