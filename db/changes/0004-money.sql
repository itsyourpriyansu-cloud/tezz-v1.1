-- Money. Only the bank's own answer, or a seller looking at their own bank app, can say "paid".

create table payments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, order_id uuid not null,
  purpose text not null check (purpose in ('advance', 'rest')),
  paise bigint not null check (paise >= 100),
  way text not null check (way in ('upi', 'bank')),
  status text not null default 'open' check (status in ('open', 'claimed', 'paid', 'failed')),
  buyer_ref text check (buyer_ref ~ '^[0-9]{12}$'),           -- the number the buyer typed from their UPI app
  claimed_at timestamptz,                                     -- "I paid", and the owner has to look
  at_bank boolean not null default false,                     -- the bank knows this bill
  ask_at timestamptz, asks smallint not null default 0,       -- when we ask the bank next, and how often we did
  bank_ref text unique,                                       -- the bank's number of the payment. Counted once, ever
  opened_at timestamptz not null default now(), paid_at timestamptz,
  foreign key (store_id, order_id) references orders (store_id, id),
  unique (store_id, id),
  check ((status = 'paid') = (bank_ref is not null)), check (status <> 'claimed' or buyer_ref is not null)
);
create index payments_order_idx on payments (order_id);
create index payments_ask_idx on payments (ask_at) where ask_at is not null and status in ('open', 'failed');
create index payments_claimed_idx on payments (claimed_at) where status = 'claimed';
create unique index one_claimed_payment on payments (order_id) where status = 'claimed';

create table refunds (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, payment_id uuid not null unique,    -- once for each payment
  paise bigint not null check (paise >= 100),
  why text not null check (why in ('cancelled', 'paid_twice', 'too_late', 'not_collected', 'part', 'other_amount')),
  status text not null default 'queued' check (status in ('queued', 'by_hand', 'sent', 'failed')),
  created_at timestamptz not null default now(), sent_at timestamptz,
  foreign key (store_id, payment_id) references payments (store_id, id)
);
create index refunds_store_idx on refunds (store_id) where status in ('queued', 'by_hand', 'failed');

create table jobs (                                           -- work for later: money back, messages to phones, the AI reading what a buyer wrote, and replies by themselves
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  kind text not null check (kind in ('refund', 'alert', 'read', 'auto')),
  about jsonb not null, once text not null unique,
  run_at timestamptz not null default now(), tries int not null default 0,
  done_at timestamptz, outcome text, created_at timestamptz not null default now()
);
create index jobs_due_idx on jobs (kind, run_at) where done_at is null;

-- The next job that is due, for the worker, over all shops. A try that never reports back comes again later.
create function take_job(p_kind text) returns table (id uuid, store_id uuid, about jsonb, tries int) language sql security definer set search_path = public, pg_temp as $$
  update jobs j set tries = j.tries + 1, run_at = now() + make_interval(mins => (array[2, 5, 30, 120, 720])[least(j.tries + 1, 5)])
  where j.id = (select x.id from jobs x where x.kind = p_kind and x.done_at is null and x.run_at <= now() order by x.run_at limit 1 for update skip locked)
  returning j.id, j.store_id, j.about, j.tries
$$;

create function give_back(p_payment uuid, p_paise bigint, p_why text) returns uuid language plpgsql as $$
declare p record; made uuid;
begin
  select * into p from payments where id = p_payment;
  insert into refunds (store_id, payment_id, paise, why, status) values (p.store_id, p.id, p_paise, p_why, case p.way when 'upi' then 'by_hand' else 'queued' end)
    on conflict (payment_id) do nothing returning id into made;
  if made is null then return null; end if;
  if p.way = 'bank' then insert into jobs (store_id, kind, about, once) values (p.store_id, 'refund', jsonb_build_object('refund', made), 'refund:' || made); end if;
  return made;
end $$;

