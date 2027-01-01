-- Our own desk. Everything it changes goes through one of these functions: each asks who it is, needs a reason, and writes it into the log in the same step.

alter table audit_log add column by_desk boolean not null default false;      -- ours, and not done by the shop itself
create index audit_log_desk_idx on audit_log (id desc) where by_desk;
alter table stores add column stopped_why text;                                -- the owner of the shop reads it
-- The app's login can add a line of a shop, and cannot make it look like ours. Nobody can change or delete one (0001).
revoke insert on audit_log from app_user;
grant insert (store_id, who, action, reason, data) on audit_log to app_user;
revoke insert, update on switches from app_user;
revoke update on problems from app_user;

create table taken_off (                                      -- an item that we took off a page. Until the line is gone, the shop cannot show it
  offering_id uuid primary key, store_id uuid not null,
  why text not null, at timestamptz not null default now(), by uuid not null references users(id),
  foreign key (store_id, offering_id) references offerings (store_id, id)
);
select put_behind_wall('taken_off');
grant select on taken_off to app_user;
create function stays_off() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.is_live and exists (select from taken_off where offering_id = new.id) then raise exception 'ITEM_TAKEN_OFF'; end if;
  return new;
end $$;
create trigger offerings_stay_off before insert or update on offerings for each row execute function stays_off();

-- A shop can pause itself and go on. Opening it, stopping it and "licence looked up" are ours alone.
create function only_the_desk() returns trigger language plpgsql as $$
begin
  if current_user = 'app_user' and ((new.status <> old.status and (old.status, new.status) not in (('live', 'paused'), ('paused', 'live')))
    or new.stopped_why is distinct from old.stopped_why or (new.fssai_checked_at is not null and new.fssai_checked_at is distinct from old.fssai_checked_at)) then raise exception 'NOT_LIVE_YET'; end if;
  return new;
end $$;
create trigger stores_only_the_desk before update on stores for each row execute function only_the_desk();

-- No new order in a shop that is not open, and no new bill in one that we stopped. Money that is on its way is still written down.
create function shop_has_to_be_open() returns trigger language plpgsql as $$
begin
  perform from stores where id = new.store_id and (status = 'live' or (tg_table_name = 'payments' and status <> 'suspended')) for share; if not found then raise exception 'NOT_TAKING_ORDERS'; end if;
  return new;
end $$;
create trigger orders_shop_open before insert on orders for each row execute function shop_has_to_be_open();
create trigger payments_shop_open before insert or update of opened_at on payments for each row when (new.status = 'open') execute function shop_has_to_be_open();

create table wrong_replies (                                  -- "this prepared reply is wrong". The buyer's words stay in the talk and are not copied
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null, chat_id uuid not null, up_to int not null,           -- the message it should have answered
  words text not null check (length(words) between 1 and 2000), why text not null check (why in ('facts', 'topic', 'tone')),
  by uuid not null references users(id), at timestamptz not null default now(),
  seen_at timestamptz, seen_by uuid, done text,
  foreign key (store_id, chat_id) references chats (store_id, id) on delete cascade,
  unique (chat_id, up_to)
);
create index wrong_replies_open_idx on wrong_replies (at desc);
select put_behind_wall('wrong_replies');
grant select, insert on wrong_replies to app_user;

