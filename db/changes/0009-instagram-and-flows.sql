-- Instagram, and replies that go out by themselves.
-- Only words that the owner of the shop has read and approved ever go out alone (decisions 0008 and 0012).

create table channel_accounts (                               -- a shop's own account at Instagram
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  channel text not null default 'instagram' check (channel = 'instagram'),
  external_id text not null, name text not null,
  key_locked text, key_ends_at timestamptz,                   -- locked with KEY_LOCKS
  state text not null default 'on' check (state in ('on', 'ended', 'off')),      -- ended: Instagram does not take the key any more
  read_at timestamptz not null default '-infinity',           -- whose news was read last, so a busy shop never holds up a small one
  posts_at timestamptz not null default '-infinity',
  created_at timestamptz not null default now(),
  unique (store_id, id), check (state <> 'on' or key_locked is not null)
);
create unique index one_shop_for_an_account on channel_accounts (external_id) where state <> 'off';
create unique index one_account_for_a_shop on channel_accounts (store_id) where state <> 'off';

-- On Instagram nobody has a phone number. They are known by their number there, and only in this shop.
alter table customers alter column phone drop not null, add column instagram_id text, add unique (store_id, instagram_id), add check (num_nonnulls(phone, instagram_id) = 1);
alter table chats add column account_id uuid, add foreign key (store_id, account_id) references channel_accounts (store_id, id);
create unique index one_chat_on_instagram on chats (customer_id) where account_id is not null;

create table posts (                                          -- what stands on the shop's Instagram page. No pictures
  store_id uuid not null, account_id uuid not null, external_id text not null,
  words text not null, made_at timestamptz not null,
  primary key (account_id, external_id), foreign key (store_id, account_id) references channel_accounts (store_id, id)
);
create table comments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, account_id uuid not null, external_id text not null, post_id text not null,
  from_id text not null, from_name text not null, body text not null check (length(body) between 1 and 2200),
  state text not null default 'yours' check (state in ('yours', 'flow', 'answered', 'done')),       -- yours: a person has to look
  at timestamptz not null default now(),
  foreign key (store_id, account_id) references channel_accounts (store_id, id),
  unique (account_id, external_id), unique (store_id, id)
);
create index comments_yours_idx on comments (store_id, at desc) where state = 'yours';

-- ── flows: one post, one flow ──
create table flows (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  draft jsonb not null check (length(draft::text) <= 20000), draft_no int not null default 1,        -- what goes out is never read from here
  is_on boolean not null default false, live_version int, ends_on date,
  stopped_why text check (stopped_why in ('item', 'stops', 'over')),                                  -- it stopped itself
  gone_at timestamptz, created_at timestamptz not null default now(),
  unique (store_id, id), check (not is_on or (live_version is not null and gone_at is null))
);
create table flow_versions (                                  -- what the owner read and approved. Never changed
  store_id uuid not null, flow_id uuid not null, version int not null,
  flow jsonb not null, approved_by uuid not null references users(id), approved_at timestamptz not null default now(),
  primary key (flow_id, version), foreign key (store_id, flow_id) references flows (store_id, id)
);
create trigger flow_versions_stay before update or delete on flow_versions for each row execute function stays_as_it_is();
alter table flows add foreign key (id, live_version) references flow_versions (flow_id, version);
create table flow_posts (                                     -- lines stand here only while a flow is on
  store_id uuid not null, account_id uuid not null,
  post_id text not null,                                      -- Instagram's number, 'next' or 'all'
  flow_id uuid not null, since timestamptz not null default now(),
  primary key (account_id, post_id),                          -- one post, one flow
  foreign key (store_id, account_id) references channel_accounts (store_id, id), foreign key (store_id, flow_id) references flows (store_id, id)
);
create table flow_runs (                                      -- one person, one post, one message. Also for ten comments
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, flow_id uuid not null, person_id text not null, post_id text not null,
  comment_id uuid, chat_id uuid,                              -- the chat is there once the message has arrived
  created_at timestamptz not null default now(),
  foreign key (store_id, flow_id) references flows (store_id, id), foreign key (store_id, chat_id) references chats (store_id, id),
  foreign key (store_id, comment_id) references comments (store_id, id) on delete set null (comment_id),
  unique (flow_id, person_id, post_id), unique (store_id, id)
);
create index flow_runs_chat_idx on flow_runs (chat_id, created_at desc);
alter table orders add column run_id uuid, add foreign key (store_id, run_id) references flow_runs (store_id, id) on delete set null (run_id);
create index orders_run_idx on orders (run_id) where run_id is not null;

