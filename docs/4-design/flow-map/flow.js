// What a flow is, what it may never do, and how one sentence becomes a flow. No screen in here, so it is easy to test: node check.mjs
// A flow is a tree by its shape: steps in a list, and only the last one may split. So there are no loops and no loose ends.
export const LIMITS = { steps: 12, ways: 4, words: 20, word: 40, text: 900, bytes: 1000, lines: 5, hours: 20 }
export const BLANKS = ['name', 'item', 'price', 'link']
const TEXT = 'Hi {name}! {item} is {price}. Choose your day here: {link}\nThis is an automatic message. I read your answer myself.'
const NUDGE = 'Hi {name}, do you still want {item}? You can choose your day here: {link}'
const LINES = ['I sent you the details in a message.', 'Please look in your messages.', 'The price and the link are in your messages.']

let made = 0
const id = kind => `${kind}-${++made}`
const copy = x => structuredClone(x)
const mimi = () => ({ id: id('mimi'), kind: 'mimi' })
export const newFlow = () => ({ name: '', item: null, start: { where: ['instagram', 'facebook'], posts: null, post: null, match: 'meaning', words: [], until: null },
  steps: [{ id: id('message'), kind: 'message', text: TEXT }, { id: id('public'), kind: 'public', lines: [...LINES] }, mimi()] })

/** Every step, also those inside the ways. */
export const all = steps => steps.flatMap(s => [s, ...(s.ways ?? []).flatMap(w => all(w.steps))])
export const find = (flow, key) => all(flow.steps).find(s => s.id === key) ?? all(flow.steps).flatMap(s => s.ways ?? []).find(w => w.id === key)