-- ── who, why, and the log ──
create function desk_must(p_who uuid, p_level text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform from desk_people where user_id = p_who and (level = 'act' or p_level = 'look') for share; if not found then raise exception 'LEVEL_TOO_LOW'; end if;
end $$;
-- Writes the line of a change, and gives back a number for the notice about it.
create function desk_did(p_who uuid, p_store uuid, p_action text, p_reason text, p_data jsonb default '{}') returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare line bigint; begin
  perform desk_must(p_who, 'act');
  if length(btrim(coalesce(p_reason, ''))) not between 3 and 500 then raise exception 'BAD_INPUT'; end if;
  perform set_config('app.store_id', coalesce(p_store::text, ''), true);
  insert into audit_log (store_id, who, action, reason, data, by_desk) values (p_store, p_who, p_action, btrim(p_reason), p_data, true) returning id into line;
  return md5('desk:' || line)::uuid;
end $$;
-- Somebody looked at private things. The same look within an hour is one line.
create function desk_looked(p_who uuid, p_store uuid, p_action text, p_reason text default null, p_data jsonb default '{}') returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform desk_must(p_who, 'look');
  if exists (select from audit_log where by_desk and who = p_who and store_id is not distinct from p_store and action = p_action and data = p_data and reason is not distinct from p_reason and at > now() - interval '1 hour') then return; end if;
  insert into audit_log (store_id, who, action, reason, data, by_desk) values (p_store, p_who, p_action, p_reason, p_data, true);
end $$;

-- ── a shop ──
-- p_fssai: the number that stood on the screen. The shop may have changed it meanwhile. p_ends: as the public page of FSSAI says.
create function desk_decide(p_who uuid, p_store uuid, p_yes boolean, p_reason text, p_fssai text, p_ends date) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s record; asked uuid; begin
  select * into s from stores where id = p_store for update; if not found then raise exception 'NOT_FOUND'; end if;
  update shop_checks set status = case when p_yes then 'yes' else 'no' end, reason = btrim(p_reason), decided_by = p_who, decided_at = now() where store_id = p_store and status = 'waiting' returning id into asked;
  if asked is null or s.status <> 'draft' then raise exception 'NOTHING_TO_DECIDE'; end if;
  if p_yes and s.fssai is distinct from p_fssai then raise exception 'SHOP_CHANGED'; end if;
  perform desk_did(p_who, p_store, case when p_yes then 'shop.yes' else 'shop.no' end, p_reason, case when p_yes and p_fssai is not null then jsonb_build_object('fssai', p_fssai, 'ends', p_ends) else '{}' end);
  if p_yes then
    update stores set status = 'live', approved_at = now(), approved_by = p_who, fssai_checked_at = case when fssai is not null then now() end, fssai_ends_on = coalesce(p_ends, fssai_ends_on) where id = p_store;
  end if;
  perform tell('owner', case when p_yes then 'shop_open' else 'shop_not_open' end, asked, null, null, null, true);
end $$;
-- A licence that was typed in after the shop was opened.
create function desk_licence(p_who uuid, p_store uuid, p_reason text, p_fssai text, p_ends date) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s record; begin
  select * into s from stores where id = p_store for update; if not found then raise exception 'NOT_FOUND'; end if;
  if s.fssai is null or s.fssai is distinct from p_fssai then raise exception 'SHOP_CHANGED'; end if;
  if s.fssai_checked_at is not null or s.status = 'draft' then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, p_store, 'shop.licence', p_reason, jsonb_build_object('fssai', p_fssai, 'ends', p_ends));
  update stores set fssai_checked_at = now(), fssai_ends_on = p_ends where id = p_store;
