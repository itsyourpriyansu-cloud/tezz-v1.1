# 44. Every API call, the flaws, and the new design

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**A plan. Nothing here is built** (31 December 2026). It continues [43](43-scaling-and-fewer-calls.md).

**In one line:** the app already guards money, logins and shop data well. The gaps are missing upper limits: on login codes, photos, live lines and alerts. Without them, one stranger or one busy shop can cost everybody.

This was found by reading the code. No attack was run against a live server.

## 1. Every call, by family

There are about **156 addresses** in the app: 50 open or for buyers, 87 for sellers, 14 for the founder and 5 for chats, WhatsApp news and the health check. Demo addresses are not counted. They are listed in routes.ts and server.ts.

| Family | Examples | When it happens | Proof | Limit today |
|---|---|---|---|---|
| Page files | `/app/buyer.js` | Every time a page opens | None | **None** |
| Shop page | `GET /api/shops/:handle` | A buyer opens a shop | None | **None** |
| Photos out | `GET /api/photos/:id` | Each photo, then kept by the phone | None for shop photos | **None** |
| Photos in | `POST /api/shops/:handle/photos` | A buyer adds a photo | None, or a buyer link | 40 an hour for each address, 10 MB each |
| Login code | `POST /api/login/code` | Login, or saying yes to updates | None | 5 an hour for a phone, 30 for an address |
| Order and price | `checkout`, `quotes`, `accept` | A buyer orders or asks | None, then a secret link | 30 to 60 an hour for each address |
| Buyer's order | `GET /api/orders/:link` | **Every 10 s** | Secret link | **None** |
| Payment check | `POST /api/orders/:link/check` | **Every 3 s** after paying | Secret link | 60 in 5 minutes |
| Live chat | `GET .../events` | One open line, checked every 25 s | Link or login | **No limit on lines** |
| Chat message | `POST .../messages` | A person sends | Link or login | 20 a minute for a buyer |
| Seller lists | `chats`, `comments`, `home` | **Every 8 to 20 s** | Login and shop | **None** |
| Seller changes | items, prices, orders | A tap | Login, shop and role | Mostly none |
| Zee | `assistant`, `hear` | The seller asks | Login and shop | 60 voice notes in 10 minutes |
| Founder's desk | `/api/admin/...` | You open it | Login of a founder | None |
| Screen numbers | `POST /api/usage` | While screens are used | None | 300 in 10 minutes, 50 rows each |
| News from Meta | `POST /api/meta`, `/api/whatsapp` | Meta calls us | Meta's signature | Size only |
| News from the bank | `POST /api/payments/news` | The bank calls us | The bank's signature | Size only |

### Calls we make to others

| To | Why | Who starts it | Cost |
|---|---|---|---|
| Meta | Send replies, read a name or photo, check a shop's key | Worker, or a seller connecting | WhatsApp charges for each message |
| WhatsApp alerts | Tell a buyer or seller something waits | Worker | About ₹0.115 each plus GST |
| Bank (Cashfree later) | Open a bill, ask what happened, refund | Server and worker | The seller's own account pays |
| `mark-3` helpers and the voice model | Understand words | Server and worker | Our own processor. No outside bill |

Meta, the bank and login codes are still **pretend**. The real login code is not built, so nobody can sign in on a real site yet.

## 2. The flaws

### Money

| # | Flaw | What it can cost | Fix |
|---|---|---|---|
| M1 | Login codes go to **any country**, with no total limit for a day | One attacking address can ask for 720 codes a day: about ₹100 to Indian numbers, about **₹2,100** to foreign ones. 100 addresses: about ₹2 lakh a day | Only +91 numbers. At most 500 codes a day for the whole app (about ₹70), and an alarm at half |
| M2 | The limit of 3,000 alerts a month is **shared by all shops** (notify:116 (`src/modules/notify/index.ts`)) | With 100 shops, each gets about one alert a day. One busy shop can silence the others | A limit for each shop, by its plan |
| M3 | Strangers can upload 400 MB an hour from one address, kept 30 days. Photos have no "disk is full" check | Ten addresses fill a 60 GB disk in about 15 hours. The database is on that disk, so **every shop stops** | 2 MB for each buyer photo, a daily limit for each shop, and a check of free space. S3 later |
| M4 | Lists keep asking | 100 sellers with the inbox open 8 hours a day make 21.6 million calls a month. CloudFront's free part is 10 million | Push ([43](43-scaling-and-fewer-calls.md)) |
| M5 | WhatsApp replies are no longer always free. Since 1 October 2026 only the first part each month is free for each number | A shop that sends 1,800 WhatsApp replies a month pays about ₹110 | Tell sellers before they connect. Show the count in the shop |
| M6 | `/api/usage` accepts 15,000 rows in 10 minutes from one address, kept 90 days | Over 2 million rows a day from one script | 30 calls in 10 minutes |
| M7 | Page files are sent whole each time and are not squeezed | Buyer page: 224 KB instead of 69 KB. Mostly **slow phones**, little money | Squeeze files, and keep them until they change |

