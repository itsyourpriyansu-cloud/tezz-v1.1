-- Who may see what. The app signs in as app_user, and app_user sees one shop at a time.

-- Every table with store_id goes through this. A later file calls it for its own new tables.
create function put_behind_wall(p_table regclass) returns void language plpgsql as $$
declare shop text := case when p_table = 'stores'::regclass then 'id' else 'store_id' end;
begin
  execute format('alter table %s enable row level security', p_table);
  execute format('create policy one_shop on %s to app_user using (%s = current_shop()) with check (%s = current_shop())', p_table, shop, shop);
end $$;
do $$ declare t regclass; begin
  for t in select c.oid::regclass from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
    and (c.relname = 'stores' or exists (select from pg_attribute a where a.attrelid = c.oid and a.attname = 'store_id' and not a.attisdropped))
  loop perform put_behind_wall(t); end loop;
end $$;

-- What is missing from the wall, and whether this login could look over it. The app refuses to start when there is one line.
create function tables_without_wall() returns table (name text) language sql stable as $$
  select c.relname::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity
    and (c.relname = 'stores' or exists (select from pg_attribute a where a.attrelid = c.oid and a.attname = 'store_id' and not a.attisdropped))
  union all select 'this login sees everything' from pg_roles r where r.rolname = current_user and (r.rolsuper or r.rolbypassrls)
  union all select 'this login owns ' || c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and pg_get_userbyid(c.relowner) = current_user
$$;

grant usage on schema public to app_user;
grant select, insert, update on all tables in schema public to app_user;
grant usage on all sequences in schema public to app_user;
revoke all on pickup_places, limits, kept_names from app_user;
revoke insert, update on desk_people from app_user;
grant update (last_step) on desk_people to app_user;
revoke update on audit_log, order_events from app_user;
revoke insert on stores from app_user;                        -- only open_shop() makes a shop, always with an owner
grant delete on sign_in_codes, sessions, store_members, day_holds, notices, alerts to app_user;
do $$ begin
  if to_regclass('database_changes') is not null then revoke all on database_changes from app_user; end if;
end $$;