end $$;
-- Stopped: its page is gone at once and nobody can order or pay. Allowed again: it is paused, and the owner opens it.
create function desk_stop(p_who uuid, p_store uuid, p_stop boolean, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s record; line uuid; begin
  select * into s from stores where id = p_store for update; if not found then raise exception 'NOT_FOUND'; end if;
  if (p_stop and s.status not in ('live', 'paused')) or (not p_stop and s.status <> 'suspended') then raise exception 'NOTHING_TO_DECIDE'; end if;
  line := desk_did(p_who, p_store, case when p_stop then 'shop.stop' else 'shop.go_on' end, p_reason);
  update stores set status = case when p_stop then 'suspended' else 'paused' end, stopped_why = case when p_stop then btrim(p_reason) end where id = p_store;
  update notices set done_at = now(), done_by = p_who where store_id = p_store and event in ('shop_stopped', 'shop_allowed') and done_at is null;
  perform tell('owner', case when p_stop then 'shop_stopped' else 'shop_allowed' end, line, null, null, null, true);
end $$;
create function desk_item(p_who uuid, p_store uuid, p_item uuid, p_off boolean, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare called text; line uuid; begin
  select title into called from offerings where store_id = p_store and id = p_item and gone_at is null for update; if not found then raise exception 'NOT_FOUND'; end if;
  line := desk_did(p_who, p_store, case when p_off then 'item.off' else 'item.back' end, p_reason, jsonb_build_object('item', p_item, 'title', called));
  if p_off then insert into taken_off (offering_id, store_id, why, by) values (p_item, p_store, btrim(p_reason), p_who) on conflict do nothing;
  else delete from taken_off where offering_id = p_item; end if; if not found then raise exception 'NOTHING_TO_DECIDE'; end if;
  if p_off then update offerings set is_live = false where id = p_item; end if;
  perform tell('owner', case when p_off then 'item_off' else 'item_back' end, line, null, null, null, true);
  perform say_news(null);
end $$;
-- The whole number of the owner, to call them.
create function desk_phone(p_who uuid, p_store uuid, p_reason text) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare number text; begin
  select u.phone into number from store_members m join users u on u.id = m.user_id where m.store_id = p_store and m.role = 'owner' limit 1; if number is null then raise exception 'NOT_FOUND'; end if;
  perform desk_did(p_who, p_store, 'shop.phone', p_reason);
  return number;
end $$;

-- ── what is stuck ──
-- Somebody may be ill or in danger and the shop is silent: the one message it is about, and the number of the shop.
create function desk_read_danger(p_who uuid, p_notice uuid) returns table (words text, phone text) language plpgsql security definer set search_path = public, pg_temp as $$
declare n record; begin
  select * into n from notices where id = p_notice and for_role = 'shop' and event in ('danger', 'hurt') and done_at is null; if not found then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, n.store_id, 'danger.read', 'The shop has not answered', jsonb_build_object('notice', p_notice));
  return query select coalesce((select m.body from messages m where m.id = n.about_id), (select k.body from comments k where k.id = n.about_id), (select q.wish from quotes q where q.id = n.about_id),
      (select e.data->>'words' from order_events e where e.order_id = n.order_id and e.kind in ('ill', 'problem') and e.at <= n.made_at order by e.id desc limit 1), (select o.notes from orders o where o.id = n.order_id)),
    (select u.phone from store_members m join users u on u.id = m.user_id where m.store_id = n.store_id and m.role = 'owner' limit 1);
end $$;
-- "We have called them", or "it is taken care of": only then it stops ringing here.
create function desk_danger(p_who uuid, p_notice uuid, p_over boolean, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare shop uuid; begin
  select store_id into shop from notices where id = p_notice and for_role = 'shop' and event in ('danger', 'hurt') and done_at is null for update; if not found then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, shop, case when p_over then 'danger.over' else 'danger.called' end, p_reason, jsonb_build_object('notice', p_notice));
  if p_over then update notices set done_at = now(), done_by = p_who where id = p_notice; end if;
  perform say_news(null);
end $$;
-- Tries refunds again that the bank refused: one, or all. The amount and where it goes stay as they are.
drop function refunds_again(uuid);
create function desk_refund(p_who uuid, p_refund uuid, p_reason text) returns int language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; n int := 0; begin
  perform desk_must(p_who, 'act');
  for r in select f.id, f.store_id, o.ref from refunds f join payments p on p.id = f.payment_id join orders o on o.id = p.order_id where f.status = 'failed' and (p_refund is null or f.id = p_refund) order by f.id for update of f loop
    perform desk_did(p_who, r.store_id, 'refund.again', p_reason, jsonb_build_object('refund', r.id, 'ref', r.ref));
    insert into jobs (store_id, kind, about, once) values (r.store_id, 'refund', jsonb_build_object('refund', r.id), 'refund:' || r.id)      -- a job from long ago may be gone
      on conflict (once) do update set done_at = null, outcome = null, tries = 0, run_at = now();
    update refunds set status = 'queued' where id = r.id;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'NOTHING_TO_DECIDE'; end if;
  return n;
end $$;
create function desk_switch(p_who uuid, p_name text, p_on boolean, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update switches set is_on = p_on, at = now(), by = p_who where name = p_name and is_on <> p_on; if not found then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, null, case when p_on then 'switch.on' else 'switch.off' end, p_reason, jsonb_build_object('name', p_name));
end $$;
create function desk_problem_seen(p_who uuid, p_event text, p_until bigint, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update problems set seen_at = now() where event = p_event and id <= p_until and seen_at is null; if not found then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, null, 'problem.seen', p_reason, jsonb_build_object('name', p_event));
end $$;
create function desk_wrong_seen(p_who uuid, p_id uuid, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare shop uuid; begin
  update wrong_replies set seen_at = now(), seen_by = p_who, done = btrim(p_reason) where id = p_id and seen_at is null returning store_id into shop; if shop is null then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, shop, 'reply.seen', p_reason, jsonb_build_object('reply', p_id));
end $$;
-- Ends the sign-ins of somebody at the desk, or takes the desk away from them. Letting somebody in, and a new second code, is possible only on the server.
create function desk_out(p_who uuid, p_person uuid, p_away boolean, p_reason text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('desk_out'));        -- two who take it from each other at the same moment: one of them stays
  perform desk_must(p_who, 'act');
  if not exists (select from desk_people where user_id = p_person) or (p_away and p_person = p_who) then raise exception 'NOTHING_TO_DECIDE'; end if;
  perform desk_did(p_who, null, case when p_away then 'desk.away' else 'desk.out' end, p_reason, jsonb_build_object('person', p_person, 'name', (select coalesce(name, 'ends in ' || right(phone, 4)) from users where id = p_person)));
  if p_away then delete from desk_people where user_id = p_person; end if;
  delete from sessions where user_id = p_person and side = 'desk';
end $$;

-- ── looking, over all shops. Never a talk, and a phone number only by its last four digits ──
drop function desk_shops();
create function desk_shops(p_find text default '', p_show text default '', p_skip int default 0) returns table (id uuid, handle text, name text, kind text, status text, city text, fssai text, fssai_ends_on date, asked_at timestamptz, waiting boolean, licence_open boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from (select s.id, s.handle, s.name, s.kind, s.status, s.city, s.fssai, s.fssai_ends_on, c.asked_at, coalesce(c.status = 'waiting', false) as waiting, s.fssai is not null and s.fssai_checked_at is null and s.status <> 'draft' as licence_open
    from stores s left join lateral (select * from shop_checks where store_id = s.id order by asked_at desc limit 1) c on true
    where p_find = '' or position(lower(p_find) in lower(concat_ws(' ', s.name, s.handle, s.city, s.fssai))) > 0) x
  where p_show = '' or x.status = p_show or (p_show = 'waiting' and x.waiting) or (p_show = 'licence' and x.licence_open)
  order by x.waiting desc, case when x.waiting then x.asked_at end, x.name, x.id limit 51 offset p_skip
$$;
create function desk_shop(p_who uuid, p_store uuid) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select from stores where id = p_store) then raise exception 'NOT_FOUND'; end if;
  perform desk_looked(p_who, p_store, 'shop.looked');
  return (select jsonb_build_object('id', s.id, 'handle', s.handle, 'name', s.name, 'kind', s.kind, 'status', s.status, 'about', s.about, 'city', s.city, 'area', s.area, 'instagram', s.instagram, 'since', s.created_at, 'openSince', s.approved_at,
      'stoppedWhy', s.stopped_why, 'fssai', s.fssai, 'fssaiEndsOn', s.fssai_ends_on, 'fssaiCheckedAt', s.fssai_checked_at, 'logo', s.logo,
      'owner', (select jsonb_build_object('name', u.name, 'phoneEnds', right(u.phone, 4)) from store_members m join users u on u.id = m.user_id where m.store_id = s.id and m.role = 'owner' limit 1),
      'helpers', (select count(*) from store_members where store_id = s.id and role = 'helper'),
      'check', (select jsonb_build_object('status', c.status, 'reason', c.reason, 'at', c.asked_at) from shop_checks c where c.store_id = s.id order by c.asked_at desc limit 1),
      'hasMoney', exists (select from money_ways where store_id = s.id and is_on), 'hasAddress', exists (select from pickup_places where store_id = s.id),
      'orders', (select count(*) from orders where store_id = s.id and paid_paise > 0), 'openOrders', (select count(*) from orders where store_id = s.id and state in ('confirmed', 'in_progress', 'ready')),
      'complaints', (select count(*) from order_events where store_id = s.id and kind in ('problem', 'ill')), 'wrong', (select count(*) from wrong_replies where store_id = s.id),
      'stars', (select jsonb_build_object('count', count(*), 'average', round(avg(stars), 1)) from reviews where store_id = s.id and hidden_reason is null),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'title', o.title, 'about', o.about, 'photo', o.photos[1], 'live', o.is_live, 'offWhy', t.why, 'offAt', t.at, 'allergens', o.allergens, 'foodMark', o.food_mark,
          'fromPaise', coalesce((select min(price_paise) from offering_variants v where v.offering_id = o.id and v.gone_at is null), o.from_paise)) order by t.at is null, o.sort_order, o.created_at), '[]')
        from offerings o left join taken_off t on t.offering_id = o.id where o.store_id = s.id and o.gone_at is null and (o.is_live or t.at is not null)))
    from stores s where s.id = p_store);
