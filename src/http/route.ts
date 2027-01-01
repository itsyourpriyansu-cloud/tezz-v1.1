// An address of the app. Each one is made with one of the five words below, so none can forget to say who may use it.
import type { IncomingHttpHeaders } from 'node:http'
import type { Body } from '../core/input.ts'
import type { Right, Role } from '../rules/rights.ts'

export type Side = 'buyer' | 'seller' | 'desk'
export type Person = { id: string; phone: string; name: string | null }
/** Somebody at work in one shop. */
export type Member = { storeId: string; handle: string; userId: string; role: Role }

export type Call = {
  params: Record<string, string>
  query: URLSearchParams
  body: Body
  /** The exact bytes, for photos and for messages that are signed. */
  raw: Buffer
  headers: IncomingHttpHeaders
  ip: string
  side: Side
}
/** What is known before the body is read. */
export type Ask = Omit<Call, 'body' | 'raw'>
/** What an address gives back: data for the screen, or a file on our disk, or a new sign-in. */
export type Answer = { bytes: Buffer; type: string; name: string } | { file: string; size: number; type: string; keep?: string } | { signIn: string | null; data: unknown }
export const signedIn = (token: string | null, data: unknown): Answer => ({ signIn: token, data })
export const aFile = (file: string, size: number, type: string, keep?: string): Answer => ({ file, size, type, keep })

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'
export type Who =
  | { kind: 'anyone' } | { kind: 'maybe_person' } | { kind: 'person' } | { kind: 'member'; right: Right } | { kind: 'desk'; level: 'look' | 'act' | 'code' }
export type Route = { side: Side; method: Method; path: string; who: Who; photo?: { first?: (c: Ask) => Promise<unknown>; sound?: true }; run: (call: any) => unknown }

/** A private link, a shop page, or signing in. The handler itself checks the link. */
export const anyone = (side: Side, method: Method, path: string, run: (c: Call) => unknown): Route => ({ side, method, path, who: { kind: 'anyone' }, run })
/** The same, and the handler is told who is signed in, if anybody is. */
export const maybePerson = (side: Side, method: Method, path: string, run: (c: Call & { person?: Person }) => unknown): Route => ({ side, method, path, who: { kind: 'maybe_person' }, run })
export const person = (side: Side, method: Method, path: string, run: (c: Call & { person: Person }) => unknown): Route => ({ side, method, path, who: { kind: 'person' }, run })
/** People of one shop. The path has to start with /api/shops/:shop. */
export const member = (right: Right, method: Method, path: string, run: (c: Call & { me: Member }) => unknown): Route => ({ side: 'seller', method, path: `/api/shops/:shop${path}`, who: { kind: 'member', right }, run })
/** `code`: only for entering the second code. */
export const desk = (level: 'look' | 'act' | 'code', method: Method, path: string, run: (c: Call & { person: Person; token: string }) => unknown): Route =>
  ({ side: 'desk', method, path, who: { kind: 'desk', level }, run })
/** Takes a photo in place of JSON. `first` runs before the photo is read, so a wrong link cannot make us take in a large file. */
export const withPhoto = (route: Route, first?: (c: Ask) => Promise<unknown>): Route => ({ ...route, photo: { first } })
/** Takes a recording in the same way: a WAV of at most 30 seconds. */
export const withSound = (route: Route): Route => ({ ...route, photo: { sound: true } })

/** What WhatsApp and Instagram show when somebody shares the page, and the first data, so the page does not have to ask for it. */
export type Head = { title: string; about?: string; picture?: string; address?: string; hidden?: boolean; first?: unknown; /** On a seller's own domain: the name of the shop. */ own?: string }
