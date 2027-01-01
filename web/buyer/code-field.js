// Six boxes for the code from WhatsApp. It is one field, so pasting and the phone's own "fill in the code" work.
import { html } from '../shared/html.js'

const MOST = 6
/** Every digit that stands there hides the dot of its box. */
export function showDigits() {
  const typed = document.querySelector('.code-field input')?.value.length ?? 0
  document.querySelectorAll('.code-field i').forEach((box, i) => box.classList.toggle('on', i < typed))
}
addEventListener('input', e => { if (e.target.id === 'code') showDigits() })
export const codeField = (words, hint) => html`<label class="field code-field"><span>${words}</span><span class="boxes">${Array.from({ length: MOST }, () => html`<i aria-hidden="true"></i>`)}
  <input name="code" id="code" maxlength="${MOST}" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*"></span>${hint && html`<small>${hint}</small>`}<span class="why" role="alert"></span></label>`
