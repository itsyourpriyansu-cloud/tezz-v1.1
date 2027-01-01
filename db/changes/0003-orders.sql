-- Buyers, days, orders and the work plan.

create table customers (                                      -- a buyer, as one shop knows them
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  name text not null check (length(btrim(name)) between 1 and 60),
  proven_at timestamptz,                                      -- they typed a code sent to this number
  updates_at timestamptz,                                     -- they said yes to WhatsApp
  stopped_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_id, phone), unique (store_id, id)
);
create index customers_phone_idx on customers (phone);

create table quotes (                                         -- "what would this cost?"
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, customer_id uuid not null, offering_id uuid,
  screen_key uuid not null unique,
  status text not null default 'asked' check (status in ('asked', 'sent', 'accepted', 'refused', 'ended')),
  wish text not null check (length(wish) between 1 and 1000),
  answers jsonb not null default '{}', photos uuid[] not null default '{}' check (cardinality(photos) <= 4),
  wanted_on date not null,
  title text, total_paise bigint check (total_paise between 100 and 500000000), advance_paise bigint, points smallint check (points between 0 and 100),
  words text, sent_at timestamptz, ends_at timestamptz,
  asked_at timestamptz not null default now(),
  foreign key (store_id, customer_id) references customers (store_id, id),
  foreign key (store_id, offering_id) references offerings (store_id, id),
  unique (store_id, id),
  check (status in ('asked', 'refused', 'ended') or (title is not null and total_paise is not null and advance_paise between 100 and total_paise and points is not null and ends_at is not null))
);
create index quotes_open_idx on quotes (store_id, asked_at) where status in ('asked', 'sent');
create function freeze_quote() returns trigger language plpgsql as $$
begin
  if old.status <> 'asked' and (old.title, old.total_paise, old.advance_paise, old.points) is distinct from (new.title, new.total_paise, new.advance_paise, new.points) then raise exception 'QUOTE_FROZEN'; end if;
  return new;
end $$;
create trigger quotes_freeze before update on quotes for each row execute function freeze_quote();

create table store_days (                                     -- one day of one shop. No row: a usual day, nothing booked
  store_id uuid not null references stores(id),
  day date not null,
  holds int check (holds between 0 and 1000),                 -- empty: as usual
  closed boolean not null default false,
  used int not null default 0 check (used >= 0),
  primary key (store_id, day)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, customer_id uuid not null,
  ref text not null unique check (ref ~ '^[A-Z2-9]{7}$'),
  screen_key uuid not null unique,                            -- a second tap finds the same order
  quote_id uuid,
  state text not null default 'pending_payment' check (state in ('pending_payment', 'confirmed', 'in_progress', 'ready', 'handed_over', 'cancelled', 'expired')),
  state_at timestamptz not null default now(),
  handover text not null check (handover in ('pickup', 'buyer_cab', 'courier')),
  ship_to jsonb, tracking text,
  due_at timestamptz not null, due_to timestamptz not null,   -- the promised hour
  total_paise bigint not null check (total_paise between 100 and 500000000),
  advance_paise bigint not null check (advance_paise between 100 and total_paise),
  courier_paise bigint not null default 0,
  paid_paise bigint not null default 0 check (paid_paise >= 0), cash_paise bigint not null default 0 check (cash_paise >= 0),
  pay_until timestamptz not null,                             -- the day is kept so long
  cancel_hours int not null, free_until timestamptz not null, -- the rule of the day it was booked
  design_first boolean not null default false, design_ok_at timestamptz,
  notes text, cancel_reason text, cancelled_by text,
  checked_at timestamptz,                                     -- the buyer said "all right" before the day
  code_key smallint not null,
  created_at timestamptz not null default now(),
  foreign key (store_id, customer_id) references customers (store_id, id),
  foreign key (store_id, quote_id) references quotes (store_id, id),
  unique (store_id, id),
  check (due_to > due_at), check (paid_paise + cash_paise <= total_paise), check ((handover = 'courier') = (ship_to is not null))
);
create unique index one_order_for_a_price on orders (quote_id) where state not in ('expired', 'cancelled');
create index orders_due_idx on orders (store_id, due_at) where state in ('confirmed', 'in_progress', 'ready');
create index orders_state_idx on orders (store_id, state_at desc);
create index orders_customer_idx on orders (customer_id);
create index orders_unpaid_idx on orders (pay_until) where state = 'pending_payment';

create table order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, order_id uuid not null, variant_id uuid,
  title text not null, price_paise bigint not null, quantity smallint not null check (quantity between 1 and 100),
  answers jsonb not null default '{}',                        -- {"With or without egg": "Without egg"}
  points smallint not null default 0,
  from_stock boolean not null default false,                  -- taken from the ready boxes now
  foreign key (store_id, order_id) references orders (store_id, id),
  foreign key (store_id, variant_id) references offering_variants (store_id, id)
);
create index order_items_order_idx on order_items (order_id);

