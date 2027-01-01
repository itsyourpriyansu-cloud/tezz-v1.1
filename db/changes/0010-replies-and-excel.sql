-- The page with all replies, the shop's own questions, and taking back the last Excel file.

alter table messages add column prepared boolean not null default false;      -- a person sent it, and the AI had written it
create index messages_sent_idx on messages (store_id, at desc) where who = 'shop';

-- Topics that begin with own_ are questions the seller added. The others come with the kind of shop.
alter table store_answers add column ways text[] not null default '{}' check (cardinality(ways) <= 2);     -- the same question in other words
grant delete on store_answers to app_user;

-- What the last file changed, so it can go back. The next file takes its place.
create table excel_undo (
  store_id uuid primary key references stores(id),
  at timestamptz not null default now(),
  person uuid not null references users(id),
  rows jsonb not null
);
select put_behind_wall('excel_undo');
grant select, insert, update, delete on excel_undo to app_user;
