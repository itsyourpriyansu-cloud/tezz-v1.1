-- Facebook and WhatsApp beside Instagram, in the same tables and the same lines. Where an older name says "instagram", read "at Meta".

-- A shop has one account at each channel, and an account belongs to one shop.
alter table channel_accounts drop constraint channel_accounts_channel_check, add constraint channel_accounts_channel_check check (channel in ('instagram', 'facebook', 'whatsapp')),
  alter column channel drop default,
  add column home_id text,                                    -- WhatsApp: the business account that the number stands in. Without it nobody can end the connection
  add column by_id text;                                      -- who allowed it, by their number at our app. For "delete what you have about me"
drop index one_shop_for_an_account;
drop index one_account_for_a_shop;
create unique index one_shop_for_an_account on channel_accounts (channel, external_id) where state <> 'off';
create unique index one_account_for_a_shop on channel_accounts (store_id, channel) where state <> 'off';

-- A person has another number at each channel. Only WhatsApp can also give a phone number, and only with that two rows become one person.
alter table customers drop constraint customers_check, add column facebook_id text, add column whatsapp_id text,
  add unique (store_id, facebook_id), add unique (store_id, whatsapp_id),
  add constraint customers_check check (num_nonnulls(phone, instagram_id, facebook_id, whatsapp_id) >= 1 and num_nonnulls(instagram_id, facebook_id, whatsapp_id) <= 1),
  add column there_id text generated always as (coalesce(instagram_id, facebook_id, whatsapp_id)) stored;      -- the one they have
create index customers_there_idx on customers (store_id, there_id) where there_id is not null;

alter table chats add column there text;                      -- where an answer goes: their number at Meta, or the phone number WhatsApp gave us last
alter index one_chat_on_instagram rename to one_chat_at_meta;
-- On WhatsApp the number is theirs for certain, so that talk is proven too. It stands beside the one on our own page.
drop index one_proven_chat;
create unique index one_proven_chat on chats (customer_id) where proven and account_id is null;

alter table messages add column changed text check (changed in ('edited', 'deleted'));       -- in the other app, by the person who wrote it
alter table outbox add column arrived_at timestamptz;         -- WhatsApp says when it is on their phone

drop function keep_news(text, text, jsonb);
create function keep_news(p_channel text, p_external text, p_print text, p_entry jsonb) returns boolean language sql security definer set search_path = public, pg_temp as $$
  with new as (insert into meta_news (store_id, account_id, print, entry) select store_id, id, p_print || ':' || id, p_entry from channel_accounts
    where channel = p_channel and p_external in (external_id, home_id) and state <> 'off' on conflict (print) do nothing returning 1) select exists (select from new)
$$;

-- "Delete what you have about me", for one buyer of one shop: talks, comments, what waits to go out, and news nobody has read yet. Orders are not touched here.
create function forget_talks(p_customer uuid) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare shop uuid := current_shop(); them text[]; talks uuid[]; runs uuid[]; said uuid[];
begin
  perform from customers where id = p_customer and store_id = shop for update;
  if not found then return; end if;
  perform from chats where customer_id = p_customer and store_id = shop order by id for update;                 -- a message that is being written now goes too
  talks := array(select id from chats where customer_id = p_customer and store_id = shop);
  them := array(select x from (select unnest(array[there_id, ltrim(phone, '+')]) from customers where id = p_customer union select person_id from flow_runs where chat_id = any(talks)
    union select k.from_id from outbox o join comments k on k.id = o.comment_id where o.chat_id = any(talks)) all_names (x) where x is not null);
  said := array(select id from comments where store_id = shop and from_id = any(them));
  runs := array(select id from flow_runs where store_id = shop and (person_id = any(them) or chat_id = any(talks)));
  update media set delete_after = now() where store_id = shop and id in (select photo from messages where chat_id = any(talks));
  delete from outbox where store_id = shop and (chat_id = any(talks) or comment_id = any(said) or run_id = any(runs));
  update notices set done_at = now() where store_id = shop and done_at is null and (chat_id = any(talks) or about_id = any(said));
  update flow_runs set person_id = 'gone:' || id, chat_id = null, comment_id = null where id = any(runs);          -- so the seller's counts of orders stay right
  delete from comments where id = any(said);
  delete from messages where chat_id = any(talks);
  delete from links where kind = 'chat' and about_id = any(talks);
  delete from chats where id = any(talks);
  delete from meta_news n where store_id = shop and done_at is null and exists (select from unnest(them) x where position('"' || x || '"' in n.entry::text) > 0);
  update customers set instagram_id = null, facebook_id = null, whatsapp_id = null where id = p_customer and phone is not null;
  -- Known only from a talk: then nothing is left to keep.
  begin delete from customers where id = p_customer and phone is null; exception when foreign_key_violation then update customers set name = 'Somebody' where id = p_customer; end;
