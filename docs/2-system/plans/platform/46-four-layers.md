# 46. The four layers, and high reliability

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Status:** a plan. **Now** is read from the code or measured. **New** is not built. 31 December 2026.

**In one line:** one missing database index makes a shop page 20 times slower than it needs to be. Fix that first, then keep copies of what rarely changes, and never of money, stock, chats or logins.

| Part | Sections |
|---|---|
| The four layers: designs, caches, upgrades, tests | 1 to 5 |
| High reliability: scaling, faults, load balancing, second copies, monitoring, Git, workloads | 6 to 14 |
| What to build first | 15 |

Every design of the app belongs to one of four layers. Each layer below has the same five parts: what is in it, where its designs are, caches, upgrades, and speed tests.

```mermaid
flowchart TB
  P[Phones of buyers and sellers]
  P --> I
  subgraph I[Infrastructure layer]
    I1[CloudFront or Caddy] --> I2[Server] --> I3[Alarms and backup]
  end
  I --> A
  subgraph A[App layer]
    A1[Screens and photo code] --> A2[Pages and API] --> A3[Worker, AI rules, live lines]
  end
  A --> D
  A --> S
  subgraph D[Data layer]
    D1[(PostgreSQL)] --- D2[(Photos and videos)]
  end
  subgraph S[Service and dependencies layer]
    S1[AI helpers on our server] --- S2[Meta, WhatsApp, Cashfree] --- S3[Node, PostgreSQL, pg]
  end
```

**Words:** *latency* is how long one person waits. *Throughput* is how many requests fit in one second. *p50* is the middle person, *p95* is the slowest 5 in 100. *Cache* is a copy kept close, so the real place is not asked again.

---

## 1. Data layer

**In it:** PostgreSQL with 59 tables, the work lines inside it (`webhook_events`, `ai_drafts`, `outbox`), photos and videos on the disk, and the wall that keeps shops apart.

### 1.1 Designs

| Design | Where |
|---|---|
| Order, payment, refund and quote states | 04 (old folder, `blueprint/04-low-level-design.md`), sections 2 and 3 |
| Who may see which row | [43](43-scaling-and-fewer-calls.md) |
| The life of a draft | [45](45-low-level-designs.md), 1.5 |
| How photos are saved, IDs and clean-up | [45](45-low-level-designs.md), 2.5 |
| Deleting old data, and backup | [45](45-low-level-designs.md), 3.9 and 3.10 |

### 1.2 Caches

| Cache | Now | New |
|---|---|---|
| PostgreSQL's own memory | The standard size, 128 MB | A quarter of the server's memory. RDS sets this by itself |
| Database lines kept open | 10 for the server, 10 for the worker | The same. With a second server, count them all against the database's limit |
| Copies of sums, such as unread or open work | None. Counted each time | None for now. Counting is fast when the index is there |

### 1.3 Upgrades

| Way | What | Why |
|---|---|---|
| **Out** (reading) | Index on prices: `(store_id, offering_id)` | Today one shop page looks through the prices of **all** shops |
| **Out** | Find photos and payments by their real ID, not by its text | The same problem |
| **Out** | Read a shop's facts once for a whole page of comments | Up to 100 times less reading |
| **In** (writing) | The shop's version number moves only when stock reaches 0 or leaves 0 | A sale no longer throws away all ready replies |
| **In** | One new column, "has a small copy", and one for a trial AI model | Photos and safe AI releases |
| **In** | Limits counted in the database | Needed with a second server |
| **Safety** | Copy every night, tried once a month | None today |

New columns and indexes come first, old ones go later. On a real database the index is made with `concurrently`, so no shop has to wait.

### 1.4 Speed, measured on this PC

1,000 made-up shops, 60,000 prices, the real server program. One person at a time, and then 20 at once.

| | One person, p50 | 20 at once, p95 | Most in one second |
|---|---:|---:|---:|
| Shop page data, **now** | 69 ms | 707 ms | 36 |
| Shop page data, **with the index** | 3.3 ms | 39 ms | 738 |
| Photo, **now** | 25 ms | 136 ms | 220 |
| Photo, **found by ID** | 3.8 ms | 48 ms | 780 |
| Seller's inbox, now | 8.8 ms | 82 ms | 370 |
| One AI reply, now, then with the index ([43](43-scaling-and-fewer-calls.md)) | 160, then 38 ms | | |

With 100 people opening shops at once, the middle person waits **2.6 seconds** today, and 0.16 seconds with the index.

### 1.5 Tests

| Test | How | Good when |
|---|---|---|
| Each important query | `explain (analyze, buffers)` with 1,000 shops | It reads rows of one shop only |
| Many writes at once | 50 buyers send messages in 50 chats, and 50 in one chat | No message lost, order right |
| One last piece | 50 buyers order the last piece at once | Exactly one succeeds |
| Growth | The same tests with 10 times more messages | Less than 2 times slower |
| Backup | Bring the copy back on another server | Orders and payments are equal. Write down the minutes |

