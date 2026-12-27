-- The daily limit in rupees, for every copy of the server together (task 6.7).
-- Read it, then paste it into the Supabase SQL Editor and run it once. It makes one table and one function, and nothing else.
-- A reviewer ran it on Postgres 16: checks 1 and 2 pass. NOT RUN ON SUPABASE YET, so run the checks at the end there too.

create table public.daily_spend (
  day date primary key,
  rupees numeric(10, 4) not null default 0 check (rupees >= 0)
);

-- Nobody but the server. There is no policy, so row-level security refuses everyone else a second time.
alter table public.daily_spend enable row level security;
revoke all on table public.daily_spend from public, anon, authenticated;
grant select, insert, update on table public.daily_spend to service_role;

-- Adds rupees to a day, and gives back that day. Null when the day would pass the limit, and then nothing changes.
-- The update locks the row, so of two calls at the same moment the second one sees what the first one added.
-- A negative amount gives back what was not used, on the day it was taken from.
create function public.add_spend(amount numeric, most numeric, on_day date default null)
returns date
language plpgsql
security invoker
set search_path = ''
as $$
declare
  wanted date := coalesce(on_day, (now() at time zone 'Asia/Kolkata')::date);
begin
  insert into public.daily_spend (day) values (wanted) on conflict (day) do nothing;
  update public.daily_spend
    set rupees = greatest(0, rupees + amount)
    where day = wanted and (amount <= 0 or rupees + amount <= most);
  return case when found then wanted end;
end;
$$;

revoke all on function public.add_spend(numeric, numeric, date) from public, anon, authenticated;
grant execute on function public.add_spend(numeric, numeric, date) to service_role;

-- CHECKS. Run these after it, one block at a time.
-- 1. Gives today, then null, then today again:
--      select public.add_spend(30, 50);  select public.add_spend(30, 50);  select public.add_spend(-30, 50);
-- 2. Both must fail with "permission denied":
--      begin; set local role anon; select * from public.daily_spend; rollback;
--      begin; set local role anon; select public.add_spend(1, 50); rollback;
-- To take everything away again:
--      drop function public.add_spend(numeric, numeric, date); drop table public.daily_spend;
