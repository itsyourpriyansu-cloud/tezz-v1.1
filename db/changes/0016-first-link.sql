-- A sign-in link for a tester we know, made only on the server (ops/server/first-link.sh). It works once, for one person on one side.
-- The app may look for a link and use it up. It has no right to make one, so no address of the website can.
create table first_links (
  user_id uuid not null references users(id) on delete cascade,
  side text not null check (side in ('seller', 'desk')),
  token_hash text not null unique,                            -- never the link itself
  ends_at timestamptz not null,
  primary key (user_id, side)                                 -- a newer link takes the place of the older one
);
grant select, delete on first_links to app_user;
-- Somebody who deletes their account can leave a line without a number behind (0013). No link may open that one.
create function end_first_links() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin delete from first_links where user_id = new.id; return null; end $$;
create trigger users_end_first_links after update of phone on users for each row when (old.phone is distinct from new.phone) execute function end_first_links();
