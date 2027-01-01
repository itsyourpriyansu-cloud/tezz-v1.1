// Words from people never become code. Everything in a page is escaped, unless this function made it.
class Html { constructor(text) { this.text = text } toString() { return this.text } }
const escape = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const one = v => v instanceof Html ? v.text : Array.isArray(v) ? v.map(one).join('') : v === null || v === undefined || v === false || v === true ? '' : escape(v)
/** html`<b>${name}</b>` */
export const html = (parts, ...values) => new Html(parts.reduce((all, part, i) => all + one(values[i - 1]) + part))

const keyOf = n => n.id || n.dataset?.key
const alike = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b)
/** Changes only what is different, so typed words, the cursor and the scroll stay where they are. */
function change(old, next) {
  if (old.nodeType !== 1) { if (old.data !== next.data) old.data = next.data; return }
  for (const { name } of [...old.attributes]) if (!next.hasAttribute(name) && !(name === 'open' || name === 'aria-busy')) old.removeAttribute(name)
  for (const { name, value } of next.attributes) if (old.getAttribute(name) !== value) {
    old.setAttribute(name, value)
    if (name === 'value' && old !== document.activeElement) old.value = value
    if (name === 'checked') old.checked = true
  }
  if (old.nodeName === 'INPUT' && !next.hasAttribute('checked') && 'redraw' in old.dataset) old.checked = false
  if (old.nodeName !== 'TEXTAREA') children(old, next)
}
function children(old, next) {
  let at = old.firstChild
  for (const n of [...next.childNodes]) {
    let same = at
    if (keyOf(n)) for (let x = at; x; x = x.nextSibling) if (alike(x, n)) { same = x; break }
    if (same && alike(same, n)) {
      if (same === at) at = at.nextSibling
      else old.insertBefore(same, at)
      change(same, n)
    } else old.insertBefore(n, at)
  }
  while (at) { const gone = at; at = at.nextSibling; gone.remove() }
}
/** Shows `content` in `el`. */
export function show(el, content) {
  const t = document.createElement('template')
  t.innerHTML = one(content)
  children(el, t.content)
}

/** The folder of this release, so a picture is always the one that belongs to this code. */
export const FILES = new URL('..', import.meta.url).pathname
export const icon = name => html`<svg aria-hidden="true"><use href="${FILES}art/icons.svg#${name}"/></svg>`
export const pic = name => html`<img class="pic" src="${FILES}art/pics/${name}.webp" alt="" width="88" height="88">`
