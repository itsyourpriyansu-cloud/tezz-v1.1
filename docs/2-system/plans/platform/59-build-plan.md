# 59. The build plan: from the old code to the real site

Written 1 January 2027, after comparing the old code with all plans and drawings. **Since then the founder asked for fresh code** ([decision 0013](../../decisions/0013-fresh-code.md)), so section 1 no longer counts: nothing moves over, except the small AI models later. What exists now: [the app as it is built](../../architecture.md). The steps, their order and their "ready when" lists still count. It says how [the order of work](../../../1-for-you/4-order-of-work.md) is carried out, step by step. If the two differ, the order of work counts.

## The answer in short

1. **Yes, the backend comes first**, in the whole plan and inside every step: database, server, worker, then the screen.
2. **We do not start from nothing.** The old app has about 7,700 lines of server code and 166 tests. They move over, lose their demo parts, and then get corrected.
3. **Steps 0 to 4 change no screen.** You will see nothing new there. They make the ground safe.
4. **The new design starts in step 5**, with the parts that every screen needs. From then on each step brings its own finished screens.
5. **All 158 drawn and planned screens have a step** (section 4). None is forgotten, and none is built before its backend works.

```mermaid
flowchart LR
  A["Old code<br/>moves over"] --> B["Demo parts<br/>go to the tests"] --> C["Corrections<br/>steps 1 to 4"] --> D["Light server,<br/>new design base<br/>step 5"] --> E["Fair turns, clean house<br/>6 and 7"] --> F["Shop, orders, money<br/>8 to 10"] --> G["Automatic replies<br/>11"]
```

## 1. What moves over, and what does not

| Part of the old app | Size | What happens |
|---|---:|---|
| `src/`, `server.ts`, `worker/` | 17 modules | **Kept**, then corrected step by step |
| `db/schema.sql` | 1,689 lines, 59 tables | **Kept**, without the two pretend tables and `demo_accounts()`. It becomes `db/changes/0001-start.sql` |
| `test/` | 166 tests | **Kept.** They prove that moving broke nothing |
| `web/*.js`, `web/app.css` | 474 KB | Moves over as it is, so the tests can run. Then **replaced** page by page |
| Letters, icons, 3D pictures, pets, in `ux/` | | Only the finished ones, in three sizes |
| `mark-1`, `mark-2`, `mark-3` | 3 to 4 MB each | Kept. `topics-v5.json` is named in no code, so it stays behind |
| `demo.ts`, `db/demo.ts`, `web/phone.js`, `deploy/demo.sh` | | **Not in the app.** What the tests need goes into `test/pretend/` |
| Training, the locked exams, films, old blueprints | | Stay in `pv2`. Nobody opens the locked exams |

**What goes into the first package is checked by a program**, not by hand: [check-release](../../../../ops/check-release.mjs) stops it when a demo part is left.

## 2. How the demo parts come out

Demo words stand in 16 files of the app, not counting tests. Some are only notes. The real work is here:

| Where | Today | After step 0 |
|---|---|---|
| `payments/bank.ts` | The pretend bank is inside the app | The app knows only "a bank". The test plugs in the pretend one. Without a bank: "Payments are not connected yet" |
| `channels/meta.ts`, `channels/index.ts` | The pretend Meta is inside, and is used when an account is not real | The same: a plug. Without a real account nothing is sent, and it says so |
| `notify/index.ts` | Login codes are only printed in the terminal | A plug too. **The real sending of codes does not exist yet.** It comes in step 12 with Meta |
| `shop/index.ts` | `NO_CHECKS` opens a shop at once | Gone |
| `server.ts`, `routes.ts` | `/demo/...` addresses, automatic sign-in | Gone |
| `studio.js`, `buyer.js`, `ui.js` | 14 lines ask for `DEMO` | Gone, with the page itself |
| `db/local.ts` | Fills in made-up shops | Starts an empty database. The tests fill it from `test/pretend/` |

**How you can still try it by hand.** `npm run try` starts the app on your PC with the pretend bank and pretend Meta **from the test folder**. That folder never goes into a package, so your rule "no demo in this folder's app" stays true. Without this you could not test one order before Cashfree says yes.

## 3. How every step is built

Always in this order. The next line starts only when the one before is right.

