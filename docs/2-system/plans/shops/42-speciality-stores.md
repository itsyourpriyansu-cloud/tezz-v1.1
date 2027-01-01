# 42. Speciality stores: one system, many kinds of shop

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**A plan. Nothing here is built** (31 December 2026). The decision record is a draft: [ADR-0006](../../decisions/0006-speciality-stores-as-rules.md).

**What it is:** a speciality store makes or picks things in small numbers, and buyers message first. Custom clothes, jewellery, gifts and decor all fit. A shop with a big catalogue of resold goods does not.

**The answer in one line:** each speciality is one more entry in shop-types.ts. The tables, layers and AI stay the same. Four shared rules and one part of the AI need a small addition.

**Decided by you:** "speciality store" covers any niche shop, and the backend layers and AI stay shared.
**Decided later on 31 December:** a shop may sell in several ways ([ADR-0007](../../decisions/0007-one-shop-many-ways-to-sell.md)). Its type gives only the starting values, the words and the AI's subjects. **Not decided:** what happens to salon, coach, services, electronics and "any other shop".

## 1. What is shared

| Part | Data every shop has |
|---|---|
| Shop | Name, link, area, hours, closed days, orders a day, notice, advance %, look, links |
| Item | Title, description, up to 8 photos, "starts from" price, courier fee, own advance % |
| Size or option | Up to 20 an item: label, price, stock (empty means made to order), places used in the day |
| Item details | `offerings.attributes`: up to 30 an item, 200 letters each. **Specialities differ here** |
| Quote | Request, up to 6 photos, budget, date, full price, simpler price, open for 48 hours |
| Order | Total, advance, paid, cash, courier, due date, tracking, notes, buyer's answers |
| Steps | `pending_payment`, `confirmed`, `in_progress`, `ready`, `handed_over`, `completed`, or `cancelled`, `expired` |
| AI | Facts, saved answers, buyer questions, drafts, checker, seller's approval |

Every shop also answers `timings`, `payment_methods`, `lead_time`, `services` and `booking`.

## 2. The rules of a type

`tailored` does two jobs today: it asks for body sizes, and it ends free cancelling when work starts. Other specialities need only the second job, so it is split.

```ts
type ShopType = {
  // everything else stays. `tailored` becomes the first two
  measured?: true          // body sizes, fabric, trial
  custom?: true            // free cancelling ends when work starts
  proof?: true             // the buyer approves a design before work starts
  family?: 'speciality'
}
```

| Key | Name | `measured` | `custom` | `proof` | `food` |
|---|---|---|---|---|---|
| `boutique` (exists) | Custom clothing | Yes | Yes | Yes | |
| `sarees` | Sarees and ready-made fashion | | | | |
| `jewellery` | Jewellery | | Yes | Yes | |
| `gifts` | Personalised gifts and hampers | | Yes | Yes | |
| `decor` | Home decor and art | | Yes | Yes | |
| `toys` | Crochet and handmade toys | | Yes | Yes | |
| `bags` | Bags, footwear and accessories | | Yes | Yes | |
| `candles` | Candles and home fragrance | | Yes | | |
| `bakery` (exists) | Bakery and home food | | Not now | Yes | Yes |

- Shops already store `boutique` and `bakery`, so those keys never change. Only the name people see may.
- A key must match `^[a-z]{3,20}$`, the check on `stores.vertical`.
- `custom` covers the whole order, ready pieces included, because the refund rule is saved per order.

## 3. The fields of each speciality

These lists are a draft from the code and general knowledge. **Real sellers must check them.** 🔒 means the AI never loads it. Starting values can be changed by the seller.

Names in the "Answers" row, and `includes`, `material`, `work`, `sizes`, `colours`, `condition`, `warranty`, `days_needed`, `eggless`, `weight`, `serves`, `allergens` and `keeps_for`, already have replies in English, Hindi and Telugu.

### `boutique`: custom clothing

| | |
|---|---|
| Answers | `trial`, `fabric`, `alterations`, `delivery`, `measurements`, `care` |
| Item | `includes`, `material`, `work`, `sizes`, `days_needed` |
| Extra | `lining`, `extra_cloth`, `neck_choices`, `sleeve_choices`, `padding`, `fabric_metres`, `dye_bleeding` |
| Buyer fills in | `size_source`, `lining`, `occasion`, body sizes |
| Start | 50% advance, 7 days of notice, 5 a day |

### `sarees`: sarees and ready-made fashion

| | |
|---|---|
| Answers | `delivery`, `care`, `alterations` |
| Item | `includes`, `material`, `work`, `sizes`, `colours`, `condition` |
| Extra | `length_metres`, `blouse_piece`, `fall_pico`, `transparent`, `weave_origin`, `dye_bleeding` |
| Buyer fills in | `colour`, `fall_pico`, `occasion` |
| Start | 100% advance, 1 day of notice, 20 a day |

