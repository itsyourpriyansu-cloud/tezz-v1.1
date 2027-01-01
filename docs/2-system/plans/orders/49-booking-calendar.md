# 49. Booking calendar, Google Calendar, reminders and mixed shops

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Written 31 December 2026. A plan, not built.** It continues [48](../shops/48-service-sellers.md) (service sellers). Only this file and small notes in other files changed. No app code changed.

You asked for five things: mixed shops, an AI that understands the calendar and sends a booking link, the right order of steps around the payment, a link to Google Calendar, and reminders for buyer and seller. You also asked what is missing. That is section 9.

**The answers in short**

| Question | Answer |
|---|---|
| Before or after payment? | **The time is held before the payment. It is booked only after the bank says yes.** Google and the reminders come after that, never before |
| Who decides if a time is free? | **Our own database**, always. The AI and Google never decide |
| How does the AI know the calendar? | It does not learn it. Code reads the day from the message and asks the database at that moment |
| Google? | Our bookings are copied into Google. Google tells us only when the seller is busy, not why |
| Reminders? | Buyer: one the day before, one two hours before. Seller: one list each evening |
| Do we use Cal.com itself? | No. We copy its good ideas. We already have the hard part: holding a time |

---

## 1. Mixed shops

**Your decision, 31 December: one shop may sell in several ways.** The record is [ADR 0007](../../decisions/0007-one-shop-many-ways-to-sell.md).

*Example:* a bridal shop sells lehengas (made to order), earrings (from stock), bridal makeup (a visit) and a makeup course (video).

| Rule | Why |
|---|---|
| **The way of selling belongs to the item**, not to the shop | `offerings.kind` exists already, but the code still asks the shop's type in 23 places |
| The shop's type gives only the starting values, the words and the AI's subjects | A new item starts with good settings |
| **A booked time is always its own order.** Goods go in the bag, bookings do not | A parcel and a visit have other dates, other refund rules and other endings. Mixed in one order, one cancelled visit would block a parcel |
| Only a quote may hold both, such as "lehenga and makeup" | The seller sets one price and one rule by hand |
| The refund rule is frozen for each order from its item | A stitched blouse: until cutting. A visit: until the cut-off hour |
| Goods use up places for each day. Visits use up a person's time | Two separate limits, as today |
| One food item means the whole shop needs its food licence number | The law looks at the seller, not the item |
| The page shows two groups: **Buy** and **Book** | With only one group, no headings |
| The seller sees one day list: parcels, pickups and visits together | One place to look in the morning |

**What the buyer notices:** for earrings and a makeup visit they pay twice. That is said before the first payment.

---

## 2. What I tested

On this PC, with throwaway databases, which are removed.

| # | Test | Result | Good? |
|---|---|---|---|
| 1 | 50 people tap the same last time at once | 1 got it, 49 were told it is taken. 1 second for all | ✅ |
| 2 | Asha holds a time and does not pay. The hold ends. Banu takes it and pays. Then Asha's money arrives | Banu keeps the time. Asha's order is cancelled and one refund starts by itself | ✅ |
| 3 | **Free times for 45 days**, salon with 10 people and 4,001 bookings | **1.9 to 2.8 seconds.** For one day 0.02 to 0.04 | ❌ |
| 4 | The same question, answered by reading all bookings once and working in memory | **0.03 seconds**, and the same 196 free times | ✅ |
| 5 | A small reader for days in English, Hindi and Telugu, 40 sentences | 39 right. Wrong: "kal **aayi thi**" (I came yesterday) was read as tomorrow | Promising |
| 6 | 18 booking questions to today's AI | 13 went to the seller, 5 got an answer from the shop's opening hours or saved booking text. **None got a free time or a link** | ❌ |

- Test 3 is the most important. The buyer's calendar asks for 45 days, so a busy salon would feel broken. 200 people at once did not finish within my one-minute limit.
- Test 4 ran without the walls between shops, so the real number will be a little higher.
- I wrote both the reader and its sentences in test 5. Real buyers will score lower.

