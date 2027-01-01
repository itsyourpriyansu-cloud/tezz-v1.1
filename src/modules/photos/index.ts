// Photos on our own disk, and who may open which.
import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, stat, statfs, writeFile } from 'node:fs/promises'
import { type Db, inShop, one, pool } from '../../core/db.ts'
import { AppError } from '../../core/errors.ts'
import { oneOf, uuid } from '../../core/input.ts'
import { limit } from '../../core/limits.ts'
import { kindOf, problem } from '../../core/log.ts'
import { settings } from '../../core/settings.ts'
import { type Answer, aFile, anyone, type Call, type Member, member, type Route, type Side, withPhoto } from '../../http/route.ts'
import { clean } from './clean.ts'

export type Purpose = 'item' | 'logo' | 'order' | 'chat'
/** The page makes every photo small first. What everybody sees has to be small, or the shop page is slow on a cheap phone. */
const MOST_BYTES = { item: 1_000_000, logo: 1_000_000, order: 8_000_000, chat: 8_000_000 } as const satisfies Record<Purpose, number>
const MOST_SMALL = 150_000
const fileOf = (id: string) => `${settings.photoFolder}/${id}`, smallOf = (id: string) => `${fileOf(id)}-small`
/** A full disk or a closed folder is no fault of the photo. The person reads that we know, and we do. */
async function onDisk<T>(work: () => Promise<T>): Promise<T> {
  try { return await work() } catch (err) { problem('photo_not_saved', kindOf(err)); throw new AppError('DISK_FULL') }
}
const write = (to: string, body: Buffer) => onDisk(async () => {
  await writeFile(`${to}.new`, body)
  await rename(`${to}.new`, to)                              // never half a photo under its real name
})

/** Saved for 30 days, until something uses it. So photos of strangers and photos nobody used go by themselves. */
export async function savePhoto(storeId: string, purpose: Purpose, raw: Buffer): Promise<{ id: string }> {
  const { type, body } = clean(raw), id = randomUUID()
  if (body.length > MOST_BYTES[purpose]) throw new AppError('TOO_BIG')
  const disk = await onDisk(async () => { await mkdir(settings.photoFolder, { recursive: true }); return statfs(settings.photoFolder) })
  // The database lives on the same disk. Full of photos, it could not save an order.
  if (disk.bavail * disk.bsize < settings.freeDiskBytes) { problem('disk_nearly_full'); throw new AppError('DISK_FULL') }
  const isPrivate = purpose === 'order' || purpose === 'chat'
  // The line first: a file that was cut off in the middle is then found and deleted by the clean-up.
  await inShop(storeId,
  db => db.query(`insert into media (id, store_id, purpose, content_type, bytes, is_private, delete_after) values ($1, $2, $3, $4, $5, $6, now() + interval '30 days')`, [id, storeId, purpose, type, body.length, isPrivate]))
  await write(fileOf(id), body)
  return { id }
}

/** The same photo for a card, made small by the page. Only until something uses it, so nobody puts another picture under an old one. */
async function saveSmall(c: Call & { me: Member }): Promise<void> {
  const id = uuid(c.params.id, 'id')
  if (!await inShop(c.me.storeId, db => one(db, `select from media where id = $1 and purpose = 'item' and delete_after is not null`, [id]), true)) throw new AppError('PHOTO_NOT_FOUND')
  const { type, body } = clean(c.raw)
  if (type !== 'image/jpeg' || body.length > MOST_SMALL) throw new AppError('TOO_BIG')
  await write(smallOf(id), body)
}

/** Marks photos as used. Refuses photos of another shop, and photos made for something else. */
export async function usePhotos(db: Db, ids: string[], purpose: Purpose): Promise<void> {
  const wanted = new Set(ids)
  if (!wanted.size) return
  if ((await db.query('update media set delete_after = null where id = any($1) and purpose = $2', [[...wanted], purpose])).rowCount !== wanted.size) throw new AppError('PHOTO_NOT_FOUND')
}

async function read(id: string, type: string, keep: string, small: boolean): Promise<Answer> {
  const card = small && await stat(smallOf(id)).catch(() => null)      // none: the large one does it too
  if (card) return aFile(smallOf(id), card.size, 'image/jpeg', keep)
  const { size } = await stat(fileOf(id)).catch(err => { problem('photo_file_missing', kindOf(err)); throw new AppError('NOT_FOUND') })
  return aFile(fileOf(id), size, type, keep)
}
/** For the caller who has already made sure that this person may see it. */
export async function openPrivate(storeId: string, id: string, small = false): Promise<Answer> {
  const m = await inShop(storeId, db => one<{ content_type: string }>(db, 'select content_type from media where id = $1', [id]), true)
  if (!m) throw new AppError('NOT_FOUND')
  return read(id, m.content_type, 'private, max-age=3600', small)
}
async function openPublic(id: string, small: boolean): Promise<Answer> {
  const m = await one<{ content_type: string }>(pool, 'select content_type from public_photo($1)', [id])
  if (!m) throw new AppError('NOT_FOUND')
  return read(id, m.content_type, 'public, max-age=31536000, immutable', small)
}

/** For the clock: old lines and their files. */
export async function deleteOldPhotos(ids: string[]): Promise<void> {
  for (const id of ids) for (const file of [fileOf(id), smallOf(id)]) await rm(file, { force: true })
}

export const routes: Route[] = [
  ...(['buyer', 'seller', 'desk'] as const satisfies Side[]).map(side => anyone(side, 'GET', '/api/photos/:id', c => openPublic(uuid(c.params.id, 'id'), c.query.has('small')))),
  withPhoto(member('see_shop', 'POST', '/photos', c => savePhoto(c.me.storeId, oneOf(c.query.get('for'), 'for', ['item', 'logo', 'order', 'chat']), c.raw)),
    async c => { await limit(`photo:${c.params.shop}`, 200, 60) }),
  member('see_shop', 'GET', '/photos/:id', c => openPrivate(c.me.storeId, uuid(c.params.id, 'id'), c.query.has('small'))),
  withPhoto(member('see_shop', 'PUT', '/photos/:id/small', saveSmall), async c => { await limit(`photo:${c.params.shop}`, 200, 60) }),
]