-- Writes down one payment that really arrived. Safe to run again and again.
-- booked, rest_paid: it counts. given_back: it cannot count, so it goes back to the buyer. already: nothing new.
create function money_arrived(p_payment uuid, p_bank_ref text) returns text language plpgsql as $$
declare p record; o record; taken int; why text; twin boolean;
begin
  select * into p from payments where id = p_payment;
  select * into o from orders where id = p.order_id for update;
  if exists (select from payments where bank_ref = p_bank_ref) then return 'already'; end if;
  update payments set status = 'paid', bank_ref = p_bank_ref, paid_at = now() where id = p.id and status <> 'paid';
  if not found then     -- the same bill, paid a second time
    insert into payments (store_id, order_id, purpose, paise, way, status, at_bank, bank_ref, paid_at)
      values (p.store_id, p.order_id, p.purpose, p.paise, p.way, 'paid', p.at_bank, p_bank_ref, now()) returning * into p;
    perform give_back(p.id, p.paise, 'paid_twice');
    return 'given_back';
  end if;
  if p.purpose = 'advance' and o.state in ('pending_payment', 'expired') then
    if o.state = 'expired' then     -- late. Fine if the day and the boxes are still free, and the price was not booked again
      perform from quotes where id = o.quote_id for update;
      select exists (select from orders where quote_id = o.quote_id and id <> o.id and state not in ('expired', 'cancelled')) into twin;
      if twin or o.due_to < now() then why := 'too_late'; end if;
    end if;
    if o.state = 'expired' and why is null then
      begin
        select coalesce(sum(points * quantity), 0) into taken from order_items where order_id = o.id;
        perform take_stock(o.id);
        perform hold_day(o.id, (o.due_at at time zone 'Asia/Kolkata')::date, taken);
      exception when raise_exception then why := 'too_late';
      end;
    end if;
    if why is null then
      update orders set paid_paise = paid_paise + p.paise, state = 'confirmed' where id = o.id;
      return 'booked';
    end if;
  elsif p.purpose = 'rest' and o.state in ('confirmed', 'in_progress', 'ready') and o.paid_paise + o.cash_paise + p.paise <= o.total_paise then
    update orders set paid_paise = paid_paise + p.paise where id = o.id;
    insert into order_events (store_id, order_id, kind, who, data) values (o.store_id, o.id, 'rest_paid', 'buyer', jsonb_build_object('paise', p.paise));
    return 'rest_paid';
  end if;
  perform give_back(p.id, p.paise, coalesce(why, case when o.state in ('cancelled', 'expired') then 'too_late' else 'paid_twice' end));
  return 'given_back';
end $$;

-- The bank took another amount than we asked for. It counts for nothing and goes back.
create function other_amount(p_payment uuid, p_bank_ref text, p_paise bigint) returns boolean language plpgsql as $$
declare p record; made uuid;
begin
  select * into p from payments where id = p_payment;
  perform from orders where id = p.order_id for update;
  if exists (select from payments where bank_ref = p_bank_ref) then return false; end if;
  insert into payments (store_id, order_id, purpose, paise, way, status, at_bank, bank_ref, paid_at)
    values (p.store_id, p.order_id, p.purpose, p_paise, p.way, 'paid', true, p_bank_ref, now()) returning id into made;
  perform give_back(made, p_paise, 'other_amount');
  return true;
end $$;

create table bank_news (                                      -- what the bank told us, so each piece is read once
  id text primary key, payment_id uuid not null, done_at timestamptz, at timestamptz not null default now()
);
create function shop_of_payment(p_payment uuid) returns uuid language sql stable security definer set search_path = public, pg_temp as $$ select store_id from payments where id = p_payment $$;
-- Bills we have heard nothing about. A lost message must not lose an order. Each one is asked about less and less often, for a week.
-- A failed try counts too: in the same window the buyer may pay with another card.
create function payments_to_ask() returns table (store_id uuid, payment_id uuid) language sql security definer set search_path = public, pg_temp as $$
  update payments p set asks = p.asks + 1,
    ask_at = case when p.opened_at > now() - interval '7 days' then now() + make_interval(mins => (array[1, 1, 2, 5, 10, 30, 60, 180])[least(p.asks + 1, 8)]) end
  where p.id in (select x.id from payments x where x.ask_at <= now() and x.status in ('open', 'failed') order by x.ask_at limit 50 for update skip locked)
  returning p.store_id, p.id
$$;
-- The desk: try the refunds again that the bank refused. Gives back how many.
create function refunds_again(p_who uuid) returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare n int;
begin
  insert into audit_log (store_id, who, action, data) select store_id, p_who, 'refund.again', jsonb_build_object('refund', id) from refunds where status = 'failed';
  update jobs set done_at = null, outcome = null, tries = 0, run_at = now() where kind = 'refund' and (about->>'refund')::uuid in (select id from refunds where status = 'failed');
  update refunds set status = 'queued' where status = 'failed';
  get diagnostics n = row_count;
  return n;
end $$;