---

## 2. Infrastructure layer

**In it:** the server, the front door, HTTPS, the network, storage, alarms and releases. Today this is one private demo on AWS Lightsail with Caddy.

### 2.1 Designs

| Design | Where |
|---|---|
| All machines, now and new | [44](44-api-calls-flaws-and-new-design.md), sections 3 and 4 |
| Which server for how many shops | [43](43-scaling-and-fewer-calls.md), sections 6 and 7 |
| Limits for strangers, and the real address behind CloudFront | [44](44-api-calls-flaws-and-new-design.md) |
| A new version, and going back | [45](45-low-level-designs.md), 3.10 |

### 2.2 Caches

```mermaid
flowchart LR
  P[Phone] -->|1| C{Copy on the phone?}
  C -->|Yes| DONE[Shown at once]
  C -->|No, 2| F{Copy at CloudFront?}
  F -->|Yes| DONE2[From a place near the buyer]
  F -->|No, 3| M{Copy in server memory?}
  M -->|Yes| DONE3[No database work]
  M -->|No, 4| D[(PostgreSQL or disk)]
```

| What | Now | New |
|---|---|---|
| App files, such as `studio.js` (171 KB) | Sent again in full on every visit. No compression | Name changes with the content, kept one year, compressed |
| Fonts and pictures of the app | Kept one year | The same |
| Public shop photos | Kept one year on the phone, always sent by our server | CloudFront keeps them too, near the buyer |
| Shop page data | Never kept | CloudFront may keep it 5 seconds |
| Private photos, orders, chats | Never kept | **Never kept** |

Two rules for CloudFront:

1. It keeps only addresses on a short list: app files, public photos and shop page data. Everything else passes through and is never kept.
2. A deleted public photo is also removed from CloudFront. A phone that already has it can still show it.

### 2.3 Upgrades

| Way | What | When |
|---|---|---|
| **In** (from the internet) | Limits for each real address, largest size for each kind of upload, at most 5 or 10 live lines a person | Before real shops |
| **Out** (to the phone) | Compression and file names that change | Before real shops. It needs no CloudFront |
| **Out** | CloudFront, then photos in S3 | At about 50 shops |
| **Inside** | Alarms: bill, disk, memory, errors, worker silent, AI helper silent | Before real shops |
| **Inside** | Database on its own server | At about 50 shops |
| **Inside** | Second app server | At about 100 shops. First: limits in the database and photos in S3 |

Not needed at these sizes: Redis, Kafka, Kubernetes. PostgreSQL already does the work lines and the notices.

### 2.4 Speed, measured on this PC

| | One person, p50 | Most in one second |
|---|---:|---:|
| Smallest answer (`/health`) | 0.4 ms | 10,325 |
| `studio.js`, 171 KB, not compressed | 0.8 ms | 1,646 |

So the server program itself is fast. The waiting comes from the database, and on a real phone from the network.

### 2.5 Tests

| Test | How | Good when |
|---|---|---|
| First visit on slow 4G | Phone browser from India, empty cache | Shop is readable within 2.5 s |
| Second visit | The same phone again | App files are not sent again |
| CloudFront | Open a private photo and an order twice | Both answers come from our server |
| Two shops, two buyers | The same address with other logins | Nobody sees the other's data |
| Steady power | Full load until Lightsail's saved-up fast minutes are used | Still inside the targets of section 5 |
| Disk nearly full | Fill a test server to 3 GB free | Photos refused, orders still work, alarm arrives |

---

## 3. App layer

**In it:** the screens, the small photo code on the phone, pages and API, live lines, the worker, and our own AI rules with `mark-1` to `mark-3`.

### 3.1 Designs

| Design | Where |
|---|---|
| From a message to a reply, `mark-3`, sending, Zee | [45](45-low-level-designs.md), part 1 |
| Buyer and seller photos | [45](45-low-level-designs.md), part 2 |
| Comments, live chat, alerts, refunds, videos, Excel, worker | [45](45-low-level-designs.md), part 3 |
| Live line for the whole shop, login code | [44](44-api-calls-flaws-and-new-design.md), section 6 |
| Checkout, balance, cancel, quote | 04 (old folder, `blueprint/04-low-level-design.md`), section 3 |

### 3.2 Caches

| Cache | Now | New |
|---|---|---|
| Shop page on the phone | Kept until the page is loaded again | The same. The order still checks the real price |
| Shop page in server memory | None | **5 seconds**, at most 200 shops. See below |
| Shop facts for the AI | None. Read for each reply and comment | Kept until the shop's version number changes ([45](45-low-level-designs.md), 1.8) |
| Models `mark-1` to `mark-3` | In memory from the first use | The same |
| Limits for each address | In memory, with no largest number of entries | In the database, or at most 50,000 entries |
| Small copies of photos | None | 480 pixels, made once on the phone |
| Unfinished typing, bag and private links | On the buyer's phone | The same |

**The 5-second copy of a shop page**

