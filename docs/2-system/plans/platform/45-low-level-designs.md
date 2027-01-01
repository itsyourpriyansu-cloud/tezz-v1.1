# 45. Low-level designs: AI, photos and the flows that had no drawing

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Status:** a plan. The parts marked **Now** are read from the code. The parts marked **New** are not built. 31 December 2026.

**In one line:** the AI design is sound but three things around it cost too much or fail silently, photos need different sizes for different uses, and eight working flows had no drawing until now.

This file continues [44](44-api-calls-flaws-and-new-design.md). That one covers the calls, the servers, live updates and login codes. [46](46-four-layers.md) sorts every design into four layers, and adds caches, upgrades and speed tests.

---

## Part 1. The AI

### 1.1 Who does what

| Part | Job | Where | When it stops |
|---|---|---|---|
| Worker | Takes one waiting reply at a time and writes it | ai/index.ts | Replies wait. Nothing is lost |
| Facts | Reads the order, prices, items and saved answers | facts.ts | The reply is tried again, 3 times at most |
| Word rules | Danger, refund, discount, complaint | checks.ts | Part of the worker |
| mark-1, 2 or 3 | Decides what a sentence is about | topics.ts, one file each | Part of the worker |
| Meaning helper, port 8090 | Turns a sentence into 384 numbers that describe its meaning. For mark-2 and mark-3 | meaning.ts | Words alone are used, so more questions go to the seller |
| Language helper, port 8091 | Reads other Indian languages. For mark-3 | The same file | Those messages go to the seller |
| Voice helper, port 8092 | Turns the seller's voice into words | voice.ts | Zee says voice is off. Typing works |
| Checker | Refuses a number, date or promise that is not in the database | checks.ts | Part of the worker |

The AI never sees photos, phone numbers, addresses, sizes or health notes. A message with a photo always goes to the seller.

### 1.2 From a buyer's message to a waiting reply (Now)

```mermaid
sequenceDiagram
  participant B as Buyer
  participant D as PostgreSQL
  participant W as Worker
  participant M as mark-3 and its helpers
  participant S as Seller's screen
  B->>D: Message saved, chat is waiting
  Note over W,D: After 3 quiet seconds
  W->>D: Make a waiting draft, one for each chat
  W->>D: Take the oldest one, for 90 seconds
  W->>D: Read facts, last 12 messages and the version numbers
  W->>M: What is this about?
  M-->>W: Topic, how sure, language
  W->>W: Fill in the facts, then check every number
  W->>D: Lock the chat and compare the version numbers
  alt New message or changed price
    D-->>W: Too old, thrown away and written again
  else Nothing changed
    W->>D: Save the draft
    D-->>S: Shown under Ready to send
  end
```

If the worker stops in the middle, the 90 seconds end and the draft is taken again. The old try can no longer save, because the try number is different.

### 1.3 The questions the worker asks, in order (Now)

```mermaid
flowchart TB
  A[Unanswered words of the buyer] --> D{Danger words?}
  D -->|Yes| DD[Care text with a helpline, and an alert to the seller]
  D -->|No| P{A photo, or more than 12 unread?}
  P -->|Yes| S[Seller answers]
  P -->|No| R{Refund, discount, complaint, allergy?}
  R -->|Yes| S
  R -->|No| MO[Model reads each sentence]
  MO --> MD{Model sees danger?}
  MD -->|Yes| DD
  MD -->|No| Q{Did the seller save an answer to this question?}
  Q -->|Yes| C[Fill in and check]
  Q -->|No| K{Sure enough, and is the fact known?}
  K -->|No| S
  K -->|Yes| C
  C -->|A number or promise is not in the database| S
  C -->|All true| OK[Ready to send]
```

Every road that is not certain ends at the seller. That is on purpose.

### 1.4 Inside mark-3 (Now)

