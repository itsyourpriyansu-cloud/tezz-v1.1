# 56. Addresses: shop links, seller links and a seller's own domain

1 January 2027. **Built on the same day**, own domains too, and tested on this PC only. No real domain was ever connected. The database part was loaded once on the real design and works ([section 9](#9-what-i-tested)).

## 1. The short answer

| Who | Address | Example |
|---|---|---|
| Buyer | `thezeroapp.store/<shop>` | `thezeroapp.store/crumbstudio` |
| Seller | `seller.thezeroapp.store/<shop>` | `seller.thezeroapp.store/crumbstudio` |
| Founder | `desk.thezeroapp.store` | Shops to check, alarms, numbers |
| A seller's own domain | `shop.<their domain>` | `shop.crumbstudio.in` |

- **One shop, one name.** Your example used `crumbstudio` for buyers and `crumbstore` for the seller. I plan the same name on both sides. Two names for one shop would double the mistakes.
- **A seller's own domain shows only the shop.** Paying, the order page and signing in always stay on `thezeroapp.store`. So money has one address, and Cashfree has to approve one domain, not hundreds.
- **The best way to use an own domain is a name in front** (`shop.`). Their website and email stay untouched.

## 2. Which address does what

```mermaid
flowchart LR
  B["thezeroapp.store"] --> C["Front door<br/>Caddy"]
  S["seller.thezeroapp.store"] --> C
  D["desk.thezeroapp.store"] --> C
  O["shop.crumbstudio.in<br/>points to us"] --> C
  C --> A["One server program"]
  A --> H{"Which address<br/>was asked?"}
  H -->|buyer| P["Shop, bag, pay, order"]
  H -->|seller| Q["Inbox, orders, calendar"]
  H -->|desk| R["Founder only"]
  H -->|own domain| T["Shop, item, bag.<br/>Paying goes to thezeroapp.store"]
  H -->|unknown| X["Nothing: 404"]
```

| Address | Pages | Who | Sign-in cookie |
|---|---|---|---|
| `thezeroapp.store` | `/` front page, `/<shop>`, `/<shop>/item/<id>`, `/<shop>/bag`, `/<shop>/ask`, `/o/…` order, `/q/…` price, `/c/…` chat, `/orders`, `/saved`, `/account`, `/terms`, `/privacy`, `/delete-data` | Everybody | The buyer's, only here |
| `thezeroapp.store/api/…` | News from Meta and Cashfree, and what the buyer pages ask | Meta, Cashfree, buyers | |
| `seller.thezeroapp.store` | `/` sign-in or choose a shop, `/<shop>`, `/<shop>/inbox`, `/<shop>/orders`, `/<shop>/calendar` | Sellers and helpers | The seller's, only here |
| `desk.thezeroapp.store` | Founder's desk. `/numbers` is the running page | You | The founder's, only here |
| `www.thezeroapp.store` | Sends to `thezeroapp.store` | | |
| `*.own.thezeroapp.store` | No page. Own domains point here | | |
| Own domain | `/`, `/item/<id>`, `/bag`, `/ask` of that one shop | Buyers | **None** |

**Why the seller gets a separate address, and not `/seller`:** a browser keeps cookies, saved things and microphone permission for each address. So a fault on a public shop page can never reach a seller's sign-in.

## 3. Shop names

| Rule | Why |
|---|---|
| 3 to 30 small letters or digits. A hyphen is allowed in between | No underscore. It is not allowed in a host name, and we may want `crumbstudio.thezeroapp.store` one day |
| We suggest the name from Instagram, without dots and underscores | `crumb.studio` becomes `crumbstudio` |
| Some names are ours | The shop name now stands where our own pages stand. A shop called `orders` would hide the orders page |
| A new name never breaks the old link | The old name sends buyers on, for ever. No other shop can take it |
| At most two changes a year | Printed cards and posts carry the link |

**Names nobody can take:** every first word of our own pages (`api`, `app`, `o`, `q`, `c`, `orders`, `saved`, `account`, `shops`, `watch`, `terms`, `privacy`, `delete-data`, `health`, `login`, `new`, `help`), every host name (`www`, `seller`, `desk`, `own`, `mail`), and names that could cheat buyers (`admin`, `support`, `pay`, `payment`, `refund`, `thezeroapp`, `cashfree`, `instagram`, `whatsapp`, `facebook`). A test compares this list with the real pages, so a new page cannot be forgotten.

## 4. A seller's own domain

### Two ways

| | **A name in front** | The whole domain |
|---|---|---|
| Looks like | `shop.crumbstudio.in` | `crumbstudio.in` |
| Good when | They have a website or email there, or are not sure | The domain is empty |
| Records to add | **One** | Three |
| Existing website | Stays | **Is replaced** |
| Existing email | Stays | Stays, if they do not touch the MX records |
| If our server moves | Nothing to do | They must change a record |

**We recommend the first, and choose it for them.** The second shows a warning if a website already answers there.

We never ask for a change of **name servers**. That would move their whole domain, with their email, to us.

### What they type at the place where they bought the domain

| Way | Type | Name | Value |
|---|---|---|---|
| In front | CNAME | `shop` | `k7f3m9q2x4bd.own.thezeroapp.store` |
| Whole | A | `@` | Our fixed address |
| Whole | CNAME | `www` | `k7f3m9q2x4bd.own.thezeroapp.store` |
| Whole | TXT | `_thezeroapp` | `k7f3m9q2x4bd` |

The code `k7f3…` belongs to one shop. So one record does two jobs: it points to us, and it proves whose shop it is. A whole domain [cannot have a CNAME on its root](https://datatracker.ietf.org/doc/html/rfc1034#section-3.6.2), because other records must live there. It needs the TXT record as proof.

### The steps

```mermaid
sequenceDiagram
  participant S as Seller
  participant A as App
  participant N as Domain office
  participant W as Worker
  participant C as Front door
  participant L as Certificate office
  S->>A: crumbstudio.in, and I have a website there
  A->>S: Use shop.crumbstudio.in. Add this one record
  S->>N: Adds the record
  W->>N: Every 5 minutes: does it point to this shop's code?
  N-->>W: Yes
  W->>N: May our certificate office work for this domain? (CAA)
  W->>A: State: proved
  W->>C: Opens https://shop.crumbstudio.in once
  C->>A: Is this domain allowed?
  A-->>C: Yes
  C->>L: A certificate, please
  L-->>C: Here it is
  W->>A: State: on
  A->>S: It works. Your old link works too
```

The worker makes the first visit itself, so no buyer waits for the certificate.

### The life of a domain

```mermaid
stateDiagram-v2
  [*] --> waiting: typed in
  waiting --> proved: the record is right
  waiting --> [*]: 7 days without a record
  proved --> on: certificate is there
  proved --> waiting: certificate refused, with the reason
  on --> broken: record gone or wrong, 3 checks in a row
  broken --> on: right again
  broken --> off: 30 days
  on --> off: seller removes it
  off --> [*]
```

Only **proved**, **on** and **broken** block the same domain for other shops. Typing somebody else's domain blocks nobody.

### What the seller reads when it does not work

| We find | We say |
|---|---|
| No record | Not there yet. It can take some hours. We look every 5 minutes |
| It points somewhere else | The record `shop` points to another place. Change its value to this one |
| The record ends with the domain twice | Your domain office added the domain by itself. Type only `shop` |
| Cloudflare's orange cloud is on | Tap the orange cloud, so that it turns grey |
| An old AAAA record (whole domain) | Delete the record of the type AAAA. Otherwise some phones go to the old place |
| A CAA record without `letsencrypt.org` | Your domain allows only other certificate offices. Add this line |
| A website already answers (whole domain) | There is a website on this address. Use `shop.` in front |
| Another shop has it | This domain belongs to another shop here. Write to us |

## 5. Precise design

### Tables

```sql
-- Names that no shop can take: ours, and the old names of shops.
create table kept_names (
  name text primary key,
  store_id uuid references stores(id),              -- empty: kept by us
  since timestamptz not null default now()
);
alter table stores drop constraint stores_handle_check;
alter table stores add constraint stores_handle_check check (length(handle) between 3 and 30 and handle ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

-- Refuses a kept name, and keeps the old one when a shop gets a new name.
create function keep_shop_name() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select from kept_names where name = new.handle and store_id is distinct from new.id) then raise exception 'NAME_TAKEN' using errcode = 'unique_violation'; end if;
  if tg_op = 'UPDATE' and old.handle <> new.handle then insert into kept_names (name, store_id) values (old.handle, old.id) on conflict do nothing; end if;
  return new;
end $$;
create trigger stores_keep_name before insert or update of handle on stores for each row execute function keep_shop_name();

create table store_domains (
  store_id uuid not null references stores(id),
  domain text not null check (length(domain) <= 253 and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$'
    and domain !~ '(^|\.)thezeroapp\.store$'),
  way text not null check (way in ('front','whole')),
  code text not null unique check (code ~ '^[a-z0-9]{12}$'),
  state text not null default 'waiting' check (state in ('waiting','proved','on','broken','off')),
  problem text,                                     -- what the seller reads, as a code
  bad_checks int not null default 0,
  created_at timestamptz not null default now(),
  next_check_at timestamptz not null default now(),
  on_at timestamptz,
  primary key (store_id, domain)
);
create unique index store_domains_one_shop on store_domains (domain) where state in ('proved','on','broken');
create unique index store_domains_one_each on store_domains (store_id) where state <> 'off';
```

### Two questions, asked before we know the shop

```sql
-- The front door asks: may I get a certificate for this name?
create function domain_allowed(p_host text) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from store_domains where state in ('proved','on','broken')
    and (domain = p_host or (way = 'whole' and 'www.' || domain = p_host)))
$$;
-- The server asks: whose shop is this?
create function shop_of_host(p_host text) returns table (handle text, domain text) language sql stable security definer set search_path = public, pg_temp as $$
  select s.handle, d.domain from store_domains d join stores s on s.id = d.store_id where d.state in ('proved','on','broken')
    and (d.domain = p_host or (d.way = 'whole' and 'www.' || d.domain = p_host))
$$;
```

### From address to shop, in this order

1. Take the host from the request. Small letters, no port, no dot at the end.
2. Is it one of our four? Then use that side.
3. Otherwise `shop_of_host`. The answer is kept in memory for 60 seconds, also "no".
4. Nothing found: 404. **Never a default shop.**
5. `www.` of a whole domain sends to the domain without `www.`

### The front door

```
{
	on_demand_tls {
		ask http://127.0.0.1:8787/internal/domain
	}
}
thezeroapp.store, seller.thezeroapp.store, desk.thezeroapp.store { … }
https:// {
	tls {
		on_demand
	}
	…
}
```

Caddy adds `?domain=…` and [goes on only after an answer of 200](https://caddyserver.com/docs/automatic-https#on-demand-tls). The answer must come within a few milliseconds, so it reads one line from the database and never asks the internet. The address `/internal/…` is closed from outside.

### Limits that matter

| Limit | Number | What it means for us |
|---|---|---|
| [New certificates for one account](https://letsencrypt.org/docs/rate-limits/) | 300 in 3 hours | Enough. Renewals do not count |
| For one domain | 50 in 7 days | Enough |
| Failed tries for one name | 5 in an hour | That is why we check the record and CAA **before** we ask |
| How long a certificate lives | 90 days now. [At most 47 days from March 2029](https://letsencrypt.org/docs/profiles/) | Caddy renews by itself |
| [Cashfree](https://www.cashfree.com/docs/payments/online/go-live/whitelist): each domain with a payment page must be approved | Most within 24 hours | We need only `thezeroapp.store` |

## 6. What this changes in the plan, so nothing breaks

I went through every plan for things that depend on the address.

| Today or planned | Problem | Answer |
|---|---|---|
| Shop page at `/@name`, seller at `/studio` | Your new links | `/name`, and the seller's own host. No real links exist yet, so nobody is hurt |
| One setting `SITE_URL` | Three addresses now | `SITE_URL` for buyers, `SELLER_URL`, `DESK_URL`. Links are always made from settings, **never from the address of the request** |
| Meta's sign-in returns to `SITE_URL/api/meta/back` | The seller's cookie is on the other host | Returns to `seller.thezeroapp.store/api/meta/back`. This address must be entered at Meta |
| News from Meta and Cashfree | Must not move | Stay at `thezeroapp.store/api/…` |
| Sign-in cookie | Could be shared by all hosts | Never shared. Name `__Host-session`, no `Domain` |
| Microphone, allowed only on the seller's screens | | Better than before: a whole host |
| Web app on the phone ([design 5](../../../4-design/5-phone-web-app.md)) | One app for each host | Two apps: the buyer's and the seller's. Each asks for its own notices |
| Live lines ([43](43-scaling-and-fewer-calls.md)) | None. Each page asks its own host | The browser allows about 100 lines at once with HTTP/2, which Caddy speaks |
| Security header HSTS | On a seller's domain it could lock out **their other** websites | Own domains: no `includeSubDomains`, no `preload` |
| Bag, kept on the phone | It is kept for each address | Bag on the own domain, then the server makes the order, then the order page opens on ours |
| Hearts and "my orders" | Need a sign-in | Not shown on own domains. A link leads to ours |
| Links in messages and replies | Two addresses for one shop | Shop links use the own domain when it is **on**. Order links are always ours |
| Google finds the same shop twice | The shop would compete with itself | The page names one address as the real one (`canonical`): the own domain when it is on. The link on ours keeps working |
| Shop closed or blocked by us | Must be closed on both | Same page, same check |
| Load balancer for two servers ([46, section 9](46-four-layers.md#9-load-balancing)) | **The planned one cannot get certificates for unknown domains** | See [section 8](#8-problems-i-see) |

## 7. How a seller links everything alone

One page, **Settings, Where buyers find you**. Each line has one button and says what it does. Nothing is a must: a shop works with only its link.

| | What they need | Taps | If it ends |
|---|---|---|---|
| **Your link** | Nothing | Copy, or a QR picture to print | Never |
| **Instagram** | A business or creator account | Connect, sign in at Meta, choose the account, allow | We tell them. One tap: connect again |
| **Facebook** | A Page they manage | The same | The same |
| **WhatsApp** | The WhatsApp **Business** app. Say before: broadcast lists stop, and they pay Meta for replies over the free amount | Connect, sign in, type the number, confirm in the app | The same |
| **Own domain** | A domain, and its sign-in | Type it, copy one record, wait | We tell them after 3 bad checks. The link on ours keeps working |

After connecting: a real test. "Write 'hello' to your shop from another phone." The line turns green only when that message has arrived.

**Help for the domain record:** pictures for GoDaddy, Hostinger, BigRock, Namecheap and Cloudflare, and one button, "Send this to the person who made my website". It copies a ready text with the record. Many sellers did not buy their domain alone.

Maps: [1.5 accounts](../../../3-maps/1-opening.md#15-connect-instagram-or-whatsapp), [1.6 own domain](../../../3-maps/1-opening.md#16-use-an-own-domain).

## 8. Problems I see

| # | Problem | How bad | Answer |
|---|---|---|---|
| 1 | A shop takes a name that is one of our pages | Page hidden for everybody | List in the database, and a test |
| 2 | Somebody types a domain that is not theirs | Cheating | The code proves it. Waiting domains block nobody |
| 3 | Seller leaves, but the record still points to us | Another shop could take it | It cannot: the code is new for each shop. We also ask them to delete the record |
| 4 | Somebody points 10,000 names to us | We run out of certificates | `domain_allowed` says no before anything is asked |
| 5 | The domain is not paid and is sold to somebody else | The new owner's visitors see the cake shop | Checked every day. Off after 30 days |
| 6 | Two servers | Each needs the same certificates, and AWS's usual load balancer wants them uploaded one by one | Keep one front door for as long as one is enough. Then AWS's simpler balancer (NLB), which passes everything on to two Caddys with shared storage. **Decide before step 14** |
| 7 | The front door's folder is lost with the server | All domains ask again at once. 300 in 3 hours | The folder `/var/lib/caddy` is copied every night |
| 8 | Our fixed address changes | Whole domains stop | The address belongs to the account, not to the server. Never give it back |
| 9 | A page shown on two addresses | A fault in one is a fault in both | One code, one test that opens every buyer page on both |
| 10 | `.store` domains are often used for cheating | Some people or filters may not trust the link | Look at it with real buyers. Keep a `.in` name in mind |

## 9. What I tested

On 1 January, in a private test database made from the real design: both tables, both functions and the name rule, with ten cases. A name that is ours, an old name wanted by another shop, a shop taking its own old name back, an underscore, a waiting domain, two shops with one domain, `www.` of a whole domain, an unknown host, our own domain typed in, and capital letters. All gave the right answer.

**Not tested:** the rules that separate shops (RLS) on the new table, a real domain, a real certificate, Cashfree, and Meta's return address.

## 10. Ready when

- [ ] `thezeroapp.store/crumbstudio` and `seller.thezeroapp.store/crumbstudio` open the same shop, each its own side.
- [ ] A cookie from one host is not sent to another. A test reads the headers.
- [ ] Every first word of our pages is a kept name. A test compares them.
- [ ] An old shop name leads to the new one.
- [ ] An unknown host gets 404, and no certificate is asked for.
- [ ] `shop.` of a real domain works within 10 minutes after the record is right, and the website on that domain still works.
- [ ] Every line in "What the seller reads" was seen once.
- [ ] A shop on an own domain can be bought from, and the payment page is on `thezeroapp.store`.
- [ ] With the record deleted, the seller is told, and the link on ours works.
- [ ] No page on an own domain sets a cookie or speaks for the whole domain.
