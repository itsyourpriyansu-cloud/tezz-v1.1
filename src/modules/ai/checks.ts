// Plain rules around the AI: what it may read, what it may never answer, and what may never stand in a reply.

/** Hides private details before a message is kept in a reply or compared. */
export const hidePrivate = (text: string) => text
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]').replace(/\b[\w.-]+@[a-z]{2,}\b/gi, '[upi]').replace(/(?:https?:\/\/|www\.)\S+/gi, '[link]')
  .replace(/\+?\p{Nd}(?:[\s().-]{0,2}\p{Nd}){7,}/gu, '[phone]')
  .replace(/\b(?:flat|plot|house|door|apartment|h\.?\s?no|d\.?\s?no)\b\.?\s*(?:no\.?|number)?\s*[:#-]?\s*[\p{Nd}][^,.\n]*(?:,[^,.\n]*){0,2}/giu, '[address]')
  .replace(/\b(?:otp|pin|code)\b\D{0,12}\p{Nd}{4,8}/giu, '[code]').replace(/\p{Nd}{6,}/gu, '[number]')

// Money back, discounts, complaints, other dates, health and "are you a robot?" always go to the seller. English, Hindi, Telugu.
const SELLER_ONLY = new RegExp([
  'refund', 'money back', 'pais[ae] .{0,12}(?:wapas|vapas|wapis)', '(?:wapas|vapas|wapis) .{0,12}pais[ae]', 'dabbu(?:lu)? (?:venakki|return)', 'return', 'exchange', 'cancel',
  'discount', 'reduce', 'less(?:er)? price', 'best price', 'negotiat', 'kam (?:kar|kijiye|hoga)', 'takkuva', 'taggin', 'free',
  'complain', 'consumer', 'police', 'fraud', 'cheat', 'worst(?! day)', 'damage', 'torn', 'stain', 'defect', 'wrong', 'mistake', 'phat',
  '(?<!heart (?:is |got |just )?)broken?\\b', '(?<!dil )toot g', '(?<!manasu )virig', 'rude', 'blurr?', 'melted', 'spoil', 'stale\\b', 'smell',
  'horrible(?! day)', 'terrible(?! day)', 'disappoint', 'pathetic', 'bekaa?r', 'chiri(?:gi|ni)', '(?<!\\b(?:mood|man+|din) (?:bahut |thoda )?)kharab', 'galat', 'tappu',
  'loose', 'tight', '(?:not|nahi|sahi nahi) .{0,12}fit', 'fitting sahi', 'fitting .{0,12}(?:ledu|nahi|not|bad)',
  'urgent', 'jaldi', '(?<!how )earl(?:y|ier)', 'tondara', 'tvaraga', 'mundu(?:ga)? kavali', 'pehle chahiye', 'postpone', 'change .{0,15}date',
  // Food and health: a wrong answer could hurt somebody.
  'allerg', 'diabet', 'sugar ?free', 'pregnan', 'itch', 'rash(?:es)?\\b', 'infection', 'swell', 'burn(?:t|s|ing)\\b', '(?<!(?:candle|diya|lamp|wick|incense).{0,15})burn\\b',
  'vomit', 'ulti(?:ya+n?)?\\b', 'va+nthi', 'poison', 'hospital', 'doctor', 'stomach', 'fever', 'sick\\b', 'vegan', 'jain\\b', 'halal', 'nuts?\\b', 'gluten', 'asthma', 'medicine',
  'real person', 'human', 'robot', 'bot\\b', 'chat ?gpt', 'insaan',
].map(w => `\\b${w}`).join('|'), 'i')
export const sellerOnly = (text: string) => SELLER_ONLY.test(text)

const BLANK = /\{\{\s*([a-z_]+)\s*\}\}/g
const NUMBER_WORDS = new RegExp('\\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand'
  + '|lakhs?|crores?|hazaa?r|hajar|sau|vela?|veyyi|vand[ae]|nooru|zero|nil|half|double|aadha|sagam|complimentary)\\b', 'i')
const DATES = new RegExp('\\b(?:today|tomorrow|tonight|day after|next week|aaj|kal|parso|ee ?roju|repu|ellundi|(?:mon|tues|wednes|thurs|fri|satur|sun)days?'
  + '|(?:som|mangal|budh|guru|shukra|shani|ravi)vaar|(?:january|february|march|april|june|july|august|september|october|november|december))\\b', 'i')
const PROMISES = /\b(?:definitely|guarantee[ds]?|100 ?%|promise|surely|pakka|zaroor|tappakunda|khachitanga|free|muft|uchitam?ga?|discount|refund|cash ?back|offer|compensat\w*)\b/i
// "Is ready" or "yes" can be false even beside a true date. The state may only come from {{order_status}}.
const CLAIMS = [/^\W*(?:yes|no|yeah|haa?n|nahi|avunu|ledu|kaadu)\b/i, /\b(?:ready|tayyaa?r|done) (?:hai|hain|undi|unnayi)\b|\b(?:ayyindi|ayipoyindi|ho ?ga(?:ya|ye|yi|i))\b/i,
  /\b(?:is|are|was) (?:now |already |almost )?(?:ready|done|finished|completed?|delivered|shipped|dispatched|available|possible)\b(?! (?:by|on|around)\b)/i]

/** Refuses any number, date or promise that did not come from the shop, then fills the {{blanks}}. Gives back the finished reply, or why there is none. */
export function checkAndFill(template: string, facts: Record<string, string>): { words: string } | { no: string } {
  const all = template.normalize('NFKC').replace(/\p{Cf}/gu, '').trim(), own = all.replace(BLANK, ' '), blanks = [...all.matchAll(BLANK)].map(m => m[1]!)
  if (/[{}]/.test(own)) return { no: 'BROKEN_BLANK' }
  if (/\p{N}/u.test(own) || NUMBER_WORDS.test(own)) return { no: 'OWN_NUMBER' }
  if (/[₹$€£]|\b(?:rs|inr|rupees?|rupaye|rupayalu)\b/i.test(own)) return { no: 'OWN_PRICE' }
  if (DATES.test(own)) return { no: 'OWN_DATE' }
  if (PROMISES.test(own)) return { no: 'PROMISE' }
  if (/https?:|www\.|@|\[(?:email|upi|link|phone|address|code|number)\]/i.test(own)) return { no: 'PRIVATE_OR_LINK' }
  if (blanks.some(b => !Object.hasOwn(facts, b) || !facts[b]?.trim())) return { no: 'UNKNOWN_FACT' }
  // Without a fact, it is only guessing in nice words. And two real answers need four facts at most.
  if (!blanks.length || new Set(blanks.filter(b => b !== 'buyer_name')).size > 4) return { no: 'FACTS' }
  if (CLAIMS.some(c => c.test(own))) return { no: 'OWN_CLAIM' }
  const words = all.replace(BLANK, (_, b: string) => facts[b]!)
  return words.length > 2000 ? { no: 'TOO_LONG' } : { words }
}
