// Runs the small open models on this computer (Apache 2.0). Nothing outside can reach them. The first two are from AltSlate and run with llama.cpp.
//   indic-embed-small      what a message means
//   indic-chat-lid-small   which language it is in
//   Whisper-Hindi2Hinglish-Swift (Oriserve)   what a seller said, with whisper.cpp. Without it the microphone says: please type.
// Without them everything goes on: the plain danger words still ring, and replies are made from the words alone, a little less often.
import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { PORTS } from '../src/connections/small-models.ts'
import { SPEECH_PORT } from '../src/connections/speech.ts'
import { settings } from '../src/core/settings.ts'

/** Leaves out a model whose files are not on this computer. */
export function startSmallModels(): ChildProcess[] {
  const reader = (file: string, port: number) => [settings.llamaServer, file, port,
    ['--embedding', '--pooling', 'mean', '-c', '4096', '-b', '1024', '-ub', '1024', '-np', '4', '--prio', '-1', '--offline']] as const
  const all = [reader(settings.meaningFile, PORTS.meaning), reader(settings.languageFile, PORTS.language), [settings.whisperServer, settings.speechFile, SPEECH_PORT, ['-l', 'en']] as const]
  return all.filter(([program, file]) => existsSync(program) && existsSync(file)).map(([program, file, port, more]) => spawn(program, ['-m', file,
    '--host', '127.0.0.1', '--port', String(port), '-t', String(Math.min(4, availableParallelism())), ...more], { stdio: 'ignore' }).on('error', () => {}))
}

if (import.meta.main) {
  const models = startSmallModels(), stop = () => models.forEach(m => m.kill())
  if (models.length < 2) { stop(); throw new Error('The files of the small models are not here') }
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, stop)
  // One that ends takes the others with it, and the server starts them all again.
  for (const m of models) m.on('exit', code => { stop(); process.exitCode = code ?? 1 })
}
