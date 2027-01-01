-- The numbers page reads counts, never a name, a phone or a message.
grant usage on schema public to watcher;
do $$ declare f text; begin
  foreach f in array array['system_now()', 'needs_admin()'] loop
    if to_regprocedure(f) is not null then execute format('grant execute on function %s to watcher', f); end if;
  end loop;
end $$;
