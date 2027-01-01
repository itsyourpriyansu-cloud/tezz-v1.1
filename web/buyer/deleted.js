// The address that Meta shows to somebody who asked there for deletion: what was deleted, and when.
import { html } from '../shared/html.js'
import { get } from '../shared/net.js'
import { day } from '../shared/words.js'
import { titled, told, way } from './parts.js'

export default {
  title: 'Deleted',
  load: c => get(`/api/meta/deleted/${encodeURIComponent(c.params.code)}`),
  view: c => html`<div class="page narrow">${way('TheZeroApp', '/')}${titled('Your data is deleted')}${told('money', 'check-circle-fill', `Done on ${day(c.data.day, { near: false })}`, 'Your messages and comments from Meta, and your name there, are gone from our side.')}
    <section class="card"><h2>What may still be here</h2><p>If you ordered something, the order stays as long as the law asks for the bill. You can delete your other data yourself on <a href="/delete-data">this page</a>.</p></section></div>`,
}
