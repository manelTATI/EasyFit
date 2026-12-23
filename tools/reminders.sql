-- EasyFit reminders. Do not paste this file: run "npm run push-setup", which fills in the address and the secret.
-- Running it again is safe.
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- One row for each phone. Only the gym days, time and time zone: no health data.
create table if not exists public.reminders (
  endpoint text primary key check (length(endpoint) < 1000 and endpoint like 'https://%'),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  days smallint[] not null check (cardinality(days) <= 7 and days <@ array[1,2,3,4,5,6,7]::smallint[]), -- 1 = Monday
  mins smallint not null check (mins between 0 and 1439), -- workout time, minutes after midnight
  lead smallint not null check (lead between 0 and 60),
  tz text not null check (length(tz) < 64),
  skip date, -- already trained that day
  sent_lead date,
  sent_morning date,
  seen timestamptz not null default now()
);
alter table public.reminders enable row level security;
drop policy if exists "own reminders" on public.reminders;
create policy "own reminders" on public.reminders for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.reminders from anon;
grant select, insert, update, delete on public.reminders to authenticated;

create or replace function public.reminders_check() returns trigger language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.tz; -- a wrong time zone stops here, not in the timer
  new.seen := now();
  if tg_op = 'INSERT' and (select count(*) from public.reminders r where r.user_id = new.user_id and r.endpoint <> new.endpoint) >= 10 then
    raise exception 'too many phones';
  end if;
  return new;
end $$;
drop trigger if exists reminders_check on public.reminders;
create trigger reminders_check before insert or update of endpoint, user_id, days, mins, lead, tz, skip on public.reminders for each row execute function public.reminders_check();

create schema if not exists easyfit_private;
revoke all on schema easyfit_private from public;

-- Who gets a reminder now, each one only once. A reminder can be up to 15 minutes late, never later.
create or replace function easyfit_private.due(at timestamptz) returns setof text language sql set search_path = '' as $$
  with hit as (
    select r.endpoint, o.day
    from public.reminders r
    cross join lateral (select (at at time zone r.tz) + make_interval(mins => r.lead) as t) x
    cross join lateral (values (x.t::date), (x.t::date - 1)) o(day)
    where extract(isodow from o.day)::smallint = any(r.days)
      and x.t >= o.day + make_interval(mins => r.mins) and x.t < o.day + make_interval(mins => r.mins + 15)
      and r.sent_lead is distinct from o.day and r.skip is distinct from o.day
  ), a as (
    update public.reminders r set sent_lead = hit.day from hit where r.endpoint = hit.endpoint returning r.endpoint
  ), b as (
    -- 8 in the morning: you have a workout today.
    update public.reminders r set sent_morning = (at at time zone r.tz)::date
    where extract(isodow from at at time zone r.tz)::smallint = any(r.days)
      and (at at time zone r.tz)::time >= '08:00' and (at at time zone r.tz)::time < '08:15'
      and r.mins - 480 > r.lead
      and r.sent_morning is distinct from (at at time zone r.tz)::date and r.skip is distinct from (at at time zone r.tz)::date
    returning r.endpoint
  )
  select endpoint from a union select endpoint from b;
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
