-- People, sign-in, shops and who works in them.
-- Every table with store_id is put behind the wall in 0006. Later files must call put_behind_wall() themselves.

create function current_shop() returns uuid language sql stable as $$ select nullif(current_setting('app.store_id', true), '')::uuid $$;

create table users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  name text check (length(btrim(name)) between 1 and 80),
  alerts_off_at timestamptz,                                  -- wrote STOP to our number
  created_at timestamptz not null default now()
);

create table sign_in_codes (                                  -- a code works only on the page that asked for it
  id uuid primary key default gen_random_uuid(),               -- what that page keeps
  phone text not null,
  purpose text not null check (purpose in ('sign_in', 'updates')),
  print text not null,                                        -- never the code itself
  tries smallint not null default 0,
  ends_at timestamptz not null
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  side text not null check (side in ('buyer', 'seller', 'desk')),
  app_code_ok boolean not null default false,                 -- the desk asks for a second code
  created_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create index sessions_user_idx on sessions (user_id);

create table desk_people (
  user_id uuid primary key references users(id),
  level text not null check (level in ('look', 'act')),
  app_secret text not null,                                   -- locked with KEY_LOCKS
  last_step bigint not null default 0,                        -- the same code never works twice
  created_at timestamptz not null default now()
);

create unlogged table limits (key text primary key, used int not null, ends_at timestamptz not null);
-- Counts one try. Gives back how many minutes to wait, or nothing when it is fine.
create function take_limit(p_key text, p_most int, p_minutes int) returns int language sql security definer set search_path = public, pg_temp as $$
  insert into limits as l values (encode(sha256(convert_to(p_key, 'UTF8')), 'hex'), 1, now() + make_interval(mins => p_minutes))
  on conflict (key) do update set
    used = case when l.ends_at <= now() then 1 else l.used + 1 end,
    ends_at = case when l.ends_at <= now() then excluded.ends_at else l.ends_at end
  returning case when used > p_most then greatest(1, ceil(extract(epoch from ends_at - now()) / 60))::int end
$$;

create table stores (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique check (length(handle) between 3 and 30 and handle ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  kind text not null,                                         -- src/rules/kinds.ts
  status text not null default 'draft' check (status in ('draft', 'live', 'paused', 'suspended')),
  about text check (length(about) <= 500),
  city text, area text, instagram text, whatsapp text,
  fssai text check (fssai ~ '^[0-9]{14}$'), fssai_ends_on date, fssai_checked_at timestamptz,
  logo uuid, cover uuid,
  opens time not null default '10:00', closes time not null default '19:00',
  closed_weekdays smallint[] not null default '{}' check (closed_weekdays <@ '{0,1,2,3,4,5,6}'),
  day_holds int not null check (day_holds between 0 and 1000),
  notice_hours int not null check (notice_hours between 0 and 2160),
  advance_percent int not null check (advance_percent between 25 and 100),
  cancel_hours int not null default 0 check (cancel_hours between 0 and 720),      -- 0: free until the work starts
  ready_replies boolean not null default true,                -- the AI prepares replies here. The owner can switch it off
  created_at timestamptz not null default now(),
  approved_at timestamptz, approved_by uuid references users(id),
  check (closes > opens)
);

create table store_members (
  store_id uuid not null references stores(id),
  user_id uuid not null references users(id),
  role text not null check (role in ('owner', 'helper')),
  called text check (length(btrim(called)) between 1 and 60),  -- the name the owner gave a helper
  quiet boolean not null default true, quiet_from time not null default '21:00', quiet_until time not null default '08:00',
  primary key (store_id, user_id),
  check (quiet_from <> quiet_until)
);
create index store_members_user_idx on store_members (user_id);
-- The name of somebody in this shop. What a helper is called elsewhere is not shown.
create function person_name(p_user uuid) returns text language sql stable as $$
  select coalesce((select called from store_members where store_id = current_shop() and user_id = p_user), (select name from users where id = p_user))
$$;
-- Somebody who works here or in a shop. Strangers can then not use up the codes of the people at work.
create function is_staff(p_phone text) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from users u where u.phone = p_phone and (exists (select from store_members where user_id = u.id) or exists (select from desk_people where user_id = u.id)))
$$;

-- The quiet hours of one person, in India's time. They may go over midnight.
create function is_quiet(p_on boolean, p_from time, p_until time, p_at timestamptz) returns boolean language sql immutable as $$
  select p_on and case when p_from < p_until then t >= p_from and t < p_until else t >= p_from or t < p_until end
  from (select (p_at at time zone 'Asia/Kolkata')::time as t) x
$$;

-- Names that no shop can take: ours, and the old names of shops. An old name keeps sending buyers on.
create table kept_names (
  name text primary key,
  store_id uuid references stores(id),                        -- empty: kept by us
  since timestamptz not null default now()
);
insert into kept_names (name) select unnest(string_to_array(
  'api,app,item,bag,ask,orders,saved,account,shops,watch,terms,privacy,delete-data,health,internal,login,new,help,www,seller,desk,own,mail,admin,support,pay,payment,payments,refund,thezeroapp,zeroapp,news,assets,files,static,about,contact,blog,home,search,shop,store,official,security', ','));

create function keep_shop_name() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE' and old.handle = new.handle then return new; end if;
  if exists (select from kept_names where name = new.handle and store_id is distinct from new.id) then raise exception 'NAME_TAKEN'; end if;
  if tg_op = 'UPDATE' then
    if (select count(*) from kept_names where store_id = old.id and since > now() - interval '1 year') >= 2 then raise exception 'NAME_CHANGED_TWICE'; end if;
    insert into kept_names (name, store_id) values (old.handle, old.id) on conflict (name) do update set since = now();
  end if;
  return new;
end $$;
create trigger stores_keep_name before insert or update of handle on stores for each row execute function keep_shop_name();

-- Asked before we know the shop, so these three look over the wall. Each gives back only what is needed.
create function find_shop(p_handle text) returns table (id uuid, handle text, status text) language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, s.handle, s.status from stores s where s.handle = lower(p_handle)
  union all
  select s.id, s.handle, s.status from kept_names k join stores s on s.id = k.store_id
    where k.name = lower(p_handle) and not exists (select from stores where handle = lower(p_handle))
$$;
create function my_shops(p_user uuid) returns table (id uuid, handle text, name text, kind text, status text, role text) language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, s.handle, s.name, s.kind, s.status, m.role from store_members m join stores s on s.id = m.store_id where m.user_id = p_user order by s.created_at
$$;

-- A new shop and its owner, together.
create function open_shop(p_user uuid, p_handle text, p_name text, p_kind text, p_day_holds int, p_notice int, p_advance int, p_opens time, p_closes time)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare made uuid;
begin
  perform pg_advisory_xact_lock(hashtext('open_shop:' || p_user));
  if (select count(*) from store_members where user_id = p_user and role = 'owner') >= 5 then raise exception 'TOO_MANY_SHOPS'; end if;
  insert into stores (handle, name, kind, day_holds, notice_hours, advance_percent, opens, closes, whatsapp)
    values (p_handle, p_name, p_kind, p_day_holds, p_notice, p_advance, p_opens, p_closes, (select phone from users where id = p_user)) returning id into made;
  insert into store_members (store_id, user_id, role) values (made, p_user, 'owner');
  return made;
exception when unique_violation then raise exception 'NAME_TAKEN';
end $$;

-- The exact address. The app's login cannot read this table at all, only ask the functions beside it.
create table pickup_places (
  store_id uuid primary key references stores(id),
  address text not null check (length(address) between 5 and 300),
  map_url text check (map_url ~ '^https://'),
  gate_note text check (length(gate_note) <= 200)
);
create function save_address(p_address text, p_map text, p_note text) returns void language sql security definer set search_path = public, pg_temp as $$
  insert into pickup_places values (current_shop(), p_address, p_map, p_note)
  on conflict (store_id) do update set address = excluded.address, map_url = excluded.map_url, gate_note = excluded.gate_note
$$;
create function has_address() returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from pickup_places where store_id = current_shop())
$$;
create function address_for_owner(p_user uuid) returns table (address text, map_url text, gate_note text) language sql stable security definer set search_path = public, pg_temp as $$
  select p.address, p.map_url, p.gate_note from pickup_places p
  where p.store_id = current_shop() and exists (select from store_members m where m.store_id = p.store_id and m.user_id = p_user)
