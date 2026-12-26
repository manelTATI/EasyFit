-- EasyFit: what each account remembers (goal, body, check-up, workouts, weights, schedule), so a new phone does not ask again.
-- In Supabase, open SQL Editor, paste this whole file and run it. Running it again is safe and deletes nothing.
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data json not null check (json_typeof(data) = 'object' and octet_length(data::text) < 3000000),
  rev uuid not null default gen_random_uuid(),
  saved_at timestamptz not null default now()
);
-- Each person sees and changes only their own row. Without a login: nothing.
alter table public.profiles enable row level security;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select, delete on public.profiles to authenticated;
grant insert (data), update (data) on public.profiles to authenticated;

-- A new number for each save: a phone with an old copy can then never write over a newer one.
create or replace function public.profiles_rev() returns trigger language plpgsql set search_path = '' as $$
begin
  new.rev := gen_random_uuid();
  new.saved_at := now();
  return new;
end $$;
drop trigger if exists profiles_rev on public.profiles;
create trigger profiles_rev before insert or update on public.profiles for each row execute function public.profiles_rev();
notify pgrst, 'reload schema';