```mermaid
sequenceDiagram
  participant B as 100 buyers from one reel
  participant S as Server memory
  participant D as PostgreSQL
  B->>S: Open shop Kavya
  alt Copy is younger than 5 seconds
    S-->>B: Same copy for everyone
  else No copy, or too old
    S->>D: Only the first one reads
    Note over B,S: The other 99 wait for that one answer
    D-->>S: Shop, items, reviews
    S-->>B: The answer for all 100
  end
  Note over S: When the seller saves, the copy is removed at once
```

- **Why 5 seconds and not "until something changes":** lessons, opening hours and shop settings do not move the version number today. A longer copy would show old things. Five seconds needs no new triggers and cannot stay wrong.
- **What it saves:** 1,000 opens in one minute become at most 12 readings of the database for that shop.
- **Is it safe for money?** Yes. An order reads the real price and stock. If the price changed, the buyer sees the new one first (`PRICE_CHANGED`).
- With two servers, the second one may be up to 5 seconds late.

**Never keep a copy of**

| Thing | Why |
|---|---|
| Payments, orders, balances | Money must be true at that moment |
| Stock and free dates at checkout | Two buyers could get the same piece |
| Chats and private photos | Privacy |
| Logins, roles, membership of a shop | A removed person must be out at once |
| Danger checks and the AI off-switch | Must work at once |

### 3.3 Upgrades

| Way | What |
|---|---|
| **In** | Photos: small code on the phone, own ID, tries again. Width and height checked |
| **In** | Final files are not made smaller |
| **Out** | Live line for inbox, home and orders. No more asking every 8 seconds |
| **Out** | 5-second copy of shop pages, small photos in lists |
| **Inside** | 2 to 4 lanes for AI replies |
| **Inside** | Rule for a filled column and "ask the seller" |

### 3.4 Speed, measured on this PC

| | Result |
|---|---|
| Buyer's message saved, then seen on the seller's screen, 400 live lines open | 24 ms in the middle, 60 ms the slowest of 20 |
| Opening 400 live lines | 0.7 s, all accepted |
| Shrinking one difficult 12-megapixel photo | about a quarter of a second |
| AI replies, 1 to 4 lanes, after the index ([43](43-scaling-and-fewer-calls.md)) | 26 to 34 a second, without the helpers |

### 3.5 Tests

| Test | How | Good when |
|---|---|---|
| Live lines | 400, then 1,000 lines for one hour | Messages within 1 s, memory does not keep growing |
| Everyone comes back | Restart the server with 400 lines open | All are back within 10 s, no message lost or doubled |
| AI rush | 500 buyers write within one minute | Oldest reply waits less than 60 s, danger alerts are not late |
| Shop copy | Change a price during heavy opening | New price within 5 s. No order at the old price |
| Photo on a bad network | Internet off for 10 s during the upload | Arrives once, text is still there |
| Long run | Normal load for 8 hours | Memory at the end is less than 20% above hour one |

---

## 4. Service and dependencies layer

**In it:** the three AI helpers on our own server, outside companies, and the programs we build on.

### 4.1 Designs

| Design | Where |
|---|---|
| Which helper does what, and what happens when it stops | [45](45-low-level-designs.md), 1.1 |
| Releasing a new AI model | [45](45-low-level-designs.md), 1.8 |
| Connecting Meta, sending, unknown answers | [45](45-low-level-designs.md), 3.2 and 3.3 |
| Refund at the bank | [45](45-low-level-designs.md), 3.6 |
| Every outside call and its cost | [44](44-api-calls-flaws-and-new-design.md), section 1 |

### 4.2 What we depend on

| Service | Longest wait today | When it is slow or gone | New |
|---|---|---|---|
| Meaning and language helpers | 5 s | Words alone, or the seller answers | After 3 failures, skip it for 30 seconds. Show it on the System screen |
| Voice helper | 20 s | Typing works | The same |
| Meta, sending | Has a limit | Try again, or "unknown" and never twice | The same |
| WhatsApp alerts and login codes | 10 s | Alert is tried again. A login needs a new code | A daily limit for codes |
| Cashfree | **Not connected yet** | Payment stays open, and the worker asks each minute | It must have a limit of 10 s, and the same ID on every try |
| `pg`, the only package | | | Exact version is locked. Update once a month, after the tests |
| Node 24, PostgreSQL 18 | | | Security updates every month. A new main version is tried on the demo first |
| AI helper files | | Checked by their fingerprint at setup | The same |

"Skip it for 30 seconds" matters. Without it, a stuck helper makes every reply wait 5 seconds first, up to 12 replies a minute in one lane.

### 4.3 Caches

| Cache | Now | New |
|---|---|---|
| Meaning of a sentence, 384 numbers | Last 500 sentences, about 0.8 MB | 5,000, about 8 MB. **Key is a fingerprint, not the buyer's words** |
| Language of a sentence | Last 500 sentences | The same change |
| Names read from Meta | Saved with the person | The same |
| Meta keys | Read from the database and unlocked for each use | **Do not keep** the open key in memory |
| Payment state at the bank | Never kept | **Never** |