$$;

create table money_ways (                                     -- how this shop gets its money
  store_id uuid primary key references stores(id),
  way text not null check (way in ('upi', 'bank')),           -- upi: straight to the seller, who checks by hand
  upi text check (upi ~ '^[A-Za-z0-9_.-]{2,60}@[A-Za-z]{2,20}$'),
  is_on boolean not null default true,
  check (way <> 'upi' or upi is not null)
);

create table shop_checks (                                    -- "please open my shop"
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  asked_by uuid not null references users(id),
  status text not null default 'waiting' check (status in ('waiting', 'yes', 'no')),
  reason text, decided_by uuid references users(id), decided_at timestamptz,
  asked_at timestamptz not null default now()
);
create unique index one_open_shop_check on shop_checks (store_id) where status = 'waiting';

create table audit_log (                                      -- who did what. Nobody can change or delete a line
  id bigint generated always as identity primary key,
  store_id uuid, who uuid, action text not null, reason text, data jsonb not null default '{}',
  at timestamptz not null default now()
);
create table problems (                                       -- for the desk. Never a name, a phone or a message
  id bigint generated always as identity primary key,
  source text not null, event text not null, detail jsonb not null default '{}',
  at timestamptz not null default now(), seen_at timestamptz
);
create table switches (name text primary key, is_on boolean not null, at timestamptz not null default now(), by uuid);      -- for all shops, from our desk
insert into switches values ('ready_replies', true);
create table beats (part text primary key, at timestamptz not null);       -- each program says now and then that it is alive
create index problems_open_idx on problems (at) where seen_at is null;

create function stays_as_it_is() returns trigger language plpgsql as $$ begin raise exception 'a line of % never changes', tg_table_name; end $$;
create trigger audit_log_stays before update or delete on audit_log for each row execute function stays_as_it_is();

-- Only yes or no, so nobody learns whose name it is.
create function name_taken(p_name text) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from stores where handle = p_name) or exists (select from kept_names where name = p_name)
$$;
