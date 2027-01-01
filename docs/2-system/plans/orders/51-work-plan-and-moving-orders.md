# 51. The work plan: which order on which day, and moving them

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Written 31 December 2026. Tested and planned, not built.** No app code changed. It is for **every shop that makes things**: boutiques and all speciality stores ([42](../shops/42-speciality-stores.md)), bakeries ([50](../shops/50-bakery-and-food.md)) and projects. Visits and classes by the hour stay in the booking calendar ([49](49-booking-calendar.md)).

You asked: which order must be done on which day, a task list from that, changing it by hand, and what happens to the others when one order is pulled to today.

**The answer in short**

1. **A task list exists already**, in every kind of shop. But it knows only the **pickup** day. A blouse that takes 10 days comes under "Today" on the day the buyer is at the door.
2. An order needs **two dates**. The **promised day** belongs to the buyer. The **work day** belongs to the seller. Today there is only one, so "I will make it today" cannot be said without changing the buyer's date and sending them a message.
3. When the seller pulls an order to today and today is full, the app finds **who can wait without being late**, shows it, and moves them with one tap.
4. **No buyer's promised day is ever changed by this.** If nobody can wait, the app says so and gives three ways out.

---

## 1. What happens today

Tested on a throwaway bakery and boutique on this PC. Test data is deleted.

| # | Situation | Today | |
|---|---|---|---|
| 1 | Paid orders make tasks by themselves: "Start Chocolate cake, for Meera" | Works. Sorted by date. They disappear by themselves when done | ✅ |
| 2 | Blouse with "10 days to make", promised in 10 days | Under "Coming up", and it stays there until the pickup day. The 10 days are only words for buyers | ❌ |
| 3 | An order not finished yesterday | "It is late", at the top | ✅ |
| 4 | "I will make Riya's cake today", pickup stays Tuesday | **Impossible.** Only the promised date can be moved | ❌ |
| 5 | Riya's date is moved to today, and today has room | Moved, and Riya is told | ✅ |
| 6 | The same, but today is full | "Full". Nothing moves, nothing is offered | ❌ |
| 7 | The seller tries three days for Riya | Three times, **three messages** planned for Riya | ❌ |
| 8 | Own task "Buy strawberries for Meera", tied to her order, and the order moves to today | The task stays on tomorrow | ❌ |
| 9 | That order is cancelled | The strawberries stay on the list | ❌ |
| 10 | Zee: "What should I make today?" | Right answer: late first, then today, then the next two days | ✅ |
| 11 | Zee: "Move Riya's order to today" | Asks to confirm, then changes the **buyer's** date | Half |
| 12 | Zee: "Make Riya's cake today and push the others" | "I am not sure what you want" | ❌ |

So the list is a good **reminder of pickups**. It is not yet a **plan of work**.

---

## 2. Two dates, not one

| | **Promised day** | **Work day** |
|---|---|---|
| Means | The buyer gets it | The seller makes it |
| Who sees it | Buyer and seller | **Only the seller** |
| Who may change it | Both must agree | The seller, any time |
| Message to the buyer | Yes | **Never** |
| In the database | `orders.due_at`, exists | New |

Between them is a **window**. The work may move freely inside it, and never outside.

```mermaid
flowchart LR
  A["Earliest day<br/>cloth and sizes are here,<br/>or cake is still fresh at pickup"] --> W["Work day<br/>somewhere in between"]
  W --> L["Latest day<br/>it still gets finished in time"]
  L --> P["Promised day and hour"]
```

| | Earliest | Latest | Put first on |
|---|---|---|---|
| **Cake** | Pickup minus the days it stays fresh, usually 1 or 2 | Same day. If the pickup is before 1 pm: the day before | The latest day with room, so it is fresh |
| **Blouse, saree work** | Sizes confirmed and cloth here | Two days before pickup, so there is time to correct it | The earliest day with room |
| **Jewellery, decor, gifts made to order** | After the payment | One day before. With courier: one more | The earliest day with room |
| **Ready in stock** | | | No making. Only "Pack" on the day |
| **Project** | After the brief | Two days before | Spread over the days |