create table day_holds (                                      -- the place an order takes. Gone when it is over
  order_id uuid not null,
  store_id uuid not null, day date not null, points int not null check (points > 0),
  primary key (order_id, day),                                -- two lines while the buyer is asked for another day
  foreign key (store_id, order_id) references orders (store_id, id)
);

create table order_events (                                   -- the story of an order. Lines are only added
  id bigint generated always as identity primary key,
  store_id uuid not null, order_id uuid not null,
  kind text not null, who text not null check (who in ('buyer', 'shop', 'app')), person uuid,
  data jsonb not null default '{}', photo uuid,
  at timestamptz not null default now(),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index order_events_order_idx on order_events (order_id, id);
create trigger order_events_stay before update or delete on order_events for each row execute function stays_as_it_is();

create table order_changes (                                  -- what the buyer wants different
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, order_id uuid not null,
  field text not null check (field in ('words', 'hour', 'other')),
  was text, becomes text not null check (length(becomes) between 1 and 500), new_due_at timestamptz,
  status text not null check (status in ('asked', 'yes', 'no')),
  asked_at timestamptz not null default now(), answered_at timestamptz,
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index order_changes_order_idx on order_changes (order_id);
create unique index one_open_change on order_changes (order_id) where status = 'asked';

create table price_changes (                                  -- what the shop wants different
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, order_id uuid not null,
  new_total_paise bigint not null check (new_total_paise between 100 and 500000000), reason text not null,
  status text not null default 'asked' check (status in ('asked', 'yes', 'no', 'replaced')),
  asked_at timestamptz not null default now(), answered_at timestamptz,
  foreign key (store_id, order_id) references orders (store_id, id)
);
create unique index one_open_price on price_changes (order_id) where status = 'asked';

create table date_questions (                                 -- "Sunday instead of Saturday?"
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, order_id uuid not null,
  new_due_at timestamptz not null, new_due_to timestamptz not null, reason text,
  asked_by uuid not null references users(id),
  can_cancel boolean not null default false,
  status text not null default 'asked' check (status in ('asked', 'yes', 'no', 'ended', 'replaced')),
  asked_at timestamptz not null default now(), ends_at timestamptz not null,
  foreign key (store_id, order_id) references orders (store_id, id)
);
create unique index one_date_question on date_questions (order_id) where status = 'asked';

create table order_work (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, order_id uuid not null,
  step smallint not null check (step between 1 and 6), name text not null check (length(btrim(name)) between 1 and 60),
  work_on date not null, first_on date not null, last_on date not null,
  size smallint not null check (size between 1 and 100),
  place smallint,                                             -- the order inside the day, only if changed by hand
  fixed boolean not null default false,                       -- the pin
  done_at timestamptz,
  check (first_on <= last_on),
  foreign key (store_id, order_id) references orders (store_id, id),
  unique (order_id, step)
);
create index order_work_day_idx on order_work (store_id, work_on) where done_at is null;

create table plan_changes (                                   -- history, Undo, and the number of the plan
  id bigint generated always as identity primary key,
  store_id uuid not null references stores(id), who uuid not null references users(id),
  why text not null check (why in ('pulled', 'by_hand', 'pin', 'done', 'undo')),
  moves jsonb not null default '[]',                          -- [{"work":"…","from":"2027-01-07","to":"2027-01-08"}]
  undone_at timestamptz, created_at timestamptz not null default now()
);
create index plan_changes_store_idx on plan_changes (store_id, id desc);

create table tasks (                                          -- the seller's own list
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id), order_id uuid,
  title text not null check (length(btrim(title)) between 1 and 120), day date,
  done_at timestamptz, created_at timestamptz not null default now(),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index tasks_open_idx on tasks (store_id, day) where done_at is null;

create table reviews (
  order_id uuid primary key, store_id uuid not null,
  stars smallint not null check (stars between 1 and 5), words text not null default '' check (length(words) <= 1000),
  reply text check (length(reply) <= 500), hidden_reason text, at timestamptz not null default now(),
  foreign key (store_id, order_id) references orders (store_id, id)
);
create index reviews_store_idx on reviews (store_id, at desc);

-- ── days and ready boxes ──

-- Everybody who needs two days locks the earlier one first. So two people never wait for each other.
create function lock_days(p_days date[]) returns void language plpgsql as $$
begin
  perform from store_days where store_id = current_shop() and day = any(p_days) order by day for update;
end $$;
-- Gives the order's places back: on one day, or on all of them.
create function free_day(p_order uuid, p_day date default null) returns void language sql as $$
  select lock_days(array(select day from day_holds where order_id = p_order and (p_day is null or day = p_day)));
  with gone as (delete from day_holds where order_id = p_order and (p_day is null or day = p_day) returning store_id, day, points)
  update store_days d set used = d.used - g.points from gone g where d.store_id = g.store_id and d.day = g.day
$$;
-- Takes places on a day, or refuses. Two buyers of the last place wait for each other here.
create function hold_day(p_order uuid, p_day date, p_points int) returns void language plpgsql as $$
declare shop uuid := current_shop(); d record; usual int; weekdays smallint[];
begin
  if exists (select from day_holds where order_id = p_order and day = p_day) then return; end if;
  select s.day_holds, s.closed_weekdays into usual, weekdays from stores s where s.id = shop;
  insert into store_days (store_id, day) values (shop, p_day) on conflict do nothing;
  select * into d from store_days where store_id = shop and day = p_day for update;
  if d.closed or extract(dow from p_day)::smallint = any(weekdays) then raise exception 'CLOSED_THAT_DAY'; end if;
  if p_points = 0 then return; end if;
  if d.used + p_points > coalesce(d.holds, usual) then raise exception 'DAY_FULL'; end if;
  update store_days set used = used + p_points where store_id = shop and day = p_day;
  insert into day_holds (order_id, store_id, day, points) values (p_order, shop, p_day, p_points);
end $$;

-- Ready boxes. Always in the same order, so two buyers of the same two things never wait for ever.
create function take_stock(p_order uuid) returns void language plpgsql as $$
declare i record;
begin
  for i in select oi.variant_id, sum(oi.quantity)::int n from order_items oi join offering_variants v on v.id = oi.variant_id
    where oi.order_id = p_order and v.stock is not null and not oi.from_stock group by oi.variant_id order by oi.variant_id loop
    update offering_variants set stock = stock - i.n where id = i.variant_id and stock >= i.n;
    if not found then raise exception 'OUT_OF_STOCK'; end if;
    update order_items set from_stock = true where order_id = p_order and variant_id = i.variant_id;
  end loop;
end $$;
create function give_stock_back(p_order uuid) returns void language plpgsql as $$
declare i record;
begin
  for i in select variant_id, sum(quantity)::int n from order_items where order_id = p_order and from_stock group by variant_id order by variant_id loop
    update offering_variants set stock = stock + i.n where id = i.variant_id and stock is not null;
  end loop;
  update order_items set from_stock = false where order_id = p_order and from_stock;
end $$;

-- ── the steps of an order ──

create function guard_order() returns trigger language plpgsql as $$
begin
  if new.total_paise <> old.total_paise and coalesce(current_setting('app.price_yes', true), '') <> old.id::text then raise exception 'PRICE_NEEDS_BUYER_YES'; end if;
  if new.state = old.state then return new; end if;
  if (old.state, new.state) not in (
    ('pending_payment', 'confirmed'), ('pending_payment', 'expired'), ('pending_payment', 'cancelled'), ('expired', 'confirmed'),
    ('confirmed', 'in_progress'), ('confirmed', 'ready'), ('confirmed', 'cancelled'),
    ('in_progress', 'ready'), ('in_progress', 'cancelled'), ('ready', 'handed_over'), ('ready', 'cancelled')
  ) then raise exception 'BAD_ORDER_STEP'; end if;
  if new.state in ('in_progress', 'ready') and new.design_first and new.design_ok_at is null then raise exception 'DESIGN_NOT_APPROVED'; end if;
  if new.state = 'handed_over' and new.paid_paise + new.cash_paise < new.total_paise then raise exception 'BALANCE_DUE'; end if;
  new.state_at := now();
  insert into order_events (store_id, order_id, kind, who, person, data) values (new.store_id, new.id, 'state',
    coalesce(nullif(current_setting('app.who', true), ''), 'app'), nullif(current_setting('app.person', true), '')::uuid, jsonb_build_object('to', new.state));
  if new.state in ('expired', 'cancelled') then
    perform give_stock_back(new.id);      -- boxes before days, as when an order is placed
    perform free_day(new.id);
    update order_changes set status = 'no', answered_at = now() where order_id = new.id and status = 'asked';
    update price_changes set status = 'no', answered_at = now() where order_id = new.id and status = 'asked';
    update date_questions set status = 'ended' where order_id = new.id and status = 'asked';
  end if;
  return new;
end $$;
create trigger orders_guard before update on orders for each row execute function guard_order();

-- The buyer said yes or no to a new price. Nothing else can change a total.
create function answer_price(p_change uuid, p_yes boolean) returns void language plpgsql as $$
declare c record; o record;
begin
  select * into c from price_changes where id = p_change;
  select * into o from orders where id = c.order_id for update;
  update price_changes set status = case when p_yes then 'yes' else 'no' end, answered_at = now() where id = p_change and status = 'asked';
  if not found or o.state not in ('confirmed', 'in_progress', 'ready') then raise exception 'QUESTION_CLOSED'; end if;
  if not p_yes then return; end if;
  if c.new_total_paise < o.paid_paise + o.cash_paise then raise exception 'BELOW_PAID'; end if;
  perform set_config('app.price_yes', o.id::text, true);
  update orders set total_paise = c.new_total_paise, advance_paise = least(advance_paise, c.new_total_paise) where id = o.id;
  perform set_config('app.price_yes', '', true);
end $$;
