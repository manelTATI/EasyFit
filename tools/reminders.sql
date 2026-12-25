-- EasyFit reminders. Do not paste this file: run "npm run push-setup", which fills in the address and the secret.
-- Running it again is safe.
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- The first version kept days and one time. Phones send their new list the next time EasyFit opens.
do $$ begin
  if to_regclass('public.reminders') is not null and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'reminders' and column_name = 'times') then
    drop table public.reminders;
  end if;
end $$;

-- One row for each phone. Only the moments to send a reminder: not what is planned, no health data.
create table if not exists public.reminders (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint like 'https://%'),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  times timestamptz[] not null check (cardinality(times) <= 120 and array_position(times, null) is null),
  seen timestamptz not null default now()
);
alter table public.reminders enable row level security;
drop policy if exists "own reminders" on public.reminders;
create policy "own reminders" on public.reminders for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.reminders from anon;
grant select, insert, update, delete on public.reminders to authenticated;

create or replace function public.reminders_check() returns trigger language plpgsql set search_path = '' as $$
begin
  new.seen := now();
  if tg_op = 'INSERT' and (select count(*) from public.reminders r where r.user_id = new.user_id and r.endpoint <> new.endpoint) >= 10 then
    raise exception 'too many phones';
  end if;
  return new;
end $$;
drop trigger if exists reminders_check on public.reminders;
create trigger reminders_check before insert or update of endpoint, user_id, times on public.reminders for each row execute function public.reminders_check();

create schema if not exists easyfit_private;
revoke all on schema easyfit_private from public;

-- Who gets a reminder now, each one only once. A reminder can be up to 15 minutes late, never later.
create or replace function easyfit_private.due(at timestamptz) returns setof text language sql set search_path = '' as $$
  with old as (
    select r.endpoint, r.times from public.reminders r where exists (select 1 from unnest(r.times) t where t <= at) for update
  ), upd as (
    -- What has passed goes out of the list, so it can never be sent twice.
    update public.reminders r set times = array(select t from unnest(old.times) t where t > at order by t) from old where r.endpoint = old.endpoint
    returning r.endpoint
  )
  select old.endpoint from old join upd using (endpoint) where exists (select 1 from unnest(old.times) t where t <= at and t > at - interval '15 minutes');
$$;
create or replace function easyfit_private.send_reminders() returns void language plpgsql security definer set search_path = '' as $$
declare list jsonb;
begin
  select jsonb_agg(e) into list from easyfit_private.due(now()) e;
  if list is not null then
    perform net.http_post(
      url := '__URL__/api/push',
      body := jsonb_build_object('endpoints', list),
      headers := jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer __SECRET__'),
      timeout_milliseconds := 10000);
  end if;
  delete from public.reminders where seen < now() - interval '90 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
end $$;
revoke all on all functions in schema easyfit_private from public;

select cron.schedule('easyfit-reminders', '*/5 * * * *', 'select easyfit_private.send_reminders()');