end $$;
-- One order, for somebody who complains. Who looked and why is written down. No address, no answers, no talk.
create function desk_order(p_who uuid, p_ref text, p_reason text) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare o record; begin
  select * into o from orders where ref = p_ref; if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  perform desk_looked(p_who, o.store_id, 'order.looked', btrim(p_reason), jsonb_build_object('ref', o.ref));
  return (select jsonb_build_object('ref', o.ref, 'state', o.state, 'madeAt', o.created_at, 'due', o.due_at, 'until', o.due_to, 'handover', o.handover, 'totalPaise', o.total_paise, 'paidPaise', o.paid_paise, 'cashPaise', o.cash_paise,
      'freeUntil', o.free_until, 'cancelledBy', o.cancelled_by, 'shop', jsonb_build_object('id', s.id, 'name', s.name, 'status', s.status), 'buyer', jsonb_build_object('name', split_part(c.name, ' ', 1), 'phoneEnds', right(c.phone, 4)),
      'items', (select jsonb_agg(jsonb_build_object('title', i.title, 'quantity', i.quantity) order by i.id) from order_items i where i.order_id = o.id),
      'payments', (select coalesce(jsonb_agg(jsonb_build_object('paise', p.paise, 'way', p.way, 'status', p.status, 'at', coalesce(p.paid_at, p.claimed_at, p.opened_at)) order by p.opened_at), '[]') from payments p where p.order_id = o.id),
      'refunds', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'paise', f.paise, 'why', f.why, 'status', f.status, 'at', coalesce(f.sent_at, f.created_at)) order by f.created_at), '[]') from refunds f join payments p on p.id = f.payment_id where p.order_id = o.id),
      'story', (select coalesce(jsonb_agg(jsonb_build_object('kind', e.kind, 'to', e.data->>'to', 'who', e.who, 'at', e.at) order by e.id), '[]') from order_events e where e.order_id = o.id),
      'complaints', (select coalesce(jsonb_agg(jsonb_build_object('ill', e.kind = 'ill', 'words', e.data->>'words', 'photo', e.photo is not null, 'at', e.at) order by e.id), '[]') from order_events e where e.order_id = o.id and e.kind in ('problem', 'ill')),
      'answered', not exists (select from notices n where n.order_id = o.id and n.event in ('problem', 'danger') and n.done_at is null))
    from stores s, customers c where s.id = o.store_id and c.id = o.customer_id);
