// The head of the four pages that open a shop.
import { html } from '../shared/html.js'
import { titled, way } from '../buyer/rows.js'

/** `back`: an address, or { tap } for a button. */
export const stepHead = (n, title, back) => html`<b class="brand">TheZeroApp</b>${way(`Step ${n} of 4`, back, { from: `Step ${n} of 4`, kind: 'stays', tap: back.tap })}${titled(title)}`