-- ── the desk. Counts and names of shops, never a buyer ──
create function desk_shops() returns table (id uuid, handle text, name text, kind text, status text, city text, fssai text, fssai_ends_on date, asked_at timestamptz, waiting boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.id, s.handle, s.name, s.kind, s.status, s.city, s.fssai, s.fssai_ends_on, c.asked_at, c.status = 'waiting' from stores s
  left join lateral (select * from shop_checks where store_id = s.id order by asked_at desc limit 1) c on true
  order by c.status = 'waiting' desc nulls last, c.asked_at desc nulls last limit 200
$$;
create function alerts_this_month(p_store uuid) returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select count(*) from alerts where status = 'sent' and at >= date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata' and (p_store is null or store_id = p_store)
$$;
create function needs_admin() returns table (what text, n bigint) language sql stable security definer set search_path = public, pg_temp as $$
  select 'shops_waiting', count(*) from shop_checks where status = 'waiting'
  union all select 'problems_open', count(*) from problems where seen_at is null
  union all select 'refunds_failed', count(*) from refunds where status = 'failed'
  union all select 'danger_open', count(*) from notices where event in ('danger', 'hurt') and done_at is null and for_role = 'shop'
$$;
create function system_now() returns table (what text, n bigint) language sql stable security definer set search_path = public, pg_temp as $$
  select 'database_bytes', pg_database_size(current_database())
  union all select 'database_lines', count(*) from pg_stat_activity where datname = current_database()
  union all select 'jobs_waiting', count(*) from jobs where done_at is null and run_at < now() - interval '10 minutes'
  union all select 'oldest_job_seconds', coalesce(max(extract(epoch from now() - run_at))::bigint, 0) from jobs where done_at is null and run_at < now()
  union all select 'shops_live', count(*) from stores where status = 'live'
  union all select 'orders_today', count(*) from orders where created_at > now() - interval '1 day' and state not in ('pending_payment', 'expired')
  union all select 'alerts_this_month', alerts_this_month(null)
$$;

-- ── the clock. The worker asks every minute which shops have something to end, and then does one shop after the other ──
create function shops_with_timers() returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  select store_id from orders where state = 'pending_payment' and pay_until < now()
  union select store_id from payments where status = 'claimed' and claimed_at < now() - interval '3 hours'
  union select store_id from quotes where status = 'sent' and ends_at < now()
  union select store_id from date_questions where status = 'asked' and ends_at < now()
  union select store_id from orders o where state = 'confirmed' and checked_at is null and due_at between now() and now() + interval '48 hours' and created_at < now() - interval '1 day'
    and not exists (select from notices n where n.event = 'please_check' and n.about_id = o.id)
$$;
-- Runs inside one shop, as the app itself, in one short step. A fault in one shop stops no other.
create function run_timers() returns jsonb language plpgsql as $$
declare s uuid := current_shop(); r record; unpaid int := 0; claims int := 0; quotes_over int := 0; dates_over int := 0; begin
  -- A claim nobody looked at: first a reminder, and after a day it ends. The buyer can say it again, and the owner hears it again.
  for r in select p.id, p.order_id from payments p where p.store_id = s and p.status = 'claimed' and p.claimed_at < now() - interval '3 hours' loop
    perform tell('owner', 'claim_waiting', r.id, r.order_id, null, null, true);
  end loop;
  for r in select p.id, p.order_id from payments p join orders o on o.id = p.order_id where p.store_id = s and p.status = 'claimed' and p.claimed_at < now() - interval '1 day' order by o.id for update of o skip locked loop
    update payments set status = 'failed' where id = r.id and status = 'claimed';
    update notices set done_at = now() where about_id = r.id and event in ('claimed', 'claim_waiting') and done_at is null;
    perform tell('buyer', 'not_found', r.id, r.order_id, null, null, true);
    claims := claims + 1;
  end loop;
  -- With a bank a little longer, because its answer may be on the way.
  -- One order that gives days back in each step, so days are always locked in the order of the calendar. The worker asks again until none is left.
  select o.id into r from orders o where o.store_id = s and o.state = 'pending_payment'
    and o.pay_until < now() - case when exists (select from payments p where p.order_id = o.id and p.at_bank) then interval '3 minutes' else interval '0' end
    and not exists (select from payments p where p.order_id = o.id and p.status = 'claimed') order by o.id limit 1 for update skip locked;
  if found then
    update orders set state = 'expired' where id = r.id;
    unpaid := 1;
    perform say_news(r.id);
  end if;
  for r in update quotes set status = 'ended' where store_id = s and status = 'sent' and ends_at < now() returning id loop
    quotes_over := quotes_over + 1;
    perform say_news(r.id);
  end loop;
  for r in select q.id, q.order_id, (q.new_due_at at time zone 'Asia/Kolkata')::date as new_day, (o.due_at at time zone 'Asia/Kolkata')::date as old_day
    from date_questions q join orders o on o.id = q.order_id where unpaid = 0 and q.store_id = s and q.status = 'asked' and q.ends_at < now() order by o.id limit 1 for update of o skip locked loop
    update date_questions set status = 'ended' where id = r.id and status = 'asked';
    if not found then continue; end if;
    dates_over := dates_over + 1;
    if r.new_day <> r.old_day then perform free_day(r.order_id, r.new_day); end if;
    perform tell('shop', 'date_no_answer', r.id, r.order_id, null, null, true);
  end loop;
  for r in select id from orders where store_id = s and state = 'confirmed' and checked_at is null and due_at between now() and now() + interval '48 hours' and created_at < now() - interval '1 day' loop
    perform tell('buyer', 'please_check', r.id, r.id, null, null, true);          -- once, because a notice is written once
  end loop;
  return jsonb_build_object('unpaid', unpaid, 'claims', claims, 'quotes', quotes_over, 'dates', dates_over);
end $$;
-- Old things go, a few thousand at a time. Gives back the photos whose files have to go too.
create function delete_old() returns setof uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare old text[];
begin
  foreach old slice 1 in array array[['sign_in_codes', 'ends_at < now() - interval ''1 day'''], ['sessions', 'ends_at < now()'], ['limits', 'ends_at < now()'],
    ['links', 'ends_at < now() - interval ''30 days'''], ['notices', 'made_at < now() - interval ''62 days'''],      -- alerts go with them, and a month has to be counted
    ['jobs', 'done_at < now() - interval ''30 days'''], ['bank_news', 'at < now() - interval ''90 days'''], ['problems', 'at < now() - interval ''90 days'''],
    ['helper_talk', 'at < now() - interval ''90 days'''], ['helper_jobs', 'at < now() - interval ''90 days'''],
    ['meta_news', 'at < now() - interval ''7 days'''], ['outbox', 'done_at < now() - interval ''60 days'''], ['comments', 'at < now() - interval ''90 days'''], ['flow_runs', 'created_at < now() - interval ''1 year''']] loop
    execute format('delete from %I where ctid in (select ctid from %I where %s limit 5000)', old[1], old[1], old[2]);
  end loop;
  return query delete from media where id in (select m.id from media m where m.delete_after < now() and not exists (select from messages x where x.photo = m.id) limit 500) returning id;      -- one that a talk still shows would stop all cleaning
end $$;
-- PostgreSQL lets everybody call every function. Here only app_user may, in later files too.
revoke execute on all functions in schema public from public;
alter default privileges in schema public revoke execute on functions from public;
grant execute on all functions in schema public to app_user;
revoke execute on function put_behind_wall(regclass) from app_user;
-- The numbers page signs in as watcher. It can count, and nothing else.
do $$ begin
  if exists (select from pg_roles where rolname = 'watcher') then
    grant usage on schema public to watcher;
    grant execute on function needs_admin(), system_now() to watcher;
  end if;
end $$;
