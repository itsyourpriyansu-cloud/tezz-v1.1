-- The buyer's own pages: what they saved, their talks and shops, a page for their driver, and deleting everything about them.

alter table users add column ship_to jsonb;                   -- where their parcels go, so nobody types it twice

create table saved_items (                                    -- the heart. Belongs to the person, over all shops
  user_id uuid not null references users(id) on delete cascade, item_id uuid not null references offerings(id),
  at timestamptz not null default now(), primary key (user_id, item_id)
);
grant select, insert, delete on saved_items to app_user;

-- These look over the wall. Each gives back only what belongs to one person, or what everybody may see.
create function shops_of_items(p_items uuid[]) returns table (item_id uuid, title text, store_id uuid, shop text, handle text, is_open boolean) language sql stable security definer set search_path = public, pg_temp as $$
  select o.id, o.title, s.id, s.name, s.handle, s.status in ('live', 'paused') from offerings o join stores s on s.id = o.store_id where o.id = any(p_items)
$$;
-- A talk that somebody began with a typed number opens only with its own link, because anybody can type a number.
create function talks_of(p_user uuid) returns table (store_id uuid, chat_id uuid, shop text, handle text, ref text, last text, last_who text, at timestamptz, unread boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select t.store_id, t.id, s.name, s.handle, o.ref, m.body, m.who, t.last_at, t.last_seq > t.buyer_seen
  from users u join customers c on c.phone = u.phone join chats t on t.customer_id = c.id join stores s on s.id = t.store_id
    join messages m on m.chat_id = t.id and m.seq = t.last_seq left join orders o on o.id = t.from_order
  where u.id = p_user and t.account_id is null and (t.proven or t.from_order is not null) order by t.last_at desc limit 100
$$;
-- Every shop that knows this number.
create function shops_of_buyer(p_user uuid) returns table (store_id uuid, customer_id uuid, shop text, handle text, kind text, city text, logo uuid, is_open boolean, orders bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, c.id, s.name, s.handle, s.kind, s.city, s.logo, s.status in ('live', 'paused'), (select count(*) from orders o where o.customer_id = c.id and o.state <> 'expired')
  from users u join customers c on c.phone = u.phone join stores s on s.id = c.store_id where u.id = p_user order by c.created_at desc, c.id
$$;

-- ── a page for the driver: where, when and the code. No name of the buyer, and no price ──
alter table links drop constraint links_kind_check, add constraint links_kind_check check (kind in ('order', 'quote', 'chat', 'driver'));
create function address_for_driver(p_hash text) returns table (address text, map_url text, gate_note text) language sql stable security definer set search_path = public, pg_temp as $$
  select p.address, p.map_url, p.gate_note from links l join orders o on o.id = l.about_id join pickup_places p on p.store_id = o.store_id
  where l.token_hash = p_hash and l.kind = 'driver' and l.ends_at > now() and o.handover = 'buyer_cab' and o.state in ('confirmed', 'in_progress', 'ready')
$$;

-- ── "delete my data" ──
alter table sign_in_codes drop constraint sign_in_codes_purpose_check, add constraint sign_in_codes_purpose_check check (purpose in ('sign_in', 'updates', 'delete'));

-- A buyer who is gone has no number and no name. Only the order stays, because a shop has to keep its bills.
alter table customers add column gone_at timestamptz;
do $$ declare k record; begin
  -- Whatever the rule about numbers says by now, it does not count for somebody who is gone.
  for k in select conname, pg_get_expr(conbin, conrelid) says from pg_constraint where conrelid = 'customers'::regclass and contype = 'c' and pg_get_expr(conbin, conrelid) like '%num_nonnulls%' loop
    execute format('alter table customers drop constraint %I, add constraint %I check (gone_at is not null or %s)', k.conname, k.conname, k.says);
  end loop;
end $$;
-- The story of an order never changes, with one exception: the words in it, when the person they are about is deleted.
drop trigger order_events_stay on order_events;
create trigger order_events_stay before update or delete on order_events for each row when (coalesce(current_setting('app.forget', true), '') <> 'yes') execute function stays_as_it_is();

-- Why somebody has to wait: an order runs, or money is not where it belongs yet. The task about cash is made in the same step that ends the order, and the seller may change its words.
create function still_open(p_user uuid) returns table (store_id uuid, order_id uuid, ref text, shop text, why text) language sql stable security definer set search_path = public, pg_temp as $$
  select * from (select o.store_id, o.id, o.ref, s.name, case
      when exists (select from payments p where p.order_id = o.id and p.status = 'claimed') then 'checking'
      when o.state = 'pending_payment' then 'unpaid'
      when o.state in ('confirmed', 'in_progress', 'ready') then 'running'
      when exists (select from payments p join refunds r on r.payment_id = p.id where p.order_id = o.id and r.status <> 'sent') then 'back'
      when o.state = 'cancelled' and o.cash_paise > 0 and exists (select from tasks t where t.order_id = o.id and t.done_at is null and t.created_at = o.state_at) then 'back'
      when o.state = 'expired' and exists (select from payments p where p.order_id = o.id and p.at_bank and p.status in ('open', 'failed') and p.ask_at is not null) then 'late' end as why
    from users u join customers c on c.phone = u.phone join orders o on o.customer_id = c.id join stores s on s.id = o.store_id where u.id = p_user order by o.created_at desc) x
  where why is not null
$$;
-- Runs inside one shop, for the signed-in person. It finds the buyer by that person's own number, so it can never be asked about somebody else.
-- Amounts, days and payments stay as they were. What a talk on Instagram says belongs to another name there, without a number, and is not touched.
create function forget_in_shop(p_user uuid) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare here uuid := current_shop(); who uuid; called text; theirs uuid[]; wishes uuid[]; talks uuid[]; ids text[];
begin
  select c.id, btrim(c.name) into who, called from customers c join users u on u.phone = c.phone where u.id = p_user and c.store_id = here;
  if who is null then return; end if;
  -- Orders first, then prices, then the buyer, then the talks. Money that arrives and a "yes" to a price lock in this order too, so nobody waits for ever.
  perform from orders where customer_id = who order by id for no key update;
  perform from quotes where customer_id = who order by id for update;
  perform from customers where id = who and phone is not null for update; if not found then return; end if;
  theirs := array(select id from orders where customer_id = who order by id for update);
  wishes := array(select id from quotes where customer_id = who order by id for update);
  if exists (select from still_open(p_user) x where x.store_id = here) then raise exception 'ORDER_STILL_OPEN'; end if;
  talks := array(select id from chats where customer_id = who order by id for update);       -- a message that is being written is finished first, and then goes too
  perform forget_talks(who);
  perform forget_talks(c.id) from customers c where c.store_id = here and c.whatsapp_id like 'joined:' || who || ':%';      -- their older line on WhatsApp
  -- WhatsApp's number of a message has the phone number inside. The line stays, because a month is counted.
  update alerts set provider_id = null where store_id = here and notice_id in (select id from notices where for_role = 'buyer' and (order_id = any(theirs) or quote_id = any(wishes) or chat_id = any(talks)));
  -- What the seller's helper noted: everything about these orders and talks, and every answer with this name in it.
  ids := array(select unnest(theirs || wishes || talks)::text union all select id::text from order_work where order_id = any(theirs));
  delete from helper_jobs where store_id = here and exists (select from unnest(ids) x where position(x in input::text) > 0);
  delete from helper_talk t where store_id = here and (exists (select from unnest(ids) x where position(x in t.answer::text || coalesce(t.about::text, '')) > 0)
    or t.asked || ' ' || t.answer::text ~ ('(^|[^[:alpha:]])' || regexp_replace(called, '([^[:alnum:][:space:]])', '\\\1', 'g') || '([^[:alpha:]]|$)'));
  if exists (select from pg_attribute where attrelid = 'notices'::regclass and attname = 'task_id') then       -- 0014
    update notices set done_at = now() where done_at is null and task_id in (select id from tasks where order_id = any(theirs));
  end if;
  delete from tasks where order_id = any(theirs);
  perform set_config('app.forget', 'yes', true);
  -- The clean-up takes the files within the hour.
  update media set delete_after = now() where store_id = here and purpose in ('order', 'chat')
    and id in (select photo from order_events where order_id = any(theirs) union all select unnest(photos) from quotes where id = any(wishes));
  update order_events set data = data - 'words' - 'reason' - 'becomes', photo = null where order_id = any(theirs);
  delete from order_changes where order_id = any(theirs);
  update price_changes set reason = '' where order_id = any(theirs);
  update date_questions set reason = null where order_id = any(theirs);
  delete from reviews where order_id = any(theirs);
  update order_items set answers = '{}' where order_id = any(theirs);
  update orders set notes = null, tracking = null, cancel_reason = null, run_id = null,
    ship_to = case when ship_to is not null then '{"name": "Deleted", "address": "", "city": "", "pincode": ""}'::jsonb end,
    -- Never paid: its day is over now. Money that still arrives then goes back, and does not wake an order that has no buyer.
    due_at = case when state = 'expired' then least(due_at, now() - interval '2 hours') else due_at end, due_to = case when state = 'expired' then least(due_to, now() - interval '1 hour') else due_to end
    where id = any(theirs);
  delete from links where about_id = any(theirs || wishes);
  update notices set done_at = now() where store_id = here and done_at is null and (order_id = any(theirs) or quote_id = any(wishes));
  delete from quotes q where q.id = any(wishes) and not exists (select from orders where quote_id = q.id);
  update quotes set wish = 'Deleted', answers = '{}', photos = '{}', words = null where id = any(wishes);
  if cardinality(theirs) = 0 then delete from customers where id = who;
  else update customers set name = 'A buyer (deleted)', phone = null, proven_at = null, updates_at = null, stopped_at = now(), gone_at = now() where id = who; end if;
  insert into audit_log (store_id, action, data) values (here, 'buyer.forgotten', jsonb_build_object('orders', cardinality(theirs)));
  perform set_config('app.forget', '', true);
  perform say_news(null);
end $$;
-- The last step: the sign-in itself. Somebody who works in a shop or here keeps it, and loses only what they had as a buyer.
-- False: a shop knows this number again, because something was sent meanwhile. Then that goes first.
create function forget_person(p_user uuid) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare number text;
begin
  select phone into number from users where id = p_user for update;
  if exists (select from customers where phone = number) then return false; end if;
  delete from sign_in_codes where phone = number;
  delete from saved_items where user_id = p_user;
  update users set ship_to = null where id = p_user;
  if is_staff(number) then delete from sessions where user_id = p_user and side = 'buyer'; return true; end if;
  delete from sessions where user_id = p_user;
  begin
    delete from users where id = p_user;
  exception when foreign_key_violation then                   -- helped in a shop once, and the shop's history points here. The line stays, without a name and with a number nobody has
    update users set name = null, phone = '+999' || lpad(floor(random() * 1e11)::bigint::text, 11, '0') where id = p_user;
  end;
  return true;
end $$;
grant execute on function shops_of_items(uuid[]), talks_of(uuid), shops_of_buyer(uuid), address_for_driver(text), still_open(uuid), forget_in_shop(uuid), forget_person(uuid) to app_user;