end $$;
-- Everything that waited too long, fifty of each kind. Only names of shops, order numbers and sums.
create function desk_stuck() returns table (kind text, id uuid, store_id uuid, shop text, place text, ref text, paise bigint, n bigint, since timestamptz, called_at timestamptz) language sql stable security definer set search_path = public, pg_temp as $$
  select x.kind, x.id, x.store_id, s.name, x.place, x.ref, x.paise, x.n, x.since, x.called_at from (
    (select n.event as kind, n.id, n.store_id, case when n.order_id is not null then 'order' when n.quote_id is not null then 'price' when n.chat_id is not null then 'chat' else 'comment' end as place, o.ref, null::bigint as paise, null::bigint as n, n.made_at as since,
        (select max(l.at) from audit_log l where l.by_desk and l.action = 'danger.called' and l.data->>'notice' = n.id::text) as called_at
      from notices n left join orders o on o.id = n.order_id where n.event in ('danger', 'hurt') and n.for_role = 'shop' and n.done_at is null order by n.made_at limit 50)
    union all (select case f.status when 'failed' then 'refund_failed' else 'refund_by_hand' end, f.id, f.store_id, null, o.ref, f.paise, null, f.created_at, null from refunds f join payments p on p.id = f.payment_id join orders o on o.id = p.order_id
      where f.status = 'failed' or (f.status = 'by_hand' and f.created_at < now() - interval '3 days') order by f.status <> 'failed', f.created_at limit 50)
    union all (select 'complaint', n.id, n.store_id, null, o.ref, null, null, n.made_at, null from notices n join orders o on o.id = n.order_id
      where n.event = 'problem' and n.for_role = 'shop' and n.done_at is null and n.made_at < now() - interval '1 day' order by n.made_at limit 50)
    union all (select 'payment_unchecked', p.id, p.store_id, null, o.ref, p.paise, null, p.claimed_at, null from payments p join orders o on o.id = p.order_id where p.status = 'claimed' and p.claimed_at < now() - interval '3 hours' order by p.claimed_at limit 50)
    union all (select 'order_late', o.id, o.store_id, null, o.ref, null, null, o.due_to, null from orders o where o.state in ('confirmed', 'in_progress', 'ready') and o.due_to < now() - interval '1 day' order by o.due_to limit 50)
    union all (select 'no_answer', null, w.store_id, null, null, null, count(*), min(w.since), null from (select c.store_id, c.waiting_since as since from chats c where c.waiting_since is not null union all select q.store_id, q.asked_at from quotes q where q.status = 'asked') w
      where w.since < now() - interval '2 days' group by w.store_id order by 8 limit 50)
    union all (select 'job', null, j.store_id, j.kind, null, null, count(*), min(j.run_at), null from jobs j where j.done_at is null and j.run_at < now() - interval '10 minutes' group by j.store_id, j.kind order by 8 limit 50)) x
  join stores s on s.id = x.store_id
