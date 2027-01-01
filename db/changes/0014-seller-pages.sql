-- The seller's pages: own tasks with an hour, days with other hours, notes about a buyer, and which news each person wants.

-- ── own tasks ──
-- A task that comes again is one line. Ticking it moves it to its next day, counted from the first one, so the 31st comes back after February.
alter table tasks add column at_time time, add column minutes smallint check (minutes between 5 and 720), add column note text check (length(note) between 1 and 1000),
  add column repeats text check (repeats in ('day', 'week', 'month')), add column weekdays smallint[] not null default '{}' check (weekdays <@ '{0,1,2,3,4,5,6}'), add column first_day date,
  add column remind_before smallint check (remind_before between 0 and 2880), add column remind_at timestamptz,      -- when it rings next, worked out by the app
  add constraint tasks_hour_has_day check (at_time is null or day is not null), add constraint tasks_length_has_hour check (minutes is null or at_time is not null),
  add constraint tasks_repeat_has_day check (repeats is null or (day is not null and first_day is not null and order_id is null)),
  add constraint tasks_reminder_has_day check (remind_before is null or day is not null), add constraint tasks_weekdays_only_weekly check (weekdays = '{}' or coalesce(repeats = 'week', false)),
  add constraint tasks_of_one_shop unique (store_id, id);
create index tasks_remind_idx on tasks (remind_at) where remind_at is not null;
create index tasks_order_idx on tasks (order_id) where order_id is not null;
grant delete on tasks to app_user;

create table task_skips (                                     -- a day on which a task that repeats is left out, or was done before its day
  store_id uuid not null, task_id uuid not null, day date not null,
  primary key (task_id, day), foreign key (store_id, task_id) references tasks (store_id, id) on delete cascade
);
select put_behind_wall('task_skips');
grant select, insert, delete on task_skips to app_user;

-- ── hours, and single days ──
alter table stores add column break_from time, add column break_until time,
  add column other_hours jsonb not null default '{}' check (length(other_hours::text) < 400),       -- {"0": ["10:00", "14:00"]}: Sunday is shorter
  add constraint stores_break check ((break_from is null) = (break_until is null) and break_from < break_until);
alter table store_days add column opens time, add column closes time, add column notice_hours smallint check (notice_hours between 0 and 2160),       -- before a festival
  add constraint store_days_hours check ((opens is null) = (closes is null) and opens < closes);

-- ── one buyer, seen from one shop ──
alter table customers add column note text check (length(note) between 1 and 1000), add column pay_all_first boolean not null default false;
-- Somebody who asked to be forgotten is forgotten here too.
create function forget_note() returns trigger language plpgsql as $$ begin new.note := null; return new; end $$;
create trigger customers_forget_note before update of gone_at on customers for each row when (new.gone_at is not null) execute function forget_note();

-- ── which news a person wants ──
alter table store_members add column muted text[] not null default '{}' check (cardinality(muted) <= 20), add column sound boolean not null default false;
alter table notices add column task_id uuid, add column task_day date, add foreign key (store_id, task_id) references tasks (store_id, id) on delete set null (task_id);
create index notices_task_idx on notices (task_id) where task_id is not null;

-- Somebody came, or the order ended: nobody has to decide any more.
create function no_longer_waiting() returns trigger language plpgsql as $$
begin
  update notices set done_at = now() where order_id = new.id and event in ('not_collected', 'nobody_came') and done_at is null;
  return null;
end $$;
create trigger orders_no_longer_waiting after update of state, due_at on orders for each row when (old.state = 'ready' and (new.state <> old.state or new.due_at <> old.due_at)) execute function no_longer_waiting();

-- ── the clock ──
create index orders_ready_idx on orders (due_to) where state = 'ready';
-- One number for each step before the end: 30 days, 7 days, 1 day, and the end itself.
create function licence_step(p_store uuid, p_ends date) returns uuid language sql stable as $$
  select md5(p_store || ':' || p_ends || ':' || case when left_days < 0 then 'over' when left_days <= 1 then '1' when left_days <= 7 then '7' else '30' end)::uuid
  from (select p_ends - (now() at time zone 'Asia/Kolkata')::date left_days) x
$$;
-- Shops in which something has to be said now. Each thing is said once, because a notice is written once.
create function shops_to_remind() returns setof uuid language sql stable security definer set search_path = public, pg_temp as $$
  select store_id from tasks where remind_at <= now()
  union select o.store_id from orders o where o.state = 'ready' and o.handover <> 'courier' and o.due_to between now() - interval '14 days' and now() - interval '1 hour'
    and not exists (select from notices n where n.about_id = o.id and n.event = case when o.due_to < now() - interval '24 hours' then 'nobody_came' else 'not_collected' end)
  union select s.id from stores s where s.status in ('live', 'paused') and s.fssai_ends_on <= (now() at time zone 'Asia/Kolkata')::date + 30
    and not exists (select from notices n where n.event in ('licence_ends', 'licence_over') and n.about_id = licence_step(s.id, s.fssai_ends_on))
  union select w.store_id from order_work w join orders o on o.id = w.order_id where extract(hour from now() at time zone 'Asia/Kolkata') = 20 and w.done_at is null
    and w.work_on = (now() at time zone 'Asia/Kolkata')::date + 1 and o.state in ('confirmed', 'in_progress')
    and not exists (select from notices n where n.event = 'kitchen' and n.about_id = md5(w.store_id || ':' || w.work_on)::uuid)
$$;
grant execute on function licence_step(uuid, date), shops_to_remind() to app_user;