Today the buyer's own words are the key in memory. They are never shown to anyone, but they can stay there after the chat is deleted, until a restart. A fingerprint fixes that.

### 4.4 Upgrades

| Way | What |
|---|---|
| **In** (from Meta and the bank) | Signature check, saved once, answered at once. Built for Meta, and the same way for Cashfree |
| **Out** (to them) | A longest wait on every call, the same ID on every try, money limits |
| **Inside** | AI helpers on their own server above about 500 shops |

### 4.5 Speed

The two helpers of `mark-3` cost about 186 ms of processor time for each message and 69 ms of waiting. After the index, they are the biggest cost. More memory for repeated sentences helps only when buyers write the **same** sentence, such as "price?". How often that happens is not measured.

### 4.6 Tests

Never test load against the real Meta, WhatsApp or bank. It costs money and can block the account. Use the pretend ones, and make them slow on purpose.

| Test | How | Good when |
|---|---|---|
| Slow Meta | Pretend Meta answers after 10 s | Replies in other shops still go. Shop pages are not slower |
| Meta says "too many" | Pretend error for 5 minutes | Tried again later, nothing sent twice |
| Bank answer lost | Pretend bank takes the money, but no news comes | Order is confirmed by the worker within 2 minutes, once |
| Helper stopped | Stop the meaning helper | Replies go on. The founder sees it within 10 minutes |
| Same sentence 1,000 times | One question in many shops | The helper is asked once |
| Helper limit | More messages each minute until it slows | Write down the number. It decides when a bigger server is needed |

---

## 5. The speed test as a whole

### 5.1 Targets

These are starting values. They count at the server, except where it says phone.

| Action | p50 | p95 |
|---|---:|---:|
| Shop page data | 30 ms | 150 ms |
| Seller's inbox | 50 ms | 200 ms |
| Order without the bank | 100 ms | 400 ms |
| Message, from one phone to the other | 0.5 s | 1.5 s |
| AI reply ready, after the 3 quiet seconds | 1 s | 5 s |
| Buyer's photo saved, on 4G, phone | 2 s | 5 s |
| Errors | | under 1 in 1,000 |

### 5.2 How much is needed

| Moment | Load |
|---|---|
| 100 shops, busiest hour | 900 buyer messages, one every 4 seconds |
| One reel goes viral | 1,000 people open one shop in one minute: 17 shop pages a second. With 10 photos each, 170 photos a second |
| What this PC can do today | 36 shop pages **or** 220 photos a second |
| A cloud server at half this speed | about 18 shop pages **or** 110 photos |

**So one viral reel can slow every shop today.** Photos break first, then shop pages. With the index, the ID lookup and the 5-second copy, the same reel is small work. With CloudFront, most photos never reach our server.

### 5.3 Six kinds of test

| Test | Load | Time | Question |
|---|---|---|---|
| Quiet | 1 person | 1 min | How fast can it be? |
| Normal | The busiest hour of 100 shops | 15 min | Are the targets met? |
| Rush | One viral reel | 5 min | Do other shops stay fast? |
| Break | More every minute | Until p95 is over 2 s | Where is the limit? |
| Long | Normal | 8 hours | Does memory or the disk grow? |
| Broken | Normal, and stop one part | 15 min | What do people see? |

```mermaid
flowchart LR
  A[New test server in Mumbai, same size as the real one] --> B[1,000 made-up shops]
  B --> C[Load from a second machine]
  C --> D[Quiet, normal, rush, break, broken, long]
  D --> E{Targets met?}
  E -->|No| F[Find the layer: network, app, database or helper]
  F --> G[Change one thing] --> D
  E -->|Yes| H[Write the numbers down, delete the test server]
```

### 5.4 How to read the result

| What you see | Which layer | First thing to look at |
|---|---|---|
| Server is quick, phone is slow | Infrastructure | File sizes, compression, CloudFront |
| Database busy, server not | Data | The slowest query, a missing index |
| Server at 100%, database calm | App | Too much work for each request, too many calls |
| Both calm, still slow | Data or services | All 10 database lines in use, or waiting for a helper or Meta |
| Slower after 30 minutes | Infrastructure | Lightsail's fast minutes are used up |
| Memory grows for hours | App | A list with no largest size |

### 5.5 Rules for the test

- One script, `test/load.ts`, no new package. It counts people waiting, p50, p95, p99, errors and processor time. I used such a script for the numbers here. It is not saved in the project.
- It refuses to start when the address is the real site.
- Only made-up shops and pretend Meta and bank.
- It is not part of `npm test`, because it is slow. Run it before a big release and after a server change.
- A $12 test server for 8 hours costs about ₹10 to ₹15. Delete it afterwards.

---

## 6. High reliability: the short answer

**Reliable** here means: money is never wrong, no message is lost, and when one part breaks the rest goes on.

