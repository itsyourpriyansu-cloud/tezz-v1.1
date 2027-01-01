# The app as it is built

Written new on 1 January 2027 ([why](decisions/0013-fresh-code.md)). This page says what exists. The [plans](README.md#the-plans) say what is still to come.

## What is in it

| Works now | Comes later |
|---|---|
| Bakery and gift shop. Items with sizes, choices, photos, allergens, ready boxes | Services, classes, booking hours, big-order projects |
| Order, pay by UPI straight to the shop, pick up with a code, or by courier | Cashfree: the place for it is ready, its address and contract are not |
| Price on request, design to approve, new dates and prices that need the buyer's yes | |
| Work days, "Make it today", calendar for day, week and month, tasks that repeat and remind, the list for the kitchen, undo | Google Calendar |
| Offers for a day or a festival, with or without a code, worked out again at the checkout ([plan 55](plans/messages/55-replies-offers-and-voice.md)) | Offers only for some buyers, adverts |
| Talks on our own pages, both ways, with photos. **Instagram, Facebook and WhatsApp in the same inbox, tested only with ones that exist in the tests** ([why so](decisions/0019-facebook-and-whatsapp.md)) | Old WhatsApp talks |
| Automatic replies for comments and answers on Instagram and Facebook, with the flow map, and three short texts ([why so](decisions/0015-instagram-first.md)) | More recipes |
| Notices on top, quiet hours, danger that always rings | |
| Danger words in ten languages. Prepared replies in the talk, and all of them on one page, which the seller reads and sends ([why so](decisions/0014-replies-when-the-talk-is-opened.md)) | |
| The helper: several jobs from one sentence, each with the old and the new value, nothing before the tap, undo for a day ([why so](decisions/0018-the-helper.md)) | |
| Speaking to the helper: 30 seconds become typed words, on our own server. The sound is never kept | An answer that is spoken |
| Our own desk, 12 pages: shops, what is stuck, one order, replies marked as wrong, numbers, the system, what we did. Stopping a shop, taking an item off, each with a reason | Hiding a review, telling the buyers of a stopped shop |
| For the seller: one buyer, every payment, numbers, links with a code to scan, quiet hours | |
| A seller's own domain, tested on this PC only ([plan 56](plans/platform/56-addresses-and-own-domains.md)) | |
| The buyer's own pages: saved items, messages, shops, address, all their data in one file, and deleting it ([why so](decisions/0017-delete-my-data.md)). A page for the driver | Deleting talks on Instagram from our page |
| Many items, prices and answers at once with Excel, looked at before saving, and taken back with one tap ([why so](decisions/0016-many-at-once.md)) | Photos and flavours in the file, a price list in any shape |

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
| `src/connections/` | The only code that talks to the bank, to WhatsApp, Instagram and Facebook, to the names of domains and to our three small AI models. The tests plug in pretend ones |
| `src/modules/` | `people`, `shops`, `items`, `excel`, `photos`, `orders`, `plan`, `money`, `offers`, `talks`, `instagram`, `flows`, `news`, `ai`, `desk`, `mine` (the buyer's own pages), `helper`, `voice`. Another module may use only its `index.ts` |
| `src/http/` | Finds the side by its host, checks the right before it reads what was sent, gives out pages |
| `worker/` | Listens for danger, reads Instagram's news and sends what waits, looks at domains, ends what ran out of time, sends alerts and refunds, asks the bank, deletes what is old |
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
| The wrong person takes an order | Four digits at the door. Without them only the owner can hand over, and the order says so |
| One shop sees another | The database itself. `test/walls.test.ts` tries every address with ids of another shop |
| A double tap | Each tap carries its own number. The second one gets the same answer |
| Too much on one day | The database locks the day, always in the same order |
| Money twice, late, or another amount | It goes back by itself, and the buyer reads why |
| Somebody types another person's number | They get a new, empty talk. Old ones open only by link or after signing in |
| Another person signs in on the same phone | When a sign-in is over, hearts, bag, name and address leave the phone. The next person begins empty |
| Ten people speak at once | One is heard, three wait, each person has one place. The next one hears "busy" at once, and can type |
| A code is guessed | Five tries, and it works only on the page that asked for it |
| A sign-in link for a tester gets into wrong hands | It works once, for a day, for one number on one side. Only a program on the server makes one, and the app's own login to the database cannot. The secret stands behind the `#`, so no preview uses it up and no log has it. The desk still asks for its second code |
| Text that wants to run as code | Everything is escaped in one place, and the pages allow only our own files |
| A flood | Limits are counted in the database, before anything large is read |
| A cheerful reply to somebody in danger | Plain words hear every message, note and wish before anything else. Such a talk has only a call button and calm words. `test/ai.test.ts` tries it with the small models off |
| The AI says something wrong | It says only what the shop has written itself. The seller reads each reply. On Send it is worked out again, and an old one is refused |
| An automatic reply goes out of hand | Only the owner turns it on, and only for the words on the screen. One message for a person and a post. Three people write "stop" within an hour: it turns itself off. Our desk can stop all of them at once |
| An automatic reply to a sad, ill or angry person | Every comment and answer is read for that first. These go to the seller, and nothing else happens |
| A code for an offer is used too often | The database counts orders under a lock. Ended and cancelled orders do not count |
| A strange domain points at us | 404. It opens a shop only after the owner proved it with their own record, and one domain belongs to one shop |
| A slow bank | It has its own turn, so orders do not wait for it |

## How light it is

Measured on 1 January 2027 in Chrome, on this PC: **109 KB** for the first visit of a shop page, and 235 KB with six photos. The second visit loads only words and prices. The limit is 150 KB without photos ([why](../4-design/11-keep-it-light.md)).

## Try it, and check it

| Command | What it does |
|---|---|
| `npm run try` | The real app on this PC, with two shops, a pretend bank, phones and Instagram, an own domain and our desk. Sign-in codes stand in the window |
| `npm run check` | Types |
| `npm test` | Everything, with a real PostgreSQL. Three to four minutes |
| `npm test -- orders` | One file |

The pretend bank and phones live in `test/`. They never go into a release, and [a program checks it](../../ops/check-release.mjs).

## When a part is down

| What is down | What people see | What is tried in |
|---|---|---|
| The app, for example during a release | The front door waits 20 seconds, then shows "Back in a moment", which asks again by itself | The release asks the front door's own program if its file is right |
| The database | "This does not work for a moment." An open page keeps what stands there and asks again | `test/failures.test.ts` |
| The line of the phone | "No internet", and words that were typed stay. A tap that is sent again is done once | `test/failures.test.ts`, `test/buyer-pages.test.ts` |
| The sign-in, in the middle of typing | "Please sign in again" in another tab. The words stay | `test/failures.test.ts` |
| The folder of the photos | "We cannot take photos right now" | `test/failures.test.ts` |
| The bank or Meta | The work waits in the database and is tried again | `test/failures.test.ts` |
| The small AI models | No prepared replies. The danger words go on | `test/ai.test.ts` |
| The worker | The desk says so, and an email comes after 3 minutes | `ops/test/numbers.test.mjs` |

`test/every-page.test.ts` opens every page of the seller, of a helper person and of our desk once, and stops when one of them breaks.

## Problems and their names

The app writes each problem down with a short name, never with a person's data. They stand on the desk.

| Name | Means |
|---|---|
| `request_failed` | A page broke. The details name the kind of fault. `NO_DATABASE` in it: the database did not answer |
| `timer_failed` | One shop's clock stopped. The others went on |
| `meaning_model_lost`, `language_model_lost` | A small AI model does not answer. Danger words go on, less is understood |
| `speech_model_lost` | The model that hears what a seller says does not answer. The page says: please type |
| `payment_other_amount` | The bank got another amount. It went back by itself |
| `refund_try_failed`, `refund_waits_long` | The bank did not take the refund, or needs more than ten days |
| `instagram_connect_failed`, `instagram_renew_failed` | Instagram did not accept a key. After some tries the owner is asked to connect again |
| `instagram_news_failed` | One piece of news could not be read. It is tried again later |
| `instagram_no_answer` | We do not know if a message arrived. It is not sent twice |
| `instagram_posts_failed`, `instagram_leave_failed` | The list of posts did not come, or the goodbye at Instagram did not arrive. Here it is off anyway |
| `domain_look_failed` | The names of a domain could not be asked. Tried again |
| `photo_file_missing` | The line is there, the file is not. Bring it back from the copies |
| `disk_nearly_full` | New photos are refused, orders go on |
| `photo_not_saved` | The folder of the photos cannot be written. The person reads that we know about it, orders go on |
