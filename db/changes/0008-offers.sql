-- Offers for an event. One for an order, and the order remembers what was saved, so later changes never touch it.

create table offers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  name text not null check (length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('percent', 'rupees', 'courier')),
  value int not null,                                         -- percent, or paise off. Nothing for free courier
  code text check (code ~ '^[A-Z0-9]{4,12}$'),                -- empty: everybody gets it
  starts_at timestamptz not null, ends_at timestamptz not null,
  least_paise bigint not null default 0 check (least_paise between 0 and 500000000),
  items uuid[] not null default '{}' check (cardinality(items) <= 50),       -- empty: all of them
  most_times int check (most_times between 1 and 100000),
  once boolean not null default false,                        -- once for each phone number
  stopped_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_id, id),
  check (ends_at > starts_at and ends_at <= starts_at + interval '90 days'),
  check (case kind when 'percent' then value between 1 and 90 when 'rupees' then value between 100 and 10000000 and value % 100 = 0 else value = 0 end)
);
create index offers_shop_idx on offers (store_id, ends_at desc);
select put_behind_wall('offers');
grant select, insert, update on offers to app_user;

-- An order that is cancelled or over gives its use back by itself, because only the others are counted.
alter table orders add column offer_id uuid, add column offer_name text, add column saved_paise bigint not null default 0 check (saved_paise >= 0),
  add foreign key (store_id, offer_id) references offers (store_id, id), add check ((offer_id is null) = (saved_paise = 0));
create index orders_offer_idx on orders (offer_id) where offer_id is not null;

-- Were there too many wrong tries already? Counts nothing itself.
create function at_limit(p_key text, p_most int) returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select from limits where key = encode(sha256(convert_to(p_key, 'UTF8')), 'hex') and ends_at > now() and used >= p_most)
$$;
grant execute on function at_limit(text, int) to app_user;
