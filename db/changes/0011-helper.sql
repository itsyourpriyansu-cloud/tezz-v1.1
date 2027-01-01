-- The seller's helper: which pet it is, the talk with it, and every job it proposed.

alter table stores add column helper_pet text not null default 'cat' check (helper_pet in ('cat', 'lion', 'dog')),
  add column helper_name text not null default 'Mimi' check (length(helper_name) between 1 and 40),
  add column helper_moves boolean not null default true;

create table helper_talk (                                    -- 90 days, then it goes (0006)
  id bigint generated always as identity primary key,
  store_id uuid not null references stores(id), user_id uuid not null references users(id),
  asked text not null check (length(asked) between 1 and 500),
  answer jsonb not null,                                      -- the words, rows to choose from, and the ids of the jobs
  about jsonb,                                                -- what "it" means in the next sentence
  at timestamptz not null default now()
);
create index helper_talk_idx on helper_talk (store_id, user_id, id desc);
create index helper_talk_old_idx on helper_talk (at);

-- A job waits for a tap. What the person saw never changes afterwards, so a tap always means what was on the screen.
create table helper_jobs (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id), user_id uuid not null references users(id),
  tool text not null, summary text not null check (length(summary) between 1 and 400),
  shown jsonb not null,                                       -- old and new as words, a note, a warning
  input jsonb not null, was jsonb, becomes jsonb,             -- "was" is looked at again before the change, "becomes" before the undo
  final boolean not null default false,                       -- a message that went out cannot come back
  state text not null default 'waiting' check (state in ('waiting', 'done', 'undone', 'cancelled', 'failed')),
  made jsonb, why text,                                       -- made: the id of something new, for the undo. why: the reason it failed
  at timestamptz not null default now(), done_at timestamptz, undone_at timestamptz, undone_by uuid references users(id)
);
create index helper_jobs_done_idx on helper_jobs (store_id, done_at desc) where done_at is not null;
create index helper_jobs_open_idx on helper_jobs (store_id, user_id) where state = 'waiting';
create index helper_jobs_old_idx on helper_jobs (at);

create function helper_job_steps() returns trigger language plpgsql as $$
begin
  if (new.id, new.store_id, new.user_id, new.tool, new.summary, new.shown, new.input, new.final, new.at) is distinct from
     (old.id, old.store_id, old.user_id, old.tool, old.summary, old.shown, old.input, old.final, old.at)
    or new.was is distinct from old.was or new.becomes is distinct from old.becomes
    or (old.state, new.state) not in (('waiting', 'done'), ('waiting', 'cancelled'), ('waiting', 'failed'), ('done', 'undone'))
    or (new.state = 'undone' and old.final) then raise exception 'HELPER_CLOSED'; end if;
  return new;
end $$;
create trigger helper_jobs_steps before update on helper_jobs for each row execute function helper_job_steps();

select put_behind_wall('helper_talk');
select put_behind_wall('helper_jobs');
grant select, insert on helper_talk to app_user;
grant select, insert, update on helper_jobs to app_user;
