# 48. Service sellers: what stays, what changes

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Status:** a plan. **Nothing here is built.** Tests and code reading from 31 December 2026. Everything waits until you say "build it".

**The answer in one line:** a product seller sells a *thing*, a service seller sells *time, a person and a place*. So the shop, chat, money, AI and safety walls stay as they are. Only **booking** grows, in eight changes, with two new small tables.

| Section | Question |
|---|---|
| [1](#1-whom-we-focus-on) | Which service sellers come first? |
| [2](#2-four-ways-to-sell-a-service) | What makes services different from each other? |
| [3](#3-what-i-tested) | What works today, what does not? |
| [4](#4-what-stays-the-same) | What stays the same? |
| [5](#5-what-changes) | What changes, exactly? |
| [6](#6-the-fields-of-each-type) | Which data does each type have? |
| [7](#7-the-ai) | What changes in the AI? |
| [8](#8-business-and-law) | Money, tax and safety |
| [9](#9-order-of-work) | What to build first |

Product shops are in [42](42-speciality-stores.md). What service shops can already do is in 38 (old folder, `blueprint/38-services-courses-ai-and-monitoring.md`).

---

## 1. Whom we focus on

I ranked by five questions: Do buyers find them on Instagram and WhatsApp? Do they take an advance? Is one booking worth enough? Do they get the same questions daily? How little must we build? The ranking is **my judgement**. Talk to three real sellers of each type before building for them.

### First: beauty and weddings

| # | Type | Why first | What they need from us |
|---|---|---|---|
| **1** | **Bridal and party makeup artists**, with hair and saree draping | High value, always an advance, many questions, sold through photos | Early hours, going to the venue, several functions in one booking, trial |
| **2** | **Mehendi artists** | The same buyers, the same functions, very busy seasons | Going to homes, price by hands or people, helpers |
| **3** | **Nail, lash, hair and small home salons** | Works best with what exists today | Who can do what, reminders, no-show rule |
| **4** | **Photographers and videographers**: weddings, babies, products | High value, one date can be sold once only | A date, a place, *and* files afterwards |
| **5** | **Event decorators**: balloons, haldi, birthdays | Price from a photo, like our quotes | Quote, setup time, venue address |

**Why these five together:** one wedding needs all of them, plus the boutique, jewellery and cake shops of plan 42. One bride can bring us five sellers. No other group does that.

### Second: teachers

| # | Type | What they need |
|---|---|---|
| **6** | **Fitness, yoga and dance trainers** | Packs of sessions, batches, missed classes. Most of it exists as `coach` |
| **7** | **Tutors, music, language and hobby teachers** | Monthly fee, batches, the parent pays while the child learns |

### Third: work sent as files

| # | Type | What they need |
|---|---|---|
| **8** | **Designers, video editors, social media helpers** | Exists as `services`. Needs payment in more than two parts |

### Not now, and why

| Type | Reason |
|---|---|
| Plumber, electrician, cleaning, appliance repair | Needed within the hour, not found on Instagram, and strong rivals. A special [tax rule](https://cleartax.in/s/gst-on-notified-services-ecommerce-operators-95) may make *us* pay their GST, see section 8 |
| Doctor, clinic, physiotherapy, therapy, diet for an illness | Health data and strict rules. An AI reply could hurt somebody |
| Renting clothes, jewellery or cameras | Needs return dates and deposits. That is a third kind of selling |
| Caterers | Food with an FSSAI number. Better as a bakery-like shop |
| Lawyer, accountant, loans, astrology | Rules of their own, or claims we cannot check |

**Size of the market:** a report made for Urban Company says home services in India were about $59 billion in 2024, with [less than 1% bought online](https://www.outlookbusiness.com/start-up/urban-company-files-draft-papers-for-rs-1900-crore-ipo). It covers home services as a whole, not our five types. I found no trustworthy number for makeup, mehendi or decorators alone.

---

## 2. Four ways to sell a service

Types are many, ways are only four. The code should know the **way**, never the type.

```mermaid
flowchart TB
  S[Service] --> A[Buyer comes to the seller<br/>nails, hair, studio]
  S --> B[Seller goes to the buyer<br/>bridal makeup, mehendi, decorator]
  S --> C[Group or repeated sessions<br/>yoga, tuition, dance]
  S --> D[Work sent as files<br/>design, editing]
  B --> E[Date, address, travel time,<br/>people, several functions]
  A --> F[Chair or person, minutes]
  C --> G[Places, timetable, pack of sessions]
  D --> H[Brief, files, rounds of changes]
```

| | A. Comes to seller | B. Goes to buyer | C. Sessions | D. Files |
|---|---|---|---|---|
| **Works today** | Yes | **No** | Partly, no packs | Yes |
| Booked by | Minutes | Minutes or whole day | Place in a class | Month |
| Address | Seller's, shown after payment | **Buyer's**, shown to the seller after payment | Seller's or a call link | None |
| Scarce thing | Chair, person | Person, **the road** | Places | Hours of work |
| Can go wrong | Does not come | Late, wrong address, unsafe place | Misses a class | Never-ending changes |

**One seller often uses two ways.** A makeup artist has a studio *and* goes to weddings. A photographer sells a date *and* sends files. Today a shop can have only one way, because it is fixed by the shop type.

---

## 3. What I tested

Fourteen real situations on a throwaway database, through the real server, with pretend money.

| # | Situation | Result today | Good? |
|---|---|---|---|
| 1 | Two haircuts at 12:00. The shop has "Chair 1" and "Makeup artist" | One haircut was given to the **makeup artist** | **No** |
| 2 | Bridal makeup at 4 in the morning | Refused: outside hours | **No** |
| 3 | Three hours of makeup from 17:30, shop closes at 19:00 | Refused | **No** for a venue |
| 4 | Salon goes to the buyer's home | Not possible. No place for the address either | **No** |
| 5 | Seller sends a quote for 4 AM, the buyer says yes | Quote is sent, then the **buyer** gets an error | **No, worst one** |
| 6 | Haircut for 3 people, 2 staff free | One person is booked for 3 hours | Not wrong, but the buyer is not asked |
| 7 | Buyer did not come. Seller cancels | The advance goes **back** in full | **No** |
| 8 | An artist stops working, with a booking ahead | Booking stays with them. **No warning** | **No** |
| 9 | Visit tomorrow | Two messages at booking. **No reminder** is planned | **No** |
| 10 | Photographer, two weddings on one date, normal booking | Both accepted | **No** |
| 11 | The same through a quote with a time | Second refused | Yes |
| 12 | Evening wedding, 18:00 for 6 hours | Quote sent, buyer gets an error | **No** |
| 13 | Two days of wedding in one quote | Refused, 12 hours at most | **No** |
| 14 | Coach sells 10 sessions as "10 pieces" | Refused. 8 pieces become **8 hours in one day** | **No** |

**And read in the code:** a buyer can pay the rest only when the work is marked "ready". A bride cannot pay the balance online the day before the wedding.

**What already held:** one person is never booked twice, money is never taken twice, and the 4-digit code at handover works for visits too.

---

## 4. What stays the same

```mermaid
flowchart LR
  subgraph Same["Same for products and services"]
    A[Shop page, login, roles]
    B[Chats from Instagram,<br/>WhatsApp, Facebook]
    C[AI: reads, finds facts,<br/>seller sends]
    D[Quotes]
    E[Payment, refund, bank check]
    F[Reviews, tasks, Zee, Excel]
    G[Wall between shops]
  end
  subgraph Grows["Grows for services"]
    H[Booking]
    I[Place and travel]
    J[Several visits]
    K[No-show and reminder]
  end
  D --> H
  H --> E
  H --> I
  H --> J
  J --> K
```

| Part | Same? | Note |
|---|---|---|
| Servers, worker, database, backup, hosting ([46](../platform/46-four-layers.md)) | **Same** | A visit is a few more rows, not more machines |
| Shops, members, roles, sessions | **Same** | "Helper" fits an assistant artist |
| Items, sizes, prices, photos, `attributes` | **Same** | `duration_minutes` and `buffer_minutes` exist already |
| Quotes | **Same tables** | The check of hours moves to the right place (change 3) |
| Orders and their steps | **Same** | "In session" and "finished" are only other words |
| Payments, refunds, outbox, webhooks | **Same** | One new rule for a buyer who does not come |
| Files and rounds of changes | **Same** | Opened for photographers too |
| Group classes, video courses | **Same** | Built and tested |
| Chats, inbox, comments, channels | **Same** | |
| AI model, checker, seller's yes | **Same** | More facts and more examples (section 7) |
| Shop wall in the database | **Same** | Both new tables carry `store_id`, so they get the same wall |
| Fixes in [47](../platform/47-changes-team-and-cracks.md) | **Same** | Must be done for both |

**Shared with product shops, so build once:** each shop chooses its own delivery ways, and each item has its own notice time (changes 3 and 4 in [42](42-speciality-stores.md)).

---

## 5. What changes

### 5.1 The eight changes

| # | Change | Database | Repairs test |
|---|---|---|---|
| **V1** | **The way belongs to the item, not to the shop.** `offerings.kind` exists in the database already. The code just does not use it: 23 places in 7 files ask the shop's type | None for `kind`. New `offerings.booked_by text`: `minutes`, `day`, `month` or empty | 10 |
| **V2** | **Going to the buyer.** New way `at_buyer`, with the buyer's address and the seller's areas, each with a price and travel minutes | `at_buyer` is added to the checks on `orders.fulfilment` and `offerings.place`. The address uses `orders.ship_to`, which is there. New `stores.areas jsonb` | 3, 4 |
| **V3** | **Hours for each item and quote.** A quote may be at any hour, also over midnight and over several days. It is checked **when the seller sends it**, not when the buyer says yes | `offerings.hours jsonb`. Empty means the shop's hours | 2, 3, 5, 12, 13 |
| **V4** | **Who can do it.** Tick the people for each item | `offerings.done_by uuid[]`. Empty means anybody | 1 |
| **V5** | **Own hours and days off** for each person. The seller can also block time by hand. A booking in the way is shown before saving | `resources.hours jsonb`, new table `time_off` | 8 |
| **V6** | **Several visits in one order**: trial, mehendi and wedding, or a pack of 10 sessions | New table `visits`, `offering_variants.visits int not null default 1`, `reservations.visit_id` | 13, 14 |
| **V7** | **Reminder and no-show.** One message a day before, one two hours before. "Did not come" keeps the advance | State on `visits`, and `orders.no_show_rule` frozen at purchase | 7, 9 |
| **V8** | **Pay the rest at any time**, and in up to 4 parts | `payments.purpose` knows only `advance` and `balance` today. Several balance payments need a careful check of the rules around it | Balance rule |

Two new tables, eight new columns at most, and no column is removed. All of it can be added first and used later, as [47](../platform/47-changes-team-and-cracks.md) part 1 asks.

### 5.2 The two new tables

```sql
-- One meeting. A normal booking has one, a pack of ten has up to ten.
create table visits (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  title text not null,                    -- 'Trial', 'Mehendi', 'Session 3 of 10'
  starts_at timestamptz,                  -- empty: paid for, time not chosen yet
  minutes int not null check (minutes > 0),
  place text not null check (place in ('at_studio','at_buyer','online')),
  state text not null default 'open'
    check (state in ('open','booked','done','missed','cancelled')),
  use_before date,                        -- packs end one day
  foreign key (store_id, order_id) references orders(store_id, id)
);
-- A person is away. No order belongs to it.
create table time_off (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  resource_id uuid not null references resources(id),
  slot tstzrange not null
);
```

`reservations` stays the only place that decides whether a person is free. The rule `no_double_booking` keeps working and needs no change. `time_off` is checked in the same step that takes the time, under the same lock on the person. **I only drafted these tables. I did not run them.**

### 5.3 Booking a visit at the buyer's place

```mermaid
sequenceDiagram
  participant B as Buyer
  participant S as Server
  participant D as Database
  participant W as Worker
  B->>S: Bridal makeup, 14 Feb, 05:00, Kompally
  S->>D: Who can do it, their hours, days off, bookings
  S->>S: Add travel before and after, by area
  S-->>B: Free. ₹25,000 and ₹800 travel. No-show rule in plain words
  B->>S: Address, name, number, yes
  S->>D: One step: order, visit, person held for 20 minutes
  D-->>S: Held, or already taken
  S-->>B: Pay the advance
  B->>S: Paid, and the bank confirms
  S->>D: Hold becomes booking, reminders planned
  W-->>B: A day before, and two hours before
  Note over B,S: The seller sees the full address only after the advance
```

- Travel is blocked on **both sides**. Without it, a wedding in Kompally could end at 12:00 and the next one start at 12:00 in Shamshabad.
- Travel minutes come from the seller's own list of areas. No map service, so ₹0. A map can come later.
- An area that is not on the list becomes a quote, not an error.

### 5.4 The life of one visit

```mermaid
stateDiagram-v2
  [*] --> Open: pack paid, no time yet
  [*] --> Booked: time chosen and paid
  Open --> Booked: buyer picks a time
  Booked --> Booked: moved in time
  Booked --> Done: seller ends it, buyer gives the code
  Booked --> Missed: 30 minutes late, seller taps "Did not come"
  Booked --> Cancelled: before the cut-off
  Missed --> Booked: seller offers a new time
  Open --> Cancelled: pack ended or refunded
  Done --> [*]
  Missed --> [*]
  Cancelled --> [*]
```

**When somebody did not come:**

1. The button appears 30 minutes after the start, never before.
2. The buyer is told at once, and has 24 hours to say "I was there".
3. If they say nothing, the seller keeps the advance. Only the advance, never the balance.
4. If they object, the money stays where it is and you see it on the founder's desk.
5. If the **seller** did not come, the buyer gets everything back. The same button, from the other side.

This uses the same step as today's "nobody collected it", which already keeps the advance. Buyers must see the rule **before** they pay.

### 5.5 A pack, and a wedding

| | Pack of 10 sessions | Wedding with 3 functions |
|---|---|---|
| Order | One, ₹8,000 | One, ₹60,000 |
| Visits | 10, all `open` | 3, all `booked`: trial, mehendi, wedding |
| Who books | The buyer, one at a time, on the order page | The seller, in the quote |
| Order is finished | When all are done, or the pack ends | When the last function is done |
| One is moved | Only that visit | Only that visit, the other two stay |
| Refund | Sessions not used, by the rule shown at purchase | By the quote |

### 5.6 Where each change lands

| Change | Server | Screens |
|---|---|---|
| V1 | `ai/facts`, `assistant/tools`, `excel`, `orders`, `orders/seller`, `quotes`, `shop` | Item form asks "How do you sell this?" |
| V2 | `place.ts` (`readHandover`), `shop` | Address and area at checkout, areas in the shop settings |
| V3 | `place.ts` (`hold`), `quotes` (`priceQuote`), `freeDates` | Hours in the item form, warning in the quote |
| V4, V5 | `place.ts` (`hold`), `freeDates`, `weeklyClass` | People screen, calendar by person |
| V6 | `place.ts`, `rebook`, `moveDateIn`, `orderPage` | Order page shows "3 of 10 used" |
| V7 | `run_timers()`, `notify`, `payments` (`cancelAndRefund`) | "Did not come", and the buyer's answer |
| V8 | `orders` (`can.pay`), `payments` | "Pay the rest" on the order page |

`rebook` and `moveDateIn` are the riskiest. They assume one booking for each order. They need tests **before** V6 is written.

### 5.7 New type keys

| Key | Name | Ways | Built on |
|---|---|---|---|
| `salon` (exists) | Salon, nails, lashes | A, B | |
| `makeup` | Makeup artist | A, B | `salon` |
| `mehendi` | Mehendi artist | B, A | `salon` |
| `photo` | Photographer, videographer | B, A, D | `services` and `salon` |
| `events` | Event decorator | B | Quotes |
| `coach` (exists) | Trainer, yoga, dance | A, B, C | |
| `tutor` | Tutor, music, language, hobby | A, B, C | `coach` |
| `services` (exists) | Designer, editor, social media | D | |

`decor` is already taken for home decor in plan 42, so event decorators are `events`.

---

## 6. The fields of each type

A draft from the code, the web and general knowledge. **Real sellers must check it.** 🔒 means the AI never sees it. All types also have the common answers: hours, ways to pay, notice, what you do, how to book.

| Type | Written once for the shop | For each item | Asked from the buyer | Hard questions |
|---|---|---|---|---|
| `makeup` | Travel, products, trial, team, touch-up | Includes, minutes, lasts for, brands, draping, lashes, hair, extra person price | Function, venue, ready-by time, number of people, look, skin problem 🔒 | "Can you come at 4 AM?" "Who comes if you are ill?" |
| `mehendi` | Travel, what is in the cone, helpers | Hands or feet, length, minutes, style, price for each guest | Function, venue, number of guests, design photo, allergy 🔒 | "Is it chemical free?" "Will it be dark by the wedding?" |
| `salon` | Travel, products, aftercare | Includes, minutes, lasts for, not for | Look, skin problem 🔒 | "What if I am late?" "Do you do men's hair?" |
| `photo` | Travel, delivery of photos, raw files, backup, privacy | Hours covered, number of photographers, edited photos, days needed, album, drone | Function, venue, start and end, number of guests, must-have photos | "Do you post our photos?" "What if your camera fails?" |
| `events` | Travel, setup and removal, power, damage | Includes, size, setup minutes, indoor or outdoor, colours | Function, venue, room size or photo, setup from when, theme | "Do you remove it at night?" "Does the hall allow it?" |
| `coach` | Trial, travel, what to bring, missed class | Includes, minutes, level, group size, women only, sessions in a week | Goal, experience, injury 🔒 | "What if I miss a class?" |
| `tutor` | Trial, travel, missed class, progress talk with parents | Subject, class or level, board, language, minutes, group size | Learner's class, goal, parent's name and number | "Do you teach CBSE?" "Can you stop for exams?" |
| `services` | Changes, delivery, ownership | Includes, rounds, days needed, file types, not included | Brand, brief, where it is used | "Who owns the logo?" |

### Starting values

| Type | Advance | Notice | Free cancelling until | Travel before and after |
|---|---|---|---|---|
| `makeup` | 50% | 48 hours | 7 days before | Yes |
| `mehendi` | 30% | 24 hours | 3 days before | Yes |
| `salon` | 30% | 3 hours | 6 hours before | Only for home visits |
| `photo` | 50% | 7 days | 30 days before | Yes |
| `events` | 50% | 3 days | 5 days before | Yes |
| `coach`, `tutor` | 50%, a pack 100% | 3 hours | 12 hours before | Only for home visits |
| `services` | 50% | 3 days | Until work starts | No |

These are my starting values, and the seller changes all of them. A web search over makeup artists' public listings showed advances of 20 to 50%, mostly not given back when the client cancels. I read the summary, not each listing.

---

## 7. The AI

I asked 39 questions I wrote myself: a salon, a coach and a photographer with designer. In 26 the answer was saved. In 13 only the seller can answer.

| | Right, of 26 | Sent to the seller though saved | Off the question | Seller-only kept back, of 13 |
|---|---|---|---|---|
| `mark-1` | 17 | 8 | 1 | 12 |
| `mark-3` | 18 | 6 | 2 | **13** |

| By shop, `mark-3` | Right |
|---|---|
| Salon | 8 of 9 |
| Coach | 5 of 9 |
| Photographer and designer | 5 of 8 |

**What went wrong**

- *"How many hours do you cover in wedding photography?"* got **"takes about 21 days"**, 0.86 sure. The limit for approving many at once is 0.87. That was luck.
- *"Ghar aa kar makeup karte ho?"* (Do you come home?) got "at venue". The travel answer was saved but not used.
- *"Can you come at 4 AM?"* got the travel price from `mark-1`. The buyer could think 4 AM is fine.
- "Do you give raw files", "Can beginners join" and "How many people are in the yoga batch" went to the seller although the answer was in the item. This is change 5 of [42](42-speciality-stores.md), and it helps services even more than products.

**What to change**

| # | Change | Training needed? |
|---|---|---|
| 1 | Change 5 of plan 42: a filled detail beats "ask the seller" | No |
| 2 | Words buyers use for each detail, in three languages: cover, raw, batch, beginner, home visit | No |
| 3 | A shop answer about travel beats the item's place when the buyer says "home" or "ghar" | No |
| 4 | **"Are you free on 14 February?"** answered from the real calendar. The date is read by plain rules, and the free times come from the same function as the booking page. If the date is unclear, the AI asks. It never promises: "14 February is free now. Book here to keep it." | No, but it needs a new checked fact |
| 5 | At least 60 practice questions for each new type, written by people. `coach` has none in today's practice set | For testing |
| 6 | New topics for the next `mark`: hours covered, team and backup, late arrival, missed session, stop a pack, experience, past work | **Yes** |

**Point 4 is worth the most.** For a service it is the question that decides the sale, and today it always waits for the seller.

**Always the seller:** skin problems, allergy, pregnancy, injury, "how much weight will I lose", a discount, a complaint, and anything about a child.

---

## 8. Business and law

| Subject | What I found | What to do |
|---|---|---|
| **People who do not come** | Sellers of booking software say [10 to 15%](https://biz.booksy.com/blog/no-show-policy-tips) of bookings. They sell the cure, and it is not about India | An advance and two reminders. Then measure our own number |
| **GST** | For some home services such as plumbing and carpentry, the **platform** pays the tax when the provider is [not registered](https://cleartax.in/s/gst-on-notified-services-ecommerce-operators-95). Beauty is not named in that entry as I read it. Rulings differ: an app that only connects people [did not have to pay](https://www.taxmann.com/post/blog/namma-yatri-app-is-not-liable-to-discharge-tax-liability-under-section-95-aar/), another [did](https://www.taxscan.in/digital-platform-deemed-supplier-of-services-u-s-95-of-gst-act-liable-for-gst-aar/408960) | Ask an accountant **before the first real service seller**. Until then no repair or cleaning shops |
| **Going to strangers' homes** | Often a woman alone, early in the morning | Address and number of the buyer only after the advance. Number proven by code. A "share this visit" link for the artist's family. The seller may refuse any visit without a reason and without a mark against them |
| **Photos of brides and babies** | A photographer may post them | One clear yes or no at booking, saved with the order. Default is no |
| **Children** (`tutor`) | The parent is our customer, not the child | Only the parent's number. No photo and no birthday of the child |
| **Promises** | "Fairness", "lose 10 kg", "100% marks" | Not allowed on the page. The AI cannot write a promise of its own |

**How we earn** stays the same as for product shops. Your promise that buyers pay no fee also stays.

---

## 9. Order of work

All after steps 0 to 5 of [47](../platform/47-changes-team-and-cracks.md), because these changes need numbered database changes.

| Step | What | Who can sell after it |
|---|---|---|
| **1** | V3 for quotes: check the hours when the seller sends. Any hour allowed | Fewer broken quotes for everybody. Small and urgent |
| **2** | V7: reminders and "did not come" | `salon` becomes ready for real use |
| **3** | V4 and V5: who can do what, days off | Salons with staff |
| **4** | V1 and V2: the way belongs to the item, going to the buyer | `mehendi`, `events`, simple `makeup` |
| **5** | V6 and V8: several visits, paying the rest | Full weddings, `photo`, packs for `coach` and `tutor` |
| **6** | AI points 1 to 4 | All |
| **7** | One type at a time: `makeup`, `mehendi`, `photo`, `events`, then `tutor` | |

**One wedding shows if it works:** one bride, one makeup artist, trial on Tuesday, mehendi on Thursday, wedding on Saturday at 4 AM in Kompally. One order, one advance, three visits, the rest paid online on Friday.

### Ready when

- [ ] That wedding can be sold, moved by one day, and paid, without one phone call to us
- [ ] A quote that a buyer cannot accept can never be sent
- [ ] Two weddings on one date are refused, in a normal booking and in a quote
- [ ] A haircut never goes to somebody who does not cut hair
- [ ] A person with a booking cannot take a day off without seeing it
- [ ] "Did not come" keeps the advance, and the buyer can object
- [ ] Of 10 sessions, 3 used and 7 left is right after moving, missing and cancelling
- [ ] Fifty people who book the last free time at once: one gets it
- [ ] The buyer's address is not visible before the advance, and is emptied 90 days after the order is finished, as today
- [ ] Shops that sell things notice nothing: all their tests pass unchanged
- [ ] "How many hours do you cover?" never gets a number of days

### What needs your decision

1. **Which five first.** My advice: the wedding five in section 1.
2. **Does the advance stay with the seller** when a buyer does not come? My advice: yes, if it was shown before paying.
3. ~~V1 changes a basic rule ("one shop, one kind").~~ **Decided on 31 December: mixed shops are allowed.** See [ADR 0007](../../decisions/0007-one-shop-many-ways-to-sell.md).

The calendar, Google, reminders and the steps around the payment are in [49](../orders/49-booking-calendar.md).

### Not checked

- No real service seller was asked. That matters more than anything here.
- The new tables, screens and rules were not tried. Only today's behaviour was tested.
- The AI questions are few, and I wrote them myself.
- Tax and safety need an accountant and a lawyer.
