# 52. Automatic replies for sellers: comment to message, stories, WhatsApp

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**Written 31 December 2026. Since 1 January 2027 built in part:** comments, answers, story, first message and "I answer soon", all on Instagram ([0015](../../decisions/0015-instagram-first.md)). Left out: on to WhatsApp, and "where is my order". It adds to 21 (old folder, `blueprint/21-one-inbox-and-order-engine.md`) (one inbox), 09 (old folder, `blueprint/09-whatsapp-and-alerts.md`) (WhatsApp) and 27 (old folder, `blueprint/27-connecting-accounts.md`) (connecting accounts). The decision behind it is [ADR 0008](../../decisions/0008-fixed-word-automations.md).

You sent a text about building something like ManyChat and Interakt, and asked: analyse it, and plan it into our own system for our sellers, with the big and the detailed design, limits and settings.

> **Changed on 1 January 2027:** for comments there is now a [flow map](58-flow-map.md), with one flow for each post. Where this plan says "no drawing board", plan 58 counts.

**The answer in short**

1. **About half of it exists already**, with pretend Meta: comment to private message, public line, one inbox, the 24-hour clock, locked keys, a waiting line for sending.
2. **What is really missing is that it works while the seller sleeps.** Today every reply needs a tap.
3. **One idea in the text must not be built: "follow us first, then you get the link".** Meta's spam rule forbids it by name. It can cost a seller the account.
4. **No drawing board, no Redis, no React, no Shopify.** We give ready recipes with a few settings. A baker does not draw flows.
5. **A viral reel breaks our sending today.** I tested it: 120 of 220 answers were given up. The new design gave up none.

---

## 1. The text, point by point

### 1.1 What is right, and what is not

I checked it against Meta's own pages.

