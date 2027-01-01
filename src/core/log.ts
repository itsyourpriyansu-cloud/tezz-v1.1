// What happened, as one line of JSON. Never pass names, phones, links or words of a message here.

type Level = 'info' | 'problem'
type Details = Record<string, string | number | boolean | null | undefined>

let keep: ((event: string, details: Details) => void) | undefined
/** The database module sets this, so that problems are also kept for the desk. */
export const keepProblems = (how: typeof keep) => { keep = how }

function write(level: Level, event: string, details: Details) {
  console.log(JSON.stringify({ at: new Date().toISOString(), level, event, ...details }))
}

/** Something normal. */
export const info = (event: string, details: Details = {}) => write('info', event, details)

/** Something you should see on your desk. The level says so, not the name of the event. */
export function problem(event: string, details: Details = {}) {
  write('problem', event, details)
  keep?.(event, details)
}

/** What may be told about an error: its kind and its number, never its text, because that can hold a person's data. */
export function kindOf(err: unknown): Details {
  const e = (err ?? {}) as { code?: unknown; name?: unknown; stack?: unknown }
  const place = /(?:src|worker)[\\/][\w./\\-]+:\d+/.exec(String(e.stack ?? ''))?.[0]
  return { code: e.code === undefined ? undefined : String(e.code), name: String(e.name ?? typeof err), place }
}
