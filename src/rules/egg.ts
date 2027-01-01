// With egg or without? Read from what the buyer picked and from the mark of the item. A wrong egg is the worst mistake of a bakery, so what is not clear stays open.

const NONE = /eggless|egg[- ]?free|\b(?:without|no) (?:any )?egg/i, UNSURE = /\b(?:without|no|not)\b/i, EGG = /\begg/i, YES = /^(yes|y|haan)\b/i, NO = /^(no|n|nahi)\b/i
export type Egg = 'with' | 'without' | null
/** `picked`: only what the item itself asks, such as "With or without egg". An allergy or the words on the cake do not belong here. */
export function eggOf(picked: Record<string, string>, mark: 'veg' | 'egg' | 'nonveg' | null): Egg {
  for (const [asked, said] of Object.entries(picked)) {
    if (EGG.test(said)) return NONE.test(said) ? 'without' : UNSURE.test(said) ? null : 'with'
    if (!EGG.test(asked)) continue
    if (/with or without/i.test(asked)) return /^without\b/i.test(said) ? 'without' : /^with\b/i.test(said) ? 'with' : null
    if (YES.test(said) || NO.test(said)) return NONE.test(asked) === YES.test(said) ? 'without' : 'with'
    return null
  }
  return mark === 'veg' ? 'without' : mark === 'egg' ? 'with' : null
}
/** "No" and "none" are no allergy. Anything else is shown as it was written. */
export const isAllergy = (said: string | undefined): said is string => !!said && !/^(no|none|nothing|nobody|nil|na|n\/a|-+)\W*$/i.test(said.trim())