-- Which flow answers under this post: its own, then one that waits for the next post, then the one for all posts.
create function flow_for(p_account uuid, p_post text, p_made timestamptz) returns uuid language plpgsql as $$
declare found_id uuid;
begin
  select flow_id into found_id from flow_posts where account_id = p_account and post_id = p_post;
  if found_id is not null then return found_id; end if;
  begin
    update flow_posts set post_id = p_post where account_id = p_account and post_id = 'next' and since < p_made returning flow_id into found_id;
  exception when unique_violation then null; end;             -- somebody else was faster
  if found_id is not null then       -- from now on it belongs to this post
    update flows set draft = draft || jsonb_build_object('posts', 'chosen', 'post', p_post), draft_no = draft_no + 1 where id = found_id;
    return found_id;
  end if;
  return coalesce((select flow_id from flow_posts where account_id = p_account and post_id = p_post), (select flow_id from flow_posts where account_id = p_account and post_id = 'all'));
end $$;

-- Three fixed texts without a map: for a story, for the first message ever, and for "I answer soon".
create table auto_replies (
  store_id uuid not null references stores(id), recipe text not null check (recipe in ('story', 'welcome', 'away')),
  body text not null check (length(btrim(body)) between 1 and 900), is_on boolean not null,
  approved_by uuid not null references users(id), approved_at timestamptz not null default now(),
  primary key (store_id, recipe)
);

-- ── the sending line. Each account has three lanes, and each lane its own pace ──
create table lanes (
  store_id uuid not null, account_id uuid not null, lane text not null check (lane in ('comment', 'public', 'talk')),
  free_at timestamptz not null default '-infinity', slowed int not null default 0,                    -- how often Instagram said "too many" in a row
  primary key (account_id, lane), foreign key (store_id, account_id) references channel_accounts (store_id, id)
);
create table outbox (
  id bigint generated always as identity primary key,
  store_id uuid not null, account_id uuid not null, lane text not null,
  run_id uuid, comment_id uuid, chat_id uuid, message_id uuid,                                       -- message: the one a person wrote here
  auto text, body text,                                       -- by itself: the approved words with their blanks, filled in when it is sent
  person uuid references users(id),                           -- who tapped Send
  once text not null unique,
  state text not null default 'waiting' check (state in ('waiting', 'sending', 'sent', 'refused', 'unknown', 'dropped')),
  why text, tries int not null default 0, via text,           -- Instagram's number of the message
  created_at timestamptz not null default now(), taken_at timestamptz, done_at timestamptz,
  not_before timestamptz,                                     -- too many to this one person: their talk waits, all others go on
  foreign key (account_id, lane) references lanes (account_id, lane), foreign key (store_id, run_id) references flow_runs (store_id, id) on delete cascade,
  foreign key (store_id, comment_id) references comments (store_id, id) on delete cascade, foreign key (store_id, chat_id) references chats (store_id, id),
  check ((auto is null) = (person is not null)), check (num_nonnulls(comment_id, chat_id) >= 1)
);
create index outbox_waiting_idx on outbox (account_id, lane, id) where state = 'waiting';
create index outbox_sending_idx on outbox (taken_at) where state = 'sending';
create index outbox_message_idx on outbox (message_id) where message_id is not null;
create index outbox_run_idx on outbox (run_id) where run_id is not null;
create index outbox_via_idx on outbox (via) where via is not null;

-- The next message to send, over all shops: the lane that has waited longest, and in it a person's words before the robot's.
-- In a talk one message goes after the other. Instagram allows 750 first messages an hour, and one in five seconds is 720.
create function may_go(o outbox) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select o.state = 'waiting' and not exists (select from outbox h where h.state = 'waiting' and h.not_before > now() and h.account_id = o.account_id and h.lane = o.lane and (h.id = o.id or h.chat_id = o.chat_id))
$$;
create function take_send() returns table (id bigint, store_id uuid) language plpgsql security definer set search_path = public, pg_temp as $$
declare l record;
begin
  -- It was on its way when the worker stopped. It may have arrived, so it never goes twice.
  update outbox o set state = 'unknown', why = 'NO_ANSWER', done_at = now() where o.state = 'sending' and o.taken_at < now() - interval '5 minutes';
  select x.account_id, x.lane into l from lanes x join channel_accounts a on a.id = x.account_id and a.state = 'on'
    where x.free_at <= now() and exists (select from outbox o where o.account_id = x.account_id and o.lane = x.lane and o.state = 'waiting' and may_go(o)) order by x.free_at limit 1 for update of x skip locked;
  if not found then return; end if;
  update lanes x set free_at = clock_timestamp() + case l.lane when 'talk' then interval '30 seconds' else interval '5 seconds' end where x.account_id = l.account_id and x.lane = l.lane;
  return query update outbox o set state = 'sending', taken_at = clock_timestamp(), tries = o.tries + 1
    where o.id = (select w.id from outbox w where w.account_id = l.account_id and w.lane = l.lane and w.state = 'waiting' and may_go(w) order by w.auto is not null, w.id limit 1) returning o.id, o.store_id;