### Security

| # | Flaw | What can happen | Fix |
|---|---|---|---|
| S1 | The "buyer in danger" alert **also stops** at the 3,000 limit | A serious message is not announced | Danger alerts skip every money limit |
| S2 | Behind CloudFront **and** a load balancer, the app would read CloudFront's address as the buyer's (server:21 (`server.ts`)) | Many buyers share one limit and are refused | Read the address CloudFront gives, and only when its secret header is right |
| S3 | The founder's desk needs only a phone code | Someone who takes over your SIM sees every shop | Add an authenticator app (C6 in [47](47-changes-team-and-cracks.md)) |
| S4 | One buyer link can open any number of live lines | 1,000 lines use more than a $12 server's steady power | 5 lines for each link, 10 for each seller |
| S5 | An order link **never ends** | A link forwarded months ago still opens the order | 30 days after the order ends, ask for a phone code |
| S6 | Two buyers of one shop are separated only by our code | A future mistake could show the wrong chat | A second database rule for each chat |
| S7 | Limits are counted in one program's memory | A restart forgets them, and a second server doubles them | Count them in the database |
| S8 | The browser is not told "always use HTTPS" | The first visit on bad Wi-Fi is weaker | One header, `Strict-Transport-Security` |
| S9 | The code repository is public (SECURITY.md (old folder, `SECURITY.md`)) | Strangers can read how everything works | Make it private before the first real shop |

**Smaller:** the buyer's order, price and payment pages keep asking while the tab is hidden, and photos on one server's disk would be missing on a second server.

### Already strong

- Only our own scripts can run on a page, and a person's words are never read as code.
- The login cookie cannot be read by scripts, and other websites cannot use it.
- A login code can be tried 5 times.
- News from Meta and the bank is believed only with a correct signature.
- The app asks the bank itself before marking an order paid.
- The place where a photo was taken is removed.
- Each shop is separated by the database. Every seller call checks the login, the shop and the role.

## 3. High-level design: now

This is the private demo on one AWS Lightsail server.

```mermaid
flowchart TB
  B[Buyer's phone] -->|pages, orders, asks every 10 s| D
  S[Seller's phone] -->|asks every 8 to 20 s| D
  F[Founder] --> D
  D[Front door: Caddy, HTTPS] --> WEB
  subgraph ONE[One server]
    WEB[Server program: pages, API, live chat, limits in memory]
    WK[Worker program: drafts one at a time, sending, timers]
    AI[AI helpers: mark-3 and voice]
    DB[(PostgreSQL)]
    DISK[(Disk: photos and videos)]
  end
  WEB <--> DB
  WK <--> DB
  WEB --> DISK
  WK --> DISK
  WEB --> AI
  WK --> AI
  META[Meta, pretend today] -->|signed news| D
  WK -->|replies and alerts| META
  BANK[Bank, pretend today] -->|signed news| D
  WEB --> BANK
  WK --> BANK
```

## 4. High-level design: new

Green parts are new. Everything else stays.

```mermaid
flowchart TB
  B[Buyer's phone] -->|one open line| CF
  S[Seller's phone] -->|one open line for the shop| CF
  F[Founder] -->|code and authenticator| CF
  META[Meta] -->|signed news| CF
  BANK[Cashfree] -->|signed news| CF
  CF[CloudFront: HTTPS, keeps files and photos] --> G
  CF --> S3[(S3: photos and videos)]
  subgraph APP[App server]
    G[Guard: real address, limits, line count] --> WEB
    WEB[Server program: pages and API]
    PUSH[Push: tells screens something changed]
    FACTS[Shop facts kept in memory]
    WK[Worker: 2 to 4 draft lanes, sending, timers]
    MC[Money caps: codes and alerts]
    AI[AI helpers: mark-3 and voice]
  end
  WEB <--> DB[(PostgreSQL: new indexes, limits, chat rule)]
  DB -->|shop or order changed| PUSH
  PUSH --> CF
  WEB --> FACTS
  WK --> FACTS
  FACTS --> DB
  WK <--> DB
  WEB --> S3
  WK --> S3
  WEB --> AI
  WK --> AI
  WEB --> MC
  WK --> MC
  MC --> META
  WEB --> BANK
  WK --> BANK
  DB --> BK[(Daily backup)]
  APP --> AL[Alarms: bill, disk, errors]
  classDef new fill:#dff5e3,stroke:#2e7d32,color:#123d17
  class CF,S3,G,PUSH,FACTS,MC,BK,AL new
```

