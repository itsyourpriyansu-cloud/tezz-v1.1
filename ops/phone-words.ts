// Prints every message text that Meta has to approve, ready to copy: node ops/phone-words.ts
import { NEWS, type News, templateOf } from '../src/rules/news.ts'

const FOR_BUYER = /^Hi /
console.log('Language: English (en). Category: Utility. Name, text and button exactly as they stand here.\n')
for (const [name, news] of Object.entries(NEWS) as [string, News][]) {
  if (!news.phone) continue
  const { text, blanks } = templateOf(news)
  console.log(`${name}\n  ${text}\n  Blanks: ${blanks.join(', ')}\n  Button: ${news.button}, https://${FOR_BUYER.test(text) ? '' : 'seller.'}thezeroapp.store/{{1}}\n`)
}
console.log('sign_in_code\n  Category: Authentication, with the button "Copy code". Meta writes the text itself.')
