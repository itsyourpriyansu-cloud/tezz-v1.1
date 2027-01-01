# 58. The flow map: one post, one flow, set up with one sentence

**Written 1 January 2027. Built on the same day for Instagram, points a to e of section 9, tested only with an Instagram that exists in the tests.** Two things differ: when somebody takes no private messages, nothing is written in public, and Facebook comes later ([0015](../../decisions/0015-instagram-first.md)). It builds on [plan 52](52-automatic-replies.md) (automatic replies) and changes one point of it: now there is a map. The decision behind it is [0012](../../decisions/0012-flow-map.md).

You asked: bring ManyChat's way of working into our system, with a flow map like n8n on phone and laptop, for comments under one particular post on Instagram and Facebook, with a fixed message and link, with our Mark-3 behind it, and set up by one command in the chat.

## 1. The answer in short

1. **Yes, it fits, and the base was planned already.** Plan 52 has the comment, the private message and the sending line. New are the map, one flow for each post, what happens after the buyer answers, and the one sentence.
2. **One flow, two looks.** On a laptop a map from left to right. On a phone the same steps one under the other, and the whole map with one tap. It is the same data, so nothing can differ.
3. **No lines to pull.** In n8n and ManyChat people connect boxes by hand, and that is what fails on a phone. Ours places the cards by itself. You only press +. Loops and loose ends cannot exist.
4. **One sentence is enough.** "When someone comments price on my new reel, send them the chocolate cake link" draws the whole flow. It never turns it on. You read the words and tap.
5. **Three kinds of steps.** Blue goes out by itself, with words you approved. Yellow waits for your tap, because Mark-3 wrote it. Grey is the safety step, which nobody can remove.
6. **The helper cannot do this today.** I gave it 12 such sentences: 0 worked, and one of them would have offered to add a new item. So this needs its own rule in front.

**Try it:** [flow-map/index.html](../../../4-design/flow-map/index.html). How to open it stands in [design file 17](../../../4-design/17-flow-map.md).

## 2. What ManyChat does, and what we do

ManyChat's own help pages do not let a program read them. So this comes from search results and from others who describe it. Check a point in a real account before you quote it.

### 2.1 What we take