The app is already good at the second and third. It is weak at the simplest one: **there is one copy of everything.**

### What to do now, in this order

| # | Do now | Layer | Why |
|---:|---|---|---|
| 1 | **Save the work outside this PC** | All | On 31 December, 17 saved versions were not on GitHub, and 136 changed or new files were in no version at all. If this disk breaks, they are gone. GitHub is public today, so make it private first |
| 2 | A backup every night, and one practised return | Data | None exists. Needed before the first real order |
| 3 | A longest wait for the database: 3 s to get a line, 5 s for one question (C13 in [47](47-changes-team-and-cracks.md)) | App | None is set in db.ts. When the database is stuck, every visitor waits without end |
| 4 | Danger alerts go first in the line | App | Alerts go one by one, each may wait 10 s. With 50 slow ones in front, a danger alert waits about 8 minutes |
| 5 | A checker from outside asks `/health` and `/health?worker` | Infrastructure | If the server is dead, it cannot tell you so |
| 6 | Alarms to your phone: site down, worker silent, disk, bill | Infrastructure | Today you must open the System screen to see it |
| 7 | Stop politely on an update | App | The worker finishes its work first. The server program is cut in the middle |

Everything below explains the full plan. **Two servers are not on this list on purpose.** One server with good backups is enough for the first 50 shops.

### The promise we aim for

| | First 100 shops | Later |
|---|---|---|
| Open for buyers | 99.5% of a month: at most 3 h 36 min closed | 99.9%: at most 43 min |
| Most work we may lose in a disaster | With the nightly copy 24 hours, with RDS [about 5 minutes](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html) | About 5 minutes |
| Back again after a dead server | 1 hour, after practice | 2 minutes |
| Orders and payments wrong | 0 | 0 |

**A simple rule from Google's [error budget](https://sre.google/workbook/error-budget-policy/) idea:** when the closed time of a month is used up, only repairs are released until the next month starts.

A nightly copy can lose one day of orders. That is not good enough for real money. **So use RDS, or a copy of every change, from the first real order.** This is earlier than the 50 shops in section 2.3, and costs more. It is your decision.

---

## 7. Scalability

**Scaling up** means a bigger server. **Scaling out** means more servers. Up is simple, so do it first.

| Step | When a number says so | What | What must be ready |
|---|---|---|---|
| 0. Make it light | Now | Index, live line, small photos, 5-second copy | Nothing |
| 1. Up | Processor over 60% in the busy hour, for a week | A bigger server | A practised move |
| 2. Split | About 50 shops | Database on RDS, photos in S3 | Lost files clean-up, private photo rules |
| 3. Out | About 100 shops, or 99.9% is needed | Two app servers | The list below |
| 4. Split the work | About 500 shops | Own servers for worker and AI helpers | Nothing new: work lines are in the database |

**What stops a second server today**

| In the way | Fix |
|---|---|
| Limits are counted in one server's memory | Count in the database |
| Photos and videos are on one disk | S3 |
| Visit numbers of the last hour are in memory | Send them to the database or CloudWatch |
| The server listens only to its own PC (`127.0.0.1`) | Listen on the private network, closed to the internet |

**What is ready already**

- Logins are in the database, so any server can answer any person.
- Notices for live lines reach every server.
- Two workers never take the same job. The database gives each job to one only.
- The bank is asked again and again without paying twice.

---

## 8. Fault tolerance

### 8.1 What happens when a part breaks

| Part | Today | New |
|---|---|---|
| Buyer's internet | Live line opens again, nothing lost. Photos fail | Photos try again |
| Server program | Starts again after 5 s on the demo. People see an error for that time | The same, and 0 s with two servers |
| Worker | Jobs wait. A half-written reply is taken again after 90 s | Alarm after 2 minutes |
| AI helper | Words alone, or the seller | Skip for 30 s, and tell the founder |
| Meta | 5 tries, then the seller sees it | The same |
| Bank | Payment stays open, worker asks | The same, with a longest wait |
| Database slow | Everyone waits without end | A clear "busy, please try again" after 5 s at most |
| Database gone | Nothing works | RDS standby takes over in [60 to 120 seconds](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html) |
| Disk full | Every shop stops | Photos and videos stop first, orders go on |
| Our own bad release | Fixed by hand | Old version back within 5 minutes |

### 8.2 The techniques, and why each fits

| Technique | In simple words | State |
|---|---|---|
| Work lines (queues) | Write it down first, do it after | Built |
| Same ID on every try | Doing it twice changes nothing | Built for messages, orders, refunds. New for photos |
| Lease | A job comes back when its worker dies | Built |
| "Unknown" is a result | Never send twice when unsure | Built |
| Longest wait | Never wait forever | Built for Meta, WhatsApp and AI. **Missing for the database** |
| Try again, slower each time | 1, 5, 30 minutes | Built |
| A little chance in the waiting time | So 1,000 phones do not come back in the same second | New: live lines wait 1 to 5 s, today all wait 1 s |
| Fuse (circuit breaker) | After 3 failures, do not ask for 30 s | New, for AI helpers |
| Own room for each kind of work | One slow part cannot fill all lanes | Partly. See section 13 |
| Do less instead of nothing | No AI: the seller writes. No photos: orders still work | Partly |