end $$;

-- ── what Instagram tells us. Saved first, read by the worker, one shop after the other ──
create table meta_news (
  id bigint generated always as identity primary key,
  store_id uuid not null, account_id uuid not null, print text not null unique,                       -- the same news twice is one line
  entry jsonb,                                                -- empty once it is read: the words stand in the talk or nowhere
  at timestamptz not null default now(), run_at timestamptz not null default now(), tries int not null default 0, done_at timestamptz, outcome text,
  foreign key (store_id, account_id) references channel_accounts (store_id, id)
);
create index meta_news_waiting_idx on meta_news (account_id, id) where done_at is null;
create function keep_news(p_external text, p_print text, p_entry jsonb) returns boolean language sql security definer set search_path = public, pg_temp as $$
  with new as (insert into meta_news (store_id, account_id, print, entry) select store_id, id, p_print, p_entry from channel_accounts where external_id = p_external and state <> 'off'
    on conflict (print) do nothing returning 1) select exists (select from new)
$$;
create function take_news() returns table (id bigint, store_id uuid, account_id uuid, entry jsonb, tries int) language plpgsql security definer set search_path = public, pg_temp as $$
declare a uuid;
begin
  select c.id into a from channel_accounts c where exists (select from meta_news n where n.account_id = c.id and n.done_at is null and n.run_at <= now()) order by c.read_at limit 1 for update skip locked;
  if not found then return; end if;
  update channel_accounts c set read_at = clock_timestamp() where c.id = a;
  return query update meta_news n set tries = n.tries + 1, run_at = now() + make_interval(mins => n.tries * n.tries + 1)
    where n.id = (select w.id from meta_news w where w.account_id = a and w.done_at is null and w.run_at <= now() order by w.id limit 1) returning n.id, n.store_id, n.account_id, n.entry, n.tries;
end $$;
-- A key lasts 60 days. It is made new in time.
create function keys_to_renew() returns table (id uuid, store_id uuid) language sql stable security definer set search_path = public, pg_temp as $$
  select id, store_id from channel_accounts where state = 'on' and key_ends_at < now() + interval '20 days' order by key_ends_at limit 20
$$;

select put_behind_wall(t::regclass) from unnest(array['channel_accounts', 'posts', 'comments', 'flows', 'flow_versions', 'flow_posts', 'flow_runs', 'auto_replies', 'lanes', 'outbox', 'meta_news']) t;
grant select, insert, update on channel_accounts, posts, comments, flows, flow_posts, flow_runs, auto_replies, lanes, outbox, meta_news to app_user;
grant select, insert on flow_versions to app_user;
grant delete on flow_posts to app_user;
grant usage on all sequences in schema public to app_user;
grant execute on function flow_for(uuid, text, timestamptz), take_send(), keep_news(text, text, jsonb), take_news(), keys_to_renew() to app_user;
insert into switches values ('automatic_replies', true);
insert into kept_names (name) values ('instagram') on conflict do nothing;

-- Two more numbers for the alarms.
alter function system_now() rename to system_base;
create function system_now() returns table (what text, n bigint) language sql stable security definer set search_path = public, pg_temp as $$
  select * from system_base()
  union all select 'news_waiting', count(*) from meta_news where done_at is null and at < now() - interval '10 minutes'
  union all select 'talks_not_sent', count(*) from outbox o join channel_accounts a on a.id = o.account_id and a.state = 'on' where o.state = 'waiting' and o.lane = 'talk' and o.created_at < now() - interval '10 minutes'
$$;
grant execute on function system_now() to app_user;
do $$ begin if exists (select from pg_roles where rolname = 'watcher') then grant execute on function system_now() to watcher; end if; end $$;
