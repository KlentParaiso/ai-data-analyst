-- Daily usage counters for the free-model proxy (and, in Phase 2, the demo database).
create table public.usage_counters (
  key_hash text not null,                       -- '*' = global counter; otherwise sha256(ip|secret|day)
  day date not null default current_date,
  kind text not null check (kind in ('llm', 'demo_sql')),
  count int not null default 0,
  primary key (key_hash, day, kind)
);
alter table public.usage_counters enable row level security; -- no policies: invisible to the public API
revoke all on table public.usage_counters from anon, authenticated;

-- Counts one call and says whether it is allowed. The visitor's own limit is checked first, so
-- someone who keeps trying after their limit cannot use up the shared limit for everyone else.
create function public.take_quota(p_key text, p_kind text, p_visitor_limit int, p_global_limit int)
returns table(status text, remaining int)
language plpgsql security definer set search_path = public as $$
declare g int; v int;
begin
  insert into usage_counters(key_hash, kind, count) values (p_key, p_kind, 1)
    on conflict (key_hash, day, kind) do update set count = usage_counters.count + 1
    returning count into v;
  if v > p_visitor_limit then return query select 'visitor'::text, 0; return; end if;
  insert into usage_counters(key_hash, kind, count) values ('*', p_kind, 1)
    on conflict (key_hash, day, kind) do update set count = usage_counters.count + 1
    returning count into g;
  if g > p_global_limit then return query select 'global'::text, 0; return; end if;
  return query select 'ok'::text, p_visitor_limit - v;
end $$;
revoke all on function public.take_quota(text, text, int, int) from public, anon, authenticated;

-- Called weekly by GitHub Actions so the free project is never paused; also prunes old counters.
-- shortcut: rows are kept 7 days; fine at 400 calls/day.
create function public.keepalive() returns timestamptz
language sql security definer set search_path = public as $$
  delete from usage_counters where day < current_date - 7;
  select now();
$$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon;
