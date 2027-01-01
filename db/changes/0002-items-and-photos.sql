-- Photos, what a shop sells, and the shop's own answers.

create table media (
  id uuid primary key,
  store_id uuid not null references stores(id),
  purpose text not null check (purpose in ('item', 'logo', 'order', 'chat')),
  content_type text not null check (content_type in ('image/jpeg', 'image/png')),
  bytes int not null,
  is_private boolean not null,
  delete_after timestamptz,                                   -- empty: in use
  created_at timestamptz not null default now(),
  unique (store_id, id)
);
create index media_old_idx on media (delete_after) where delete_after is not null;
create index media_store_idx on media (store_id);
alter table stores add foreign key (id, logo) references media (store_id, id), add foreign key (id, cover) references media (store_id, id);

create function public_photo(p_id uuid) returns table (store_id uuid, content_type text) language sql stable security definer set search_path = public, pg_temp as $$
  select m.store_id, m.content_type from media m join stores s on s.id = m.store_id where m.id = p_id and not m.is_private and m.delete_after is null and s.status <> 'suspended'
$$;

create table offerings (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  title text not null check (length(btrim(title)) between 1 and 80),
  about text not null default '' check (length(about) <= 1000),
  is_live boolean not null default false,
  from_paise bigint check (from_paise >= 100),                -- "from ₹…": the shop names the price
  food_mark text check (food_mark in ('veg', 'egg', 'nonveg')),
  allergens text[],                                           -- empty: the seller has not told us
  details jsonb not null default '{}',                        -- {"weight": "1 kg"}
  choices jsonb not null default '[]',                        -- [{"key","name","must","picks":[{"name","extraPaise"}]}]
  notice_hours int check (notice_hours between 0 and 2160),   -- empty: as the shop
  advance_percent int check (advance_percent between 25 and 100),
  courier_paise bigint check (courier_paise >= 0),            -- empty: cannot be sent
  takes_words boolean not null default false,                  -- the buyer is asked for the words on it
  design_first boolean not null default false,
  steps text[] not null default '{}' check (cardinality(steps) <= 6),
  fresh_days smallint not null default 2 check (fresh_days between 0 and 60),      -- made at most so many days before
  photos uuid[] not null default '{}' check (cardinality(photos) <= 8),
  sort_order int not null default 0,
  gone_at timestamptz,                                        -- deleted by the seller. Old orders keep their words and price
  created_at timestamptz not null default now(),
  unique (store_id, id)
);
create index offerings_store_idx on offerings (store_id, sort_order, created_at) where gone_at is null;

create table offering_variants (                              -- a size
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  offering_id uuid not null,
  label text not null check (length(btrim(label)) between 1 and 40),
  price_paise bigint not null check (price_paise between 100 and 500000000),
  points smallint not null default 1 check (points between 0 and 100),             -- how much of a day it takes
  stock int check (stock >= 0),                               -- a number: ready boxes. Empty: made for each order
  sort_order smallint not null default 0,
  gone_at timestamptz,
  foreign key (store_id, offering_id) references offerings (store_id, id),
  unique (store_id, id)
);
create index offering_variants_item_idx on offering_variants (offering_id) where gone_at is null;

create table store_answers (                                  -- written or approved by the seller. Never by a machine alone
  store_id uuid not null references stores(id),
  topic text not null check (topic ~ '^[a-z_]{2,40}$'),
  question text not null check (length(question) between 1 and 200),
  answer text check (length(answer) between 1 and 1000),      -- empty: goes to the seller each time
  primary key (store_id, topic)
);