| The text says | True? | What Meta says |
|---|---|---|
| 750 private replies an hour for each account | ✅ | [750 calls an hour](https://developers.facebook.com/docs/instagram-platform/overview), for posts and reels |
| "200 × active users" is the hourly limit for Instagram messages | ❌ | That formula is [for Messenger](https://developers.facebook.com/docs/graph-api/overview/rate-limiting/). Instagram has fixed limits: [100 texts a second](https://developers.facebook.com/docs/instagram-platform/overview) for each account. One page says 300. We plan with less than both |
| Check with `is_user_follow_business` and give the link only to followers | ❌ **Forbidden** | The field [exists](https://developers.facebook.com/docs/messenger-platform/instagram/features/user-profile). But the [spam rule](https://transparency.meta.com/policies/community-standards/spam/) does not allow "requiring users to engage", and it names **follows** |
| The follow check works for a commenter | ❌ | Only after they [wrote to the shop](https://developers.facebook.com/docs/messenger-platform/instagram/features/user-profile). For someone who only commented, Meta answers with an error |
| Up to 13 quick buttons on Instagram, 3 on WhatsApp | Half | [13, with 20 letters each](https://developers.facebook.com/docs/messenger-platform/instagram/features/quick-replies), and **not on a computer**. WhatsApp: [3](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-reply-buttons-messages) |
| The first message to a commenter can have buttons and cards | Not shown | Meta's page shows [only text](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/private-replies). Buttons after the person answers. To test with a real account |
| Take the number in Instagram, then WhatsApp them at once | ❌ as written | A number is not a yes. The person must have [agreed to get messages](https://whatsappbusiness.com/policy/) there |
| ₹0.8631 for an advert, ₹0.115 for order news and replies, 1,000 replies free | ✅ | [1,000 free a month](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) for each number. The rupee prices are [as reported](https://www.interakt.shop/whatsapp-business-api/whatsapp-business-api-pricing/), plus GST |
| Share your credit card with sellers | Turn around | The seller [adds their own card](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-customers-as-a-tech-provider) at Meta. That is what we planned |
| Embedded Signup version 4 | ✅ | Older ones [ended on 15 October 2026](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) |
| Company check and app review decide the start | ✅ | Same as in 27 (old folder, `blueprint/27-connecting-accounts.md`). **This is still the longest wait** |
| Adverts hidden in order news | ✅ Risk | Meta moves the text [to the advert price](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization), and can block |
| "Proven, high-margin" business | Not shown | Others give comment-to-message away for free (old folder, `blueprint/22-creator-tools.md`) |

### 1.2 What we do with each idea

| Idea | We have | Decision |
|---|---|---|
| Comment to private message | One tap | **Add:** by itself, with words the seller approved |
| Public answer with 3 to 5 versions | One version | **Add:** up to 5, taken in turn |
| Only on some posts | No | **Add** |
| Answer to a story reply or a story mention | It arrives as "Story reply" | **Add** a recipe |
| Follow first | No | **No.** Instead: a friendly line *after* the link, "Follow us for new cakes" |
| Drawing board with boxes and lines | No | **No.** Ready recipes. 21 (old folder, `blueprint/21-one-inbox-and-order-engine.md`) said this, and it stays right |
| Ask for size, phone, email | Order and price forms | **No new thing.** Our link opens the form that already checks everything |
| From Instagram to WhatsApp | Planned in 09 (old folder, `blueprint/09-whatsapp-and-alerts.md`) | **Add** a button. The buyer writes first, so the yes and the number are both real |
| UPI link in the message | Our order page takes the payment | **Have it.** The link opens the order, not a loose UPI address |
| Adverts to old buyers | No | **Later**, only WhatsApp, only who agreed. Section 7 |
| Confirm cash on delivery | We always take an advance | **Not needed** |
| Unfinished order | The date is freed after some minutes | **Add:** one reminder in the open talk |
| Shopify, WooCommerce | No | **No.** Our sellers have no such shop. That is why they come to us |
| One inbox, stop the robot | Inbox yes | **Add:** the robot stops when a person answers |
| Queue instead of answering at once | Yes, in PostgreSQL | **Repair the pace.** Section 5.3 |
| Check keys, alert the seller | Once a day, and a task on Home | **Add:** a WhatsApp alert to the seller at once |
| 24-hour clock | Yes, in the database | **Have it** |
| Prepaid wallet | No | **No.** We never hold others' money |

---

## 2. What I tested

On this PC with throwaway databases, which are removed. Meta was pretend, with its real kind of limit.

| Test | Result |
|---|---|
| 1,500 comments knock on our door | Taken in **0.5 s**. The door is good |
| The worker reads them | 67 a second. 10,000 comments: about 2.5 minutes |
| **Another shop gets one comment at that moment** | Waits behind **all 1,500** ❌ |
| The seller's list | Shows 100 of 1,500 |
| 220 answers, Meta allows 100 an hour | 100 sent, **120 given up after 15 minutes**, and we knocked at Meta 701 times ❌ |
| **New pace**, 10,000 waiting, three other lines beside it | The others are served **at once**. Never more than 721 in an hour. None given up ✅ |

So a viral reel is good news for one seller, and today bad news for everybody.

**Which comments ask for the price?** 18 difficult comments that I wrote:

| | Right | Writes to someone who did not ask |
|---|---|---|
| Word list, whole words | 10 of 18 | 1 ("not asking price, just love it") |
| Word list, parts of words, as in the text | 8 of 18 | 4 ("price**less**", "**link**ing", "celeb**rate**") |
| **Our own AI, mark-1** | **12 of 18** | **0** |

The AI understands "kitne ka hai", the words do not. The words understand "𝗣𝗿𝗶𝗰𝗲" and "कीमत बताओ", the AI was unsure. **So we use both.** Unsure ones go to the seller. A small list, so take it as a hint.

---

## 3. The recipes

Seven switches. All are **off** until the seller turns them on.

| # | Recipe | When | What goes out | Where |
|---|---|---|---|---|
| **R1** | **Answer comments** | Comment asks for price, link or order | Private message with price and link, then a public line | Instagram, Facebook |
| **R2** | **Answer stories** | Somebody replies to a story or names the shop in theirs | Thank you, and the link | Instagram |
| **R3** | **Welcome** | First message ever | Hello and three choices: *Prices*, *My order*, *Talk to Asha* | All |
| **R4** | **I will answer soon** | A message, and nobody answers for 10 minutes, or the shop is closed | "Asha reads this and answers by 7 pm" | All |
| **R5** | **Go on in WhatsApp** | Buyer taps the button | Opens WhatsApp with a ready text. The buyer sends it | From Instagram |
| **R6** | **Not finished** | Order opened, not paid, or price not answered | One reminder with the link | The open talk |
| **R7** | **Where is my order?** | Taps *My order* | The state from the database. Not the AI | All |

"Talk to a person" is in every recipe. WhatsApp [asks for that](https://whatsappbusiness.com/policy/), and it is right anyway.

### R1 from start to end

```mermaid
sequenceDiagram
  participant B as Buyer
  participant M as Meta
  participant A as Our app
  participant S as Seller
  B->>M: Comments "price?" under a reel, 11 pm
  M->>A: News
  A->>A: Right post? Asks for the price? Not answered before?
  A->>M: Private: "Hi! The chocolate cake is ₹1,200 for 1 kg.<br/>Choose your day: link. Automatic message, Asha reads your answer"
  M-->>A: Arrived
  A->>M: Public: "@ananya sent you the details"
  B->>M: "Can you do it eggless by Saturday?"
  M->>A: News. Now 24 hours are open
  A->>S: Draft, as today. The seller taps Send
  Note over A: The robot is silent in this talk from now on
```

**The robot opens the door. The person sells.** The first message is fixed. Everything after that is as today.

### What the seller sets up

| Setting | Choices | At the start |
|---|---|---|
| Which posts | All, or chosen ones, also "my next post" | All |
| Which comments | *Asks for price or link* (AI and words), *These words*, *Every comment* | Asks for price or link |
| Own words | Up to 20, in any language | price, link, cost, ధర, कीमत |
| Which item | One item, or "found from the post" | Found from the post |
| The message | Our text, may be changed. Blanks such as {name}, {item}, {price}, {link} | Our text |
| Public lines | Up to 5 | 3 |
| When | Always, or outside the shop's hours | Always |
| Until | A date, or no end | No end |

The seller sees the message on a drawn phone, tries it with **their own comment**, and only then turns it on.

---

## 4. Big design (HLD)

Green is new. Everything else exists.

```mermaid
flowchart TB
  IG["Instagram, Facebook, WhatsApp"] -->|signed news| DOOR["Door: checks the signature,<br/>saves, says yes at once"]
  DOOR --> IN[("News line")]
  IN --> TURN["Fair turns:<br/>one shop after the other"]
  TURN --> READ["Worker reads:<br/>shop, person, comment or message"]
  READ --> SAFE{"Danger, complaint,<br/>allergy, seller only?"}
  SAFE -->|yes| SELLER["Seller's inbox"]
  SAFE -->|no| MATCH["Recipe finder:<br/>switch, post, words, AI, limits"]
  MATCH -->|no recipe| DRAFT["Draft, as today.<br/>Seller taps Send"]
  MATCH -->|recipe| RUN[("Run: who, which recipe,<br/>which step")]
  RUN --> OUT[("Sending line")]
  DRAFT --> SELLER
  SELLER -->|tap| OUT
  OUT --> PACE["Pace: a lane for each account<br/>and kind of message"]
  PACE --> FILL["Fills in the price and link<br/>at the last moment"]
  FACTS[("Shop facts")] --> FILL
  FILL --> IG
  KEYS["Key watch"] -->|"190"| ALERT["WhatsApp alert to the seller"]
  classDef new fill:#dff5e3,stroke:#2e7d32,color:#123d17
  class TURN,MATCH,RUN,PACE,FILL,ALERT new
```

### Why no new programs

| The text wants | We take | Why |
|---|---|---|
| Redis and BullMQ | PostgreSQL, as now | [ADR 0002](../../decisions/0002-modular-monolith-node-postgres.md). One claim took 5 ms on this PC. Meta's limit is one in 5 seconds for each account. Two systems can disagree, one cannot |
| React Flow | A form with a few choices | We have no React, and only one outside package |
| A cloud for the AI | Our own small AI | ₹0 for each comment, and the words stay with us |

### Layers

| Layer ([46](../platform/46-four-layers.md)) | New |
|---|---|
| **Data** | `automations`, `automation_runs`, `send_lanes`, `message_consents`. Later `campaigns` |
| **Infrastructure** | Nothing. The same server |
| **App** | Page "Automatic replies", mark "sent automatically" in the inbox |
| **Services** | Meta: two more kinds of news (`messaging_postbacks`, story). Later WhatsApp texts that Meta has approved |

---

## 5. Detailed design (LLD)

### 5.1 Which way does a message go?

The order matters. The first "stop" wins.

```mermaid
flowchart TD
  N["New comment or message"] --> A{"Written by us<br/>or by the shop?"}
  A -->|yes| X["Stop"]
  A -->|no| B{"Danger words, illness,<br/>complaint, allergy, refund?"}
  B -->|yes| S["Seller. Danger: alert at once"]
  B -->|no| C{"Founder stopped all,<br/>or shop is paused?"}
  C -->|yes| S
  C -->|no| D{"A person has answered<br/>in this talk, 24 hours?"}
  D -->|yes| S
  D -->|no| E{"A recipe is on for<br/>this channel, post and time?"}
  E -->|no| S
  E -->|yes| F{"Words match, or the AI<br/>is sure of the meaning?"}
  F -->|no| S
  F -->|"words yes, AI says no question"| S
  F -->|yes| G{"Already answered this person<br/>for this post, or limit reached?"}
  G -->|yes| S
  G -->|no| H{"Item on sale, price known?"}
  H -->|no| S
  H -->|yes| R["Run is saved, message waits in its lane"]
```

**"Seller" is never a loss.** It is exactly what happens today.

### 5.2 The life of a run

```mermaid
stateDiagram-v2
  [*] --> waiting: matched
  waiting --> sending: its turn
  sending --> sent: Meta said yes
  sending --> waiting: too many, later
  sending --> unknown: no answer, never sent twice
  sending --> refused: closed messages, blocked
  waiting --> dropped: item gone, recipe off, seller answered, 7 days over
  sent --> answered: buyer writes back
  answered --> taken_over: seller or AI draft goes on
  refused --> seller: back in the list
  unknown --> seller
  dropped --> seller
  sent --> [*]
  taken_over --> [*]
```

### 5.3 The sending line, repaired

**Today:** one line for all shops. A "too many" is tried again after 1, 2, 3 and 4 minutes, then given up. One hour of limit is longer than that.

**New:** each account has lanes, and each lane has a pace.

| Lane | Pace | Meta's limit | A viral 10,000 |
|---|---|---|---|
| Private reply to a comment | **1 in 5 seconds** = 720 an hour | 750 an hour | **About 14 hours.** Allowed for 7 days |
| Public answer | 1 in 5 seconds (my choice) | Shared with other calls, not clear | Only after the private one |
| Talks on Instagram | 20 a second | 100 a second | |
| WhatsApp, shop's own number | 10 a second | [20 a second](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) | |
| Adverts, later | 1 a second | By number of people a day | |

```mermaid
sequenceDiagram
  participant W as Worker
  participant D as PostgreSQL
  participant M as Meta
  W->>D: Which lane is free and has waited longest?
  D-->>W: Lane "Asha, comments". Its next turn is set to +5 s
  W->>D: First message in it. Seller's own replies before the robot's
  W->>D: Recipe still on? Item on sale? What is the price now?
  D-->>W: ₹1,250, changed an hour ago
  W->>M: Message with ₹1,250
  alt Yes
    W->>D: Sent. Public line joins its lane
  else Too many
    W->>D: Lane rests 15 minutes, then 30, then 60. The message is not lost and not counted as a try
  else Key ended
    W->>D: Whole account rests. Seller gets an alert. Messages wait up to 7 days
  else Person takes no messages
    W->>D: Refused. Public line instead: "please write to us"
  else No answer
    W->>D: Unknown. Never twice
  end
```

- **The price is filled in when it is sent, not when it is queued.** In 14 hours a price can change. That would be a wrong promise.
- **Fair turns also when reading:** the news line gets the shop's name, and the worker takes one of each shop in turn. A slow photo still holds up only its sender.
- Who asked for the price goes before "every comment".
- From 200 waiting, the seller sees: "3,412 still to answer, done about 4 am".

### 5.4 The tables

**A draft.** It loads without a fault on our database design. No code uses it yet.

```sql
create table automations (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  recipe text not null check (recipe in ('comment','story','welcome','away','to_whatsapp','unfinished','order_status')),
  channel text not null check (channel in ('instagram','facebook','whatsapp')),
  is_on boolean not null default false,
  match_by text not null default 'meaning' check (match_by in ('meaning','words','every')),
  words text[] not null default '{}' check (cardinality(words) <= 20),
  post_ids text[] not null default '{}',             -- empty: all posts
  offering_id uuid references offerings(id) on delete set null,
  body text not null check (length(btrim(body)) between 1 and 900),
  public_lines text[] not null default '{}' check (cardinality(public_lines) <= 5),
  only_closed boolean not null default false,        -- only outside the shop's hours
  ends_at timestamptz,
  version int not null default 1,                    -- goes up with every change of words
  approved_by uuid references users(id),             -- who read exactly these words
  approved_at timestamptz,
  check (not is_on or approved_at is not null),      -- unread words can never be on
  unique (store_id, id)
);

create table automation_runs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  automation_id uuid not null,
  version int not null,
  person_id uuid not null,
  comment_id uuid references comments(id) on delete set null,
  about text not null,                               -- post, story, talk or order: what it answers
  state text not null default 'waiting' check (state in ('waiting','sending','sent','answered','taken_over','unknown','refused','dropped')),
  why text,                                          -- 'item_gone', 'seller_answered', '551'
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  foreign key (store_id, automation_id) references automations(store_id, id),
  foreign key (store_id, person_id) references channel_people(store_id, id) on delete cascade,
  unique (automation_id, person_id, about)           -- ten comments, one message
);

create table send_lanes (
  lane text primary key,                             -- '<account>:comment'
  store_id uuid not null references stores(id),
  gap_ms int not null check (gap_ms >= 50),
  free_at timestamptz not null default '-infinity',
  slowed int not null default 0                      -- how often Meta said "too many" in a row
);
alter table outbox add column lane text;             -- empty: order alerts, refunds, as today
alter table outbox add column urgent boolean not null default false;
create index outbox_lane_idx on outbox (lane, urgent desc, id) where done_at is null and lane is not null;
alter table webhook_events add column account text;  -- for the fair turns when reading
alter table messages add column automation_id uuid;  -- shows "sent automatically"

create table message_consents (                      -- a yes for one shop's own number, one kind of message
  store_id uuid not null,
  person_id uuid not null,
  kind text not null check (kind in ('orders','offers')),
  given_at timestamptz not null default now(),
  how text not null,                                 -- 'wrote_first', 'ticked'
  words text not null,                               -- what they agreed to, exactly
  stopped_at timestamptz,
  primary key (person_id, kind),
  foreign key (store_id, person_id) references channel_people(store_id, id) on delete cascade
);
```

All of them get the same wall between shops as every other table. A run leaves together with its person, so the hourly clean-up of old people keeps working. Only counts stay.

### 5.5 What changes in the code

| Where | Change | Risk |
|---|---|---|
| `channels/meta.ts`, `readNews` | Reads button taps. Today a tap has no message ID and is **thrown away** | Small |
| `channels/real.ts`, `newsOn` | Asks Meta also for `messaging_postbacks` | Small |
| `channels/index.ts`, `receiveOne` | Fair turns | Medium |
| `channels/index.ts`, `take` | Calls the recipe finder after a comment or message is saved | Medium |
| `channels/index.ts`, `sendOne` | Lanes and pace. "Too many" no longer counts as a try | **High.** It carries every reply |
| `post_message()` in the database | A robot's message must **not** clear "waiting for you", and must not throw away a ready draft. Today every message of the shop does both | **High** |
| New `src/modules/automations/` | Recipes, finder, runs, try-out | New |
| `tasks`, `notify` | Task and alert "Connect again", "The robot paused itself" | Small |
| `web/studio.js` | One page, one mark in the chat | Medium |

### 5.6 Addresses

| Address | Who | Does |
|---|---|---|
| `GET studio/:id/automations` | Owner, helper | List, with numbers of the last 30 days |
| `PUT studio/:id/automations/:recipe` | Owner | New words and settings. Turns it **off** until approved again |
| `POST .../:recipe/on` | Owner | Approves the version shown on the screen |
| `POST .../:recipe/off` | Owner, **helper** | Stops at once, also what is waiting |
| `POST .../:recipe/try` | Owner | "What would happen with this comment?" Sends nothing |
| `POST chats/:id/robot` | Owner, helper | Quiet, or on again, in one talk |

---

## 6. Limits and settings

### Fixed by us. A seller cannot change them

| Setting | Value | Why |
|---|---|---|
| `COMMENT_GAP_MS` | 5,000 | 720 an hour, under 750 |
| `ONE_PER_PERSON_AND_POST` | 1 | Meta allows one for each comment. We are stricter |
| `ROBOT_PER_PERSON_DAY` | 3 | More is spam |
| `ROBOT_QUIET_HOURS` | 24 | After a person of the shop answered |
| `AWAY_AFTER_MIN` | 10 | A person may be faster |
| `AWAY_ONCE_HOURS` | 12 | No echo of "I answer soon" |
| `COMMENT_MAX_AGE_DAYS` | 6 | Meta: 7. One day to spare |
| `AFTER_KEY_ENDED_DAYS` | 6 | Then the message is dropped, not sent late |
| `TOO_MANY_REST_MIN` | 15, 30, 60 | Each time longer |
| `WINDOW_SAFETY_MIN` | 10 | Nothing in the last 10 minutes of the 24 hours |
| `WORDS_MAX` | 20 words, 40 letters each | |
| `BODY_MAX` | 900 letters, and under 1,000 bytes for Instagram when filled in | Telugu needs 3 bytes a letter. The screen counts real size |
| `BUTTONS` | 3, with 20 letters | Works on both |
| `AI_SURE` | The AI's own limit, as for drafts | One rule, not two |
| `WAITING_WARN` | 200 | Tell the seller |

### The robot stops itself

| Sign | Then |
|---|---|
| 20 refused in a row, or 10% of the last 200 | That recipe pauses. Task: "Look at this" |
| Meta says "too many" three times in a row | Lane rests an hour, you see it |
| Key ended | Account rests, alert to the seller |
| Item sold out or hidden | Only that item goes to the seller |
| 3 people write "stop", "spam" or "bot" in an hour | Recipe pauses |
| You press the big switch on your desk | Everything stops, in every shop. It exists for the AI and is used here too |

### What the words must obey

- The first automatic message **says that it is automatic**. Meta asks for it [where the law does](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy) and recommends it everywhere.
- A blank that cannot be filled stops the message. "Hi {name}" becomes "Hi". A price is **never** left out silently.
- No "follow", "like", "share" or "tag" **as a condition**. The form looks for it and explains why.
- No prize or cash for a comment. The spam rule covers that too.
- No promise of a day, no allergy answer, no word that something is "safe".
- Only links to our own pages.

---

## 7. WhatsApp and money

### From Instagram to WhatsApp

| The text's way | Our way |
|---|---|
| Buyer types a number in Instagram | Buyer taps "Go on in WhatsApp" |
| We write first, with an approved text, ₹0.115 or ₹0.8631 | WhatsApp opens with "Hi Asha, about the chocolate cake. K7P2QX". The buyer sends it |
| A typing mistake reaches a stranger | The number is proven |
| No clear yes | They wrote first. For adverts we still ask separately |
| | The talk in Instagram and in WhatsApp belong to one buyer, by the code |

The first 1,000 answers a month are free for each number.

### Adverts to old buyers: later, and with a fence

| Rule | |
|---|---|
| Who | Only who ticked "offers", separate from "order news". STOP works at once |
| Price on the screen **before** sending | 1,000 people: 1,000 × ₹0.8631 + 18% GST = **₹1,018** |
| Who pays | The seller's own card at Meta. **Never ours.** Without a card, the button is not there |
| How many | At first [250 people a day](https://developers.facebook.com/documentation/business-messaging/whatsapp/messaging-limits), 2,000 when the business is checked. For all numbers of the business together |
| Not twice | At most 2 adverts a month for each person, our rule. Meta has [its own limit](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/per-user-limits) and tells no number |
| First 50, then wait an hour | If more than 5% stop or block, the rest is not sent |
| On Instagram | **None.** There is only the 24 hours |

The danger in the text is real: 50,000 adverts cost about **₹50,900**. In our design this bill can never be yours.

### What it costs you

| | A month |
|---|---|
| Instagram and Facebook replies | No fee found at Meta |
| AI for comments | ₹0, our own |
| Server | The same. 10,000 comments are 2 to 3 minutes of work |
| Alerts "Connect again" | About ₹0.14 each |

**Price for the seller:** others take [₹999 a month](https://www.interakt.shop/pricing/) for Instagram only (Interakt) or [\$39 for 2,500 people](https://help.manychat.com/hc/en-us/articles/25800228332572) (ManyChat), and some give it free. Decided: **inside our one plan, with no price for each contact.** It brings orders to our page, and the order is what we earn with.

---

## 8. Screens

```text
 ┌────────────────────────────────────┐  ┌────────────────────────────────────┐
 │ Automatic replies                  │  │ Answer comments             2 of 3 │
 │ They work while you bake or sleep  │  │                                    │
 │                                    │  │ Hi {name}! {item} is {price}.      │
 │ Answer comments             ● ON   │  │ Choose your day: {link}            │
 │   84 answered · 12 orders          │  │ Automatic message. Asha reads      │
 │   3,412 waiting, done about 4 am   │  │ your answer.                       │
 │ Answer stories              ○ off  │  │                                    │
 │ Welcome                     ● ON   │  │  ┌─ how Ananya sees it ─────────┐  │
 │ I will answer soon          ○ off  │  │  │ Hi Ananya! Chocolate cake    │  │
 │ Go on in WhatsApp           ○ off  │  │  │ is ₹1,200 for 1 kg. ...      │  │
 │   Connect WhatsApp first           │  │  └──────────────────────────────┘  │
 │                                    │  │ Try a comment: [ kitne ka hai ]    │
 │ [ Stop everything now ]            │  │ → "Would answer. Asks the price"   │
 └────────────────────────────────────┘  │ [ These words are right, turn on ] │
                                         └────────────────────────────────────┘
```

| Screen | Change |
|---|---|
| More → **Automatic replies** | New: list with switches |
| Setting up, 3 steps | New: which comments, which words, try and turn on |
| Inbox | Mark "sent automatically". A robot button in the talk: quiet or on |
| Comments | New group "Answered by itself" |
| Home | "The robot answered 84 comments. 6 need you" |
| Numbers | Comment → message → answer → order → ₹, for each reel. Half exists |
| Your desk | Lanes, waiting, refused, paused recipes. The big switch |

**Zee:** "Answer comments under my new reel by itself" shows the words. The owner taps. A helper may stop the robot, but not change its words.

**By kind of shop** ([ADR 0004](../../decisions/0004-rule-driven-shop-types-and-rls.md)): only the ready words differ. Bakery: "choose your day". Boutique: "send your sizes". Salon: "see free times". No other difference.

---

## 9. Watching it

| Number | Good | Alarm |
|---|---|---|
| Comment to private message, normal day | Under 1 minute | Over 10 minutes with fewer than 50 waiting |
| Refused | Under 3% | 10% |
| Unknown | Under 0.5% | 2% |
| Oldest waiting | Under 24 hours | 5 days |
| Other shops' waiting time during a viral reel | Under 5 seconds | 1 minute |
| Wrong answers, marked by the seller | Under 1 in 100 | 3 in 100: recipe back to "tap" |
| Keys that ended without an alert | 0 | 1 |

---

## 10. What can go wrong

| Case | What happens |
|---|---|
| Two shops' robots talk to each other | At most 3 messages a day for each person, then silence |
| Buyer comments ten times | One message |
| Buyer comments, then deletes the comment | Not sent yet: dropped, when Meta tells us. Sent: stays |
| Seller answers in the Instagram app | We see it, and the robot is quiet in that talk. This echo exists today |
| Seller changes the price while 3,000 wait | The rest get the new price |
| Seller changes the words while 3,000 wait | Waiting ones stop until the new words are approved |
| Reel with two cakes | "Found from the post" is unsure: link to the shop page, no price |
| Comment in Tamil | The AI is unsure, words may match, otherwise the seller |
| A sad or angry comment under a reel with "every comment" | Danger and complaint come **before** the recipe |
| A rival writes 5,000 comments | One for each person, and the lane protects the others. The recipe can be turned off with one tap |
| Meta is silent for an hour | Nothing is lost. Lines wait |
| Instagram password changed | Key ends, alert, connect again, up to 6 days of messages still go out |

---

## 11. Order of work

After steps 0 to 5 of [47](../platform/47-changes-team-and-cracks.md). All with **pretend Meta** first, then with your own test account.

| Step | What | Result |
|---|---|---|
| **0** | Udyam, Meta business check, test account | **Start now.** Only you can do it, and it is the longest wait |
| **1** | Lanes, pace, fair turns | Repairs today's fault. Useful even with no robot |
| **2** | R1 with try-out, stop signs, mark in the inbox | The heart |
| **3** | Alert "Connect again" | No silent shop |
| **4** | R3, R4, R7 with buttons | Welcome and order state |
| **5** | R2, R6 | Stories and reminders |
| **6** | Meta's review, with a film of these screens | The review [wants to see it work](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-tech-providers) |
| **7** | Three real shops, "price or link" only, two weeks | Real numbers |
| **8** | R5, WhatsApp | |
| **9** | Adverts | Only when ten sellers ask |

### Ready when

- [ ] 10,000 comments on one shop: no other shop waits more than 5 seconds
- [ ] Never more than 750 private replies in any hour, for one account
- [ ] No message is given up because of "too many"
- [ ] A changed price is in every message sent after it
- [ ] Ten comments of one person bring one message
- [ ] Danger, illness and complaints never get a recipe
- [ ] A seller's own answer makes the robot quiet, also from the Instagram app
- [ ] A robot's message leaves "waiting for you" as it was
- [ ] Unapproved words cannot be turned on, not even in the database
- [ ] "Follow first" cannot be written as a condition
- [ ] Shop A never sees a run, word or person of shop B
- [ ] All existing tests pass unchanged

### What needs your decision

1. ~~May a recipe send without a tap?~~ **Decided by the owner on 31 December 2026: yes, but only fixed words that the seller approved.** Replies written by the AI still need a tap. Recorded in [ADR 0008](../../decisions/0008-fixed-word-automations.md), which changes one point of [ADR 0003](../../decisions/0003-local-classifier-human-approval.md).
2. ~~"Follow first": leave it out?~~ **Decided by the owner on 31 December 2026: yes, it stays out.** Others offer it, but the risk is the seller's account, and that is their whole shop.
3. ~~Inside our one plan, without an extra price?~~ **Decided by the owner on 31 December 2026: yes, included.** No price for each contact. WhatsApp costs stay between the seller and Meta.

### Not checked

- **Nothing ran with a real Meta account.** The limits are from Meta's pages, and two of those pages disagree (100 or 300 a second).
- Whether the first private message may have buttons. Meta's page shows only text.
- The limit for public answers. My pace is a guess.
- The tables load, but no code has used them. The pace was tried in a table of its own.
- Whether adverts by API work on a number that also stays in the WhatsApp Business app. Its own lists stop there.
- 18 comments are a small test, written by me. mark-3 was not asked.