| | What | Right when |
|---:|---|---|
| 1 | Read the plan of this step and its "Ready when" list | Each line of the list has a test, or is marked "by hand" |
| 2 | **Test first.** Write the tests, see them fail | They fail for the right reason |
| 3 | **Database.** One new numbered file. New things only | It runs on an empty database and on one with orders. Shop A cannot see shop B |
| 4 | **Server.** Rules and addresses | The tests pass. Every refusal has plain words |
| 5 | **Worker and AI**, if the step has some | Stopped in the middle, nothing is lost or sent twice |
| 6 | **Screen**, as drawn in Brilliant: phone, tablet, laptop, and every state | Compared side by side with the drawing. Keyboard works. At 320 px nothing is cut |
| 7 | **All old tests again**, the types, the size limits, the package check | All green |
| 8 | **You try it by hand**, with a short list from me | You say yes |
| 9 | Save it in Git, with your yes, and tick it in the order of work | One step is one entry, so it can be taken back alone |

If you say no at 8, I repair that step before the next one starts.

**Three rules for the code:** no new package without a reason you have seen. No second way to do what the app can do already. Money, dates and prices are decided by the database, never by a screen.

## 4. The steps

### Step 0. New home

| | |
|---|---|
| Server | Section 2. The app refuses to start without its keys, in place of quietly using pretend ones (C1, C4) |
| Addresses | Three hosts: `thezeroapp.store`, `seller.`, `desk.`, and `/name` in place of `/@name`. Kept names ([56](56-addresses-and-own-domains.md)) |
| Database | `0001-start.sql`, then `0002` for shop names |
| Screens | None. The old pages run, so that we see if moving broke something |
| Done when | All carried tests are green, the package check says "clean", and a strange host gets 404 |

### Step 1. Danger first

| | |
|---|---|
| AI and worker | Danger words as plain rules in all ten languages. Sad or lonely never gets a ready reply (C25). An alarm to you when a small AI model stops (C26, A1) |
| Alerts | A danger alert skips every limit (S1) |
| Done when | The 21 danger sentences ring the alarm, also with the small models off, and at most 1 of the 6 harmless ones does. Somebody who knows the subject must still read the words |

**Built on 1 January 2027** ([0014](../../decisions/0014-replies-when-the-talk-is-opened.md)). All 21 danger sentences ring with the small models off. Of the 6 harmless ones none rings. The 21 and 6 were in front of me while I widened the words, so they prove less than fresh sentences would. With the small models on, one of 20 everyday sentences rings falsely: "Is the knife in the box? I want to cut it at the table".

### Step 2. No surprise bill

| | |
|---|---|
| Server | One file `src/settings.ts` in place of settings read in 22 files (C2, C3). Codes only to +91 and at most 500 a day (M1). Alerts limited for each shop (M2). Small buyer photos, and a look at the free disk (M3). Fewer usage rows (M6), lines counted (S4), HTTPS always (S8) |
| Database | One small table for limits, so a restart does not forget them (S7) |
| Done when | A test plays the attack of each line and is stopped |

### Step 3. Stay standing

| | |
|---|---|
| Server | Time limits for the database: 5, 3 and 2 seconds. `/health` has its own line (C13, C14). Orderly stop within 10 seconds (C18). Errors outside a request are written down (C19). Photos are fetched before a line is opened (C20) |
| Done when | With a table held for 6 seconds, `/health` answers in under 100 ms |

### Step 4. Change a live database

| | |
|---|---|
| Database | The app's user may not make a founder any more (C11), fewer open tables (C12), the two slow lookups: price index and real IDs ([43](43-scaling-and-fewer-calls.md#5-the-fixes-in-order)), links without an index (C15) |
| Practice | A database with orders goes from one version to the next, the old code still runs on it, and a copy is brought back once. I write down the minutes |
| Done when | Nothing is lost, and the tests that try to break the wall fail to break it |

### Step 5. Light and fast, and the new design begins

First the server, then the base of the new look, then the first screens.

| | |
|---|---|
| Server | Live lines for the shop and for an order: "something changed", never the words themselves. Facts read once for many comments. Files pressed small, with names that change with their content (M7) |
| Database | Table `notices`, quiet hours for each person, notes when something changes |
| Design base | `look.css` (colours, letters, corners, grooves), `parts.js` (buttons, cards, rows, sheets), `notices.js` from the [movement try-out](../../../4-design/14-movement.md), `live.js`, and `sw.js` for the home screen. Glass bar, pet, picture sizes |
| Size test | A buyer's first visit at most 150 KB. Over it: the build stops ([limits](../../../4-design/11-keep-it-light.md#2-the-limits-a-page-that-breaks-one-does-not-go-out)) |
| Buyer screens | 01, 25, 54, 55, 56 |
| Seller screens | S1, S20, S21, S22, S23, S32, S38, S71, S86 |
| Done when | No page asks by itself more often than every 2 minutes, and you like these first screens on a real phone. **All later screens copy these parts, so this is the moment to say what you do not like** |