These are starting values. The seller can change them for each item. They are my guess, so ask a real tailor and a real baker.

### Bigger work has steps

A cake is one step. A bridal blouse is not. Each kind of shop gets a ready list, and the seller may use only one step.

| Shop | Ready steps |
|---|---|
| Bakery | *Make it*. For theme cakes: *Bake* the day before, *Decorate* on the day |
| Boutique | *Cut and stitch*, *Trial* (if there is one), *Finish and iron* |
| Jewellery, decor | *Make it*, *Pack* |
| Projects | *First version*, *Changes*, *Final files* |

A later step can never sit before an earlier one. Six steps at most, so the list stays a list.

### How much fits into one day

The same weights as in [50, section 4.3](../shops/50-bakery-and-food.md#43-how-much-fits-into-a-day): quick 1, normal 2, half a day 4, nearly the whole day 8. A normal day holds 8. The seller can change it for one day, as today.

---

## 3. From payment to the task list

```mermaid
flowchart TD
  P["Advance is paid"] --> S["Steps are made from the item"]
  S --> B{"Anything missing?<br/>sizes, cloth, eggless answer"}
  B -- yes --> W["Task: get it first.<br/>A day is kept for the work"]
  B -- no --> D["Find a work day inside the window"]
  W --> D
  D --> R{"A day has room?"}
  R -- yes --> L["On the list of that day"]
  R -- no --> M["Make room, section 4"]
  M --> L
  L --> T["Seller ticks the step"]
  T --> N{"Last step?"}
  N -- no --> L
  N -- yes --> F["Asks: mark it ready, with a photo?"]
  F --> H["Hand over on the promised day"]
```

- The seller does **nothing** to get this list. It comes from the orders.
- The first tick starts the work. For a cake that also locks the order ([50, section 4.4](../shops/50-bakery-and-food.md#44-one-order-from-start-to-end)).
- If the order is cancelled, its work steps leave the list. Own tasks tied to it are **asked about**: "Buy strawberries: still needed?" One stays always: "Give the cash back", which the app itself writes on that list.
- If the promised day changes, the window moves, and the steps find new days.

**Later, not in the first version:** before a buyer pays, the shop can check that a work day is really free. Today it only counts pickups for each day. Five cakes for Saturday 10 am are all Friday's work, and today nobody notices.

---

## 4. "I want to do this one today"

The heart of your question. First the app must know what the seller means, because these are two different things:

| The seller means | Buyer's date | Buyer is told | Go to |
|---|---|---|---|
| "I **make** it today" | Stays | No | 4.1 |
| "The buyer **gets** it today" | Changes | Yes, and must agree | 4.4 |

The button says **"Make it today"**. The other one sits below it: "Change the buyer's date".

### 4.1 The flow

```mermaid
flowchart TD
  A["Seller taps 'Make it today' on Riya's order, or tells Zee"] --> C{"Possible at all?"}
  C -- no --> C1["Says why: cloth not here,<br/>sizes missing, not paid,<br/>cake would not be fresh"]
  C -- yes --> R{"Room today?"}
  R -- yes --> S["Moved. 'Undo' for a while"]
  R -- no --> F["Look for who can wait"]
  F --> G{"Found, and nobody is late?"}
  G -- yes --> V["Shows the change:<br/>Divya's cake goes to Friday.<br/>The pickup stays on time"]
  V --> Y{"Seller"}
  Y -- "Do it" --> S
  Y -- "Choose another" --> F
  Y -- "Leave it" --> Z["Nothing changes"]
  G -- no --> X["Nobody can wait. Three ways:"]
  X --> X1["Work more today:<br/>10 of 8, shown in orange"]
  X --> X2["Ask one buyer<br/>for a later day, 4.4"]
  X --> X3["Leave Riya where she is"]
  X1 --> S
```

### 4.2 Who has to wait: the five rules

1. **Move as few orders as possible.** A list that jumps around is not trusted.
2. **Whoever has the most time left waits first.** Not who paid less, and not who complains less.
3. **Never past the latest day.** So no buyer is late because of this.
4. **Never touch** what has been started, what the seller has fixed with the pin 📌, and closed days.
5. **If the next day is full too, the same rule goes on there**: Divya to Friday, so Neha to Saturday. At most three orders move. More than that is not help, it is chaos.

### 4.3 A real example

I ran these three through the rule. A day holds 8.

| Order | Size | Work day now | Latest day |
|---|---|---|---|
| Ananya, 2 kg | 2 | Thu | Thu |
| Kavya, theme cake | 4 | Thu | Fri |
| Divya, 2 kg | 2 | Thu | Fri |
| Arjun, theme cake | 4 | Fri | Fri |
| Neha, 2 kg | 2 | Fri | Sat |
| **Riya, 2 kg** | 2 | **Sat** | Sat |

Thursday is full with 8. The seller pulls **Riya to Thursday**:

| Case | Answer | Why |
|---|---|---|
| **As above** | **Divya to Friday.** One order moves | Friday has 6, so 2 fit. Kavya's 4 do not fit there. Ananya cannot wait |
| Friday also has one more normal cake | **Divya to Friday, Neha to Saturday.** Two move | Friday was full, and Neha can wait until Saturday |
| The same, and the seller has fixed Neha 📌 | **Nobody can wait.** The three ways are shown | The app does not break the pin, and does not make anybody late |

### 4.4 When the buyer's date changes

Today the seller moves the date and the buyer is only told. For a birthday cake or a wedding blouse that is wrong: the birthday does not move.

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant B as Buyer
  S->>A: Asks: Neha on Sunday, not Saturday?
  A->>A: Keeps a place on Sunday, Saturday stays promised
  A->>B: "Asha asks: Sunday 4 to 5 pm? Yes / No / Write to the shop"
  alt Buyer says yes
    B->>A: Yes
    A->>A: New promised day, work day found again
    A-->>S: Neha said yes
  else Buyer says no
    B->>A: No
    A-->>S: Saturday stays. Find another way
  else No answer
    A-->>S: After 4 hours: "No answer. Call Neha?"
    A->>A: After 24 hours the question ends. Saturday stays
  end
```

- **The buyer is always asked**, for an earlier or a later day or hour. Decided by the owner on 31 December 2026.
- **Silence is never a yes.** The old date stays.
- "**We already agreed**": the seller spoke on the phone, ticks this, and the date changes at once. The buyer gets one message with the new date.
- If the shop simply cannot make the old date, the buyer gets a third answer: **"No, cancel, all money back"**. That is what a cancelling shop pays already.
- One message for each question, not for each try. The seller can try days freely before sending.
- For the seller this is one line on Home: "Waiting for Neha's answer".

### 4.5 What else can start a shift

| What happens | What the app does |
|---|---|
| Not finished last evening | Stays on top as "left from yesterday" and counts into today. If today is too full: "Today has 11 of 8. **Make room?**" |
| The seller closes a day | "3 works sit on Friday." The same rule finds new days before it is closed |
| A buyer cancels | A gap. Nothing is pulled forward by itself. "Friday has room" |
| The cloth comes late | The earliest day moves. If the latest day passes: "Ask the buyer for a new date" |
| A helper is ill | The seller sets today to 4. "Make room?" |
| A new urgent order | Found at booking: the buyer sees only days that work |

**The one rule behind all: the app suggests, the seller taps.** Nothing moves alone. The owner decided this on 31 December 2026.

---

## 5. By hand

| The seller wants | How |
|---|---|
| Another day for one work | "Move" on the line: Today, Tomorrow, or a day. Full days say so before the tap |
| Another order inside the day | Arrows up and down, on a laptop also by dragging. Normally the next pickup hour is on top |
| This one must not move | Pin 📌 |
| More or less on one day | Limit of the day, exists already |
| Add something of their own | "My own list", exists. Can be tied to an order, and then **moves with it** |
| Take back the last change | **Undo**: everything that moved goes back together, until one of them is started, or until the end of the day |
| See what was changed | "Riya to today, Divya to Friday. Asha, 10:42" |

### Zee can do it too

| The seller says | Zee |
|---|---|
| "Make Riya's cake today" | Shows the change of 4.1. One tap |
| "Push the others" | Shows who waits |
| "Riya wants it today" | Asks: "Shall I change Riya's pickup to today?" That is 4.4 |
| "I am ill tomorrow" | "4 works sit on tomorrow." Shows new days, and who must be asked |
| "What do I do today?" | Exists. New: by work day, not by pickup day |
| "Aaj Riya ka cake banana hai" | The same in the languages that Zee knows |

If it is not clear whether the seller means *make* or *give*, Zee asks. It never guesses about a buyer's date.

---

## 6. Screens

**One new screen, "Plan"**, and Home gets better. In a bakery this screen **is** the baking list of [50, section 6.2](../shops/50-bakery-and-food.md#62-the-sellers), so it is built once.

```text
 ┌──────────────────────────────────────────┐   ┌─────────────────────────────────┐
 │ Plan         [Day]  Week                 │   │ Make Riya's cake today?         │
 │ ‹  Today, Thu 7 Jan            8 of 8  › │   │                                 │
 │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓                         │   │ Today is full. One must wait:   │
 │                                          │   │                                 │
 │ LEFT FROM YESTERDAY · 0                  │   │  Divya, 2 kg                    │
 │                                          │   │  Today  →  Friday               │
 │ ☐ Ananya · 2 kg chocolate, EGGLESS       │   │  Pickup stays Fri, 5 pm ✓       │
 │   pickup today 6 pm            [Move]    │   │                                 │
 │ ☐ Kavya · unicorn cake         📌        │   │  Riya                           │
 │   pickup Sat 11 am             [Move]    │   │  Saturday  →  Today             │
 │ ☐ Divya · 2 kg hazelnut                  │   │  Pickup stays Sat, 5 pm         │
 │   pickup Fri 5 pm              [Move]    │   │  No message is sent             │
 │                                          │   │                                 │
 │ TO HAND OVER TODAY · 1                   │   │ [ Do it ]   [ Choose another ]  │
 │   Ananya · 6 pm · ₹600 to come           │   │ [ Leave it ]                    │
 └──────────────────────────────────────────┘   └─────────────────────────────────┘
```

| Screen | Change | Size |
|---|---|---|
| **Plan**, day | List by work day, how full it is, tick, move, pin | Medium |
| **Plan**, week | Seven lines with "6 of 8". A tap opens the day | Small |
| **Make it today** | The preview above | Medium |
| Home | "Today" means **work** of today, "To hand over" is its own group | Small |
| Order | Work day beside the promised day. "Make it today", "Change the buyer's date" | Small |
| Item form | "How long before the pickup must it be finished?" and the weight | Small |
| Buyer's order page | "Asha asks for Sunday": yes, no, write | Small |

### What a helper may do

Decided by the owner on 31 December 2026: a helper moves work **and** may ask a buyer for a new date.

| | Helper | Owner |
|---|---|---|
| See the plan, tick, pin, "Make it today", Undo | ✅ | ✅ |
| Ask a buyer for a new date, yes or no | ✅ new, today only the owner | ✅ |
| Offer "No, cancel, all money back" in that question | ❌ it can cost money | ✅ |
| Tick "We already agreed" | ❌ it changes the date without the buyer's yes | ✅ |
| Close a day, change its limit | ❌ as today | ✅ |
| See money | ❌ as today | ✅ |

The two ❌ in the middle were confirmed by the owner on 31 December 2026: **owner only**. The owner sees on Home: "Ravi asked Neha for Sunday". The question keeps who asked.

In the code: a new right, `ask_date`, for owner and helper. Changing a date directly keeps the owner's right that it has now (`edit_shop`). Zee follows the same rights.

---

## 7. How it works inside

### 7.1 One move, from tap to saved

```mermaid
sequenceDiagram
  participant W as Screen or Zee
  participant S as Server
  participant D as Database
  W->>S: Try: Riya to today
  S->>D: Read open work from today to 60 days
  S->>S: Find who waits. Nothing is saved
  S-->>W: Divya to Friday, and the plan's version
  W->>S: Do it, with that version
  S->>D: Lock this shop's plan
  S->>D: Is the version still the same?
  alt Same
    S->>D: Save all moves together, and one line of history
    S-->>W: Done, with Undo
  else Somebody changed it
    S-->>W: "The plan has changed. Look again", with a new suggestion
  end
```

Owner and helper may tap at the same second. The second one sees the new plan, and no day is filled twice.

### 7.2 The search

No AI is used for this, only counting. It is the same each time, free, and can be explained.

I tested the rule outside the app and compared it with **every possible answer** for small shops:

| Test | Result |
|---|---|
| 20,000 random shops | 0 wrong moves, 0 solutions missed, never more moves than needed |
| 8,000 **very full** shops, where somebody has to wait | 1,503 solved, 6,497 truly impossible. **0 missed, 0 wrong.** One order had to move in 1,085, two in 418 |
| 400 orders in 60 days | Middle 0.2 ms, slowest 221 ms |

My first version searched without a limit. In one full shop it took **5.5 seconds** to say no. So the search stops after three moved orders or 3,000 tries, and then shows the three ways out.

### 7.3 The database

**A draft.** It loads without a fault on our database design. No code uses it yet.

```sql
create table order_work (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  step smallint not null check (step between 1 and 6),
  name text not null check (length(btrim(name)) between 1 and 60),
  work_on date not null,
  first_on date not null,
  last_on date not null,
  size smallint not null check (size between 1 and 8),
  place smallint,                       -- order inside the day, only if changed by hand
  fixed boolean not null default false, -- the pin
  done_at timestamptz,
  check (first_on <= last_on),
  foreign key (store_id, order_id) references orders(store_id, id),
  unique (order_id, step)
);
create index order_work_day_idx on order_work (store_id, work_on) where done_at is null;

create table plan_changes (             -- history and Undo
  id bigint generated always as identity primary key,
  store_id uuid not null references stores(id),
  who uuid not null references users(id),
  why text not null,                    -- 'pulled', 'day_closed', 'by_hand', 'undo'
  moves jsonb not null,                 -- [{"work":"…","from":"2027-01-07","to":"2027-01-08"}]
  undone_at timestamptz,
  created_at timestamptz not null default now()
);

create table date_questions (           -- "Sunday instead of Saturday?"
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  new_due_at timestamptz not null,
  reason text,
  asked_by uuid not null references users(id),
  can_cancel boolean not null default false,
  status text not null default 'asked' check (status in ('asked','yes','no','ended','cancelled')),
  ends_at timestamptz not null,
  foreign key (store_id, order_id) references orders(store_id, id)
);
create unique index one_date_question on date_questions (order_id) where status = 'asked';
```

- All three get the same wall between shops as every other table.
- **Why not in the existing `tasks` table?** That is the seller's own list. Zee, the 200 limit and the delete button use it in about a dozen places. One forgotten place, and a seller deletes the work of a paid order.
- `work_on` **may** be after `last_on`, if the seller wants that by hand. Then the line is red: "Too late for the pickup".
- The plan's version is the number of the newest line in `plan_changes`.
- The daily limit is the one that exists. Used places are counted from `order_work`, not stored twice.
- `date_questions` works like the price question that exists: ask, wait, yes or no.
- **Old orders** get one step when this starts: work day = pickup day, size 1. So nobody's list is empty on that day.

### 7.4 What stays as it is

Order states, money, refunds, codes, the pickup limit, and the AI answers to buyers. The AI never tells a buyer the work day. "Is it ready?" is answered from the order's state, as today.

---

## 8. Every kind of shop

| | Bakery | Boutique and speciality | Projects | Visits, classes |
|---|---|---|---|---|
| Task list from orders | ✅ exists | ✅ exists | ✅ exists | ✅ appointments |
| Work day and window | New | New | New | **No.** The hour is the work |
| Room to move | Small, 1 or 2 days | Large, a week or more | Large | Section 4.4 of [49](49-booking-calendar.md#44-moving-and-cancelling) |
| Typical shift | Within the day, or by one day | Many small ones. Wedding season is the hard time | By days | A new hour, the buyer agrees |

**One engine, and the shop type only gives other starting values.** That is rule 3 of our own rules, and your wish to change no base for each kind of shop.

In a **mixed shop** ([ADR 0007](../../decisions/0007-one-shop-many-ways-to-sell.md)) works and visits share the day. The seller sets a smaller limit on days with many visits. We do not calculate that alone in the first version.

---

## 9. What can go wrong

| Case | What happens |
|---|---|
| The whole week is full | "Nobody can wait", and the first day with room is named |
| One work is bigger than a day | Split into steps, or the seller works more. Shown in orange |
| The buyer pays late, and the window is over | The order needs a new promised day **before** the payment. A payment page lives only minutes, so this is rare |
| A pin on everything | Nothing can wait. The app says: "5 are pinned" |
| Sizes are still missing on the work day | The task becomes "Get Sana's sizes, or the 14th is not possible" |
| Moving Riya, and Riya cancels in the same second | The version has changed. Look again |
| Undo, but Friday is full by now | The undo is not possible, and says why. The seller moves by hand |
| Two steps of one order | In one shift only one of them moves, so they cannot swap their order. **This part is not in my test** |
| Midnight | Days are counted in Indian time, as everywhere |

---

## 10. Order of work

It joins step 1 and 2 of [50, section 13](../shops/50-bakery-and-food.md#13-order-of-work), because the baking list needs it.

| Step | What | Result |
|---|---|---|
| **1** | `order_work` with one step for each order, Plan by day, "Move", pin | The list shows **work**, not pickups |
| **2** | "Make it today", preview, Undo, day closed, left from yesterday | Your question is solved |
| **3** | Ask the buyer for another date | No more dates changed without a yes |
| **4** | Own tasks move with their order, Zee's new sentences | By voice, with floury hands |
| **5** | Several steps, week view | Boutiques with trials |
| **6** | A buyer sees only days with room for the **work** | No more overbooked Fridays |

Later, if asked: who of the helpers does what, printing the list.

**Compared with others:** a bakery tool lets the shop set [a limit for each day and hour, and notice for each product](https://www.birdchime.com/solutions/bakeries). A tailoring tool shows [stages and new trial dates](https://www.softwaresuggest.com/us/tailobill-tailor-billing). In a short search I found none that says it shows **who can wait** when one order is pulled forward. That does not prove that none does it.

### Ready when

- [ ] A 10-day blouse is under "Today" on the day it must be cut, not on the pickup day
- [ ] "Make it today" sends **no** message to any buyer
- [ ] The three cases of section 4.3 give exactly these answers
- [ ] No move ever puts a work after its latest day, unless the seller does it by hand
- [ ] Undo puts back all moved orders together
- [ ] Owner and helper tap at the same second: one wins, the other sees the new plan
- [ ] A buyer who does not answer keeps the old date
- [ ] A helper can ask a buyer for a date, but cannot change it without the buyer's yes, and cannot offer money back
- [ ] Cancelling an order clears its work, and asks about its own tasks
- [ ] 400 open orders: the preview is there in under half a second
- [ ] Salons and coaches: all their tests pass unchanged

### What needs your decision

1. ~~Suggest and tap, or move by itself?~~ **Decided by the owner on 31 December 2026: suggest, then tap.** The app shows who can wait, and nothing moves until the seller taps.
2. ~~Must the buyer say yes to a new date?~~ **Decided by the owner on 31 December 2026: yes, always ask**, for an earlier or a later day. No answer keeps the old date. The seller can tick "We already agreed".
3. ~~May a helper move work?~~ **Decided by the owner on 31 December 2026: yes, and a helper may also ask a buyer for a new date.** "We already agreed" and "all money back" are only for the owner.

### Not checked

- No tailor or baker was asked. The windows in section 2 and the size of 8 a day are guesses.
- The new tables load, but no code has used them, and the screens are sketches. Only the search was tried, outside the app.
- Orders with several steps and mixed shops were not in the search test.
- Zee's new sentences were not tested in other languages.