$$;
create function desk_now() returns table (what text, n bigint, since timestamptz) language sql stable security definer set search_path = public, pg_temp as $$
  select kind, count(*), min(since) from desk_stuck() group by kind
  union all select 'shops_waiting', count(*), min(asked_at) from shop_checks where status = 'waiting'
  union all select 'licences_open', count(*), null from stores where fssai is not null and fssai_checked_at is null and status <> 'draft'
  union all select 'licences_over', count(*), null from stores where fssai_ends_on < (now() at time zone 'Asia/Kolkata')::date and status in ('live', 'paused')
  union all select 'problems', count(*), min(at) from problems where seen_at is null
  union all select 'wrong_replies', count(*), min(at) from wrong_replies where seen_at is null
$$;
-- Prepared replies that sellers called wrong, with the one message each was for.
create function desk_wrong(p_who uuid) returns table (id uuid, store_id uuid, shop text, question text, words text, why text, at timestamptz, seen_at timestamptz, done text) language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform desk_looked(p_who, null, 'replies.looked');
  return query select w.id, w.store_id, s.name, m.body, w.words, w.why, w.at, w.seen_at, w.done from wrong_replies w join stores s on s.id = w.store_id left join messages m on m.chat_id = w.chat_id and m.seq = w.up_to and m.who = 'buyer' order by w.seen_at is not null, w.at desc limit 50;
