import type { ClientBase } from 'pg'
/** Runs the files that have not run yet and gives back their names. With `look` it runs nothing. */
export function changeDatabase(db: ClientBase, folder: string, look: boolean): Promise<string[]>
