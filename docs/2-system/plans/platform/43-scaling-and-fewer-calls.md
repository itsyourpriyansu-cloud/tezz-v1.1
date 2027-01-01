# 43. Scaling, and making fewer calls

> **Joined into [53-complete-plan.md](../../../1-for-you/4-order-of-work.md).** Change the plan there. If the two differ, 53 counts.

**A plan. Nothing here is built** (31 December 2026).

**In one line:** the design can start on one small AWS server. What slows it first is not the number of messages. It is screens that keep asking "anything new?", and two slow database lookups.

## 1. How this was measured

The real code ran on a throwaway database on this PC: 1,000 made-up shops, 60,000 prices, 60,000 photos and 200,000 messages. The database was deleted afterwards. **Nothing was tested on AWS**, and Meta, the bank and photo traffic were not included.

## 2. Who can see what

| Who | Proof | Opens |
|---|---|---|
| Buyer | Secret link | One chat |
| Seller or helper | Login, and membership of the shop | That shop only |
| AI worker | One draft job | That chat and that shop's facts |

Tested with made-up shops: one shop could not read another shop's chat, the AI got nothing from another shop's chat, and each of two buyers in one shop opened only their own.

**A weaker spot:** the database separates shops. Two buyers of the *same* shop are separated only by our code. A second database rule for each chat would catch a future mistake.

## 3. Calls for one buyer message

| Step | Database calls |
|---|---:|
| Save the news from Meta | 1 |
| Read it into the chat | 11 |
| Find chats that wait | 1 |
| Write the draft | 16 |
| Seller approves | about 7 |
| Send the reply | 11 |
| **Total** | **about 47** |

Outside our server there are usually two calls: one in from Meta and one out to Meta.

## 4. The real problem: screens that keep asking

| Screen | Asks | Every | Calls an hour, one open screen |
|---|---|---|---:|
| Seller's inbox | Chats **and** comments | 8 s | 900 |
| Seller's home | Tasks | 20 s | 180 |
| Seller's order page | That order | 15 s | 240 |
| Buyer's order page | That order | 10 s | 360 |
| Open chat | Nothing. It is **told** when something changes | | Checks itself every 25 s |

100 sellers with the inbox open make **90,000 calls an hour**, nearly all answered "nothing new". That is about 360,000 database calls.

**Comments make it worse.** For each waiting comment, the server reads the shop's facts again: about 6 database calls, up to 100 comments, every 8 seconds (channels:146 (`src/modules/channels/index.ts`)). Ten waiting comments on one open screen come to about 27,000 database calls an hour. This was counted from the code, not timed.

### What already keeps calls down

- Meta tells us about new messages. We never ask Meta.
- The same news or message is saved once, even if it comes twice.
- Several quick messages get one draft, after 3 quiet seconds.
- A hidden browser tab stops asking on the seller's screens.
- Limits stop scripts: 20 buyer messages a minute, 5 login codes an hour for a number, and more.
- Work waits in a line (`webhook_events`, `ai_drafts`, `outbox`), so a rush makes replies later, not lost.

### The ways to do it

| Way | In simple words | Here |
|---|---|---|
| Polling | Asking "anything new?" again and again | Used on lists. **Replace it** |
| Push (SSE) | One open line. The server speaks when something changes | Used in open chats. **Use it for the inbox and order pages too** |
| WebSocket | An open line where both sides talk | Not needed. Our screens only listen, and send with normal taps |
| Webhook | Another company calls us when something happens | Used with Meta |
| Batching | One trip for many things | **Use it for comments** |
| Caching | Keep the last answer until it changes | **Use it for shop facts** |
| Queue | Work waits in a line | Used |
| Rate limit | Refuse someone who asks too often | Used |

With push, 100 open inboxes would make about **5,400 calls an hour or fewer** instead of 90,000. This assumes 9 buyer messages an hour in each shop and at most 6 changes for each message.

## 5. The fixes, in order

