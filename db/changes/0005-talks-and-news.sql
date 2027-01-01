-- Private links, talks, notices and messages to phones.

create table links (                                          -- a private address. Only its fingerprint is kept
  token_hash text primary key,
  store_id uuid not null references stores(id),
  kind text not null check (kind in ('order', 'quote', 'chat')), about_id uuid not null,
  ends_at timestamptz not null default now() + interval '1 year',
  created_at timestamptz not null default now()
);
create index links_about_idx on links (about_id);
create function open_link(p_hash text) returns table (store_id uuid, kind text, about_id uuid, is_over boolean) language sql stable security definer set search_path = public, pg_temp as $$
  select l.store_id, l.kind, l.about_id, l.ends_at < now() from links l where l.token_hash = p_hash
$$;

create function address_for_buyer(p_hash text) returns table (address text, map_url text, gate_note text) language sql stable security definer set search_path = public, pg_temp as $$
  select p.address, p.map_url, p.gate_note from links l join orders o on o.id = l.about_id join pickup_places p on p.store_id = o.store_id
  where l.token_hash = p_hash and l.kind = 'order' and l.ends_at > now() and o.handover in ('pickup', 'buyer_cab') and o.state in ('confirmed', 'in_progress', 'ready')
$$;
-- The orders of one proven number, in all shops. Only the sign-in code opens this.
create function orders_of(p_user uuid) returns table (store_id uuid, order_id uuid, ref text, state text, due_at timestamptz, shop text, handle text, title text)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.store_id, o.id, o.ref, o.state, o.due_at, s.name, s.handle, (select string_agg(i.title, ', ' order by i.title) from order_items i where i.order_id = o.id)
  from users u join customers c on c.phone = u.phone join orders o on o.customer_id = c.id join stores s on s.id = o.store_id
  where u.id = p_user and o.state <> 'expired' order by o.created_at desc limit 100
$$;
-- For a lost link: whose order is this? Only with the right number, and only if that number was proven.
create function order_by_ref(p_ref text, p_phone text) returns table (store_id uuid, order_id uuid) language sql stable security definer set search_path = public, pg_temp as $$
  select o.store_id, o.id from orders o join customers c on c.id = o.customer_id where o.ref = p_ref and c.phone = p_phone and c.proven_at is not null
$$;

-- Three kinds, so nobody reads what was meant for somebody else. `proven`: the one talk of a buyer who signed in with this number.
-- `from_order`: opened by the link of that order. Neither: somebody typed a name and a number, so it opens only with its own link.
create table chats (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, customer_id uuid not null,
  proven boolean not null default false, from_order uuid unique,
  start_key uuid unique,                                      -- a second tap finds the same talk
  last_seq int not null default 0, buyer_seen int not null default 0, shop_seen int not null default 0,
  waiting_since timestamptz,                                  -- the buyer wrote last
  last_at timestamptz not null default now(),
  foreign key (store_id, customer_id) references customers (store_id, id),
  foreign key (store_id, from_order) references orders (store_id, id),
  unique (store_id, id), check (not proven or from_order is null)
);
create unique index one_proven_chat on chats (customer_id) where proven;
create index chats_customer_idx on chats (customer_id);
create index chats_waiting_idx on chats (store_id, waiting_since) where waiting_since is not null;
create index chats_last_idx on chats (store_id, last_at desc);

create table messages (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, chat_id uuid not null, seq int not null,
  who text not null check (who in ('buyer', 'shop')), person uuid references users(id),
  body text check (length(body) between 1 and 2000), photo uuid,
  auto text check (auto in ('flow', 'answer', 'reminder', 'story', 'welcome', 'away', 'app')),   -- went out by itself, with words the owner approved. app: a greeting of Meta's app or another program
  screen_key uuid not null, at timestamptz not null default now(),
  foreign key (store_id, chat_id) references chats (store_id, id),
  foreign key (store_id, photo) references media (store_id, id),
  unique (chat_id, seq), unique (chat_id, screen_key), check (body is not null or photo is not null)
);

-- Adds one message. A second tap with the same key adds nothing. What goes out by itself never counts as "a person has answered".
create function post_message(p_chat uuid, p_who text, p_person uuid, p_key uuid, p_body text, p_photo uuid, p_auto text default null) returns messages language plpgsql as $$
declare c record; m messages;
begin
  select * into c from chats where id = p_chat for update;
  if not found then raise exception 'NOT_FOUND'; end if;              -- deleted a moment ago
  select * into m from messages where chat_id = p_chat and screen_key = p_key;
  if found then return m; end if;
  insert into messages (store_id, chat_id, seq, who, person, body, photo, screen_key, auto) values (c.store_id, c.id, c.last_seq + 1, p_who, p_person, p_body, p_photo, p_key, p_auto) returning * into m;
  update chats set last_seq = m.seq, last_at = m.at,
    waiting_since = case when p_who = 'buyer' then coalesce(waiting_since, m.at) when p_auto is not null then waiting_since end,
    buyer_seen = case when p_who = 'buyer' then m.seq else buyer_seen end, shop_seen = case when p_who = 'shop' and (p_auto is null or shop_seen = m.seq - 1) then m.seq else shop_seen end where id = c.id;
  return m;
end $$;

create table notices (                                        -- the words are made when somebody looks, from today's data
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  for_role text not null check (for_role in ('shop', 'owner', 'buyer')),           -- shop: owner and helpers
  event text not null, about_id uuid not null, order_id uuid, chat_id uuid, quote_id uuid,
  made_at timestamptz not null default now(), done_at timestamptz, done_by uuid,
  unique (event, about_id, for_role)
);
create index notices_open_idx on notices (store_id, made_at desc) where done_at is null;

-- One piece of news, written in the same step as the thing itself. The open pages only hear "there is news", never what.
create function tell(p_for text, p_event text, p_about uuid, p_order uuid, p_chat uuid, p_quote uuid, p_alert boolean) returns void language plpgsql as $$
declare shop uuid := current_shop(); made uuid;
begin
  insert into notices (store_id, for_role, event, about_id, order_id, chat_id, quote_id) values (shop, p_for, p_event, p_about, p_order, p_chat, p_quote)
    on conflict (event, about_id, for_role) do nothing returning id into made;
  if made is null then return; end if;
  if p_alert then insert into jobs (store_id, kind, about, once) values (shop, 'alert', jsonb_build_object('notice', made), 'alert:' || made); end if;
  perform say_news(case p_for when 'buyer' then coalesce(p_order, p_chat, p_quote) end);
end $$;
-- For pages that are open now. Empty: this shop's people. Otherwise the one order, talk or price a buyer is looking at.
create function say_news(p_about uuid) returns void language sql as $$ select pg_notify('news', current_shop() || ':' || coalesce(p_about::text, 'shop')) $$;

create table alerts (                                         -- what went to a phone. Never the words of a talk
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id), notice_id uuid not null unique references notices(id) on delete cascade,
  event text not null, status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  provider_id text, at timestamptz not null default now()
);
create index alerts_month_idx on alerts (at) where status = 'sent';

-- Somebody typed the code sent to this number, so it is theirs, in every shop that knows it.
create function prove_phone(p_phone text) returns void language sql security definer set search_path = public, pg_temp as $$
  update customers set proven_at = now() where phone = p_phone and proven_at is null
$$;
-- They wrote STOP to our number. That ends our messages in every shop.
create function stop_phone(p_phone text) returns void language sql security definer set search_path = public, pg_temp as $$
  update users set alerts_off_at = now() where phone = p_phone;
  update customers set stopped_at = now() where phone = p_phone;
$$;
