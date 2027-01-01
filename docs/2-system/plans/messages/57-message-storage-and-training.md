# 57. Messages: how they are fetched, kept, copied, and what may train the AI

1 January 2027. A plan, nothing is built. The tables and the wall in front of training were tried on the real database design ([section 9](#9-what-i-tested)).

## 1. The short answer

You asked for three things. Two work as you said. **One is not allowed.**

| You asked | Answer |
|---|---|
| Get the messages from WhatsApp, Instagram and Facebook | Yes. [Section 2](#2-how-messages-come-in) |
| Keep them apart, with cheap copies in different places | Yes. About ₹240 a month for 100 shops after a year. [Section 4](#4-where-they-are-kept) |
| Use them later to train the model | **No, not for a model that all shops share.** Meta forbids it, also without names. [Section 6](#6-training-what-is-allowed) shows four ways that are allowed |

**Why this is serious:** if Meta finds it, they can switch off our app. Then every shop loses WhatsApp and Instagram on one day.

## 2. How messages come in

| | WhatsApp | Instagram | Facebook |
|---|---|---|---|
| **New messages** | Meta sends them to us within seconds (webhook) | The same | The same |
| We were down | [Meta tries again for 7 days](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-up-webhooks) | [For 36 hours](https://developers.facebook.com/docs/graph-api/webhooks/getting-started) | 36 hours |
| Down for longer | **Lost.** There is no way to ask for them | We ask for the talk: [the last 20 messages with text](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/conversations-api) | [The same, 20](https://developers.facebook.com/docs/messenger-platform/conversations) |
| **Old talks, when connecting** | [Up to 6 months, if the seller agrees](https://developers.facebook.com/docs/whatsapp/embedded-signup/custom-flows/onboarding-business-app-users). Asked once, within 24 hours. No group chats | Last 20 of each talk | Last 20 of each talk |
| Typed in the seller's own app | Comes to us too (`smb_message_echoes`) | Comes to us too | Comes to us too |
| Photos | [A number that works for 7 days, an address that works for 5 minutes](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media). We fetch at once | At once | At once |
| We may see | Only accounts whose owner connected them | The same | The same |

**Only this way.** No reading of web pages, no reading of phones, no buying of chats. All of these break Meta's rules.

```mermaid
sequenceDiagram
  participant M as Meta
  participant A as Server
  participant D as Database
  participant W as Worker
  participant T as Talk store
  M->>A: News, signed
  A->>A: Is the signature right? (X-Hub-Signature-256)
  A->>D: Saved once, by Meta's own number
  A-->>M: 200, within a second
  W->>D: Which account is this? So which shop?
  W->>M: Fetch the photo
  W->>D: Into the chat of this buyer
  W->>D: Photo at its place
  Note over W,T: Every night
  W->>T: Yesterday's talks, locked, one file
  T->>T: Second copy in Hyderabad
```

### Catching up after a break

1. Each connected account remembers `news_at`, the time of its last news.
2. After a start, and when an account was silent for 2 hours although it usually is not, the worker asks for the talks changed since then (Instagram and Facebook).
3. Every message has Meta's own number. What we already have is skipped.
4. WhatsApp cannot be asked. So our goal is: **never down for more than a few hours**, and an alarm at once.

### Old talks when connecting

Today old chats are skipped and never stored. That was right, because nobody had asked for them. New: **one tick, off by default.** "Bring my old chats (up to 6 months), so that I see what we talked about before."

- They are shown grey above the new messages. The AI does not answer them, and no number on the page counts them.
- The seller must say yes within 24 hours after connecting, and only once. So the question stands in the connecting step, not in the settings.

## 3. How the right shop is found

| Comes in | Found by |
|---|---|
| WhatsApp | The number's ID at Meta (`phone_number_id`) |
| Instagram, Facebook | The account's or Page's ID |
| One account, two shops | Impossible. The database allows each account once |
| An account we do not know | Saved without a shop, looked at by nobody, deleted after 7 days |

All other ways from "something arrives" to "this shop": [where things run](../../where-things-run.md#3-how-the-server-knows-which-shop-it-is).

## 4. Where they are kept

```mermaid
flowchart LR
  subgraph One["1 Mumbai, our server"]
    DB[("Database: open talks")]
  end
  subgraph Two["2 Mumbai, store"]
    C["Copies of the database,<br/>at most 5 minutes old"]
    T["Talk store:<br/>one locked file a day"]
  end
  subgraph Three["3 Hyderabad, store"]
    T2["Talk store, again"]
    C2["Copies, again"]
  end
  DB --> C --> C2
  DB --> T --> T2
  X["Training set:<br/>no Meta messages"] 
```

| Place | What | How long | Who can open it |
|---|---|---|---|
| **Database** | Talks that are still needed: 30 days after the last message, 14 days after the order is done | As today | The shop itself |
| **Talk store, Mumbai** | The same talks, packed each night, with photos | **12 months**, then deleted by itself | Only the worker, for one buyer at a time |
| **Talk store, Hyderabad** | Exact copy | The same | Nobody, except after a loss |
| **Database copies** | Everything in the database | 30 days | Only for bringing it back |

**What the talk store is for:** the seller looks up an old talk, a quarrel about an order, a loss of the server. Nothing else. 12 months is my suggestion, because Meta and the Indian privacy law (DPDP) both say: not longer than needed. A lawyer should look at it.

**Your own computer:** I advise against keeping buyers' messages there. One lost laptop would be a data leak that we have to report. What belongs on your computer: the code, and the training set.

### One file a day, locked for each person

```
talks/2027/01/15-1.zst.locked
  line:  person number, shop number, lock, {"at":…,"from":"buyer","text":…}
  photo: person number, shop number, lock, picture
```

- **Each person has their own key**, in the table `person_keys`. Their lines are locked with it (AES-256-GCM, the same way as in `src/secret.ts`).
- **Somebody asks for deletion:** we delete their key. From that moment nobody can read their lines, in any copy, in any city. No need to open and change old files.
- The old database copies still hold the key. They end after 30 days. Then it is complete.
- One file for all shops saves money: many small files cost more in requests than in space.

### What it costs

Counted with AWS's prices of today: $0.005 for a GB in a month (S3 Glacier Instant Retrieval, both cities), $0.086 for a GB from Mumbai to Hyderabad, ₹93.6 for a dollar. I assume 100 messages and 20 photos of 200 KB for each shop each day.

| Shops | New each month | After 12 months | A month, then |
|---:|---:|---:|---:|
| 10 | 1.2 GB | 15 GB | about ₹25 |
| 100 | 12.3 GB | 148 GB | about ₹240 |
| 500 | 61 GB | 738 GB | about ₹1,190 |

Without tax. AWS counts at least 90 days for each file in this class. That fits, because we keep them for 12 months.

## 5. Tables

```sql
alter table channel_accounts
  add column old_chats text not null default 'no' check (old_chats in ('no','asked','loading','done','refused')),
  add column news_at timestamptz,
  add column caught_up_at timestamptz;

create table person_keys (                           -- no line here: their old talks cannot be read by anybody
  person_id uuid primary key,
  store_id uuid not null references stores(id),
  key_locked text not null,
  created_at timestamptz not null default now()
);
create table talk_files (
  day date not null, part int not null, lines int not null, bytes bigint not null, print text not null,
  saved_at timestamptz not null default now(), primary key (day, part)
);
```

## 6. Training: what is allowed

The rules, read on 1 January 2027:

- **WhatsApp**, [section 4.7](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform) (changed on 23 September 2026): its data may not be used to "create, develop, train, or improve" AI. This includes anonymous and summed-up forms. One exception: a model that **only this one business** uses.
- **Instagram and Facebook**, [section 3](https://developers.facebook.com/terms) (changed on 3 February 2026): data only for the purposes that Meta has approved for our app. Training a shared model is not one of them.

So removing names does not help.

| Source | Shared model, for all shops | A model for that one shop |
|---|---|---|
| WhatsApp messages | **No** | Allowed by Meta. Not now: a small shop has too few messages, and each own model needs memory |
| Instagram, Facebook messages | **No** | Not clear. Treat it as no |
| Corrections a seller makes on such a message ("wrong topic") | **No**, it comes from the same message | As above |
| Chat typed on **our** page, with the buyer's yes | **Yes** | Yes |
| What a seller types or says to the helper, with their yes | **Yes** | Yes |
| Sentences people write for us, paid | **Yes** | |
| Sentences written by an AI, checked by a person | Yes | |
| Open data with a licence that fits | Yes | |

### Four ways that bring good data

| | How | What it brings | Cost |
|---|---|---|---|
| **1** | Ask 10 bakers and 10 gift sellers to write 100 typical buyer questions each, in their own language. **From their head, not copied from a chat** | 2,000 real-sounding sentences, in Hindi, Telugu and English | What you pay them |
| **2** | A tick on our own chat page: "My words may help the assistant learn. Names and numbers are taken out." **Off by default** | Slow, but real | ₹0 |
| **3** | The same tick for sellers, in the helper's page | Real spoken requests | ₹0 |
| **4** | The shop's own saved answers and prices are **looked up** for each reply, for that shop only | The replies get better without any training | ₹0 |

Number 4 already does most of what you want: the seller answers a question once, and it is ready the next time, in that shop.

### The wall

Not a promise, but built into the database:

```sql
create table training_consents (
  id uuid primary key default gen_random_uuid(),
  store_id uuid references stores(id), chat_id uuid,
  who text not null check (who in ('buyer','seller')),
  words_version text not null, agreed_at timestamptz not null default now(), ended_at timestamptz
);
create table training_examples (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('our_page','seller_words','written_for_us','made_by_ai','open_set')),
  shop_kind text not null, language text not null, topic text not null,
  body text not null check (length(btrim(body)) between 1 and 500),
  consent_id uuid references training_consents(id) on delete cascade,
  from_chat uuid, from_seq int,
  licence text, checked_at timestamptz, created_at timestamptz not null default now(),
  check (source not in ('our_page','seller_words') or consent_id is not null),
  check (source <> 'our_page' or (from_chat is not null and from_seq is not null)),
  check (source <> 'open_set' or licence is not null)
);
-- A line from a chat goes in only if it was typed on our own page, by a buyer whose yes still counts.
create function only_our_page() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.source = 'our_page' and not exists (select from messages m join training_consents c on c.id = new.consent_id
    where m.chat_id = new.from_chat and m.seq = new.from_seq and m.via = 'app' and m.sender = 'buyer' and not m.is_deleted and c.chat_id = m.chat_id and c.ended_at is null)
  then raise exception 'NOT_FOR_TRAINING' using errcode = 'check_violation'; end if;
  return new;
end $$;
create trigger training_only_our_page before insert or update on training_examples for each row execute function only_our_page();
create view training_ready as select e.id, e.source, e.shop_kind, e.language, e.topic, e.body, e.licence
  from training_examples e left join training_consents c on c.id = e.consent_id
  where e.checked_at is not null and (e.consent_id is null or c.ended_at is null);
create role trainer login;
grant usage on schema public to trainer;
grant select on training_ready to trainer;
```

The training program signs in as `trainer`. That user can read `training_ready` and **nothing else**: no message, no buyer, no order.

### From sentence to model

1. Names, phone numbers, addresses, UPI names and amounts are taken out by a program.
2. A person reads every line and sets the topic. Without that it is not in `training_ready`.
3. Each training set gets a number, a list of its sources and a fingerprint. The model remembers which set made it.
4. The exam stays apart. No line of it ever goes into training.
5. Somebody ends their yes: the line is gone at once, and the next model is trained without it.

## 7. When somebody asks us to delete

[Meta requires this from every app](https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback), and the page `/delete-data` exists.

| Place | What happens | When |
|---|---|---|
| Database | Talk, photos, drafts are deleted. Orders stay as far as tax law needs them | At once |
| Talk store, both cities | The person's key is deleted | At once |
| Training | Their lines are deleted | At once. The next model is without them |
| Database copies | End by themselves | 30 days |

A shop that leaves: the same for all its buyers, and Meta's key for that account is thrown away.

## 8. Problems I see

| # | Problem | Answer |
|---|---|---|
| 1 | We are down for more than 36 hours | Instagram: ask for the last 20 of each talk. WhatsApp: 7 days of patience by Meta |
| 2 | A busy talk had more than 20 messages in that time | The older ones are missing. The talk shows a line: "Some messages are missing. Look in Instagram" |
| 3 | Photo not fetched in time | Fetched at once, tried for 7 days. Then: "The photo has ended" |
| 4 | Meta sends the same news twice | Meta's own number is the key in the database. The second one is ignored |
| 5 | 1,000 news in one parcel | Each is saved alone. One bad one does not stop the others |
| 6 | `APP_SECRET` is lost | All keys are closed: accounts **and** old talks. It is kept in AWS's settings store, and you keep one sealed copy |
| 7 | A buyer takes a message back | The words are deleted here. In the talk store they are not packed, if it happened before the night. If later: a line "taken back" is added, and it is not shown |
| 8 | A developer wants "just a few real chats" for a test | No. The wall, and a sentence in the work rules |
| 9 | The store is filled but never looked at | Once a month one file is opened and counted, by itself |

## 9. What I tested

In a private database with the real design, six cases: Instagram words into training (refused), our page without a yes (refused), a source called `instagram` (does not exist), our page with a yes (goes in), the yes ended (out at once), and the trainer reading messages (no permission).

**Not tested:** everything with Meta and AWS, the locking of the daily file, and the amounts with a real shop.

## 10. Ready when

- [ ] A message sent while the server was off for one hour appears in the right chat, once.
- [ ] After a simulated break of two days, an Instagram talk is complete, or says that something is missing.
- [ ] Old talks come only after the seller's yes, and no draft is written for them.
- [ ] One buyer's old talk can be opened. Another shop cannot open it.
- [ ] After a deletion, the same line cannot be opened from Mumbai or Hyderabad.
- [ ] Lines older than 12 months are gone without anybody doing it.
- [ ] A test tries to bring a WhatsApp line into training, and fails.
- [ ] The privacy page says all this in plain words, and a lawyer has read it.
