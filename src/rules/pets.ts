// The seller's helper: which pet, and the name it may have. The name is only shown. It never becomes part of an order to an AI.
export const PETS = { cat: ['Mimi', 'Kittu', 'Zuzu'], lion: ['Raja', 'Leo', 'Bablu'], dog: ['Bruno', 'Golu', 'Tuffy'] } as const
export type Pet = keyof typeof PETS
export const MOST_LETTERS = 12

const COMPANIES = 'instagram insta whatsapp facebook meta google gpay paytm phonepe amazon flipkart meesho razorpay youtube twitter telegram openai'
  + ' chatgpt claude gemini siri alexa upi npci rbi sbi hdfc icici axis'
const OFFICES = 'admin administrator support help helpdesk bank police system moderator official customercare care owner staff team refund payment security otp zeroapp thezeroapp'
// Short rude words count only as the whole name, so Randhir and Shital stay possible.
const RUDE = 'fuck shit bitch bastard asshole dick cunt whore slut nigger chutiya madarchod bhenchod behenchod bhosdi bhosdike gandu randi harami'
  + ' haramzada kamina lanja lanjakodaka puka dengey modda chut lund gaand bsdk mc bc'
const words = (list: string) => list.split(' ')
const LONG = [...words(COMPANIES), ...words(RUDE)].filter(w => w.length >= 6)
const ALL = new Set([...words(COMPANIES), ...words(OFFICES), ...words(RUDE)])
// The same words as people write them in their own letters.
const OWN_LETTERS = new RegExp(String.raw`इंस्टाग्राम|व्हाट्सएप|व्हाट्सऐप|फेसबुक|मेटा|गूगल|एडमिन|सपोर्ट|बैंक|पुलिस|चूतिया|मादरचोद|भेनचोद|बहनचोद|रंडी|गांडू|हरामी`
  + String.raw`|ఇన్‌?స్టాగ్రామ్|వాట్సాప్|ఫేస్‌?బుక్|మెటా|గూగుల్|అడ్మిన్|సపోర్ట్|బ్యాంక్|లంజ|ব্যাংক|வங்கி|ಬ್ಯಾಂಕ್|ബാങ്ക്|બેંક|ਬੈਂਕ`, 'u')

/** Letters as a person counts them: "मिमी" has two, not four. */
export const letters = (name: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(name)].length
/** Why this name does not work. Nothing when it is fine. */
export function nameFault(name: string): 'long' | 'signs' | 'taken' | undefined {
  // The database counts code points, so a very long cluster is refused here too.
  if (!name || letters(name) > MOST_LETTERS || name.length > 40) return 'long'
  if (!/^[\p{L}\p{M}\u200c\u200d]+(?: [\p{L}\p{M}\u200c\u200d]+)*$/u.test(name) || !/\p{L}/u.test(name)) return 'signs'
  // 1nstagram is caught by the signs, "Insta Gram" here.
  const plain = name.normalize('NFKD').toLowerCase().replace(/[^\p{L}]/gu, ''), parts = name.toLowerCase().split(' ')
  return ALL.has(plain) || parts.some(p => ALL.has(p)) || LONG.some(w => plain.includes(w)) || OWN_LETTERS.test(name.normalize('NFC')) ? 'taken' : undefined
}