**Also found by reading the code**

| Gap today | Why it matters |
|---|---|
| **The seller cannot enter a booking taken by phone.** Only a whole day can be closed | The biggest cause of double bookings for a real salon |
| **A buyer cannot move their own booking.** They can only cancel or write | Moving should be easier than not coming |
| No reminder exists for a visit | Section 7 |
| **3,000 WhatsApp messages a month is the limit for all shops together**, and after that messages stop silently | One salon with 200 bookings needs about 826. Four such salons would use it up |
| The message sender takes every kind of job it finds, and closes those it has no text for | A new "copy to Google" job would be thrown away. It must be excluded first, as `channel.%` is |

---

## 3. The whole picture

```mermaid
flowchart LR
  B["Buyer in Instagram, WhatsApp or our page"] --> I["Inbox"]
  I --> R["Day reader, plain code"]
  R --> F["Free times"]
  F --> D["Draft with times and link"]
  D --> S["Seller taps Send"]
  S --> P["Calendar page"]
  B --> P
  P --> H["Hold the time"]
  H --> C["Pay at Cashfree"]
  C --> K["Booked"]
  K --> G["Copy to Google"]
  K --> M["Reminders"]
  K --> T["Seller's day list"]
  DB[("Our database, the only truth")] --- F
  DB --- H
  DB --- K
  GB["Google: busy times only"] -.-> DB
```

| Part | Exists? | Work |
|---|---|---|
| Hold, pay, book, late money, refund | **Yes, tested** | None |
| Free times | Yes, slow | Rewrite one function |
| Person's hours, days off, travel | Planned in [48](../shops/48-service-sellers.md) V2 to V5 | As planned |
| Phone bookings and blocked time | No | Uses `time_off` from 48 |
| Day reader and drafts with times | No | Small, plain code |
| Reminders | No, but messages with a later time exist | Small |
| Google | No | Medium. The sign-in copies how Instagram is connected |

---

## 4. Before and after the payment

### 4.1 The normal booking

```mermaid
sequenceDiagram
  participant B as Buyer
  participant S as Our server
  participant D as Database
  participant C as Cashfree
  participant W as Worker
  B->>S: Opens the link, picks Friday 17:00
  S->>S: Is the seller busy in Google right now? Waits 2 seconds at most
  B->>S: Name, number, yes
  S->>D: One step: order and hold
  D-->>S: Held, or "just taken, here are 3 others"
  S-->>B: "Kept for you for 5 minutes. Pay ₹500 advance"
  B->>C: Pays
  C->>S: Paid, with a signature we check
  S->>D: Held becomes booked
  S-->>B: Booked page, "Add to my calendar"
  D->>W: Jobs: tell both, copy to Google, plan reminders
```

| Moment | What is true | What the buyer sees |
|---|---|---|
| Looking at times | Nothing is kept | Free times |
| Tapped "Continue" | **Held**, 5 minutes with Cashfree, 20 with the seller's own UPI | A clock counting down |
| Bank says yes | **Booked** | "Booked!", place, rule for cancelling |
| Bank says no | Still held while time is left | "Try again" |
| Clock ran out | Free again | "Your time is free again. Nothing was charged" |
| Money arrives late | Booked if the time is still free. If not, **refunded by itself** | The reason, in plain words |

**Why not pay first and choose the time after?** Two people could pay for the same hour, and one needs a refund that takes days. **Why not book first and pay after?** People would block Saturday and never pay.