| They have | We do |
|---|---|
| A flow for [one post, all posts or the next post](https://help.manychat.com/hc/en-us/articles/14281316989724-Instagram-Post-and-Reel-Comments-trigger) | The same three. One post has one flow. The post's own flow comes before "all posts" |
| Any comment, or certain words | Both, and a third one as the normal choice: **it asks for price or link**. Mark-3 understands "kitne ka hai" without a list |
| Several public lines, used in turn | Up to 5 |
| A first private message with a link | The same. Price, item and link are filled in when it goes out |
| A drawing board | Ours places itself |
| A [helper that drafts a flow from a sentence](https://www.eesel.ai/blog/manychat) | The same, in the helper's chat, in English, Hindi and Telugu |
| Smart delay | One kind only: one reminder, after the buyer wrote and did not order |
| Condition | One kind only: what does the buyer ask? Mark-3 decides |
| A try-out before it goes live | "Try it" lights up the way the message takes |

### 2.2 What we leave out

| They have | Why not |
|---|---|
| "Follow first, then the link" | Meta's spam rule forbids it. See [52, section 1.1](52-automatic-replies.md#11-what-is-right-and-what-is-not) |
| AI answers that go out alone | Our rule: what the AI writes needs your tap ([0003](../../decisions/0003-local-classifier-human-approval.md)) |
| [Random ways, up to 12](https://community.manychat.com/product-updates/randomizer-now-supports-up-to-12-paths-9481) | To see which text is better you need hundreds of answers for each. A baker has thirty |
| Tags and own fields | Our orders and customers already know this. Two truths would drift apart |
| Calls to other programs | Buyers' data would leave the house |
| Price for each contact | ManyChat asks [$29 a month from Pro, by active contacts](https://manychat.com/pricing). One viral reel makes the bill jump. Ours should not punish success |
| SMS and email steps | Nobody asked, and SMS in India needs a registration of its own |

### 2.3 What they have and we cannot promise yet

- **Buttons in the first message.** Meta's own Instagram example for a [private reply](https://developers.facebook.com/documentation/instagram-platform/private-replies.md) shows only text. So ours is text with a link. Buttons are tried with a real account in step 12.
- **People who already follow other tools.** They have years of ready templates. We start with one good one.

## 3. Where it conflicts with our helper and Mark-3

This is the important part of your question. Each row is a place where two things would want to answer the same person.

| # | Conflict | What happens without a rule | Our rule |
|---|---|---|---|
| 1 | **Flow and Mark-3 see the same message** | Two answers | One owner for each message, in this order: danger, a person, the flow, Mark-3's draft |
| 2 | **You answer while the flow runs** | You and a robot talk over each other | Your message silences the flow in that talk for 24 hours, also a waiting reminder |
| 3 | **Two flows want one post** | Two messages, and Meta refuses the second | The database allows one flow for each post |
| 4 | **A question goes to the wrong way** | "Eggless?" gets the delivery price | Not sure means "Anything else", and that waits for you |
| 5 | **Mark-3 does not know what the talk is about** | "Kitne ka hai?" and it asks back "which item?" | The flow hands over its item. So "kitne ka hai" means this cake |
| 6 | **Helper's words against the seller's approval** | A sentence heard wrongly goes live | The helper only changes the draft. Voice and chat can never turn a flow on |
| 7 | **The price in the text gets old** | Wrong price, sent a hundred times | {price} is read at sending. A typed price gets a warning |
| 8 | **The seller still uses ManyChat** | The buyer gets two answers, or [the second one is refused](https://instantdm.com/faqs/duplicate-dms) | We ask when connecting, and pause the flow when Meta says somebody else answered |
| 9 | **Meta's own business AI holds the talk** | Our message is refused | Meta now tells who [holds a talk](https://developers.facebook.com/documentation/business-messaging/messenger-platform/webhooks/webhook-events/messaging_handovers). Then we stay silent and show it |
| 10 | **Learning from these talks** | Against Meta's rule | They never train the shared Mark-3 ([0011](../../decisions/0011-messages-kept-not-trained.md)) |
| 11 | **Reminder at night** | Angry buyers | Never from 9 PM to 8 AM. Your own quiet hours are something else: they are about notices to you |

## 4. What Meta allows

| Rule | What it means for the flow |
|---|---|
| [One private message for one comment, within 7 days](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/features/private-replies.md) | Only one message may stand before "The buyer answers". We stop after 6 days |
| The talk opens for 24 hours **only when the buyer answers** | A reminder to somebody who never answered is not possible. Others cannot do it either |
| In a live video only while it runs | Left out at first |
| A comment under an advert may be reported twice | Saved once, by Meta's own number |
| [Facebook pages](https://developers.facebook.com/docs/messenger-platform/discovery/private-replies) work nearly the same | One flow can serve both. Each account has its own sending line |
| Permissions for comments and for messages | Both are in the one check by Meta that we plan anyway. Exactly which one the private reply needs is not clear in Meta's text: asked in step 12 |

## 5. Big design (HLD)

```mermaid
flowchart TD
  C["Comment under a post"] --> N["News from Meta, signature checked, saved once"]
  N --> G{"Danger, allergy, complaint?"}
  G -->|yes| Y["You, at once"]
  G -->|no| P{"Which flow has this post?"}
  P -->|none| I["Your comments, as today"]
  P -->|one| F{"Does the comment fit?"}
  F -->|"no, or not sure"| I
  F -->|yes| L["Sending line of this account"]
  L --> D["Private message, price read now"]
  D --> U["Line under the post"]
  D -.->|"the buyer answers"| G2{"Danger? Did a person answer?"}
  G2 -->|yes| Y
  G2 -->|no| S{"Mark-3: what do they want?"}
  S -->|"your question"| A["Your approved answer"]
  S -->|"anything else"| M["Mark-3 writes, you tap Send"]
  D2["Wrote, then quiet, no order"] --> R["One reminder"]
```

And how a flow is made:

```mermaid
flowchart LR
  T["One sentence, typed or spoken"] --> H["Helper: is this about a flow?"]
  H --> P["Reads post, words, item, end"]
  P -->|"something missing"| Q["One question"] --> P
  P --> K["Draft, checked by the rules"]
  K --> V["Map on phone or laptop"]
  V -->|"more sentences or taps"| K
  V --> W["You read every word that goes out alone"]
  W -->|"your tap"| O["Version 1 is on"]
```

**What it runs on:** nothing new. The app, the worker, PostgreSQL and Mark-3, as in plan 52. No second database, no n8n server.

### Why not simply use n8n

It is a tool for people who connect programs. Every shop would need its own separated space, sellers would meet words like "webhook", and its drawing board does not [fit a phone well](https://www.producthunt.com/products/nodey-n8n-in-your-pocket) (says somebody who builds an app for that). What you like about it, seeing the way a message takes, we can have with a few hundred lines.

## 6. Detailed design (LLD)

### 6.1 What a flow is

A tree, saved as one piece of JSON. Steps stand in a list, and only the last one may split. **That shape is the safety:** a loop cannot be written down.

| Step | Goes out | What it is |
|---|---|---|
| `start` | | Instagram, Facebook or both. One post, next post or all. Which comments. Until when. Which item |
| safety | | Always there, not saved, so nobody can remove it |
| `message` | By itself | The first private message. Exactly one |
| `public` | By itself | The line under the post, 1 to 5 in turn, after the private one has arrived |
| `sort` | | The buyer has answered. 2 to 4 ways, the last one is always "Anything else" |
| `saved` | By itself. Mark-3 only chooses, the words are yours | One question, your own fixed answer |
| `nudge` | By itself | One reminder after 1 to 20 hours |
| `mimi` | After your tap | Mark-3 writes |

Limits: 12 steps, 4 ways, 20 words, 900 letters for a text, 5 public lines.

### 6.2 Where Mark-3 works

| Moment | Its job | When it is not sure |
|---|---|---|
| A comment comes | Does it ask for price or link? | To your comments |
| The buyer answers | Which way? | "Anything else" |
| "Anything else" | Writes an answer about this item, as today | "Only you can answer" |
| You write a sentence | Nothing free. Fixed rules read it (6.3) | One question |

Mark-3 never chooses a price, a link or a post.

### 6.3 One sentence becomes a flow

Two new tools for the helper: `flow_read` and `flow_set`. Steps inside `flow_set`:

1. The ten languages become simple English, as the helper does today (`tongues.ts`).
2. **A fixed rule in front of Mark-3**: comment, post, reel, auto reply or DM, together with a doing word. Without it, "Create a flow for my latest post" goes to "add an item" today.
3. Read where, which post, which words, which item, until when. Names come only from the shop's own posts and items. Two that fit equally count as none.
4. Something missing: one question, with pictures to tap.
5. Change the **draft**, run the rules, show the map with the changed cards lit, and Undo.

| You can say | It does |
|---|---|
| "When someone comments price on my new reel, send them the chocolate cake link" | The whole flow |
| "Jo bhi link likhe, uske DM me truffle box ka link bhejo, truffles reel par" | The same, in Hindi |
| "If they ask about eggless, say Yes, free of charge" | One more way, with exactly your words |
| "Remind them after 4 hours" | One reminder |
| "Stop it on Sunday" | An end |
| "Only on Instagram", "No public reply" | Changes these |
| "Turn it on" | Opens the page with the words. Your tap does it |
| "Stop it" | Off at once. This one needs no reading, because it only makes things quieter |
| "Only if they follow me" | No, and why |

### 6.4 What is refused before it can go on

Follow, like or share as a condition. Links to other sites. Any promise about allergies, nuts or "safe". An unknown blank like {nmae}. More than one message before the buyer answers. A reminder after more than 20 hours. Too long for Instagram: 1,000 bytes, which Telugu letters reach after about 330. A second flow on the same post.

### 6.5 Turning on, changing, turning off

| | |
|---|---|
| **On** | You see every text that goes out alone, filled with a real name and price. Your tap saves it as a version with your name and the time. The database refuses "on" without one |
| **Change** | The old version keeps running. Yours is a draft until you read and tap again |
| **Off** | At once, also for what is still waiting in the line |
| **Next post** | Waits. The first post made **after** turning it on takes it, and then it belongs to that post |

### 6.6 The tables

They come on top of the tables of [plan 52](52-automatic-replies.md#54-the-tables).

```sql
-- the seller's map. What goes out is never read from here, only from an approved version
alter table automations
  add column account_id uuid,
  add column draft jsonb not null default '{}' check (length(draft::text) <= 20000),
  add column live_version int,
  add foreign key (store_id, account_id) references channel_accounts(store_id, id);

create table automation_versions (                   -- what somebody read and approved. Never changed
  store_id uuid not null,
  automation_id uuid not null,
  version int not null,
  flow jsonb not null check (length(flow::text) <= 20000),
  approved_by uuid not null references users(id),
  approved_at timestamptz not null default now(),
  primary key (automation_id, version),
  foreign key (store_id, automation_id) references automations(store_id, id) on delete cascade
);
create function keep_version() returns trigger language plpgsql as
  $$ begin raise exception 'an approved version is never changed'; end $$;
create trigger keep_version before update on automation_versions for each row execute function keep_version();
alter table automations
  add foreign key (id, live_version) references automation_versions(automation_id, version),
  add constraint on_needs_version check (not is_on or recipe <> 'comment' or live_version is not null);

create table automation_posts (                      -- rows stand here only while a flow is on
  store_id uuid not null,
  account_id uuid not null,
  post_id text not null,                             -- Meta's number, 'next' or 'all'
  automation_id uuid not null,
  since timestamptz not null default now(),          -- 'next' takes only a post made after this
  primary key (account_id, post_id),                 -- one post, one flow
  foreign key (store_id, account_id) references channel_accounts(store_id, id),
  foreign key (store_id, automation_id) references automations(store_id, id) on delete cascade
);

alter table automation_runs
  add column offering_id uuid references offerings(id) on delete set null,  -- so "kitne ka hai" means this cake
  add column talk_until timestamptz,                 -- 24 hours after the buyer's last message
  add column remind_at timestamptz,
  add column reminded_at timestamptz;
create index automation_runs_remind on automation_runs (remind_at) where remind_at is not null and reminded_at is null;

-- which flow answers under this post. The post itself, then a waiting 'next', then 'all'
create function flow_for(acc uuid, post text, made timestamptz) returns uuid language plpgsql as $$
declare found_id uuid;
begin
  select automation_id into found_id from automation_posts where account_id = acc and post_id = post;
  if found_id is not null then return found_id; end if;
  begin
    update automation_posts set post_id = post where account_id = acc and post_id = 'next' and since < made returning automation_id into found_id;
  exception when unique_violation then null; end;    -- somebody else was faster: read it again
  return coalesce(found_id, (select automation_id from automation_posts where account_id = acc and post_id = post),
                            (select automation_id from automation_posts where account_id = acc and post_id = 'all'));
end $$;

-- when a reminder may go. Never from 9 PM to 8 AM, never after the talk is closed. Empty: no reminder
create function remind_time(wrote timestamptz, hours int) returns timestamptz language sql stable as $$
  with t as (select (wrote + make_interval(hours => hours)) at time zone 'Asia/Kolkata' as x),
       d as (select case when x::time >= '21:00' then date_trunc('day', x) + interval '1 day 8 hours'
                         when x::time < '08:00' then date_trunc('day', x) + interval '8 hours' else x end as x from t)
  select case when x at time zone 'Asia/Kolkata' <= wrote + interval '23 hours 30 minutes' then x at time zone 'Asia/Kolkata' end from d $$;
```

`body`, `words`, `post_ids` and `public_lines` in `automations` stay for the other six recipes. A comment flow reads them from its version.

### 6.7 Addresses

| Address | Who | Does |
|---|---|---|
| `GET /api/seller/flows`, `/flows/:id` | Owner, helper | List, and one with its numbers |
| `PUT /api/seller/flows/:id/draft` | Owner, helper with permission | Saves the draft. An old version in the hand is refused, so two people do not overwrite each other |
| `POST /api/seller/flows/:id/try` | The same | Runs a pretend comment through the real Mark-3. Sends nothing |
| `POST /api/seller/flows/:id/on` | **Owner only** | With the exact text that was shown. If it differs, refused |
| `POST /api/seller/flows/:id/off` | Owner, helper with permission | Off |

### 6.8 One comment, from start to end

1. Meta's news comes, the signature is checked, it is saved once.
2. `flow_for(account, post, when the post was made)` gives one flow or none.
3. Danger words, then Mark-3: does it fit?
4. A run is saved. The same person, flow and post make only one, also for ten comments.
5. The line of this account sends one in 5 seconds, 720 an hour. Meta allows [750](https://developers.facebook.com/docs/instagram-platform/overview). Before sending: still on? item still for sale? price now?
6. It arrived: then the public line.
7. The buyer answers: safety, person, way. The reminder's time is set with `remind_time`, and cleared by an order, by your message or by "stop".

### 6.9 When it goes wrong

| What | Then |
|---|---|
| A viral reel, 5,000 comments in an hour | About 7 hours in the line. You see "4,280 waiting". Newest first would be unfair, so oldest first. After 6 days they drop out |
| Meta says the person takes no messages | Only the public line |
| We do not know if it arrived | Never sent twice |
| The item is sold out or hidden | The flow pauses, and you get a notice |
| Three people write "stop" within an hour | It pauses by itself, as in plan 52 |
| Mark-3 does not run | Word lists still work. The rest comes to you |
| The post is deleted | The flow ends |

## 7. What I tested

| Test | Result |
|---|---|
| Today's helper with 12 flow sentences | **0 of 12** set something up |
| The new rules with the 12 sentences I built them on | 12 of 12 |
| 16 new sentences, first round | 12 right, 1 asked back, **3 wrong**. Repaired |
| 16 more new ones, second round | 13 right, 3 asked back, **0 wrong**. After small repairs 14 and 2 |
| Mark-3 puts 28 buyers' answers into price, order, item, or "you" | **25 right, 3 came to you, 0 went a wrong way**. All allergy, refund, discount and complaint cases came to you |
| Rules: 15 forbidden flows | All refused |
| Tables on a test database | Unapproved flow on, changed version, two flows on one post, another shop's account: all refused |
| Ten comments in the same moment under a new post | One flow took the post, all ten got it |

I wrote all sentences myself. Real sellers speak differently, so the share with real people will be lower. Asking back is the net below it.

## 8. What it costs

Nothing each month: no new server, no licence. A comment that only needs words costs almost no work for the machine. Mark-3 is used once for each comment that fits no word, and once for each answer.

## 9. Order of work

It belongs to **step 11**, after plan 52's sending line. Nothing of it can come before, because every message goes through that line.

| | What | Ready when |
|---|---|---|
| a | Sending line and the seven recipes | Plan 52 is done |
| b | Tables, rules, `flow_for`, versions | The tests of section 7 run in the app |
| c | Map for phone and laptop, Try it, Read and turn on | A person who never saw it makes a flow in 2 minutes |
| d | `flow_set` in the helper | 100 sentences by people who are not us: at most 1 wrong, the rest right or asked |
| e | Ways after the answer, reminder | 200 real answers checked: none of them dangerous and sent alone |
| f | Real account | Step 12: buttons, permissions, double news |

## 10. Your decisions

1. **Decided on 1 January 2027: yes.** Mark-3 may choose between the seller's own approved answers and send one alone. Never words the AI wrote. Not sure: it comes to you.
2. **Decided on 1 January 2027: only the owner turns a flow on**, also a changed one. Shop helpers with permission may prepare a flow and stop it. The server checks it, not only the screen.

## Not checked

- No real Instagram or Facebook account. All of section 4 is from Meta's pages.
- How well Mark-3 finds **your own** question, like "eggless", when you type any topic you like. Tested were only its four large groups.
- Hindi and Telugu in their own letters, and the other seven languages, for the one sentence.
- The map with a screen reader and on a real cheap phone.