### Each part

| Part | Now | New |
|---|---|---|
| Buyer's phone | Asks every 10 s | One open line. Asks once when told |
| Seller's phone | Asks for chats and comments every 8 s | One open line for the shop |
| Founder | Phone code | Phone code and authenticator app |
| Front door | Caddy, HTTPS and a demo password | CloudFront. Files and shop photos come from it, not from our server |
| Guard | Limits in memory. No count of lines | Real address, limits in the database, at most 5 or 10 lines |
| Server program | Pages, API, live chat | The same, with less work |
| Push | Only inside an open chat | Inbox, home, orders and prices too |
| Shop facts | Read from the database for each draft and comment | Kept in memory until the shop's facts number changes |
| Worker | One draft lane | 2 to 4 draft lanes. Sending and timers stay the same |
| AI helpers | On the same server | The same. A server of their own above about 500 shops |
| Money caps | One shared alert limit. None for codes | Codes: a daily limit. Alerts: for each shop. Danger always goes |
| PostgreSQL | On the same server | New indexes and a chat rule. Moves to RDS at about 50 shops |
| Photos and videos | On the server's disk | S3. Until then, small sizes and a check of free space |
| Meta | Pretend | Real, with the same signature check |
| Bank | Pretend | Cashfree, in each seller's own account |
| Backup and alarms | Not for real data yet | Daily backup. Alarms for the bill, the disk and errors |

## 5. Low-level design: now

**A message arrives and the seller answers**

```mermaid
sequenceDiagram
  participant M as Meta
  participant W as Server
  participant D as PostgreSQL
  participant K as Worker
  participant A as mark-3
  participant S as Seller's screen
  M->>W: POST /api/meta, signed
  W->>D: receive(): save the news (1 call)
  W-->>M: OK
  loop every second, 3 lanes
    K->>D: receiveOne(): put it in the chat (11)
  end
  K->>D: queueDrafts(): 3 quiet seconds passed? (1)
  K->>D: workOnce(): read facts, reads every shop's prices
  K->>A: What does the buyer mean?
  K->>D: Save the draft (16 with the reading)
  loop every 8 s, even when nothing changed
    S->>W: GET chats and GET comments
    W->>D: About 4 calls each, and the facts again for every comment
  end
  S->>W: Approve
  W->>D: Save the message (about 7)
  K->>D: sendOne() (11)
  K->>M: Send the reply
```

**A login code**

```mermaid
sequenceDiagram
  participant P as Anyone
  participant W as Server
  participant X as WhatsApp
  P->>W: POST /api/login/code, any country
  W->>W: limit(): 5 for the phone, 30 for the address, in memory
  W->>X: Send the code. Nobody counts the day's total
```

## 6. Low-level design: new

**The shop line**

```mermaid
sequenceDiagram
  participant S as Seller's screen
  participant G as Guard
  participant W as Server
  participant D as PostgreSQL
  participant K as Worker, 2 to 4 lanes
  S->>G: GET /api/studio/:store/events
  G->>G: Fewer than 10 lines open?
  G->>W: Pass
  W->>D: sellerMember(): login, shop and role
  W-->>S: Line is open
  K->>D: New message, draft, comment or order is saved
  D-->>W: Notice "shop": only the shop's ID
  W->>W: Wait 1 s, join all changes into one
  W-->>S: "changed"
  S->>W: GET chats and GET comments, once
  W->>D: Facts read once, or taken from memory
  loop every 25 s
    W->>D: Still a member of this shop?
  end
  loop every 2 minutes
    S->>W: Safety check, in case a notice was lost
  end
```

**A login code**