### `jewellery`

| | |
|---|---|
| Answers | `delivery`, `care`, `custom`, `repairs`, `bill` |
| Item | `includes`, `material` (metal and plating), `work` (kundan, beads), `sizes`, `colours`, `warranty` (on the polish), `days_needed` |
| Extra | `purity`, `hallmark`, `stone_name`, `weight_grams`, `nickel_free`, `adjustable`, `back_lock` |
| Buyer fills in | `ring_or_bangle_size`, `engraving`, `outfit_colour`, `occasion`, `skin_note` 🔒 |
| Start | 50% advance, 3 days of notice, 10 a day |

### `gifts`: personalised gifts and hampers

| | |
|---|---|
| Answers | `delivery`, `custom` |
| Item | `includes`, `material`, `sizes`, `colours`, `days_needed` |
| Extra | `name_printing`, `photo_quality`, `letters_allowed`, `gift_wrap`, `hide_price`, `minimum_pieces` |
| Buyer fills in | `exact_words`, `occasion`, `gift_note`, `colour` |
| Start | 50% advance, 3 days of notice, 10 a day |

### `decor`: home decor and art

| | |
|---|---|
| Answers | `delivery`, `custom`, `care`, `setup` |
| Item | `includes`, `material`, `sizes`, `colours`, `days_needed` |
| Extra | `breakable`, `framing`, `hanging_kit`, `indoor_outdoor`, `food_safe`, `one_of_a_kind`, `weight_kg` |
| Buyer fills in | `wall_or_table_size`, `colour_theme`, `words_or_date`, `occasion` |
| Start | 50% advance, 7 days of notice, 3 a day |

### `toys`: crochet and handmade toys

| | |
|---|---|
| Answers | `delivery`, `custom`, `care` |
| Item | `includes`, `material`, `sizes`, `colours`, `days_needed` |
| Extra | `child_age`, `small_parts`, `washable`, `stuffing`, `yarn_softness`, `name_printing` |
| Buyer fills in | `colours`, `child_age`, `name_to_add`, `occasion` |
| Start | 50% advance, 7 days of notice, 3 a day |

### `bags`: bags, footwear and accessories

| | |
|---|---|
| Answers | `delivery`, `custom`, `care`, `repairs` |
| Item | `includes`, `material`, `sizes`, `colours`, `warranty`, `days_needed` |
| Extra | `dimensions`, `strap_length`, `laptop_fit`, `heel_height`, `wide_feet`, `waterproof` |
| Buyer fills in | `foot_length_cm`, `colour`, `initials` |
| Start | 50% advance, 3 days of notice, 10 a day |

### `candles`: candles and home fragrance

| | |
|---|---|
| Answers | `delivery`, `custom`, `care` |
| Item | `includes`, `material` (wax), `sizes`, `colours`, `days_needed` |
| Extra | `scent`, `burn_hours`, `wick`, `refillable`, `summer_melting`, `pet_safe` |
| Buyer fills in | `scent`, `label_words`, `occasion`, `allergy_note` 🔒 |
| Start | 50% advance, 2 days of notice, 15 a day |

### `bakery`: bakery and home food

Tested in detail on 31 December. The fixes, screens and the talk with buyers are in [50](50-bakery-and-food.md). The task list by work day, for **all** kinds of shops, is in [51](../orders/51-work-plan-and-moving-orders.md).

| | |
|---|---|
| Answers | `eggless`, `servings`, `delivery`, `care`, `trial` |
| Item | `includes`, `eggless`, `weight`, `serves`, `allergens`, `keeps_for` |
| Extra | `flavours`, `tiers`, `notice_needed`, `photo_print`, `car_travel`, `fridge`, `spice_level` (new) |
| Buyer fills in | `flavour`, `message_on_cake`, `allergy_note` 🔒 |
| Start | 50% advance, 1 day of notice, 5 a day, FSSAI number needed |