```mermaid
stateDiagram-v2
  [*] --> normal
  normal --> skipping: 3 failures in a row
  skipping --> trying: 30 seconds later
  trying --> normal: one try works
  trying --> skipping: it fails again
```

### 8.3 What to switch off first when it is too much

1. Reports and exam work
2. Video cutting and Excel
3. AI replies for sellers who are not online
4. New photos
5. **Never:** opening an order, paying, danger alerts, login

---

## 9. Load balancing

**Now: none is needed.** With one server there is nothing to share out.

```mermaid
flowchart TB
  P[Phones] --> CF[CloudFront]
  CF -->|photos, app files| S3[(S3)]
  CF --> LB[Load balancer]
  LB -->|fewest open requests| A1[App server 1, zone A]
  LB -->|fewest open requests| A2[App server 2, zone B]
  A1 --> DB[(Database, zone A)]
  A2 --> DB
  DB -.->|copy at every save| SB[(Standby, zone B)]
  W1[Worker 1] --> DB
  W2[Worker 2] --> DB
```

| Choice | For us | Reason |
|---|---|---|
| Which one | AWS Application Load Balancer | It fits EC2 and RDS from 03 (old folder, `blueprint/03-high-level-design.md`). Lightsail has its own for [$18 a month](https://aws.amazon.com/lightsail/features/load-balancing/), if we stay there. Test the live line on it first |
| How to share | Fewest open requests | Live lines stay open for hours. Taking turns would pile them on one server after an update |
| Same person, same server? | No | Logins and messages are in the database |
| Quiet lines | Our line speaks every 25 s | The balancer closes a line after [60 s of silence](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-load-balancer-attributes.html), so it fits |
| Taking a server out | Wait 30 s, not the usual [300 s](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-target-group-attributes.html) | Phones reconnect by themselves |
| Is a server healthy? | A new, simple check: "the program answers" | Today `/health` also asks the database. If the database has a short break, **both** servers would look dead. Keep `/health` for the alarm |
| Workers | No balancer | Each worker takes the next job itself |

---

## 10. Redundancy: what has a second copy

| Part | Copies now | First 50 shops | From 100 shops |
|---|---|---|---|
| Code | This PC, and an older one on GitHub | GitHub, private, sent every day | The same |
| Database | **1** | 1, with a copy of every change | 2, in two zones |
| Photos and videos | **1** | Nightly copy to S3 | S3, which keeps several copies itself |
| App server | 1 | 1, and a script that builds a new one | 2 |
| Worker | 1 | 1 | 2 |
| AI helpers | 1 | 1. Without them the app still works | 1 or 2 |
| Keys and passwords | **1 file** | A password manager and AWS Secrets Manager | The same |
| The person who can repair it | **1, you** | A written guide that a friend can follow | A second person |
| WhatsApp alerts | 1 way | Also shown in the app | Also by email, if sellers want it |

**A copy is not a backup.** A standby also copies a wrong delete within a second. So keep both: a standby for a broken machine, and older copies for a mistake.

**If all of Mumbai is down:** keep one nightly copy in AWS Hyderabad, still in India. Building everything there again takes hours. AWS calls this [backup and restore](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_planning_for_recovery_disaster_recovery.html), its cheapest way. A second full site is far too much for us.

---

## 11. Monitoring and analysis

### 11.1 What exists

The System screen shows website, worker, database, waiting work, payments, disk and memory. Server and worker say "I am alive" every 15 seconds. Problems of the last 24 hours are listed without names or messages.

**The gap:** nobody is told. You must open the screen, and it cannot open when the server is dead.

### 11.2 What to watch

| Question | Number | Alarm at | What to do |
|---|---|---|---|
| Is it open? | `/health` from outside, each 5 min | 2 failures | SOP-05 (old folder, `sops/05-ops-and-incidents.md`) |
| Is it slow? | p95 of answers | Over 1 s for 10 min | Section 5.4 |
| Is it failing? | Errors of our own | Over 2% for 5 min | Go back to the last version if one was just released |
| Is it full? | Processor, memory, disk | 80%, 90%, 3 GB free | Section 7 |
| Is work waiting? | Oldest alert, reply, message | 2 min, 5 min, 2 min | Restart the worker, look at problems |
| **Is money right?** | Paid at the bank, but not in the order | 1, for 10 min | Open the payment list at once |
| Is the AI weaker? | Helper lost, wrong replies reported | 10 min, 3 a day | Go back to the earlier model |
| Is the copy there? | Age of the newest backup | Over 26 hours | Make one by hand |
| Is it getting expensive? | AWS and WhatsApp bill | 50%, 80%, 100% | Limits in [44](44-api-calls-flaws-and-new-design.md) |

An alarm must need action. If you ignore one three times, change it or remove it.

**Tools for the start:** our System screen, one outside checker, and AWS CloudWatch. Its [free part](https://aws.amazon.com/cloudwatch/pricing/) has 10 alarms and 5 GB of logs a month. Not needed yet: Datadog, Grafana or Kubernetes tools.

### 11.3 From an alarm to a lesson

```mermaid
flowchart LR
  A[Alarm] --> B{Money, privacy or closed?}
  B -->|Yes| C[Now: stop the harm first]
  B -->|No| D[Today]
  C --> E{Released in the last hour?}
  E -->|Yes| F[Old version back]
  E -->|No| G[Follow the guide for this problem]
  F --> H[Check that it is well for 30 minutes]
  G --> H
  H --> I[Short note: what, how long, why, how we will see it earlier]
  I --> J[A test or alarm, so it cannot come back unseen]
```

**One small change makes analysis much easier (new):** give each request a short number. Show it in the error on the screen and write it in the log. A buyer sends you the number, and you find the exact moment. No name or message is needed.

**Every Sunday, 15 minutes:** the slowest five requests, problems that came more than three times, work that waited longest, disk growth, the bill.

---

## 12. The Git cycle

### 12.1 What is true today

| | Today | Risk |
|---|---|---|
| Saved versions not on GitHub | 17 | Lost with this PC |
| Files in no version | 136, of which 104 are new. Most belong to the films | The same. And nobody can see what belongs together |
| Tags, meaning marked good versions | 0 | "Go back to the last good one" has no target |
| Tests on GitHub | Yes, for `main` and pull requests | Good |
| Open update proposals | 3 | Wait for your look |
| Visibility | Public, by choice | Must be private before real shops |

**One conflict to know:** on GitHub's free plan, the lock on `main` works [only for public projects](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches). When you go private, either pay for GitHub Pro or keep the rule by habit. My advice: go private now, and add Pro with the first real shop.

### 12.2 The cycle

```mermaid
flowchart LR
  A[One small task] --> B[Own branch, at most 1 day]
  B --> C[Check and tests on the PC]
  C --> D[Pull request]
  D --> E{Tests on GitHub green?}
  E -->|No| B
  E -->|Yes| F[Join into main]
  F --> G[Demo server]
  G --> H{Looks right by hand?}
  H -->|No| B
  H -->|Yes| I[Backup, tag, release]
  I --> J[Watch 30 minutes]
  J -->|Bad| K[Old tag back, then repair in main]
  J -->|Good| L[Done]
```

This is called **trunk-based development**. It fits one founder with several AI helpers: small steps, one true line, nothing old lying around. Long-lived branches such as `develop` and `release` help big teams, and would only slow you.

### 12.3 The rules

| Rule | Why |
|---|---|
| Send to GitHub every evening | At most one day of work can be lost |
| One task, one branch, one AI session | Two sessions in one folder mix their work, as happened now |
| Two AI sessions at once: each in its own worktree | A worktree is a second folder of the same project |
| Small changes, best under 300 lines | You can still understand and undo it |
| Database change first, code second, removal last. Three releases | The old version still works when you go back |
| Never change history that is already on GitHub | Undo with a new version (`git revert`) |
| No key, buyer data or photo in Git, ever | It stays in the history even after a delete |
| Films and large results do not live beside the app | They make every copy slow. Keep the recipe, not the result. Decide what to keep before removing anything |
| Release from Monday to Thursday, before 4 pm, never before a festival | Someone must be awake to watch. Festival days are the busiest |
| A repair in a hurry follows the same way, only smaller | Most second accidents come from skipped tests |
| A new thing can be switched off | Off for all shops first, then one shop, then all |

The commands are in SOP-06 (old folder, `sops/06-github-and-releases.md`).

How a feature or an error state changes in three releases, and the rules for several people, are in [47](47-changes-team-and-cracks.md).

### 12.4 Is our way of working healthy?

Five numbers, from [DORA](https://dora.dev/guides/dora-metrics/history/), a long study of software teams. Look once a month, no tool needed.

| Number | Good for us |
|---|---|
| How often we release | Once a week or more |
| From finished to released | Under 2 days |
| Releases that caused a problem | Under 15 in 100 |
| Time until it is well again | Under 1 hour |
| Unplanned repair releases | Under 2 a month |

The study found that small steps and automatic tests help. The limits here are my starting values.

---

## 13. Workloads: who goes first

Not all work is equal. Each kind gets its own lane, so a slow kind cannot stop a fast one.

| Class | Work | May wait | Lane now | New |
|---|---|---|---|---|
| **1. Money and danger** | Checkout, payment news, refund, danger alert | Seconds | Alerts and refunds share one lane, oldest first | **Danger first**, then the other alerts. Refunds get a lane of their own (C22 in [47](47-changes-team-and-cracks.md)) |
| **2. A person is looking** | Pages, inbox, chat, login | Under 1 s | Server, 10 database lines | The same, with a longest wait |
| **3. A person will look soon** | AI replies, sending, Meta news | Under 1 min | 1 lane for replies, 3 for sending | 2 to 4 for replies, **shared fairly between shops** |
| **4. Heavy** | Video, Excel, photos | Minutes | Video: 1 | Video: 1, and not when the processor is over 80% |
| **5. At night** | Deleting, backup, reports | Hours | Every hour | Backup at 3 am. Large deletes in small groups |
| **6. Never on the server** | Training models, films, speed tests | | On this PC | The same |

**Fair between shops (new).** Today the oldest reply goes first. If one shop gets 200 questions after a reel, a small shop with one question waits behind all 200. New rule: each shop gets one turn, then the next shop.

```mermaid
flowchart LR
  A[Shop A: 200 waiting] --> R{Next shop that waited longest since its last turn}
  B[Shop B: 1 waiting] --> R
  C[Shop C: 3 waiting] --> R
  R --> L1[Lane 1]
  R --> L2[Lane 2]
  R --> L3[Lane 3]
```

**When is a day busy?** Plan for evenings, Sundays, and the weeks before Raksha Bandhan, Dussehra, Diwali and the wedding season. One month before: run the rush test, order a bigger server for the season, and release only repairs in the last week. When your buyers are really busy, the app's own numbers will tell you.

---

## 14. Practise it

A plan that was never tried does not work at 2 am. Use the test server, once a month, one line at a time.

| Break this | You should see |
|---|---|
| Stop the server program | Back within 10 s, live lines too, no message lost |
| Stop the worker for 5 minutes | Alarm within 2 min. Then all work is done, nothing twice |
| Make the database wait | "Busy" after 5 s, not an endless wait |
| Stop the meaning helper | Replies go on, the founder is told |
| Delete one test order, then bring it back from the copy | Found, and the minutes written down |
| Release a version with a mistake, then go back | Old version within 5 minutes |
| Build a new server from nothing, with only the guide | Within 1 hour |

## 15. Order of work

| # | Layer | What | Why in this place |
|---:|---|---|---|
| 0 | All | Work safe on private GitHub, nightly backup (section 6) | Protects what already exists |
| 1 | Data | Price index, lookups by ID | Two small changes, 6 to 20 times faster |
| 2 | Infrastructure | Compression, file names that change, limits, alarms | Before real shops |
| 3 | App | Longest wait for the database, danger first, polite stop, final files, photo flow | Before real shops |
| 4 | App | 5-second shop copy, live line for the inbox | Before the first big reel |
| 5 | App and service | Fair turns between shops, helper alarm, 30-second skip, fingerprint as key, limit on bank calls | With `mark-3` and Cashfree |
| 6 | All | The six tests on AWS | Now the numbers mean something |
| 7 | Infrastructure | CloudFront, S3, database on its own | At about 50 shops, or earlier if the test says so. The database earlier if you choose so in section 6 |
| 8 | Infrastructure | Second server, load balancer, standby database | At about 100 shops |

## 16. Ready when

- [ ] Shop page data: p95 under 150 ms with 20 people at once, on the AWS test server.
- [ ] The rush test on one shop makes another shop's inbox at most 2 times slower.
- [ ] A changed price is on the shop page within 5 seconds, and no order is made at the old price.
- [ ] An order, a chat and a private photo are never answered from a cache.
- [ ] A second visit does not download `studio.js` again.
- [ ] With the meaning helper stuck, a reply waits 5 seconds at most three times, then not again for 30 seconds.
- [ ] No buyer's words are used as a key in memory.
- [ ] After 8 hours of normal load, memory is less than 20% higher than after the first hour.
- [ ] Nothing older than one day exists only on one PC.
- [ ] A copy of the database was brought back, and the minutes are written down.
- [ ] With the database stuck, a visitor gets an answer within 6 seconds.
- [ ] With 50 slow alerts waiting, a danger alert leaves within 15 seconds.
- [ ] A shop with 200 waiting questions does not delay another shop's reply by more than 10 seconds.
- [ ] With the server switched off, your phone gets an alarm within 11 minutes.
- [ ] `npm run check` and `npm test` pass.

## 17. Not checked

- **All speeds are from this PC**, where the test, the server and the database shared one processor with 8 threads. AWS will be slower, and a phone adds the network. Repeat them on AWS before you trust a number.
- The 5-second copy, compression and CloudFront were not tried, so their gain is worked out, not measured.
- Memory for each live line could not be measured clearly in a short run.
- Ordering, photo upload and the AI helpers were not put under load this time.
- Two servers, the load balancer, RDS standby and the alarms were not tried. Their facts come from AWS's pages.
- The danger alert behind 50 slow ones is worked out from the code: 50 times 10 seconds. It was not timed.
- Price of the Application Load Balancer, GitHub Pro and the outside checker. Look before you choose.
- "Half as fast as this PC" for a cloud server is an assumption.