// ───────── what a flow may never do ─────────
const FOLLOW = /\b(?:follow|like|share|tag|subscribe)\b[^.!?\n]{0,40}\b(?:to get|first|then|for the|before|and (?:i|we)(?:'ll| will)?|unlock)|\b(?:first|after you|once you|must|if you)\b[^.!?\n]{0,20}\b(?:follow|like|share|tag|subscribe)\b/i
const OUTSIDE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|in|net|store|me|link|io)\b/i
const PROMISE = /\b(?:allerg\w*|nut[- ]?free|nuts?|gluten|safe (?:for|to)|guarantee\w*|100 ?% safe)\b/i
const PRICE = /(?:₹|\brs\.?|\binr)\s*\d/i
const size = text => new TextEncoder().encode(text).length
/** What is wrong, in words for the seller. `stop` means: cannot be turned on. */
export function check(flow, others = [], today = '') {
  const out = [], no = (step, say) => out.push({ step, say, stop: true }), note = (step, say) => out.push({ step, say, stop: false }), s = flow.start
  if (!s.posts || (s.posts === 'chosen' && !s.post)) no('start', 'Choose the post.')
  if (!s.where.length) no('start', 'Choose Instagram or Facebook.')
  if (s.match === 'words' && !s.words.length) no('start', 'Write at least one word.')
  if (s.words.length > LIMITS.words || s.words.some(w => w.length > LIMITS.word)) no('start', `At most ${LIMITS.words} words, ${LIMITS.word} letters each.`)
  if (s.until && today && s.until < today) no('start', 'The last day is already over.')
  const same = others.find(o => o.start.where.some(w => s.where.includes(w)) && o.start.posts === s.posts && o.start.post === s.post && s.posts)
  if (same) no('start', `"${same.name}" already answers ${s.posts === 'all' ? 'all posts' : 'this post'}. One post has one flow.`)
  const steps = all(flow.steps)
  if (steps.length > LIMITS.steps) no('start', `At most ${LIMITS.steps} steps.`)
  // Meta allows one private message for one comment. Everything else waits until the buyer writes.
  const first = flow.steps.filter(x => x.kind === 'message')
  if (!first.length) no('start', 'The first private message is missing.')
  for (const m of first.slice(1)) no(m.id, 'Only one private message may go out before the buyer answers. That is a rule of Instagram and Facebook.')
  for (const x of steps) {
    const at = (flow.steps.flatMap(y => y.ways ?? []).find(w => w.steps.includes(x)) ?? x).id
    for (const text of x.kind === 'public' ? x.lines : x.text !== undefined ? [x.text] : []) {
      if (!text.trim()) no(at, 'The words are missing.')
      if (text.length > LIMITS.text || size(text) > LIMITS.bytes) no(at, 'This is too long for Instagram.')
      if (FOLLOW.test(text)) no(at, '"Follow, like or share first" is forbidden by Instagram and Facebook. It can cost you the account.')
      if (OUTSIDE.test(text)) no(at, 'Only links to your own page. Use {link}.')
      if (PROMISE.test(text)) no(at, 'Allergies and "it is safe" are never answered by themselves. You answer these.')
      const odd = [...text.matchAll(/\{(\w*)\}/g)].map(m => m[1]).find(b => !BLANKS.includes(b))
      if (odd !== undefined) no(at, `I do not know {${odd}}.`)
      if (/\{(?:item|price|link)\}/.test(text) && !flow.item) no(at, 'Choose the item, or the price cannot be filled in.')
      if (PRICE.test(text)) note(at, 'A typed price gets old. With {price} it is always right.')
    }
    if (x.kind === 'public' && x.lines.length > LIMITS.lines) no(x.id, `At most ${LIMITS.lines} lines.`)
    for (const w of x.ways ?? []) {
      if (w.when === 'ask' && !w.about.trim()) no(w.id, 'What do they ask about?')
      if (w.when === 'ask' && PROMISE.test(w.about)) no(w.id, 'Allergies and "it is safe" are never answered by themselves. You answer these.')
      if (w.when === 'quiet' && !(w.hours >= 1 && w.hours <= LIMITS.hours)) no(w.id, `1 to ${LIMITS.hours} hours. After 24 hours Instagram closes the talk.`)
    }
    if ((x.ways?.length ?? 0) > LIMITS.ways) no(x.id, `At most ${LIMITS.ways} ways.`)
  }
  return out
}

// ───────── changing it, by tap or by sentence ─────────
/** The last step splits as soon as the seller wants more than "Mimi writes, you send". */
function sorter(flow) {
  const last = flow.steps.at(-1)
  if (last.kind === 'sort') return last
  const sort = { id: id('sort'), kind: 'sort', ways: [{ id: id('way'), when: 'else', steps: [last.kind === 'mimi' ? flow.steps.pop() : mimi()] }] }
  flow.steps.push(sort)
  return sort
}
const way = (flow, w) => { const s = sorter(flow); s.ways.splice(-1, 0, w); return w.id }
export const addAnswer = (flow, about = '', text = '') => way(flow, { id: id('way'), when: 'ask', about, steps: [{ id: id('saved'), kind: 'saved', text }] })
export const addQuiet = (flow, hours = 4, text = NUDGE) => way(flow, { id: id('way'), when: 'quiet', hours, steps: [{ id: id('nudge'), kind: 'nudge', text }] })
export function addPublic(flow) { const s = { id: id('public'), kind: 'public', lines: [...LINES] }; flow.steps.splice(1, 0, s); return s.id }
export function remove(flow, key) {
  const sort = flow.steps.find(s => s.kind === 'sort')
  if (sort?.ways.some(w => w.id === key && w.when !== 'else')) { sort.ways = sort.ways.filter(w => w.id !== key); if (sort.ways.length === 1) flow.steps.splice(-1, 1, ...sort.ways[0].steps) }
  else flow.steps = flow.steps.filter(s => s.id !== key || s.kind !== 'public')
}
/** What the + offers. Only what may stand there. */
export const canAdd = flow => { const ways = flow.steps.at(-1).ways ?? []; return [!flow.steps.some(s => s.kind === 'public') && 'public', ways.length < LIMITS.ways && 'answer', ways.length < LIMITS.ways && !ways.some(w => w.when === 'quiet') && 'quiet'].filter(Boolean) }

// ───────── one sentence ─────────
// Hindi and Telugu in English letters become the English words the rules read. In the app tongues.ts does this already, for ten languages.
const PLAIN = [[/\bjo bhi\b/g, 'anyone who'], [/\b(?:likhe|likhega|likhta hai|likhte hain|kare|karega)\b(?! ga)/g, 'comments'], [/\bani comment chesina\b/g, 'comments'], [/\bcomment chesina\b/g, 'comments'], [/\bvallaki\b/g, 'them'], [/\b(?:bhejo|bhej do|bhejna|pampu|pampandi|pampinchu)\b/g, 'send'],
  [/\b(?:naye|nayi|naya|kotha|kottha)\b/g, 'new'], [/\b(?:agla|agli|agle|tarvata|upcoming|coming)\b/g, 'next'], [/\b(?:har|prati)\b/g, 'every'], [/\b(?:writes?|says?|types?)\b(?= \w+ (?:on|in|under|below) )/g, 'comments'], [/\bwords? (?=[a-z]+\b)/g, 'comments '], [/\b(?:band karo|band kar do|rok do|aapu|aapandi|aapeyyi)\b/g, 'stop'], [/\b(?:agar|okavela)\b/g, 'if'], [/\b(?:pooche|puche|poochhe|adigithe)\b/g, 'ask about'], [/\b(?:to|toh) bolo\b|\bbolo\b|\bcheppu\b/g, 'say'],
  [/\b(?:ghante|ghanta|gantala)\b/g, 'hours'], [/\b(?:yaad dilao|yaad dila do|gurtu cheyyi)\b/g, 'remind'], [/\b(?:itvaar|ravivar|aadivaram)\b/g, 'sunday'], [/\btak\b|\bvaraku\b/g, 'until-after'], [/\bsab(?:hi)? posts?\b|\banni posts?\b/g, 'all posts'], [/\b(?:kimat|daam|dhara|kitna|entha)\b/g, 'price']]
const plain = text => PLAIN.reduce((t, [from, to]) => t.replace(from, to), ` ${text.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'")} `).replace(/(\S+) until-after/g, 'until $1').replace(/\s+/g, ' ').trim()
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const iso = d => d.toISOString().slice(0, 10)
function dayIn(text, today) {
  const now = new Date(`${today}T00:00:00Z`), plus = n => iso(new Date(now.getTime() + n * 864e5))
  if (/\btoday\b/.test(text)) return today
  if (/\btomorrow\b/.test(text)) return plus(1)
  const d = DAYS.findIndex(x => text.includes(x)); if (d >= 0) return plus((d - now.getUTCDay() + 7) % 7 || 7)
  const m = /\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.exec(text) ?? (x => x && [0, x[2], x[1]])(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})\b/.exec(text))
  if (!m) return undefined
  const on = y => iso(new Date(Date.UTC(y, MONTHS.indexOf(m[2]), +m[1]))), y = now.getUTCFullYear()
  return on(y) < today ? on(y + 1) : on(y)
}
// These count a little: "cake" alone is no name when every item is a cake. Words under four letters do not count.
const FILLER = new Set('cake hamper box item video photo'.split(' '))
/** The row whose own words are in the sentence. Two that fit equally: none, so we ask. */
export function named(text, rows) {
  const words = new Set(text.match(/[a-z0-9]+/g) ?? []), score = r => { const own = r.title.toLowerCase().match(/[a-z0-9]+/g) ?? []; return own.reduce((n, w) => n + (!words.has(w) ? 0 : FILLER.has(w) ? .4 : w.length < 4 ? 0 : 1), 0) }
  const best = rows.map(r => ({ r, n: score(r) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n)
  return best.length && best[0].n !== best[1]?.n ? best[0].r : undefined
}
const MEANS = new Set(['price', 'link', 'cost', 'rate', 'details', 'pp', 'order', 'info', 'interested'])

/** One sentence. Gives a changed copy and what was done, one question, or a plain no. It never turns a flow on. */
export function listen(said, old, { posts, items, today }) {
  const t = plain(said), flow = copy(old ?? newFlow()), did = [], started = Boolean(old)
  const done = more => ({ flow, did, ...more })
  if (/\bfollow/.test(t) && /\b(?:first|only|before|must|unless|if|then|after)\b/.test(t)) return { no: '"Follow first, then the link" is forbidden by Instagram and Facebook. It can cost you the account. I can add "Follow us for new cakes" after the link.' }
  // "If they ask about eggless, say yes": one question, one fixed answer.
  const ask = /\b(?:if|when) (?:\w+ ){0,2}?asks?(?: (?:about|for|if|whether))?\s+(.+?)[,:]?\s+(?:just |then )?(?:say|tell them|answer|reply)(?: with)?\s*:?\s+(.+)$/.exec(t)
  if (ask) {
    const about = ask[1].replace(/^(?:it is|its|it's|the)\s+/, '').replace(/[,.?"]+$/, '').trim()
    // The answer is taken from what the seller wrote, with its own letters and its own language.
    const words = said.trim().slice(-ask[2].length).replace(/^["“']|["”']$/g, '').trim(), text = words[0].toUpperCase() + words.slice(1)
    if (PROMISE.test(about) || PROMISE.test(text)) return { no: 'Questions about allergies always come to you. A wrong answer can make somebody ill.' }
    if (!started) return { no: 'First tell me which post it is for. Then I add this answer.' }
    const sort = flow.steps.at(-1), same = sort.ways?.find(w => w.when === 'ask' && w.about === about)
    if (!same && (sort.ways?.length ?? 0) >= LIMITS.ways) return { no: `There are already ${LIMITS.ways} ways. Take one away first.` }
    if (same) same.steps[0].text = text; else addAnswer(flow, about, text)
    did.push(`Asks about ${about}: "${text}"`); return done()
  }
  const wait = /\bremind\b|\bfollow[- ]?up\b|\bnudge\b/.test(t)
  if (wait) {
    if (!started) return { no: 'First tell me which post it is for. Then I add the reminder.' }
    const n = /(\d+|an?|one|two|three|four|six)\s*(hours?|hrs?|h|days?|minutes?|mins?)\b/.exec(t), num = n && ({ a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, six: 6 }[n[1]] ?? +n[1]), hours = !n ? 4 : /^d/.test(n[2]) ? num * 24 : /^m/.test(n[2]) ? num / 60 : num
    if (hours > LIMITS.hours) return { no: `Instagram closes a talk 24 hours after the buyer's last message. I can remind them after ${LIMITS.hours} hours at most.` }
    if (hours < 1) return { no: 'Less than an hour feels pushy. Shall I take 1 hour?' }
    const old = flow.steps.at(-1).ways?.find(w => w.when === 'quiet')
    if (!old && (flow.steps.at(-1).ways?.length ?? 0) >= LIMITS.ways) return { no: `There are already ${LIMITS.ways} ways. Take one away first.` }
    if (old) old.hours = hours; else addQuiet(flow, hours)
    did.push(`One reminder after ${hours} ${hours === 1 ? 'hour' : 'hours'}, if they wrote and did not order`); return done()
  }
  const end = /\b(?:until|till|stop(?: it| this)? (?:on|after)|ends? on)\b/.test(t) ? dayIn(t.slice(t.search(/\b(?:until|till|stop|ends?)\b/)), today) : undefined
  if (started && !end && /\b(?:stop|turn (?:it |this )?off|pause|switch off)\b/.test(t)) return { off: true }
  if (started && /^(?:please )?(?:(?:turn|switch) (?:it |this )?on|start it)(?: now| please)?\W*$/.test(t)) return { on: true }
  if (started && /\b(?:no|not|don't|do not|without)\b.*\bpublic/.test(t)) { const p = flow.steps.find(s => s.kind === 'public'); if (p) remove(flow, p.id); did.push('No line under the post'); return done() }

  // where, which post, which comments, which item
  const fb = /\bfacebook\b|\bfb\b/.test(t), ig = /\binstagram\b|\binsta\b|\big\b/.test(t)
  if (fb !== ig) { const only = fb ? 'facebook' : 'instagram', too = started && /\b(?:too|also|as well|bhi)\b/.test(t); flow.start.where = too ? [...new Set([...flow.start.where, only])] : [only]; did.push(too ? `Also on ${fb ? 'Facebook' : 'Instagram'}` : `Only on ${fb ? 'Facebook' : 'Instagram'}`) }
  const about = /\b(?:post|posts|reel|reels|video|photo)\b/.test(t), known = about && named(t.replace(/\bsend\b.*$/, x => /\b(?:post|reel|video)\b/.test(x) ? x : ''), posts)
  const pick = /\b(?:all|every|any|each) (?:of )?(?:my )?(?:posts?|reels?)\b/.test(t) ? ['all', null, 'On all posts'] : /\b(?:next|new) (?:post|reel|video|photo)\b/.test(t) ? ['next', null, 'On your next post'] : known ? ['chosen', known.id, `On "${known.title}"`] : /\b(?:last|latest|newest|recent) (?:post|reel|video|photo)\b/.test(t) ? ['chosen', posts[0].id, `On "${posts[0].title}"`] : undefined
  if (pick) { [flow.start.posts, flow.start.post] = pick; did.push(pick[2]) }
  const quoted = [...said.matchAll(/["“]([^"”]{1,40})["”]/g)].map(m => m[1].toLowerCase()), after = [...t.matchAll(/\bcomments?\s+([a-z0-9]+(?:(?:\s*,\s*|\s+or\s+)[a-z0-9]+)*)/g)].flatMap(m => m[1].split(/\s*,\s*|\s+or\s+/)), before = /\banyone who ([a-z0-9]+) comments\b/.exec(t)?.[1]
    ?? /\b(?:reel|post|video)(?: lo| pe| par| mein)? ([a-z0-9]+) comments\b/.exec(t)?.[1]
  const words = [...new Set([...quoted, ...after, ...(before ? [before] : [])])].filter(w => !/^(?:on|under|in|to|by|for|and|my|the|comes?|below|with|it|this|here|send|from|automatically|itself|get|then|us(?:ko|ke|ki|e)|un(?:ko|ke)|them|should|anyone|who|p[ea]r?|mein|section|how|what|much|comments?|automation|auto|automatic|dm|word|words)$/.test(w))
  if (/\b(?:every|any|all|each) comments?\b/.test(t)) { flow.start.match = 'every'; flow.start.words = []; did.push('Every comment') }
  else if (words.length) { const meant = words.every(w => MEANS.has(w)); flow.start.match = meant ? 'meaning' : 'words'; flow.start.words = words; did.push(`Comments with ${words.map(w => `"${w}"`).join(' or ')}${meant ? ', or that mean the same' : ''}`) }
  if (end) { flow.start.until = end; did.push(`Until ${new Date(`${end}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`) }
  const other = t.replace(/\b(?:on|under|below|in) (?:the |my )?(?:[a-z0-9]+ ){1,4}?(?:post|reel|video)s?\b/g, ' '), wants = /\b(?:send|link|price|share|gives?|gets?|with|dm)\b/.test(t), item = wants && (named(other.slice(Math.max(0, other.search(/\bsend\b/))), items) ?? named(other, items)) || (pick?.[1] && items.find(i => i.id === posts.find(p => p.id === pick[1]).item))
  if (item && flow.item !== item.id) { flow.item = item.id; did.push(`Sends price and link of ${item.title}`) }
  const makes = /\b(?:comments?|flow|automatic|auto|dm)\b/.test(t) || (pick && wants)
  if (!did.length && !(makes && !started)) return { unsure: true }
  if (!flow.start.posts) return done({ ask: { what: 'post', say: 'Which post?' } })
  if (!flow.item) return done({ ask: { what: 'item', say: 'Which item do I send?' } })
  return done()
}

// ───────── trying it, without sending anything ─────────
// shortcut: on this page a short list of words plays Mark-3. The app asks the real one, which had 25 of 28 buyer answers right.
const ASKS = /\b(?:price|prices|cost|rate|link|details?|info|kitna|kitne|kimat|daam|entha|enta|how much|want|order|buy|available|pp)\b|कीमत|ధర|^\W*\?+\W*$/i, NOT = /\b(?:priceless|not asking|too (?:expensive|costly)|mehenga)\b/i
export const DANGER = /\b(?:ill|sick|vomit\w*|ulti|hospital|poison\w*|allerg\w*|nuts?|refund|cancel|complain\w*|bad|worst|cheat\w*|fraud|insect|stale)\b/i
const fill = (text, flow, shop) => { const i = shop.items.find(x => x.id === flow.item); return text.replace(/\{(\w+)\}/g, (_, b) => ({ name: 'Riya', item: i?.title ?? '{item}', price: i?.price ?? '{price}', link: i ? `thezeroapp.store/${shop.handle}/${i.id}` : '{link}' })[b] ?? `{${b}}`) }
/** What happens with this comment, and then with this answer. `path` holds the steps that light up. */
export function tryComment(flow, comment, shop) {
  const s = flow.start, low = comment.normalize('NFKC').toLowerCase()
  if (DANGER.test(low)) return { path: ['start', 'guard'], to: 'you', why: 'This sounds serious. It goes straight to you.' }
  const word = s.words.some(w => new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(low))
  const fits = s.match === 'every' || (s.match === 'words' ? word : (word || ASKS.test(low)) && !NOT.test(low))
  if (!fits) return { path: ['start'], to: 'you', why: 'This comment does not ask for it. Nothing goes out, and you see it in your comments.' }
  const m = flow.steps.find(x => x.kind === 'message'), p = flow.steps.find(x => x.kind === 'public')
  return { path: ['start', 'guard', m?.id, p?.id].filter(Boolean), to: 'buyer', says: fill(m?.text ?? '', flow, shop), line: p?.lines[0] }
}
export function tryAnswer(flow, answer, shop) {
  const sort = flow.steps.at(-1), low = answer.toLowerCase(), other = sort.kind === 'sort' ? sort.ways.at(-1) : undefined, rest = [sort.id, other?.id, (other?.steps[0] ?? sort).id].filter(Boolean)
  if (DANGER.test(low)) return { path: ['guard'], to: 'you', why: 'This sounds serious. It goes straight to you.' }
  const w = sort.ways?.find(x => x.when === 'ask' && x.about.toLowerCase().split(/\W+/).some(a => a.length > 2 && low.includes(a)))
  if (w) return { path: [sort.id, w.id, w.steps[0].id], to: 'buyer', says: fill(w.steps[0].text, flow, shop) }
  return { path: rest, to: 'mimi', why: 'Mimi writes an answer about this item. It goes out when you tap Send.' }
}

// ───────── where each card stands on the large map ─────────
export const CARD = { w: 210, h: 124, x: 229, y: 146, split: 32 }
/** A wide screen reads from left to right. A phone gives its `width`: then top to bottom, with the ways side by side and letters that stay readable. */
export function layout(flow, width = 0) {
  const nodes = [], lines = [], ways = flow.steps.at(-1).ways?.length ?? 1, mid = (ways - 1) / 2
  const put = (id, kind, col, row, step, way) => nodes.push(!width ? { id, kind, step, way, w: CARD.w, h: CARD.h, x: col * CARD.x + (way ? CARD.split : 0), y: row * CARD.y }
    : way ? { id, kind, step, way, w: (width - 8 * (ways - 1)) / ways, h: 116, x: row * (width + 8) / ways, y: col * 84 + 8 } : { id, kind, step, w: 224, h: 62, x: (width - 224) / 2, y: col * 84 })
  put('start', 'start', 0, mid, flow.start); put('guard', 'guard', 1, mid); lines.push(['start', 'guard'])
  let last = 'guard', col = 2
  for (const s of flow.steps) {
    put(s.id, s.kind, col, mid, s); lines.push([last, s.id]); last = s.id
    s.ways?.forEach((w, i) => { put(w.id, w.steps[0].kind, col + 1, i, w.steps[0], w); lines.push([s.id, w.id]) })
    col++
  }
  return { nodes, lines, w: Math.max(...nodes.map(n => n.x + n.w)), h: Math.max(...nodes.map(n => n.y + n.h)) }
}