Cal.com works in the same direction. A kept time lasts [5 minutes](https://cal.com/docs/api-reference/v2/slots/reserve-a-slot.md) by default there, and with [Cal Pay](https://cal.com/help/cal-pay) the booking is made only after the payment.

### 4.2 The other four cases

| Case | Before the payment | After it |
|---|---|---|
| **Seller wants to say yes first**, such as bridal makeup | Buyer asks for a time. Nothing is held. Seller taps yes, then it is held for the buyer and the payment link goes out. The time given to pay: 2 hours, or 20 minutes if the visit is today | Booked |
| **Quote** | The seller chooses date and time in the quote. It is held when the buyer says yes and goes to pay | Booked |
| **Free first talk or trial class** | No payment. The number is proven by a code instead. One open free booking for each number | Booked at once |
| **Pack of 10** | Buyer pays for the pack | **Then** picks times, one at a time, on the order page. Here the payment comes first, because no time is taken yet |

Cal.com also sends the payment link [only after the host says yes](https://cal.com/help/events/paid-events).

### 4.3 The life of a booking

```mermaid
stateDiagram-v2
  [*] --> Asked: seller must say yes first
  [*] --> Held: buyer picked a time
  Asked --> Held: seller says yes
  Asked --> Gone: no answer in 24 hours
  Held --> Booked: bank says paid
  Held --> Gone: clock ran out
  Booked --> Booked: moved
  Booked --> Done: visit finished
  Booked --> Missed: did not come
  Booked --> Cancelled: by buyer or seller
  Gone --> [*]
  Done --> [*]
  Missed --> [*]
  Cancelled --> [*]
```

`Asked` is new. Everything after `Booked` is in [48, section 5.4](../shops/48-service-sellers.md#54-the-life-of-one-visit).

### 4.4 Moving and cancelling

- **Buyer moves:** on the order page, until the cut-off hour, at most twice. The new time is taken first and the old one given back in the same step. If the new one is just gone, the old one stays. The advance moves along.
- **After the cut-off:** the buyer can still ask, and the seller decides.
- **Seller moves:** the buyer is always asked, and may accept, choose another time, or cancel with **everything** back. No answer keeps the old time, unless the seller ticks "We already agreed". Same rule for every shop: [51, section 4.4](51-work-plan-and-moving-orders.md#44-when-the-buyers-date-changes).
- **Seller cancels:** everything back. The app does this today.

---

## 5. The AI and the calendar

**The AI does not memorise the calendar.** A calendar changes every minute, so anything learned is wrong soon. It does what a good receptionist does: hears "Friday evening", looks in the book, then speaks.

### 5.1 The steps

```mermaid
flowchart TD
  M["'Friday shaam ko makeup ke liye free ho?'"] --> X{"Danger, complaint, or another person's booking?"}
  X -- yes --> SE["To the seller"]
  X -- no --> Q["Subject: asks for a free time"]
  Q --> I{"Which item?"}
  I -- unclear --> A1["Ask: which service?"]
  I -- clear --> W{"Day read safely?"}
  W -- "no day" --> A2["Next 3 free times and the link"]
  W -- "two meanings" --> A3["Ask: 8 January or 15 January?"]
  W -- yes --> F["Ask the database now"]
  F -- free --> G["Up to 3 times and the link"]
  F -- full --> H["Say it is full, 3 nearest times and the link"]
  G --> S["Seller taps Send"]
  H --> S
  A1 --> S
  A2 --> S
  A3 --> S
  S --> R{"Times still free?"}
  R -- yes --> OUT["Sent"]
  R -- no --> F
```

**What the buyer reads:** "Yes, Friday 8 January is free at 5:00 and 6:30 pm. Choose here and pay ₹500 to book it: *link*. The time is yours after the advance."

### 5.2 The rules

1. **The AI never writes a time by itself.** The sentence has a blank, and only the database fills it, as prices work today.
2. **It never says "booked" or "kept for you"** before the bank does.
3. **When a day has two meanings, it asks.** "Next Friday" can be this week or the week after. "Kal" is yesterday or tomorrow, so the word for past or future in the sentence decides. Without one, ask.
4. The date is always written out, "Friday 8 January". Then the buyer sees a wrong reading at once.
5. Times are checked **again when the seller taps Send**. A draft with times is old after 15 minutes.
6. The link always opens the live calendar. Even an old message cannot book a taken time.
7. "Move my booking", "cancel" and "I am late" are three separate subjects. Moving and cancelling get the buyer's own order link, only if the chat is tied to that order. Late goes to the seller at once.
8. Festival names (Diwali, Ugadi) come from a small list of dates for each year. Not on the list: ask for the date.
9. The seller still taps Send, as [ADR 0003](../../decisions/0003-local-classifier-human-approval.md) says. A booking link is the safest message to send by itself one day, but that needs its own decision.

### 5.3 The link

`/@handle/item/<id>?date=2027-01-08&at=17:00&from=<chat>`

- `from` exists today for quotes and orders. It ties the booking to the chat, works 14 days, and holds no name or number.
- The day opens by itself, the time is marked, and the buyer only confirms.
- **Sending a link holds nothing.** Otherwise ten curious people would empty a Saturday.
- An item can have a short link for the Instagram bio: `/@handle/book`.
- WhatsApp has its own [booking forms](https://developers.facebook.com/blog/post/2024/02/27/appointments-with-whatsapp-flows/) inside the chat. Later, maybe: they work only in WhatsApp, and one page works everywhere.

### 5.4 Finding free times fast

```mermaid
flowchart LR
  A["Person's hours"] --> E["For each day and person: open hours minus everything busy"]
  B["Bookings and holds"] --> E
  C["Days off and phone bookings"] --> E
  D["Group classes"] --> E
  G["Busy in Google"] --> E
  E --> F["Keep gaps long enough for service, clean-up and travel"]
  F --> H["Drop those too soon, too far, or over the day's maximum"]
```

One read for each list, then work in memory. Today the database looks again for every half hour of every day and every person. The function keeps its name and its answer, so no screen changes. The old and the new way must give the same times in a test before the old one goes.

**The final word stays with `no_double_booking`** in the database. The list of free times may be a few seconds old. The hold never is.

---

## 6. Google Calendar

### 6.1 Who does what

| | Our calendar | Google |
|---|---|---|
| Decides who gets a time | **Yes** | Never |
| Shows bookings | Yes | A copy, in its own calendar called "TheZeroApp" |
| Knows the seller's private life | No | Tells us only "busy 3 to 4 pm", no title, no names |
| Works without the other | **Yes** | |

Google is optional. A seller without it loses nothing important.

### 6.2 What we ask permission for

Google has narrow permissions for exactly [these two needs](https://developers.google.com/workspace/calendar/api/auth):

| Permission | Allows | Does not allow |
|---|---|---|
| `calendar.app.created` | Making our own extra calendar and changing events in it | Seeing or changing the seller's other events |
| `calendar.freebusy` | Seeing when the seller is busy | Titles, guests, places |

Asking for all calendars would be easier to build and wrong. Sellers would be right to refuse it.

### 6.3 Connecting

```mermaid
sequenceDiagram
  participant P as Seller or staff member
  participant S as Our server
  participant G as Google
  P->>S: Connect Google Calendar
  S-->>P: Google's own page, with a signed ticket good for 30 minutes
  P->>G: Signs in and ticks both permissions
  G->>S: A code that works once
  S->>G: Code for a key
  S->>S: Lock the key with AES, tied to this shop and person
  S->>G: Make the calendar "TheZeroApp"
  S->>G: Copy coming bookings, ask for busy times
  S-->>P: "Connected. 2 clashes found" or "No clashes"
```

- The pattern exists: `src/modules/channels/connect.ts`. The same signed ticket, the same lock, the same daily check, the same "connect again" state. No new package.
- **Each person connects their own.** Then Priya's dentist blocks only Priya.
- If the person unticks one permission, the other still works, and the screen says what is missing.
- Turning it off deletes the key here and at Google. Our calendar there stays, unless the seller asks to remove it.

### 6.4 Bookings to Google

- A booking makes one job. The job writes one event. We choose the event's number ourselves, so trying again [never makes two](https://developers.google.com/workspace/calendar/api/guides/create-events).
- **What is written:** the item, the order number, start, end, and a link to our app. **Not written:** buyer's name, phone, address, notes, or price. The seller taps the link for these.
- The buyer is **never added as a guest**. We do not have their email, and Google would write to them.
- Moved or cancelled changes the same event.
- If the seller changes the copy inside Google, **nothing changes for the buyer**. The event says so: "To move it, open TheZeroApp". Each night a wrong copy is put right.
- Online session: Google can add a [Meet link](https://developers.google.com/workspace/calendar/api/guides/create-events) to the event. Then each session has its own link. Today every buyer of an item gets the same one.

### 6.5 Busy times from Google

```mermaid
flowchart TD
  T["Every 15 minutes for each connected person"] --> Q["Ask Google: busy for the next 62 days?"]
  Q -- answer --> K["Keep only the busy times"]
  K --> C{"Over an existing booking?"}
  C -- yes --> W["Seller sees a clash to solve. Nothing is cancelled by itself"]
  C -- no --> E["Free times are right"]
  Q -- "no answer" --> O["Keep the last list, try again later"]
  Q -- "key refused" --> R["State: connect again. Tell the seller once"]
  P["Buyer taps Continue"] --> L["Ask Google for that hour only"]
  L -- "busy" --> N["Offer other times"]
  L -- "free, or no answer in 2 seconds" --> H["Hold it"]
```

**Why ask every 15 minutes and not let Google call us?** Google can call, but those calls [say nothing about what changed, some get lost, and each line must be renewed](https://developers.google.com/workspace/calendar/api/guides/push), by default [after 7 days](https://developers.google.com/workspace/calendar/api/v3/reference/events/watch). We would need the asking anyway. And reading events needs a wider permission. The check at "Continue" closes most of the gap.

**The small gap that stays:** the seller writes a dentist visit in Google in the same second in which a buyer pays. The seller then sees a clash. No calendar product can fully avoid this.

### 6.6 Numbers and money

| | Limit | We with 1,000 connected people |
|---|---|---|
| Calls in a minute, whole app | [10,000](https://developers.google.com/workspace/calendar/api/guides/quota) | About 67 |
| Calls in a minute, one person | 600 | 1 or 2 |
| Free calls in a day | [1,000,000](https://developers.google.com/workspace/calendar/api/guides/quota). Above that it costs money from 1 April 2027 | About 96,000 |

So **₹0** until about 10,000 connected people.

### 6.7 Google's rules for us

| Rule | What it means |
|---|---|
| Reading calendar events is one of Google's [examples of a "sensitive" permission](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) | Whether our two narrow ones count, I could not confirm. The Google Cloud screen shows it when they are added |
| An unchecked app shows a warning and allows [100 people in its whole life](https://support.google.com/cloud/answer/15549945?hl=en) | Ask for Google's check before real sellers. It takes [up to 10 days](https://support.google.com/cloud/answer/13463817) |
| In test mode a key [ends after 7 days](https://support.google.com/cloud/answer/15549945?hl=en) | Do not think it is a fault. It is only for testing |
| **Google Workspace:** the company's admin can block apps, or mark ours as [trusted](https://support.google.com/cloud/answer/15549945?hl=en) | The same connection works for Gmail and Workspace. Show a line for the admin if it is blocked |
| Google wants [a privacy policy](https://developers.google.com/terms/api-services-user-data-policy) and strict use of the data | Needed before the check |
| Its Workspace data may not [train general AI](https://workspace.google.com/blog/ai-and-machine-learning/api-policy-protections?hl=en) | **Nothing from Google goes into our AI, its training, or our logs.** The AI sees only "5:00 is free" |

### 6.8 The buyer's calendar

"Add to my calendar" on the booked page has two choices: a Google link that opens a filled-in event, and a small `.ics` file for iPhone and others. No permission and no sign-in. **It does not move by itself** when the booking moves, so the "new date" message offers it again.

For sellers with Outlook or Apple, the same `.ics` could be a live address. Google reads such addresses only [some hours to a day later](https://usecarly.com/blog/google-calendar-ics-refresh-rate/) by other companies' reports. Too slow for bookings, so only if sellers ask for it.

---

## 7. Reminders

### 7.1 What the research says

- A text reminder raises attendance by [6](https://pmc.ncbi.nlm.nih.gov/articles/PMC3188816/) to [10%](https://pubmed.ncbi.nlm.nih.gov/22091980/) in studies of clinics. Useful, not magic. The advance does the rest.
- [Any time from 1 to 7 days before](https://www.ncbi.nlm.nih.gov/books/NBK260102/) works equally well.
- The same review says a reminder should make it **easy to cancel or move**. An hour that is given back can be sold again.
- I found no study that compares two reminders with one. The second one is my judgement, for "where was it again?". Measure it, and stop it if it does nothing.

### 7.2 Who gets what

| When | Buyer | Seller |
|---|---|---|
| Booked | "Booked!" with place and rule | "New booking" |
| **Day before** | "Tomorrow at 5 pm. Coming? Move or cancel here" | **At 8 pm, one list for tomorrow**, not one message for each booking |
| **2 hours before** | "Today at 5 pm", with map or call link | Nothing. It is on the day list |
| Running late | "Priya is 20 minutes late", when the seller taps it | "Asha is late", when the buyer taps it |
| Moved | New time, and the calendar file again | The change |
| Did not come | "Did you miss it?" with 24 hours to object | "Mark as came or did not come" |
| Finished | "How was it?", exists today | Nothing |
| Clash with Google, or key ended | Nothing | One message, once |

### 7.3 The rules

| Situation | Rule |
|---|---|
| Booked less than 24 hours before | No day-before message. Less than 3 hours: none at all |
| **Quiet hours**, 9 pm to 8 am | Never a message. For a bride at 4 am, the last one comes at 8 pm the evening before |
| Booking moved | The planned message carries the old time. When it is due, the worker compares it with the booking. Different: it throws it away. Nothing to search for or delete |
| Cancelled | The same check |
| Server was off for an hour | A message that is no longer useful is not sent, such as "in 2 hours" after the start |
| **Privacy on the lock screen** | "Your booking at Glow", never the service. A laser or skin treatment is private |
| Buyer gave no permission for WhatsApp | Through the open Instagram talk, if there is one. Otherwise the calendar file and the order page |
| Buyer writes STOP | No more messages, as today |
| Limit for the month nearly reached | **Reminders go first**, news last. You get a warning at 80%. Never silently off |

```mermaid
flowchart TD
  J["A reminder is due"] --> A{"Still booked, same time?"}
  A -- no --> X["Throw away"]
  A -- yes --> B{"Still useful, and not quiet hours?"}
  B -- no --> X
  B -- yes --> C{"WhatsApp allowed?"}
  C -- yes --> W["WhatsApp"]
  C -- no --> D{"Instagram talk open?"}
  D -- yes --> I["There"]
  D -- no --> N["Seller's list shows: not reminded, call them"]
```

It uses the message list that exists (`outbox` with `run_at`). Each reminder has a fixed name from booking, kind and start time, so it can never go out twice.

### 7.4 What it costs

WhatsApp's prices for India changed on **1 October 2026**. Our plan 09 (old folder, `blueprint/09-whatsapp-and-alerts.md`) knows that.

- An order message is reported at [₹0.115](https://www.business-standard.com/world-news/whatsapp-business-pricing-changes-from-today-what-indian-firms-should-know-126100100165_1.html), and one seller of WhatsApp services asks [₹0.145](https://m.aisensy.com/blog/whatsapp-pricing-update-october-2026/). Meta's price file must decide.
- It costs the same now also inside the 24 hours after a buyer writes.
- Free replies: [1,000 a month for each number](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing). Reminders are not replies, so they do not count there.
- Meta decides the category. A reminder with an offer in it ("10% off next time") counts as advertising, at about ₹1.09. **Never put an offer in a reminder.**

| Salon with 200 bookings a month | Messages |
|---|---|
| Buyer: booked, day before, 2 hours before | 600 |
| Seller: new booking | 200 |
| Seller: evening list, 26 days | 26 |
| **Together** | **826, about ₹112 to ₹141 with 18% GST** |

About **₹0.60 to ₹0.70 for each booking.** A free alert on the seller's phone for "new booking" would save a quarter. We have no phone alerts yet, so that is separate work.

> **Before you open the real WhatsApp account:** Meta says Indian accounts must be [billed in rupees](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing). From 1 January 2027 it stops delivering messages for eligible accounts in another currency. Choose INR from the start.

---

## 8. The database

Two additions, on top of `visits` and `time_off` from [48](../shops/48-service-sellers.md#52-the-two-new-tables). **A draft.** It loads without a fault, also together with the tables of all other plans. No code uses it yet.

```sql
-- One person's own Google Calendar.
create table calendar_links (
  resource_id uuid primary key references resources(id),
  store_id uuid not null references stores(id),
  key_locked text not null,               -- opened only by src/secret.ts
  calendar_id text,                       -- our own calendar in their account
  status text not null default 'on' check (status in ('on','reconnect')),
  busy tstzmultirange not null default '{}',   -- times only. No titles, ever
  busy_at timestamptz                     -- when Google last answered
);

-- Phone bookings and breaks are time_off with a word that only the seller sees.
alter table time_off add column note text not null default '';
```

| New field | Where | Example |
|---|---|---|
| `offerings.confirm` | The seller says yes first | `false` |
| `offerings.day_max` | Most bookings of this item in a day | empty |
| `reservations.calendar_event` | Number of the copy in Google | empty |
| `orders.moves` | How often the buyer moved it | `0` |

Needed with them: the wall between shops on `calendar_links`, `busy` checked in the same locked step as `time_off`, and the state `asked` with its own end after 24 hours.

**How long we keep it:** busy times only for the coming 62 days. The key until the seller turns it off, or the shop closes.

---

## 9. What you had not mentioned, and it is needed

**Must be there before the first real salon**

| # | Missing | Why | Work |
|---|---|---|---|
| 1 | **Phone and walk-in bookings.** Seller taps an hour: "taken" | Otherwise the calendar is wrong from the first day | Small |
| 2 | **Fast calendar**, section 5.4 | Nearly 3 seconds in a full salon | Small |
| 3 | **Buyer moves a booking alone** | Saves the seller's evening | Medium |
| 4 | **Hours for each day, and a lunch break.** Today one opening time for the whole week | Sunday 10 to 2 is impossible today | Small, with V5 |
| 5 | **Seller's calendar page:** day and week, one column for each person | The heart of a salon's day. Today there is a month view | Medium |
| 6 | **WhatsApp limit** for each shop, with a warning | Reminders would stop silently | Small |

**Soon after**

| # | Missing | Why |
|---|---|---|
| 7 | **Earliest and furthest day** for each item. Today the earliest is for the whole shop | A bride books 6 months ahead, a haircut 2 weeks |
| 8 | **Waiting list:** "Tell me if Saturday gets free". The first gets 30 minutes | Fills cancelled hours |
| 9 | **Repeat booking:** "Same time in 4 weeks?" after a visit | Salons live from this |
| 10 | **Buyers abroad:** times always say "India time" if the phone is in another zone | Families abroad book weddings here |
| 11 | **Pay the rest** before the visit | V8 in [48](../shops/48-service-sellers.md) |
| 12 | **A buyer who often does not come** in this shop: the seller may ask for the full price first | Fair, and only inside that shop. Never shared with others |
| 13 | **Numbers for the seller:** hours sold, missed, cancelled, and what was reminded | Shows if reminders earn their money |

**Not now:** choosing a room or a machine as well as a person, several people in one visit at the same time, own rules for messages, a phone call by an AI, sending without the seller's tap.

---

## 10. What can go wrong

| What | What happens |
|---|---|
| Google is off | Bookings go on. The last busy list counts. Copies wait and are tried again |
| The key was removed at Google | "Connect again", one message. Our calendar works |
| Google's copy job fails five times | Shown on the System page. The booking is not touched |
| Cashfree is off | The hold ends by itself. Nobody is charged |
| A person books many times to block a rival | At most 2 unpaid orders for each buyer, as today. Free bookings: one for each proven number |
| Somebody guesses a link | The booking link shows only what the shop page shows. The order link has a long secret |
| Two staff members share one Google account | Refused, with a reason. One's dentist would block both |
| Our database is copied by a thief | Keys are locked. Busy times have no titles |
| The seller's clock or phone is wrong | Only the server's clock counts, always India time |

---

## 11. Order of work

It fits between the steps of [48, section 9](../shops/48-service-sellers.md#9-order-of-work). All after steps 0 to 5 of [47](../platform/47-changes-team-and-cracks.md).

| Step | What | Needs | Result |
|---|---|---|---|
| **1** | Fast free times, with old and new compared | Nothing | Everybody gains. Could be first of all |
| **2** | Phone bookings, days off, hours for each day, week page | 48 step 3 | The calendar is true |
| **3** | Reminders, evening list, quiet hours, limit for each shop | 48 step 2 | Fewer empty chairs |
| **4** | Buyer moves alone, "Add to my calendar" | Tests around `rebook` | Fewer messages |
| **5** | Mixed shops | 48 step 4 | A boutique can also do makeup |
| **6** | Day reader, drafts with times, link with a day | Steps 1 and 2 | The AI "knows" the calendar |
| **7** | Seller says yes first, free first talk | Step 4 | Bridal makeup, coaches |
| **8** | Google: first the copy, then the busy times | Step 2, Google's check | For sellers who use it |
| **9** | Waiting list, repeat booking, numbers | Real sellers ask for it | |

**Google comes late on purpose.** Our calendar must be right by itself first. But send Google's check early, because it is waiting time and not work.

### Ready when

- [ ] 45 days of free times for 10 people come in under 0.2 seconds, and the old and new way agree
- [ ] 50 people on the last time: one gets it, also with a phone booking in the same second
- [ ] A phone booking blocks the hour on the page at once
- [ ] No draft ever has a time that the database did not give
- [ ] 200 sentences from real buyers: no wrong day without a question, and past sentences are never read as tomorrow
- [ ] A moved booking sends no old reminder
- [ ] No message between 9 pm and 8 am, except danger
- [ ] Google off for a day: every booking works, and the copies come later, each one once
- [ ] A busy hour in Google cannot be booked, and its title is nowhere in our database or logs
- [ ] No name, phone or address of a buyer in Google
- [ ] Turned off: the key is gone here and refused at Google
- [ ] Earrings and makeup from one shop: two orders, two rules, one day list

### What needs your decision

1. **The seller's yes first:** only for items where the seller turns it on? My advice: yes, off at the start, on for bridal work.
2. **How often may a buyer move alone?** My advice: twice, until the cut-off hour.
3. **Two reminders or one?** My advice: two for the first 3 months, then look at the numbers.

### Not checked

- Nothing was tried with a real Google account, WhatsApp or Cashfree. In particular: whether the two narrow Google permissions are enough for every step in section 6, Meet links included, and which form Google wants for our own event numbers.
- Whether Google counts them as "sensitive". The Cloud screen will say.
- Meta's own price file for India. The prices are from other companies.
- The new tables load, but the rules around them were not run.
- No real salon was asked. Ask three: "How do you write down bookings today, and who calls whom when somebody is late?"
