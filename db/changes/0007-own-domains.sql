-- A seller's own domain, such as shop.crumbstudio.in. It shows their shop page. Paying, orders and signing in stay on our address.

create table store_domains (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id),
  domain text not null check (length(domain) <= 253 and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$'),
  way text not null check (way in ('front', 'whole')),        -- front: a name in front, such as shop. whole: the domain itself
  code text not null unique check (code ~ '^[a-z0-9]{12}$'),  -- stands in the record they add, so the record proves whose shop it is
  state text not null default 'waiting' check (state in ('waiting', 'proved', 'on', 'broken', 'off')),
  problem text,                                               -- src/rules/domains.ts
  bad_checks int not null default 0,
  created_at timestamptz not null default now(),
  next_check_at timestamptz not null default now(),
  on_at timestamptz, broken_at timestamptz
);
-- Only a proven domain blocks others. Typing somebody else's domain blocks nobody.
create unique index store_domains_one_shop on store_domains (domain) where state in ('proved', 'on', 'broken');
create unique index store_domains_one_each on store_domains (store_id) where state <> 'off';
create index store_domains_next_idx on store_domains (next_check_at) where state <> 'off';
select put_behind_wall('store_domains');
grant select, insert, update on store_domains to app_user;

-- Asked before we know the shop, so these look over the wall. Each gives back only what is needed.
create function shop_of_host(p_host text) returns table (handle text, domain text) language sql stable security definer set search_path = public, pg_temp as $$
  select s.handle, d.domain from store_domains d join stores s on s.id = d.store_id where d.state in ('proved', 'on', 'broken')
    and (d.domain = p_host or (d.way = 'whole' and 'www.' || d.domain = p_host))
$$;
-- The next domain to look at. It is not given out again for five minutes, so two workers never look at the same one.
create function next_domain() returns table (id uuid, store_id uuid) language sql security definer set search_path = public, pg_temp as $$
  update store_domains set next_check_at = now() + interval '5 minutes' where id = (select d.id from store_domains d
    where d.state <> 'off' and d.next_check_at <= now() order by d.next_check_at limit 1 for update skip locked) returning id, store_id
$$;
grant execute on function shop_of_host(text), next_domain() to app_user;