end $$;
-- Each thing once, in the last 7 days and in the 7 before. Counted each time somebody looks. shortcut: reads whole tables, keep a line for each day when this takes a second.
create function desk_numbers() returns table (what text, this_week bigint, week_before bigint) language sql stable security definer set search_path = public, pg_temp as $$
  select t.what, coalesce(sum(t.n) filter (where t.at > now() - interval '7 days'), 0)::bigint, coalesce(sum(t.n) filter (where t.at <= now() - interval '7 days'), 0)::bigint from (
    select 'orders_booked' as what, created_at as at, 1::bigint as n from orders where paid_paise > 0
    union all select 'orders_handed_over', state_at, 1 from orders where state = 'handed_over' union all select 'prices_asked', asked_at, 1 from quotes
    union all select 'on_the_day', state_at, 1 from orders where state = 'handed_over' and (state_at at time zone 'Asia/Kolkata')::date <= (due_to at time zone 'Asia/Kolkata')::date
    union all select 'orders_cancelled', state_at, 1 from orders where state = 'cancelled' and paid_paise > 0
    union all select 'orders_never_paid', state_at, 1 from orders where state = 'expired' union all select 'complaints', at, 1 from order_events where kind in ('problem', 'ill')
    union all select 'money_in', paid_at, paise from payments where status = 'paid' union all select 'money_back', created_at, paise from refunds
    union all select 'shops_new', created_at, 1 from stores union all select 'shops_opened', approved_at, 1 from stores where approved_at is not null
    union all select 'buyers_wrote', at, 1 from messages where who = 'buyer'
    union all select 'shops_wrote', at, 1 from messages where who = 'shop' and auto is null and not prepared union all select 'prepared_sent', at, 1 from messages where prepared
    union all select 'auto_sent', at, 1 from messages where auto is not null union all select 'replies_wrong', at, 1 from wrong_replies) t
  where t.at > now() - interval '14 days' group by t.what
  union all select 'shop_' || status, count(*), null from stores group by status
$$;
-- Orders and money of each of the last 14 days, in India.
create function desk_days() returns table (day date, orders bigint, paise bigint) language sql stable security definer set search_path = public, pg_temp as $$
  select d::date, (select count(*) from orders o where o.paid_paise > 0 and o.created_at >= d at time zone 'Asia/Kolkata' and o.created_at < (d + interval '1 day') at time zone 'Asia/Kolkata'),
    (select coalesce(sum(p.paise), 0)::bigint from payments p where p.status = 'paid' and p.paid_at >= d at time zone 'Asia/Kolkata' and p.paid_at < (d + interval '1 day') at time zone 'Asia/Kolkata')
  from generate_series(date_trunc('day', now() at time zone 'Asia/Kolkata') - interval '13 days', date_trunc('day', now() at time zone 'Asia/Kolkata'), interval '1 day') d order by d
$$;
create function desk_log(p_before bigint, p_store uuid) returns table (id bigint, at timestamptz, who text, action text, reason text, data jsonb, store_id uuid, shop text) language sql stable security definer set search_path = public, pg_temp as $$
  select l.id, l.at, coalesce(u.name, 'ends in ' || right(u.phone, 4)), l.action, l.reason, l.data, l.store_id, s.name from audit_log l left join users u on u.id = l.who left join stores s on s.id = l.store_id
  where l.by_desk and (p_before is null or l.id < p_before) and (p_store is null or l.store_id = p_store) order by l.id desc limit 51
$$;
-- One more number for the alarms.
alter function system_now() rename to system_without_desk;
create function system_now() returns table (what text, n bigint) language sql stable security definer set search_path = public, pg_temp as $$
  select * from system_without_desk() union all select 'replies_wrong_today', count(*) from wrong_replies where at >= date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
$$;
do $$ begin if exists (select from pg_roles where rolname = 'watcher') then grant execute on function system_now() to watcher; end if; end $$;
-- The line in 0006 that should keep new functions from everybody works only without "in schema". Since 0007 each one was open to every login.
alter default privileges revoke execute on functions from public; revoke execute on all functions in schema public from public;
grant execute on function system_now(), desk_decide(uuid, uuid, boolean, text, text, date), desk_licence(uuid, uuid, text, text, date), desk_stop(uuid, uuid, boolean, text), desk_item(uuid, uuid, uuid, boolean, text), desk_phone(uuid, uuid, text),
  desk_read_danger(uuid, uuid), desk_danger(uuid, uuid, boolean, text), desk_refund(uuid, uuid, text), desk_switch(uuid, text, boolean, text), desk_problem_seen(uuid, text, bigint, text), desk_wrong_seen(uuid, uuid, text), desk_out(uuid, uuid, boolean, text),
  desk_shops(text, text, int), desk_shop(uuid, uuid), desk_order(uuid, text, text), desk_stuck(), desk_now(), desk_wrong(uuid), desk_numbers(), desk_days(), desk_log(bigint, uuid) to app_user;
