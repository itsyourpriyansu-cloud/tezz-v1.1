# The system

**What is built today: [the app as it is built](architecture.md).** Two reviews tried to break it: [the first](review-1.md), [the second](review-2.md). What feels wrong when a person uses it: [the first walk by hand](hand-test-1.md). This page shows the whole plan.

For whoever builds: you, me, another AI, or a developer later. The owner's view is in [1-for-you](../1-for-you/1-what-we-build.md).

## The picture

Green is new.

```mermaid
flowchart TB
  B["Buyer: chat, shop page, order page<br/>thezeroapp.store, or the seller's own domain"] --> F["Front door: HTTPS, limits"]
  M["Instagram, Facebook, WhatsApp"] --> F
  S["Seller: inbox, calendar, helper<br/>seller.thezeroapp.store"] --> F
  F --> SV["Server: pages and API"]
  SV --> LIVE["Live lines: tell screens what changed"]
  SV --> DB[("PostgreSQL: shops, chats,<br/>orders, money, waiting lines")]
  DB --> READ["Reading lane: one shop after the other"]
  READ --> SAFE{"Danger or complaint?"}
  SAFE -->|yes| P["Seller, and an alert"]
  SAFE -->|no| R["Automatic replies: approved words"]
  SAFE -->|no| AI["AI writes a draft"]
  AI --> P
  P -->|tap| OUT["Sending lanes, a pace for each account"]
  R --> OUT --> M
  DB --> WP["Work plan and calendar"] --> S
  DB --> CAL["Bookings"] --> G["Google, only a copy"]
  DB --> PAY["Cashfree, refunds in their own lane"]
  DB --> BK["Copies and alarms"]
  DB --> TS["Old talks, locked,<br/>in two cities"]
  classDef new fill:#dff5e3,stroke:#2e7d32,color:#123d17
  class LIVE,READ,R,OUT,WP,CAL,G,BK,TS new
```

## Twelve rules that hold everywhere

1. Money, prices, dates and free times come from the database. Never from the AI, the screen or Google.
2. AI words need the seller's tap. Only fixed words that the seller approved go out alone.
3. Danger, illness and complaints always go to a person.
4. A promised date never changes without the buyer's yes. The owner may tick "We already agreed", and that is written down.
5. The rule for money back is fixed when the buyer pays.
6. Shops are separated by the database itself (RLS), not only by our code.
7. A kind of shop is a set of rules, never a copy of the code.
8. New columns first, old ones removed two releases later.
9. Node, PostgreSQL and plain web pages. No Redis, Kafka, Kubernetes or React.
10. We never hold sellers' money.
11. What comes from WhatsApp, Instagram or Facebook never trains a shared AI. The database refuses it.
12. An unknown address or account leads to nothing. Never to a shop we guess.

## The four layers

| Layer | What is in it | Read |
|---|---|---|
| Data | PostgreSQL, photos, videos | [46, section 1](plans/platform/46-four-layers.md#1-data-layer), [all changes](database.md) |
| Infrastructure | Front door, server, copies, alarms | [46, section 2](plans/platform/46-four-layers.md#2-infrastructure-layer), [running it](../5-running/README.md) |
| App | Screens, API, worker, AI rules | [46, section 3](plans/platform/46-four-layers.md#3-app-layer) |
| Services we depend on | AI helpers, Meta, Cashfree | [46, section 4](plans/platform/46-four-layers.md#4-service-and-dependencies-layer) |

## Start with these

| File | Answers |
|---|---|
| [The app as it is built](architecture.md) | What exists, its layers, its guards, its commands |
| [Where things run](where-things-run.md) | Each program, its door, its user. How the server finds the right shop. What changes with more servers |
| [Every connection](../5-running/3-connections.md) | Who talks to whom, how, and a test for each |
| [Database changes](database.md) | All new tables in one place |
| [Starting data](starting-data.md) | What a new bakery or gift shop gets by itself |

## The plans

The number of a plan never changes, so "51" always means the same file.

| Group | Plan |
|---|---|
| **Shops** | [42 Speciality shops](plans/shops/42-speciality-stores.md), [48 Service sellers](plans/shops/48-service-sellers.md), [50 Bakery and food](plans/shops/50-bakery-and-food.md) |
| **Orders** | [49 Bookings](plans/orders/49-booking-calendar.md), [51 Work plan](plans/orders/51-work-plan-and-moving-orders.md), [54 Calendar](plans/orders/54-calendar.md) |
| **Messages** | [52 Automatic replies](plans/messages/52-automatic-replies.md), [58 Flow map](plans/messages/58-flow-map.md), [55 Replies, offers, voice](plans/messages/55-replies-offers-and-voice.md), [57 Messages kept, and training](plans/messages/57-message-storage-and-training.md) |
| **Platform** | [43 Fewer calls](plans/platform/43-scaling-and-fewer-calls.md), [44 Calls and flaws](plans/platform/44-api-calls-flaws-and-new-design.md), [45 Detailed designs](plans/platform/45-low-level-designs.md), [46 Four layers](plans/platform/46-four-layers.md), [47 Safe changes and cracks](plans/platform/47-changes-team-and-cracks.md), [56 Addresses and own domains](plans/platform/56-addresses-and-own-domains.md), **[59 The build plan](plans/platform/59-build-plan.md)** |

Plan 53 joined them all in one file. Here it is not copied, because its chapters are these files. Its own parts became [order of work](../1-for-you/4-order-of-work.md), [decisions](../1-for-you/5-decisions.md), [database](database.md) and the table below. Why things are as they are: [decisions with reasons](decisions/README.md).

A link marked "old folder" points to an older document in `pv2` that was not brought along on purpose.

## Where plans disagree, this counts

| Subject | This counts |
|---|---|
| Longest wait for the database | 5 s for a question, 3 s to get a line, 2 s for a table |
| What an item's kind depends on | **The item.** The shop only gives starting values |
| Alerts and refunds | One lane each. Among alerts, danger first |
| Founder's sign-in | Authenticator app |
| Lost photo files | Looked for every hour |
| Fair turns between shops | One rule for reading and for drafts |
| Sending lanes | Built once, `outbox.lane` from 52 |
| The bakery's list | By work day (51), on its own page with words and allergies. The calendar itself never shows them |
| When work locks the order | One new rule `until_work`. Old orders keep `until_cutting` |
| Nobody came | The seller decides each time. Plans 48 and 50 say the advance stays: no longer true |
| Who may send | AI words: a person. Approved fixed words: alone |
| Addresses like `/@name` and `/studio` | **56.** Now `/name`, and the seller's own host |
| Load balancer for two servers | The simple one (NLB) from 56, because of sellers' own domains. 46 planned the other |
| Which kinds open first | Bakery and gift shop only |
| Steps of work for a bakery | 51 |
| Pretend bank and pretend Meta | **Only in tests.** Never in this folder's app |

## Short codes in the plans

| Code | Means | Plan |
|---|---|---|
| M1 to M7, S1 to S9 | Money and security flaws | 44 |
| P1 to P8, A1 to A6 | Photo and AI faults | 45 |
| C1 to C33 | Cracks | 47 |
| V1 to V8 | Changes for services | 48 |
| A1 to A13 | Bakery repairs. **Not the A codes of 45** | 50 |
| R1 to R7 | Recipes | 52 |
| S1 to S88, A1 to A12, 01 to 58 | Screens of the seller, of our desk, of the buyer | [screens](../4-design/6-screens.md) |