```mermaid
flowchart LR
  T[Message] --> H[Hide phone, email, address, codes]
  H --> CUT[Split into sentences]
  CUT --> W[Words and pieces of words]
  CUT --> N[384 numbers of meaning, from 8090]
  W --> CL[Topic, language and how sure]
  N --> CL
  CL -->|A language we do not write in| L[Ask 8091] --> CL
  CL --> LIM{Limits}
  LIM -->|Sure 0.6 or more| ONE[Reply, seller opens the chat]
  LIM -->|Sure 0.87 or more| MANY[Reply, may be sent with others]
  LIM -->|Less, or a seller-only topic| S[Seller]
```

It chooses a topic and a ready sentence. It does not write freely, so it cannot invent a price. Its real risk is choosing the wrong topic.

### 1.5 The life of one draft (Now)

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> working: worker takes it
  working --> waiting: worker stopped, 90 s over
  working --> ready: all checks passed
  working --> needs_seller: not sure, or a seller-only topic
  working --> blocked: the checker refused it
  working --> no_reply: thumbs-up or thank you
  working --> stale: something changed meanwhile
  working --> failed: 3 tries failed
  ready --> stale: new message or changed fact
  ready --> [*]: sent, edited or ignored
```

### 1.6 Sending (Now)

| | One reply | Many together |
|---|---|---|
| Who | The seller opens the chat | The seller ticks a list |
| Limit | Any ready draft | Only 0.87 or more |
| Last check | Same newest message, same facts, less than 30 minutes old | The reply is **written again**, and must be the same word for word |
| When it fails | "Out of date", nothing is sent | That one is left out, the others go |

### 1.7 Zee, the seller's helper (Now)

```mermaid
sequenceDiagram
  participant S as Seller
  participant V as Voice helper 8092
  participant Z as Zee
  participant D as PostgreSQL
  opt Speaks
    S->>V: Up to 30 seconds of sound, never saved
    V-->>S: The words it heard
  end
  S->>Z: Increase the lehenga price by 10%
  Z->>Z: Danger first, then known words, then the small model
  Z->>D: May this person do this?
  alt A question
    D-->>S: The answer, read only
  else A change
    Z->>D: Save the plan: before and after
    Z-->>S: Card with old price, new price and a button
    S->>Z: Taps Confirm within 15 minutes
    Z->>D: Lock, compare with before, then change
    Note over S,D: Undo for 24 hours
  end