### Step 6. Fair turns

| | |
|---|---|
| Worker | One rule for all: one shop after the other. Two lanes for drafts. Alerts and refunds each have their own, danger first (C22). A pace for each account, and "too many" no longer counts as a try |
| Database | `send_lanes`, and `outbox.lane`. Step 11 uses the same, so they are made once |
| Screens | None |
| Done when | 10,000 comments on one shop: no other shop waits more than 5 seconds, and nothing is given up |

### Step 7. Clean house

| | |
|---|---|
| Server | One list of errors with one test. Four keys in place of one, old links still open (C5). Authenticator app for you, three levels at the desk (C6, C9). Sign out everywhere (C7). The photo road with two sizes, and lost files found ([45, part 2](45-low-level-designs.md#part-2-photos)) |
| AI | Saved answers before word lists (C27), "Say no?" (C29), fingerprint of the model (C30), ready replies are kept when one of five pieces is sold (A2) |
| Buyer screens | 24, 46, 47, 48, 49, 50, 51, 52 |
| Seller screens | S16, S17, S36, S67 |
| Our desk | A1, A2, A4, A5, A6, A7, A8, A9, A10, A11, A12 |
| Done when | A changed key does not break an old link, and a removed error that is still used stops the tests |

### Step 8. Items, for bakery and gift shop

| | |
|---|---|
| Database | `offerings`: options, food mark, notice hours. The food licence and when it was looked up. `store_domains` |
| Server | The questions of each kind from [starting data](../../starting-data.md), prices from the [bakery plan](../shops/50-bakery-and-food.md), Excel with the new columns, a seller's own domain |
| Buyer screens | 02, 03, 04, 20, 21, 22, 26 |
| Seller screens | S18, S19, S24, S26, S27, S28, S35, S47, S56, S57, S58, S59, S60, S66, S70, S83, S84, S85 |
| Our desk | A3 |
| Done when | A cake with a choice cannot be ordered without "egg" or "no egg", and only bakery and gift shop can sign up |
| Waits for | The food mark for a cake that comes both ways. Ask the FSSAI consultant before this step |

**A seller's own domain was built on 1 January 2027** and tried on this PC only. **Excel too** ([0016](../../decisions/0016-many-at-once.md)), with a file that Microsoft Excel filled and saved.

### Step 9. Days and hours

| | |
|---|---|
| Database | `order_work`, `plan_changes`, `date_questions`, the hour on each order, the rule for cancelling |
| Server | One function reads the calendar for list, day, week, month **and** the helper, so they can never disagree. "Make it today" shows who can wait and moves nothing before the tap. No new date without the buyer's yes |
| Buyer screens | 05, 06, 07, 08, 09, 10, 11, 12, 13, 14, 17, 18, 19, 23, 58 |
| Seller screens | S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12, S13, S14, S33, S34, S63, S68, S69, S82 |
| Done when | The three cases of [51](../orders/51-work-plan-and-moving-orders.md) come out exactly, and two people who tap in the same second do not break the plan |

### Step 10. When something goes wrong

| | |
|---|---|
| Server | Nobody came: you decide. A part of the money back, once, never more than was paid. "Ill after eating" reaches the baker and you within a minute, also at night |
| Buyer screens | 15, 16 |
| Seller screens | S25, S31, S61, S64, S65 |
| Done when | A refund that breaks in the middle is finished later and is paid once |

### Step 11. Automatic replies, flow map, offers, helper

| | |
|---|---|
| Database | `automations`, `automation_runs`, `automation_versions`, `automation_posts`, `message_consents`, `offers`, `offer_uses` |
| Server | Seven recipes, then the flow map. The rules from the [try-out](../messages/58-flow-map.md) move to the server and get its test. A robot's message leaves "waits for you" as it was |
| Helper | Several jobs from one sentence, a flow from one sentence. It prepares, and never turns on |
| Buyer screens | 57 |
| Seller screens | S29, S30, S37, S62, S72, S73, S74, S75, S76, S77, S78, S79, S80, S81, S87, S88 |
| Done when | Words that nobody approved cannot go out, not even by a mistake in our code, because the database refuses them |

**Built on 1 January 2027, in part** ([0015](../../decisions/0015-instagram-first.md)): offers, automatic replies for comments and answers on Instagram, three short texts, the flow map, a flow from one sentence. The names of the tables differ, see [the database](../../database.md). Every line that goes out must carry either a person or the number of an approved text, or the database refuses it. The page with all ready replies came after it ([0016](../../decisions/0016-many-at-once.md)). **Open:** the helper with several jobs, voice, and Facebook and WhatsApp.

### After that: step 13

These screens wait, because services are closed at the start: buyer 27 to 45 and 53, seller S15, S39 to S46, S48 to S55. The old code for courses moves over with its tests, but no such shop can sign up.

**Step 12 has no new screens.** It brings real codes, real payments and real messages.

## 5. Every correction has a step

These are all faults found in plans [43](43-scaling-and-fewer-calls.md), [44](44-api-calls-flaws-and-new-design.md), [45](45-low-level-designs.md), [47](47-changes-team-and-cracks.md) and [50](../shops/50-bakery-and-food.md). A small program checked that each one stands here exactly once.

| Step | Cracks (C, plan 47), money and safety (M, S, plan 44) | AI and photos (A, P, plan 45), bakery (plan 50) | Speed (plan 43) |
|---:|---|---|---|
| **0** | C1, C4. Private project: S9 |  |  |
| **1** | C23, C25, C26. Alerts: S1 | A1 |  |
| **2** | C2, C3, C21. Money and limits: M1, M2, M3, M6, S4, S7, S8 | P6, P7 | F7 |
| **3** | C13, C14, C18, C19, C20 |  |  |
| **4** | C10, C11, C12, C15 |  | F1, F2 |
| **5** | M4, M7 | A3 | F3, F4, F5 |
| **6** | C22 | A4 | F6 |
| **7** | C5, C6, C7, C8, C9, C16, C17, C24, C27, C29, C30. S3, S5, S6 | A2, A5, P1, P2, P3, P4, P5, P8 |  |
| **8** |  | A6. Bakery: B2, B7, B8, B9, B12, B13 | F8 |
| **9** |  | Bakery: B1, B3, B4, B5, B6 |  |
| **10** |  | Bakery: B10, B11 |  |
| **12** | C28, C31, C32, C33. M5 |  |  |
| **14** | S2 |  |  |

**F1 to F8** are the fixes 1 to 8 of plan 43. **B1 to B13** are A1 to A13 of plan 50, renamed here because plan 45 uses the same letters. Step 11 repairs nothing old: it only adds.

- **M4** and **F4** are the same work, and so are **S7**, **C21** and **F7**, and **S3** and **C6**. Each is done once.
- **C28** hides private details, and needs to be right **before the first real message** is used for checking or training. So it stands before real shops.
- **S2** matters only with a second front door (CloudFront). Until then the server has one, Caddy.
- **S6**, a second wall between two buyers of one shop, could wait until later in plan 44. I put it in step 7, because one wrong line of code could show a stranger's chat.

## 6. Where a mistake would hurt most

| Place | Why | How it is guarded |
|---|---|---|
| Sending (`sendOne`, steps 6 and 11) | Every reply goes through it | Changed once in step 6, and its old tests stay |
| `post_message()` in the database (step 11) | Today every message of the shop clears "waits for you" | A test for a person's message and one for a robot's |
| Keys (step 7) | A wrong change closes every old buyer link | Old and new keys work side by side |
| Plan moves (step 9) | Two people move the same day | The database locks the day. Undo puts all back together |
| Replacing pages (steps 5 to 11) | The old `studio.js` is one file of 172 KB | The old page stays reachable until its new one is accepted, then its code is deleted in the same step |
| Old page tests | 13 tests read the old files by their words | They are rewritten with the page. I say how many, each time |

## 7. What I need from you

| Before | What |
|---|---|
| Step 0 | "Start". And: one name for a shop on both links, as planned? If you say nothing, I take one name |
| Step 0 | May I start Git in this folder and save each finished step? Only on this PC. Sending it to GitHub is a second yes |
| Step 5 | Ten minutes on your phone with the first new screens |
| Step 8 | The answer about the food mark. Without it I show the seller's choice and add no rule |
| Each step | The list to try by hand |

**Real accounts** (Meta, Cashfree, AWS, GitHub) are needed for step 12, not before. Meta's check takes longest, so start it now: [only you can do](../../../1-for-you/6-only-you-can-do.md).

## Not checked

- No code was moved or run for this plan. The counts are from the old folder on 1 January 2027.
- How many of the old tests lean on the made-up shops, test by test. At least 7 of the 10 test files do, so cutting them free is the largest part of step 0.
- The screens that belong to each step are my sorting. One can move without changing the rest.