**Left out:** handmade soap and skincare. One guide says they need [a cosmetics licence even from home](https://calcguru.in/how-to-start-a-soap-making-business-in-india/). Check the official rule first.

## 4. The four shared changes

| # | Change | Database | Why |
|---|---|---|---|
| 1 | Split `tailored` | None. `until_cutting` is used again | An engraved ring can be cancelled after engraving today, with a full refund |
| 2 | Design approval | `orders.needs_approval boolean not null default false`, `orders.approved_at timestamptz` | Previews exist only for project work |
| 3 | Delivery choices | `stores.handover text[]`. Empty means the type's usual ways | Pickup cannot be turned off, so a courier-only seller must give an address |
| 4 | Notice for each item | `offerings.notice_hours int`. Empty means the shop's notice | A ready kurti waits as long as a lehenga |

No new tables, so shop isolation is untouched. All four columns are safe to add first, as SOP-02 (old folder, `sops/02-dev-and-database.md`) asks. **No migration runner was found in the project,** so a database that is already running needs the columns added by hand.

### Where each change lands

| # | Server | Screens |
|---|---|---|
| 1 | orders:44 (`src/modules/orders/index.ts`), place:80 (`src/modules/orders/place.ts`), quotes:31 and 147 (`src/modules/quotes/index.ts`), shop:204, 309 and 315 (`src/modules/shop/index.ts`), listings:65 (`src/modules/ai/listings.ts`) | buyer:207 and 266 (`web/buyer.js`), studio:564, 568 and 617 (`web/studio.js`) |
| 2 | orders:116 and 152 (`src/modules/orders/index.ts`), seller:195 (`src/modules/orders/seller.ts`), quotes:81 (`src/modules/quotes/index.ts`), `guard_order_state()` in schema:894 (`db/schema.sql`) | Order page for the buyer and the seller |
| 3 | place:43 (`src/modules/orders/place.ts`), shop:51, 201, 205 and 315 (`src/modules/shop/index.ts`), quotes:61 (`src/modules/quotes/index.ts`), Zee:92 (`src/modules/assistant/index.ts`), Zee's tools:517 (`src/modules/assistant/tools.ts`) | buyer:206 (`web/buyer.js`), studio:610 and 742 (`web/studio.js`) |
| 4 | place:71 (`src/modules/orders/place.ts`), shop:258 and 275 (`src/modules/shop/index.ts`), quotes:78 (`src/modules/quotes/index.ts`), excel:68 (`src/modules/excel/index.ts`) | Item form, date picker |

The line numbers are from 31 December 2026.

## 5. The rules, in exact words

1. When a `custom` order moves to `in_progress`, the system shall refuse a cancellation by the buyer. The rule is saved with the order at purchase and never changes later.
2. While `needs_approval` is true and `approved_at` is empty, the database shall refuse `in_progress` and `ready`.
3. Approving a design shall not end free cancelling. Only starting work does.
4. The server shall refuse a delivery way the shop has turned off, even when a screen sends it.
5. A shop that only uses courier shall not need an address before it goes live.
6. A bag with several items shall use the longest notice among them.
7. A quote shall need body sizes only when the seller asks for them in that quote. Today every boutique quote needs them, even for a saree.
8. Code outside `shop-types.ts` shall ask for a rule, never for a type's name. A test already checks this.

## 6. What the AI can and cannot do

On 31 December I ran the real AI code with seven new specialities added in memory only. **47 questions, nearly all English, written by an AI.** Use this to find faults, not as a score.

| Kind of field | `mark-1`: right | To the seller | Wrong |
|---|---|---|---|
| Names that exist already | 8 of 11 | 1 | 2 |
| New item details | 18 of 26 | 7 | 1 |
| New shop answers, listed in the type | 0 of 10 | 9 | 1 |
| New shop answers, not listed in the type | 1 of 10 | 8 | 1 |

Then I ran `mark-3` with its two helper models on. These are the same questions plus 10 in Hindi or Telugu, 57 in all, with better field names (`length_metres`, `height_width`):

| `mark-3` | Right | To the seller | Wrong |
|---|---|---|---|
| Item details and shop answers only | 34 of 57 | 21 | 2 |
| Plus buyer questions the seller saved | 39 of 57 | 17 | 1 |

The same AI wrote the questions and the saved answers, so real buyers may give lower results.

**The AI does not learn from these columns. It reads them for every message.** When `burn_hours` changed from 60 to 72, the next answer said 72. Two candles with the same column each got their own value. An empty column went to the seller. So no shop needs its own training.

| Found | Cause | Rule |
|---|---|---|
| New shop answers are almost never found | A topic listed in `answers` is skipped by the word matcher (`ASKED`, listings:82 (`src/modules/ai/listings.ts`)), and the model was not trained on it | List only topics the model knows. Save exchange, bulk orders, gift messages, breakage and toy safety as **buyer questions**. That raised shop answers from 1 to 3 of 10. Of the seven missed, four are about exchange, which always goes to the seller, and two are about bulk orders (next row) |
| "Do you take bulk orders?" and "Is the saree transparent?" went to the seller **even with a saved buyer question that matched exactly** | The model guessed "discount" and "complaint". A safety rule (`DECIDES`, questions:51 (`src/modules/ai/questions.ts`)) then ignores saved answers | Change 5, rule 6 |
| "What work is on the saree?" got "5.5 metres" | The field was called `saree_length`, and "saree" is in the item's name | **Never repeat a word of the item's name in a field.** With `length_metres`, both wrong answers were gone |
| "Does the bunny have small parts?" got "8 inch" | Read as a question about size. Renaming the field did not help | A saved buyer question fixed it in the test, but not every seller will save one. Add small parts and choking to `SELLER_ONLY` (checks:32 (`src/modules/ai/checks.ts`)) **before toys launch** |
| "Nickel free?", "Do you exchange?" and "What does it smell like?" go to the seller | "Free", "exchange" and "smell" are on the safety list | Correct for now. See rule 5 below for "smell" |
| "What is the scent of the vanilla candle?" went to the seller, though `scent` was filled in | Seller-added columns are tried only when the model does not think the message is for the seller (topics:213 (`src/modules/ai/topics.ts`)) | Change 5 |
| "What is the weight in grams?" went to the seller, though `weight_grams` was filled in | The model heard "sizes", found none saved, and stopped | Change 5 |

A seller can still add a detail that repeats the item's name. Ignoring those words in `ownTopic()` would fix it for everyone, and is a separate small change.

### Where each kind of fact goes

| Fact | Where the seller saves it | Example |
|---|---|---|
| About one product | A column on the item | Scent, weight, strap length |
| About the whole shop, on a topic the AI knows | Shop answers | Delivery, care, custom work |
| Anything else | A buyer question, with two or three ways people ask it | Bulk orders, gift message, breakage |

### Change 5: a filled column beats "ask the seller"

**Not built and not tested.** No database change. It touches topics:213 (`src/modules/ai/topics.ts`), questions:51 (`src/modules/ai/questions.ts`), `ownTopic()` in listings:74 (`src/modules/ai/listings.ts`), and the types in shop-types.ts.

1. When one question names one product and one of its filled columns, the AI shall draft that value, even when the model was unsure or chose a topic with nothing saved.
2. When two columns or two products fit equally well, the AI shall not guess. It asks which one, or leaves it to the seller.
3. The `SELLER_ONLY` words are checked first, as today. A message the model reads as a complaint, refund or private matter still goes to the seller, even if it names a column. "The scent of my vanilla candle is gone" is a complaint, not a question.
4. Each column in a type may list the words buyers use for it, in English, Hindi and Telugu, such as "fragrance" and "khushboo" for `scent`. A column the seller invents has no such list, so a buyer question covers it.
5. "Smell" stays on the safety list. An exception needs its own test, because "it smells bad" must always reach the seller.
6. When a message is almost word for word a buyer question the seller saved, the AI shall draft the saved answer, even if the model guessed "complaint" or "discount". **This loosens a rule that was made on purpose, so it needs your yes.** The `SELLER_ONLY` words still come first.
7. The seller still approves every reply.

**What it will not fix:** a plain question that the model reads as a complaint, when the seller saved no matching buyer question. "Is the saree transparent?" is one. Common questions like that belong in the next training, as ways of asking, never as one shop's facts.

## 7. Ready when

- [ ] A buyer cannot cancel an engraved ring that is in progress, and nobody asked for body sizes.
- [ ] A courier-only shop goes live without an address. A forced pickup request is refused.
- [ ] A 30-day lehenga and a ready kurti show different first dates in one shop.
- [ ] Work cannot start on an order that waits for approval, even by calling the server directly.
- [ ] Orders made before the change keep their refund rule.
- [ ] Every speciality has at least 20 practice questions, and no wrong answer about safety. Coach has none in the practice set today.
- [ ] A filled column is used when a buyer names the product and the column. A complaint with the same words still goes to the seller.
- [ ] The practice exam gives no more wrong answers than before change 5.
- [ ] A native speaker has checked the new Hindi and Telugu step names.
- [ ] `npm run check` and `npm test` pass.

**Order of work:** change 1, 3, 4, 2, then 5. After that, one speciality at a time, jewellery first. Each step needs your yes.

## 8. Known problems this plan does not fix

| Problem | Where |
|---|---|
| A fully paid order that nobody collects cannot be closed. It can only be refunded or left open | seller:157 (`src/modules/orders/seller.ts`) |
| A client who does not come: cancelling refunds everything | Salon, coach |
| Food sold under another type is never asked for an FSSAI number, and a wrong type cannot be changed | shop module (`src/modules/shop/index.ts`) |
| Bakery has no courier. A new default would be needed as well as change 3 | shop-types.ts |
| Size and colour are one list, such as "M / Red" | `offering_variants` |
| Gold and silver priced by weight | Use a quote |

**Ask before real orders:** an accountant about GST when a seller without it sends goods to another state, and a lawyer about keeping an advance once custom work has started.
