# Where things run, and how the server finds the right shop

> The first release has three small AI models, for meaning, language and speech. Cashfree is not connected yet. The server installs the models by itself.

## 1. One server, and what is on it

```mermaid
flowchart TB
  NET["Internet"] -->|"443, 80"| C
  subgraph SRV["Server in Mumbai (t3a.small, 2 GB)"]
    C["Caddy<br/>front door, certificates"] -->|8787| S["server.ts<br/>pages and API"]
    S --> DB[("PostgreSQL 18<br/>only through a socket")]
    W["worker/index.ts<br/>replies, alerts, refunds"] --> DB
    W -->|8090| M1["What does it mean?"]
    W -->|8091| M2["Which language?"]
    S -->|8090| M1
    S -->|8091| M2
    N["watch.mjs<br/>each minute"] --> DB
  end
  DB -->|"each 5 min"| S3["Store in Mumbai"] --> S4["Store in Hyderabad"]
  N --> SNS["Email to you"]
  S --> META["Meta"]
  W --> META
  W --> CF["Cashfree"]
  L["Checker outside"] -->|"each 5 min"| C
```

| Program | Name on the server | User | Door | Open to the internet | Folder |
|---|---|---|---:|---|---|
| Front door | `caddy` | `caddy` | 80, 443 | **Yes, the only one** | `/var/lib/caddy` |
| Pages and API | `thezeroapp-server` | `app_user` | 8787 | No | `/opt/thezeroapp/current` |
| Worker | `thezeroapp-worker` | `app_user` | none | No | the same |
| Small AI models | `thezeroapp-ai` | `app_user` | 8090, 8091, 8092 for the voice | No | `/opt/thezeroapp-ai` |
| Database | `postgresql@18-main` | `postgres` | none, a socket | No | `/var/lib/postgresql/18` |
| Watcher | `thezeroapp-watch` | `watcher` | none | No | `/var/lib/thezeroapp/numbers` |
| Copies | `thezeroapp-night`, `-files`, `-practise` | `root`, `postgres` | none | No | the store |

**Memory:** the three models 620 MB (measured on 1 January 2027: twice 230 for reading, 160 for the voice while it writes down 14 seconds of speech), server and worker 250 MB. My estimates: database 400 MB, front door 50 MB, Ubuntu 250 MB. Together about 1.6 of 2 GB, and 2 GB on the disk for a bad moment. Enough for a test with a few shops, and tight. The alarm rings at 90%, and then `t3a.medium` with 4 GB is the answer (₹840 more each month).

## 2. When there are more

| Stage | Shops | What is where | What must be ready before |
|---|---|---|---|
| **1** | up to 50, perhaps 100 | Everything on one server | Steps 0 to 4 |
| **2** | 50 to 100 | The same, 4 GB | Nothing. Change one word in the template, 5 minutes closed |
| **3** | 100 to 300 | Database on its own (RDS). Server, worker, models stay together | Steps 5 and 6. Move the database in one quiet night |
| **4** | 300 to 500 | Two servers with front door, server. One of them has the worker | Limits counted in the database. Live lines through the database. Certificates in a shared place. Photos in the store, not on the disk |

**What breaks with two servers, if we forget it**

| # | Today it is | Why it breaks | Answer |
|---|---|---|---|
| 1 | Photos on the disk of one server | The other one does not have them | Store first, then two servers |
| 2 | Limits counted in the program's memory | Twice as much is allowed | Count in the database, step 2 |
| 3 | Certificates in one folder | Both ask for the same certificate | Shared place for Caddy |
| 4 | AWS's usual load balancer wants the certificates itself | It cannot know sellers' own domains | The simpler one (NLB), which passes everything through |
| 5 | Two workers could take the same work | Two messages | Solved: each job is locked in the database before it starts |
| 6 | Database lines: 10 for the server, 10 for the worker | With four programs 40, which is our limit | Raise the limit, or a pooler |
| 7 | A release restarts all at once | | One server after the other |

## 3. How the server knows which shop it is

Everything that arrives must lead to exactly one shop. If it does not, **nothing is shown, and nothing is guessed.**

| What arrives | Found by | Where it stands | If nothing is found |
|---|---|---|---|
| `thezeroapp.store/crumbstudio` | The shop's name | `stores.handle`, then `kept_names` for old names | 404 |
| `seller.thezeroapp.store/crumbstudio` | The name, **and** the sign-in must belong to this shop | `store_members` | "Not your shop" |
| `shop.crumbstudio.in` | The host | `store_domains` | 404, and no certificate |
| `k7f3….own.thezeroapp.store` | Only used to prove a domain | `store_domains.code` | 404 |
| Order, price or chat link | The secret part of the link | `orders`, `quotes` | 404, the same words for wrong and old links |
| News from WhatsApp | The number's ID at Meta | `channel_accounts (channel, external_id)` | Kept aside, deleted after 7 days |
| News from Instagram, Facebook | The account's or Page's ID | The same | The same |
| News from Cashfree | The payment's number, which we gave | `payments` | Kept aside, alarm "money" |
| Google Calendar | The number of the channel | `calendar_links` | Ignored |

After that, every question to the database carries the shop's number, and the database itself hides all other shops (RLS, [0004](decisions/0004-rule-driven-shop-types-and-rls.md)).

## 4. Which store holds what

| Place at AWS | What | How long |
|---|---|---|
| `releases/` | Packages of our versions | 180 days |
| `copies/` | The database, every 5 minutes and every night | 30 days |
| `files/` | Photos, videos, certificates | As in the app. Deleted ones 30 days more |
| `numbers/` | The pipeline's numbers | The newest |
| `talks/` | Old talks, locked ([57](plans/messages/57-message-storage-and-training.md)) | 12 months. **Not built** |
| Settings store, `/thezeroapp/production` | Secret keys | Until changed |

In Hyderabad: `copies/`, `files/`, and later `talks/`.

## 5. Issues I see now

| # | Issue | How bad | When |
|---|---|---|---|
| 1 | One server is one point where everything can stop | About an hour closed, at most 5 minutes of work lost | Accepted until stage 4 |
| 2 | 2 GB is tight with the speech model | Slow, or a program is stopped. The models are stopped first, never the database | Watch. Then 4 GB |
| 3 | `t3a` gets slower when it works hard for long. That is on purpose: the other setting could cost more by surprise | Slow replies on a festival day | Alarm "cpu". Then a larger one |
| 4 | The app does not know hosts yet | The new links do not work | Step 0 and 3 |
| 5 | Sending is refused without a real Meta or Cashfree connection | The real site can show shops, but not sell | Step 12 |