```mermaid
sequenceDiagram
  participant P as Buyer or seller
  participant G as Guard
  participant D as PostgreSQL
  participant X as WhatsApp
  P->>G: POST /api/login/code
  G->>G: A +91 number?
  G->>D: Count: phone, address and the whole day
  alt Over a limit
    G-->>P: Please try later
    G->>G: Alarm to the founder at half of the day's limit
  else Fine
    G->>X: Send the code
  end
```

**An alert**

```mermaid
flowchart LR
  T[Something happened] --> Q{Is a buyer in danger?}
  Q -->|Yes| SEND[Send now, no money limit]
  Q -->|No| P{Shop's own limit left?}
  P -->|Yes| SEND2[Send and count it]
  P -->|No| SHOW[Show it in the shop only, and tell the seller once]
```

**A photo from a buyer**

```mermaid
flowchart LR
  U[Phone makes it smaller] --> L{Under 2 MB, and limits left?}
  L -->|No| R[Refuse with a clear reason]
  L -->|Yes| F{Enough free space?}
  F -->|No| R2[Refuse, and alarm the founder]
  F -->|Yes| C[Remove the place it was taken] --> S[(Save. Unused photos go after 30 days)]
```

### What changes in the code

| Change | Where | Database change |
|---|---|---|
| Notice `shop`, with the shop's ID and an order's ID when there is one | `db/schema.sql`: one trigger function on messages, drafts, sends, comments, quotes, orders, payments and tasks | Triggers |
| The shop line and the buyer's order line | server:63 (`server.ts`) `stream()`, and `listen()` in `src/db.ts` learns the word `shop` | None |
| Screens listen instead of ask | `later()` in `web/studio.js`; the three timers in `web/buyer.js` | None |
| Limits in the database, and lines counted | `src/limit.ts`, `server.ts` | One small table |
| Codes: +91 only and a daily limit | `sendCode()` in `src/modules/identity/index.ts` | Uses the same table |
| Alerts for each shop, danger always | `alertOne()` in `src/modules/notify/index.ts` | None at first |
| Small buyer photos and a check of free space | `src/routes.ts`, `src/modules/shop/photos.ts`. `room()` for videos already shows how | None |
| Real address behind CloudFront | `address()` in `server.ts` | None |
| Files squeezed and kept | CloudFront, and names that change with the content | None |
| Second rule for chats | `app.chat_id` beside `app.store_id` | One policy |

Rows in the database are added first and old ones removed later, so a running shop never breaks.

## 7. Order of work

| Step | What | Why now |
|---|---|---|
| **A. Stop the bill and the harm** | M1, M2, S1, M3, M6, S4, S8 | Small changes. Needed before any real shop |
| **B. Make it light** | Fixes 1 to 4 of [43](43-scaling-and-fewer-calls.md) | Removes most of the load |
| **C. Before the first real shop** | S3, S5, S9, backup, alarms, real login code, Cashfree, Meta | Real people and real money |
| **D. With CloudFront** | S2, M7, S3 storage for photos | They belong to the move |
| **E. Second server** | S7, facts in memory, more lanes, S6 | Only when the numbers ask for it |

S6 may move earlier if you want the strongest wall between buyers from day one.

## 8. Ready when

- [ ] A foreign number gets no code, and the 501st code of a day is refused.
- [ ] A shop that used all its alerts does not stop another shop's alert.
- [ ] A danger alert is sent when every limit is used up.
- [ ] A 3 MB buyer photo is refused, and an upload is refused when the disk is nearly full.
- [ ] The sixth live line of one buyer link is refused.
- [ ] An open inbox with nothing new makes at most 30 list checks an hour.
- [ ] Two buyers behind CloudFront and the load balancer have separate limits.
- [ ] `npm run check` and `npm test` pass.

## 9. Where the numbers come from

- **WhatsApp:** ₹0.115 for a code to India, ₹2.4971 for a foreign one, before 18% GST, and 1,000 free replies a month for each number. These are from [other companies' pages](https://blueticks.co/blog/whatsapp-business-api-pricing-india-2026). [Meta's page](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) confirms that replies cost money after a free part since 1 October 2026. Check the rates there before launch.
- **CloudFront:** 1 TB and 10 million requests a month are [free](https://aws.amazon.com/cloudfront/pricing/).
- **1,000 lines:** 40 checks a second at 11 ms each on this PC. A cloud processor is assumed half as fast.
- **Calls and limits:** read from the code on 31 December 2026.