| # | Fix | Where | Database change | Measured |
|---|---|---|---|---|
| 1 | Index for prices, on `(store_id, offering_id)` | schema:159 (`db/schema.sql`) | One index | One draft: 160 to 38 ms |
| 2 | Look up photos and payments by real ID, not by its text | `find_store()` in schema:1406 (`db/schema.sql`) | One function | Photo: 33 to 0.7 ms. Payment: 7.7 to 0.5 ms |
| 3 | Read shop facts once for all comments | channels:146 (`src/modules/channels/index.ts`) | None | Not yet |
| 4 | Push for the inbox, then for order pages | server:59 (`server.ts`), studio:325 and 488 (`web/studio.js`), buyer:364 (`web/buyer.js`) | A notice for each shop | Not yet |
| 5 | Keep shop facts in memory until `facts_rev` changes | facts:43 (`src/modules/ai/facts.ts`) | None | Not yet |
| 6 | 2 to 4 draft workers | worker:59 (`worker/index.ts`) | None. The queue already allows it | 26 to 34 drafts a second |
| 7 | Limits counted in the database | limit:7 (`src/limit.ts`) | One table | Only when there is a second server |
| 8 | Word index for items | facts:43 (`src/modules/ai/facts.ts`) | One index | Only for shops above 200 items |

### Rules for the push line (fix 4)

1. The server shall send only "something changed", never a buyer's words. The screen then asks once, with its normal login check.
2. The server shall join changes that come within one second into one notice.
3. A seller shall get notices only for a shop they belong to. This is checked when the line opens, and again on every check.
4. When the line breaks, the screen shall reconnect by itself and ask once for what it missed.
5. The screen shall still ask once every 2 minutes, in case a notice was lost.

## 6. How many shops a server can carry

After fix 1, one message uses about 57 ms of processor time. The two small models of `mark-3` add about 186 ms, so they become the biggest cost.

**Assumed:** 60 buyer messages a day in each shop, 15% of them in the busiest hour, 1 in 10 sellers watching the inbox with no waiting comments, a cloud processor half as fast as this PC, and only 60% of it used.

| AWS Lightsail | Steady processor power | Today | After fixes 1 and 4 |
|---|---:|---:|---:|
| $12, 2 GB | 0.4 core | about 110 shops | about 180 |
| $24, 4 GB | 0.4 core | about 110 | about 180 |
| $44, 8 GB | 0.6 core | about 170 | about 270 |
| $84, 16 GB | 1.6 cores | about 410 | about 730 |

**These are estimates and may be wrong by two times or more.** On the $12 server memory runs out first, so stop at about 50 shops. Prices and steady power are from AWS's [price page](https://aws.amazon.com/lightsail/pricing) and [guide](https://docs.aws.amazon.com/lightsail/latest/userguide/baseline-cpu-performance.html).

[DigitalOcean](https://www.digitalocean.com/pricing/droplets) costs nearly the same ($24 for 2 processors and 4 GB). No promised steady speed was found for its basic servers. **Stay on AWS Mumbai.**

## 7. What to use at which size

| Active shops | Buyers a day | Use | A month with GST |
|---|---:|---|---:|
| Up to 50 | 750 | One 2 GB server, daily backup | about ₹1,300 |
| 50 to 100 | 1,500 | 4 GB server, separate RDS database, S3, CloudFront | about ₹4,500 |
| 100 to 500 | 7,500 | Two servers, load balancer, bigger database with standby (03 (old folder, `blueprint/03-high-level-design.md`)) | about ₹18,500 |
| 500 to 2,000 | 30,000 | Separate servers for web, workers and AI models | Not priced |

- **From the first real shop:** Cashfree, Meta's official APIs, backups and a billing alarm.
- **Not needed at these sizes:** Kubernetes, Kafka or Redis.
- Lightsail's $15 database has no encryption. Use its $30 plan or RDS for real buyers.

## 8. Ready when

- [ ] One draft reads only its own shop's prices, checked with 1,000 made-up shops.
- [ ] An open inbox with nothing new makes at most 30 calls an hour, not 900.
- [ ] A new message still shows in the inbox within 2 seconds.
- [ ] Ten waiting comments read the shop's facts once.
- [ ] A seller removed from a shop stops getting its notices.
- [ ] A load test on the Mumbai demo server replaces the table in section 6.
- [ ] `npm run check` and `npm test` pass.

**Order of work:** fixes 1 and 2 together, then 3, then 4. The rest only when the numbers ask for it. Each step needs your yes.