end $$;
-- The same, asked for at Meta: whoever has this number there, as a buyer of any shop, or as the one who connected an account.
create function known_at_meta(p_id text) returns table (store_id uuid, customer_id uuid, account_id uuid) language sql stable security definer set search_path = public, pg_temp as $$
  select store_id, id, null::uuid from customers where there_id = p_id
  union all select store_id, null, id from channel_accounts where p_id in (by_id, external_id) and state <> 'off'
  union all (select store_id, null::uuid, null::uuid from comments where from_id = p_id union select store_id, null::uuid, null::uuid from flow_runs where person_id = p_id)
$$;
-- Somebody who only wrote under a post.
create function forget_comments(p_id text) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare shop uuid := current_shop(); said uuid[] := array(select id from comments where store_id = shop and from_id = p_id); runs uuid[] := array(select id from flow_runs where store_id = shop and person_id = p_id);
begin
  delete from outbox where store_id = shop and (comment_id = any(said) or run_id = any(runs));
  update notices set done_at = now() where store_id = shop and done_at is null and about_id = any(said);
  update flow_runs set person_id = 'gone:' || id, chat_id = null, comment_id = null where id = any(runs);
  delete from comments where id = any(said);
  delete from meta_news n where store_id = shop and done_at is null and position('"' || p_id || '"' in n.entry::text) > 0;
end $$;
-- Two numbers can stand in one business account. Meta's news about it ends only with the last one.
create function home_in_use(p_home text) returns boolean language sql stable security definer set search_path = public, pg_temp as $$ select exists (select from channel_accounts where home_id = p_home and state = 'on') $$;
create index customers_at_meta_idx on customers (there_id) where there_id is not null;
grant execute on function keep_news(text, text, text, jsonb), forget_talks(uuid), known_at_meta(text), forget_comments(text), home_in_use(text) to app_user;
-- Who wrote on WhatsApp. The phone number there is certain, so it finds somebody the shop knows from an order. Without one we know only Meta's number for this person,
-- and when the phone number comes later, the talk moves to the one it belongs to.
create function customer_on_whatsapp(p_id text, p_phone text, p_name text) returns uuid language plpgsql as $$
declare hidden customers; known customers; found_id uuid;
begin
  select * into hidden from customers where whatsapp_id = p_id for update;
  if p_phone is not null then select * into known from customers where phone = p_phone for update; end if;
  if hidden.id is not null and (known.id is null or hidden.phone is not null) then
    if p_phone is not null and hidden.phone is null then update customers set phone = p_phone where id = hidden.id; end if;
    return hidden.id;
  end if;
  if hidden.id is not null then
    update customers set whatsapp_id = 'joined:' || known.id || ':' || id, name = 'A buyer' where id = hidden.id;      -- found again when the one it belongs to is deleted
    update chats set customer_id = known.id where customer_id = hidden.id and account_id is not null and not exists (select from chats x where x.customer_id = known.id and x.account_id is not null);
  end if;
  if known.id is not null then update customers set whatsapp_id = p_id where id = known.id; return known.id; end if;
  insert into customers (store_id, phone, whatsapp_id, name) values (current_shop(), p_phone, p_id, p_name)
    on conflict (store_id, phone) do update set whatsapp_id = excluded.whatsapp_id returning id into found_id;
  return found_id;
end $$;
grant execute on function customer_on_whatsapp(text, text, text) to app_user;
insert into kept_names (name) values ('facebook'), ('whatsapp') on conflict do nothing;
