# The app as it is built

Written new on 1 January 2027 ([why](decisions/0013-fresh-code.md)). This page says what exists. The [plans](README.md#the-plans) say what is still to come.

## What is in it

| Works now | Comes later |
|---|---|
| Bakery and gift shop. Items with sizes, choices, photos, allergens, ready boxes | Services, classes, booking hours, big-order projects |
| Order, pay by UPI straight to the shop, pick up with a code, or by courier | Cashfree: the place for it is ready, its address and contract are not |
| Price on request, design to approve, new dates and prices that need the buyer's yes | Offers and codes |
| Work days, "Make it today", calendar, own list, undo | Google Calendar, repeating tasks |
| Talks on our own pages, both ways, with photos | Instagram, Facebook and WhatsApp in the same inbox |
| Notices on top, quiet hours, danger that always rings | |
| | AI drafts, the helper, voice, automatic replies and the flow map |
| Our own desk: open a shop, stop it, see problems, try money back again | |
| | Sellers' own domains, file upload, deleting all data of a person |

## The layers

An inner layer never knows an outer one. [A test](../../test/architecture.test.ts) stops it.

```mermaid
flowchart LR
  H["http/<br/>addresses, who is asking,<br/>pages, live lines"] --> M["modules/<br/>one folder for each subject"]
  M --> R["rules/<br/>pure decisions, no database"]
  M --> C["connections/<br/>bank, phones"]
  R --> K["core/<br/>database, errors, input,<br/>limits, keys, time"]
  C --> K
  M --> K
```

| Folder | What it does |
|---|---|
| `src/core/` | Settings are read once. Each question to the database runs inside one shop. All refusals stand in one list with plain words |
| `src/rules/` | What a kind of shop is, who may do what, which work waits, what each notice says |
| `src/connections/` | The only code that talks to the bank and to WhatsApp. The tests plug in pretend ones |
| `src/modules/` | `people`, `shops`, `items`, `photos`, `orders`, `plan`, `money`, `talks`, `news`, `desk`. Another module may use only its `index.ts` |
| `src/http/` | Finds the side by its host, checks the right before it reads what was sent, gives out pages |
| `worker/` | Ends what ran out of time, sends alerts and refunds, asks the bank, deletes what is old |
| `web/` | Plain pages without a building step: `buyer/`, `seller/`, `desk/`, and what they share |
| `db/changes/` | The database. It decides money, days and states, and separates the shops |

**One dependency** runs on the server: `pg`, for PostgreSQL. Two more only check types.

## One order, from tap to hand-over

```mermaid
sequenceDiagram
  participant B as Buyer's page
  participant S as Server
  participant D as Database
  participant W as Worker
  participant O as Owner
  B->>S: order, with one number for this tap
  S->>D: prices, free day, rules, in one step
  D-->>B: private link. The day is kept 30 minutes
  B->>O: money by UPI, straight to the shop
  B->>S: "I have paid", 12 digits
  S->>O: notice: look in your bank app
  O->>S: "It is there"
  S->>D: booked. Refund rule is fixed now
  D-->>B: the page changes by itself
  W->>D: nobody looked for 3 hours: remind. After a day: end
  O->>S: start, ready, code at the door
```

## What is guarded where

| Danger | Guard |
|---|---|
| One shop sees another | The database itself. `test/walls.test.ts` tries every address with ids of another shop |
| A double tap | Each tap carries its own number. The second one gets the same answer |
| Too much on one day | The database locks the day, always in the same order |
| Money twice, late, or another amount | It goes back by itself, and the buyer reads why |
| Somebody types another person's number | They get a new, empty talk. Old ones open only by link or after signing in |
| A code is guessed | Five tries, and it works only on the page that asked for it |
| Text that wants to run as code | Everything is escaped in one place, and the pages allow only our own files |
| A flood | Limits are counted in the database, before anything large is read |
| A slow bank | It has its own turn, so orders do not wait for it |

## How light it is

Measured on 1 January 2027 in Chrome, on this PC: **109 KB** for the first visit of a shop page, and 235 KB with six photos. The second visit loads only words and prices. The limit is 150 KB without photos ([why](../4-design/11-keep-it-light.md)).

## Try it, and check it

| Command | What it does |
|---|---|
| `npm run try` | The real app on this PC, with two shops, a pretend bank and pretend phones. Sign-in codes stand in the window |
| `npm run check` | Types |
| `npm test` | Everything, with a real PostgreSQL. About 40 seconds |
| `npm test -- orders` | One file |

The pretend bank and phones live in `test/`. They never go into a release, and [a program checks it](../../ops/check-release.mjs).

## Problems and their names

The app writes each problem down with a short name, never with a person's data. They stand on the desk.

| Name | Means |
|---|---|
| `request_failed` | A page broke. The details name the kind of fault |
| `timer_failed` | One shop's clock stopped. The others went on |
| `payment_other_amount` | The bank got another amount. It went back by itself |
| `refund_try_failed`, `refund_waits_long` | The bank did not take the refund, or needs more than ten days |
| `photo_file_missing` | The line is there, the file is not. Bring it back from the copies |
| `disk_nearly_full` | New photos are refused, orders go on |