```

A spoken "yes" never confirms anything. Only a tap does.

### 1.8 What is wrong, and the new design (New)

| # | What happens now | Harm | New design |
|---|---|---|---|
| A1 | When a helper stops, the worker writes `meaning_off` in its log. The founder's screen keeps only names that end in `_error`, `_failed` or `_lost` | The AI gets weaker for days and nobody knows | Name them `meaning_lost`, `language_lost` and `voice_lost`, at most one every 10 minutes for each. Add one line "AI helpers" to the System screen |
| A2 | Every sale of an item with a stock number throws away **all** ready replies of that shop | 50 ready replies are written again after each sale: about 8 seconds of work now | The AI uses only "in stock" or "sold out". So the shop's version number goes up only when stock reaches 0 or leaves 0. The time of the last change, which Excel uses, still moves. The number of pieces shown to buyers is always read fresh, or at most 5 seconds old |
| A3 | All items and answers are read from the database for every reply, and for every comment on the page | Most of the 160 ms of a reply | First the index and one read for the whole page, from [43](43-scaling-and-fewer-calls.md). Later, keep a shop's facts in memory |
| A4 | One reply at a time for all shops | One busy shop makes others wait | 2 to 4 lanes. The queue already allows it: two lanes can never take the same draft |
| A5 | A new model goes to all shops at once | One mistake reaches everybody | A column on the shop, "model on trial". Empty means the normal one. Try mark-3 on one shop first |
| A6 | A filled column and "ask the seller" can disagree | A wrong answer, or a needless question to the seller | Change 5 in [42](../shops/42-speciality-stores.md) |

**Facts in memory, when it comes (A3)**

```mermaid
flowchart LR
  A[Reply needed] --> B[Read the shop's version number from the database]
  B --> C{Same version in memory for this shop ID?}
  C -->|Yes| D[Use it]
  C -->|No| E[Read items and answers] --> F[Keep it, at most 200 shops]
  F --> D
  D --> G[Read this buyer's order and chat, never kept]
  G --> H[Write the reply]
```

The shop ID is part of the name in memory, so one shop can never get another shop's facts. A buyer's own facts are never kept.

**A new model, from training to all shops**

```mermaid
flowchart LR
  T[Train a new file, old ones stay] --> E{Exam: fewer wrong topics, no more leaks of seller-only topics?}
  E -->|No| T
  E -->|Yes| ONE[One trial shop, 48 hours]
  ONE --> R{Wrong replies reported?}
  R -->|Yes| BACK[Empty the trial column] --> T
  R -->|No| ALL[Switch for all shops]
  ALL -->|A problem| OLD[Switch back, no restart]
```

The commands are in SOP-03 (old folder, `sops/03-ai-ml-lifecycle.md`). On a new database mark-1 is on, and mark-3 waits for your yes.

---

## Part 2. Photos

### 2.1 What happens now, and what is wrong

Every photo, from anyone and for any use, becomes 1280 pixels on its long side, JPEG, quality 80. The code is `smaller()` in ui.js. It is a good start: the upload is small, and the place where it was taken is removed twice.

| # | Problem | Who is hurt |
|---|---|---|
| P1 | A **final file** is made smaller too. A designer's paid logo or poster arrives at 1280 pixels, with a white background | A buyer who paid. **The worst one** |
| P2 | A logo with a clear background gets a white box | Seller |
| P3 | Only one size is saved. A 40-pixel picture in a list loads the full photo | Buyers on slow networks |
| P4 | The photo appears only after the upload ends. When it fails, there is one short message and no second try | Buyers |
| P5 | The server gives the ID. If the answer is lost and the person tries again, the photo is saved twice | Storage |
| P6 | The server looks at bytes, not at width and height. **I tested it:** a 107 KB file of 30,000 × 30,000 pixels was accepted. Opening it needs about 3.6 GB of memory | Anyone who opens it. Their phone can freeze |
| P7 | No check of free disk space (M3 in [44](44-api-calls-flaws-and-new-design.md)) | Every shop |
| P8 | Old photos are removed from the database first, then from the disk. If the worker stops between the two, the file stays forever. Videos have a clean-up for this, photos do not | Privacy |

### 2.2 The sizes (New)

One small table in `web/ui.js` decides. The person never chooses.

| Use | Who | Long side | Target | Most | Second small copy | Special |
|---|---|---:|---:|---:|---|---|
| Price request | Buyer | 1600 | 400 KB | 6 | Yes | Embroidery must stay clear |
| Chat | Buyer | 1600 | 400 KB | 6 a message | Yes | |
| Item for sale | Seller | 1600 | 500 KB | 8 | Yes | Warn, never block, when the photo is under 800 pixels |
| Logo | Seller | 512 | 200 KB | 1 | No | Clear background stays, as PNG |
| Wide shop photo | Seller | 1920 | 500 KB | 1 | No | |
| Proof of work | Seller | 1280 | 300 KB | 1 a step | No | Private |
| Course page | Seller | 2000 | 700 KB | 20 | No | Small letters must stay readable |
| Project **preview** | Seller | 1600 | 500 KB | 50 files an order | Yes | Open before payment |
| Project **final file** | Seller | **Not changed** | 10 MB | 50 files an order | No | Locked until paid. Bigger ones as a link, as today |

- **The small copy** is 480 pixels, about 14 KB. Lists and chat previews use it. A tap opens the big one.
- **Target** means: try quality 82, then 75, 68 and 60. If it is still too big, use a side of 1280.
- **JPEG, not WebP.** WebP was half the size in my test, but [Safari on iPhone cannot make it](https://caniuse.com/mdn-api_htmlcanvaselement_toblob_type_parameter_webp) and gives a PNG without saying so.

**What I measured** on this PC:

| | Now, 1280 | New, 1600 | New small copy |
|---|---:|---:|---:|
| 40 sample photos, middle one | 62 KB | 73 KB | 14 KB |
| 40 sample photos, largest | 254 KB | 275 KB | 40 KB |
| One made-up difficult phone photo, 12 megapixels, 5.1 MB | 128 KB | 245 KB | 14 KB |

A list of 20 items would load about 280 KB instead of 1,240 KB. The sample photos are at most 1600 pixels wide, so real phone photos will be larger than the first two rows. The other targets in the table are starting values.

### 2.3 A buyer adds a photo (New)

```mermaid
sequenceDiagram
  actor B as Buyer
  participant P as Small code on the phone
  participant S as Server
  participant D as Disk and database
  B->>P: Picks up to 6 photos
  P-->>B: 6 grey boxes at once
  loop One photo at a time, to save memory
    P->>P: Open, turn the right way up, shrink, make the small copy
    P-->>B: Photo is visible, with a moving ring
  end
  par Two uploads at a time
    P->>S: Big copy, with an ID made on the phone
    S->>S: Limits, free space, bytes, width and height
    S->>D: Save under that ID
    S-->>P: Saved
    P->>S: Small copy, same ID
  end
  P-->>B: Ring disappears
  B->>P: Can type and tap Send at any time
  P->>S: The message goes when its photos are saved
```

**So that nothing feels broken**

| What happens | What the buyer sees | What the code does |
|---|---|---|
| Slow network | The photo with a ring. Typing works | Uploads in the background |
| Upload fails | The ring keeps turning | Tries again after 1, 3 and 9 seconds, same ID |
| Still fails | "Try again" on that photo only | The other photos and the text stay |
| No internet | "Waiting for internet" | Goes on when the phone is online again |
| Taps Send early | "Sending when your photos are ready" | Sends once. A message ID stops a double one |
| Photo cannot be opened, for example some HEIC files | "This photo does not open here. Take a screenshot of it and add that." | Nothing is uploaded |
| The phone has too little memory to shrink it | Nothing special | Sends the original if it is a JPEG or PNG under 2 MB. If not, the screenshot message |
| Removes a photo while it uploads | It is gone at once | Stops the upload. A saved one is deleted after 30 days |
| The small copy fails | Nothing | The big one is shown instead |

One photo has these states:

```mermaid
stateDiagram-v2
  [*] --> preparing: picked
  preparing --> uploading: small enough
  preparing --> refused: cannot be opened
  uploading --> saved: server said yes
  uploading --> waiting: network failed
  waiting --> uploading: 1, 3, 9 s, or online again
  waiting --> try_again: 3 tries failed
  try_again --> uploading: tap
  saved --> used: request or message sent
  saved --> [*]: not used, deleted after 30 days
```

### 2.4 A seller adds a photo (New)

The same code, with other rules.

```mermaid
flowchart TB
  A[Seller picks photos] --> W{For what?}
  W -->|Item, preview| BIG[1600 and a small copy]
  W -->|Logo| LOGO{Clear background?}
  LOGO -->|Yes| PNG[512, PNG]
  LOGO -->|No| JPG[512, JPEG]
  W -->|Wide photo, proof, course page| ONE[One copy, its own size]
  W -->|Final file| ORIG[Original. Not made smaller]
  ORIG --> T{JPEG or PNG under 10 MB?}
  T -->|No| LINK[Ask for a link instead]
  BIG --> Q{Item photo under 800 pixels?}
  Q -->|Yes| WARN[May look blurred. Use it anyway?]
  Q -->|No| UP
  WARN --> UP
  PNG --> UP[Upload, same tries as the buyer]
  JPG --> UP
  ONE --> UP
  T -->|Yes| UP
  UP --> SV[Server checks the role, the shop, limits and size]
  SV --> SAVE[(Saved. Final files stay locked until paid)]
```

**What is different from a buyer**

| | Buyer | Seller |
|---|---|---|
| Signed in | No, or a private link | Yes, with a role |
| Most uploads | 40 an hour for each address | 300 an hour for each shop |
| Largest file | 2 MB | 3 MB. Final files 10 MB |
| Who sees it | This shop only | Item photos: everyone. Proof and files: one buyer |
| When space is short | Refused first | Refused, with a clear reason |
| The first photo | No meaning | It is the cover of the item |

Zee uses the item rules when a seller adds a photo in the chat.

### 2.5 What the server checks, for everyone (New)

```mermaid
flowchart LR
  A[Upload] --> B{Limit left?}
  B -->|Yes| C{Size for this use?}
  C -->|Yes| D{At least 3 GB free?}
  D -->|Yes| E{Real JPEG or PNG?}
  E -->|Yes| F{At most 50 megapixels?}
  F -->|Yes| G[Remove place and camera notes]
  G --> H{ID already here?}
  H -->|No| I[(Write to a temporary name, then rename)]
  H -->|Same shop, same bytes| OK[Answer: saved]
  H -->|Anything else| NO[Refuse]
  B -->|No| NO
  C -->|No| NO
  D -->|No| NO2[Refuse and alarm the founder]
  E -->|No| NO
  F -->|No| NO
```

- The server **never trusts the phone**. Someone can skip our small code and send anything.
- Saving again under the same ID never replaces a photo. So nobody can change a photo that is already in use.
- Photos that come from Instagram or WhatsApp do not pass through our small code. They keep the 10 MB limit, but get the same 50-megapixel check. They have no small copy at first. When photos move to S3, one program can make small copies for all.
- When a shop's daily limit of [44](44-api-calls-flaws-and-new-design.md) is used up, a buyer with a private link can still add photos. Otherwise a stranger could close the shop's photo box.
- If the small copy is missing, the server sends the big one and tells the phone **not** to remember it. Otherwise the phone would keep the big one for a year.
- Once an hour, files on the disk that no database row knows, and that are older than a day, are deleted. This fixes P8 the way videos already do it.

### 2.6 What changes in the code

| Change | Where | Database change |
|---|---|---|
| Table of sizes, quality steps, small copy, states and tries | `smaller()`, `pickPhoto()` and `photoBox()` in `web/ui.js` | None |
| The buyer's Send waits for photos | `web/buyer.js` | None |
| Final files are sent as they are | The "Add a file" sheet in `web/studio.js` | None |
| Lists ask for the small copy | `shopPhoto()` in `web/ui.js` | None |
| Limits for each use, width and height, free space, own ID, temporary name | `src/modules/shop/photos.ts`, `src/routes.ts` | None |
| "Has a small copy" | `media` | One new column, `false` for old photos |
| Hourly clean-up of lost files | `photos.ts`, called by the worker | None |

No new package is needed. The phone's browser does the shrinking.

---

## Part 3. The flows that had no drawing (Now)

All of these are built and work with pretend Meta and pretend bank, unless it says something else.

### 3.1 A comment on Instagram or Facebook

```mermaid
flowchart TB
  A[Someone comments] --> B[Saved once, right shop and person]
  B --> C{Does it ask something?}
  C -->|No| SKIP[Kept aside]
  C -->|Danger| AL[Alert to the seller]
  C -->|Yes| W[Waits, with a private answer and a public line ready]
  W --> T[Seller taps Send]
  T --> O{Older than 7 days?}
  O -->|Yes| PUB[Only a public line is possible]
  O -->|No| S{Did a price change since the seller read it?}
  S -->|Yes| W
  S -->|No| P[Private message goes first]
  P -->|Arrived| L[Then the public line: we have sent you the details]
  P -->|Refused| W
```

The public line waits, so the shop never says "we sent it" when it did not arrive.

### 3.2 Sending a reply to Instagram, Facebook or WhatsApp

```mermaid
sequenceDiagram
  participant S as Seller
  participant D as PostgreSQL
  participant W as Worker, 3 lanes
  participant M as Meta
  S->>D: Send. Is the 24-hour window open and the account on?
  D-->>S: Saved in the chat, status queued
  W->>D: Take the next one, in order for each chat
  W->>D: Status sending
  W->>M: The message
  alt Meta says yes
    W->>D: Sent
  else Meta says try later
    W->>D: Queued again
  else Meta says no
    W->>D: Failed, with the reason for the seller
  else No answer
    W->>D: Unknown. Never sent twice
  end
```

If Meta says our key has ended, the account is marked "connect again".

### 3.3 Connecting a Meta account

```mermaid
sequenceDiagram
  participant O as Shop owner
  participant A as Our server
  participant M as Meta
  O->>A: Connect Instagram
  A-->>O: Link to Meta, signed for this shop and this browser, 30 minutes
  O->>M: Signs in and chooses the account
  M-->>A: A code that works once
  A->>A: Check signature, shop, browser and time
  A->>M: Change the code into a key
  A->>M: Which accounts were shared?
  A->>M: Switch on the news
  A->>A: Lock the key for this shop, then save
  A-->>O: Connected
  Note over A,M: The worker checks each key once a day
```

Not tested with a real Meta account yet.

### 3.4 The live chat line

```mermaid
sequenceDiagram
  participant P as Screen
  participant S as Server
  participant D as PostgreSQL
  P->>S: Open the line, last message I have is 41
  S->>D: May this person see this chat?
  S-->>P: Messages 42 and 43
  D-->>S: Notice: chat changed, only its ID
  S->>D: Check the permission again, read what is new
  S-->>P: Message 44, or a new draft
  Note over P,S: Connection breaks
  P->>S: The browser opens it again: I have 44
  S-->>P: Only what came after 44
```

No message is lost and none is shown twice. The new shop-wide line is in [44, section 6](44-api-calls-flaws-and-new-design.md).

### 3.5 Should this alert go out?

```mermaid
flowchart TB
  A[Alert in the queue, looked at every 3 s] --> B{For the seller?}
  B -->|Yes| C{Already answered, or alerts off?}
  C -->|Yes| X[Not sent]
  C -->|No| M
  B -->|No| D{Buyer said yes to WhatsApp?}
  D -->|No, but talking on Instagram now| I[Goes into that chat, free]
  D -->|No| X
  D -->|Yes| E{Already seen, or no longer true?}
  E -->|Yes| X
  E -->|No| M{Month limit left?}
  M -->|No| X
  M -->|Yes| S[Send. If the answer is lost, never again]
```

The gap here is M2 in [44](44-api-calls-flaws-and-new-design.md): one limit for all shops, and it also stops danger alerts.

### 3.6 A refund

```mermaid
flowchart LR
  A[Order cancelled or paid too late] --> Q[Refund in the queue]
  Q --> K{How was it paid?}
  K -->|Direct UPI| H[Seller sends it back and taps Done]
  K -->|Cashfree| B[Ask the bank]
  B -->|Yes| OK[Refunded]
  B -->|Bank holds it, for example too little balance| W[On hold, tell the seller, try up to 12 times]
  B -->|Error| R[Try 5 times: after 1, 5, 30 and 120 minutes]
  R -->|Still no| F[Failed, shown to the founder]
  W --> B
```

The refund has its own ID at the bank, so a second try cannot pay twice.

### 3.7 A course video

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as Server
  participant W as Worker
  participant B as Buyer
  S->>A: Parts of 4 MB. At most 500 MB a video, 10 GB a shop
  Note over S,A: After a break it goes on from the last part
  A->>W: Waiting
  W->>W: Cut into pieces, lock each with this video's own key
  W-->>S: Ready. The old video plays until then
  B->>A: Watch
  A->>A: Paid, not ended, not stopped, right phone?
  A-->>B: Ticket for this sign-in, 6 hours
  loop Every piece
    B->>A: Next piece
    A->>A: Still allowed, and still the newest screen?
    A-->>B: Locked piece, opened in the browser
  end
```

A refund or a second screen stops the film within seconds.

### 3.8 The Excel file

```mermaid
flowchart LR
  A[Download the shop's own file] --> B[Seller fills it in]
  B --> C[Upload: check only]
  C --> D[Every change is tried in the database, then taken back]
  D --> E[Seller sees changes and mistakes, and can untick rows]
  E --> F{Is the shop still as it was in the check?}
  F -->|No| C
  F -->|Yes| G[Save all, or nothing]
  G --> H[Undo the last file. Rows changed since then stay]
```

### 3.9 What the worker does by itself

| How often | Job |
|---|---|
| At once, or every 5 s | Write waiting replies |
| Every second | Read news from Meta and send replies, 3 lanes |
| Every 2 s | Prepare one video |
| Every 3 s | Alerts and refunds |
| Every minute | Ask the bank about open payments **first**, then free unpaid dates, end old quotes, send reminders |
| Every hour | Delete old chats, photos, addresses and videos. Check Meta keys |

### 3.10 Backup and a new version (New, before the first real shop)

I found no backup job in the project, so this is a design only.

```mermaid
flowchart TB
  subgraph DAILY[Every night]
    A[Copy of the database and photos] --> B[(S3 in Mumbai, locked, kept 30 days)]
    B --> C{Copy is there and not smaller than usual?}
    C -->|No| D[Alarm to the founder]
  end
  subgraph REL[New version]
    E[All tests pass] --> F[Take a copy]
    F --> G[Add new columns, keep old ones]
    G --> H[Start the new version]
    H --> I{Health page good for 10 minutes?}
    I -->|No| J[Old version back. The database still fits it]
    I -->|Yes| K[Remove old columns in a later version]
  end
```

Practise bringing a copy back once before the first real shop, and then every month. A copy that was never tried is not a backup.

### 3.11 Where every design is

| Flow | Where |
|---|---|
| Order, checkout, payment, late payment, direct UPI, balance, cancel, quote, drops, joining | 04, sections 2 and 3 (old folder, `blueprint/04-low-level-design.md`). Its parts on login, queues and email are older than the code |
| Login code, live updates, alert limits | [44, section 6](44-api-calls-flaws-and-new-design.md) |
| AI replies, Zee, voice, models, photos | This file, parts 1 and 2 |
| Comments, sending, connecting, live chat, alerts, refunds, videos, Excel, worker, backup | This file, part 3 |
| How long data is kept | 04, section 8 (old folder, `blueprint/04-low-level-design.md`) |
| **Still without a drawing** | The founder's screens, staff roles, bookings by the hour, tasks. They are simple read and save screens |

---

## 4. Order of work

| Step | What | Joins step in [44](44-api-calls-flaws-and-new-design.md) |
|---|---|---|
| 1 | Final files not made smaller (P1), width and height (P6), free space (P7), helper alarm (A1) | A. Small, and before any real shop |
| 2 | Buyer and seller photo flow, small copies, clear logos, clean-up (P2 to P5, P8) | B |
| 3 | Stock rule (A2), column rule (A6), trial shop (A5) | B, before mark-3 goes to real shops |
| 4 | Backup and one practised return | C |
| 5 | More lanes and facts in memory (A3, A4) | E |

## 5. Ready when

- [ ] A final file of 4000 pixels comes back with the same width and height, and only after payment.
- [ ] A logo with a clear background stays clear.
- [ ] The 30,000 × 30,000 test file is refused.
- [ ] With the network off for 10 seconds, a buyer's photo and text still arrive, once.
- [ ] The same photo ID with other bytes is refused, and the first photo is unchanged.
- [ ] Tested by hand on one real iPhone and one cheap Android phone, with a HEIC photo and a 12-megapixel photo.
- [ ] Stopping the meaning helper shows on the System screen within 10 minutes.
- [ ] Selling one of five pieces keeps the ready replies. Selling the last one throws them away.
- [ ] A trial model on one shop changes nothing in another shop.
- [ ] `npm run check` and `npm test` pass.

## 6. Not checked

- Speed of the photo code on a real phone. Opening and shrinking the difficult photo took about a quarter of a second on this PC. A cheap phone is slower.
- HEIC on Android. On an iPhone, Safari [normally hands over a JPEG by itself](https://bugs.webkit.org/show_bug.cgi?id=292350).
- Real Meta, real bank and AWS.
- The 8 seconds in A2 is 50 replies times the 160 ms I measured on this PC.
