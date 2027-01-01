// A Facebook Page that exists only in the tests. It answers like the Instagram one, and its news has Facebook's own shape.
import { PretendInstagram } from './instagram.ts'

export class PretendFacebook extends PretendInstagram {
  override account = '100000000000001'
  override title = 'Crumb Studio'
  override object = 'page' as const
  /** The key of a Page has no end. */
  override async connect(code: string) { const a = await super.connect(code); return { ...a, keyEndsAt: undefined as unknown as Date } }
  #feed(value: object) { return this.signed({ changes: [{ field: 'feed', value: { item: 'comment', ...value } }] }) }
  override comment(id: string, post: string, from: string, text: string) {
    this.commenters.set(id, from)
    return this.#feed({ verb: 'add', comment_id: id, post_id: post, message: text, from: { id: from, name: `User ${from}` } })
  }
  commentEdited(id: string, post: string, from: string, text: string) { return this.#feed({ verb: 'edited', comment_id: id, post_id: post, message: text, from: { id: from, name: `User ${from}` } }) }
  commentGone(id: string, post: string) { return this.#feed({ verb: 'remove', comment_id: id, post_id: post }) }
  edited(id: string, from: string, text: string) { return this.signed({ messaging: [{ sender: { id: from }, recipient: { id: this.account }, message_edit: { mid: id, text, num_edit: 1 } }] }) }
}
