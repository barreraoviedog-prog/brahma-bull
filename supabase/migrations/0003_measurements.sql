-- Phase 5: weekly body measurements. Only relative numbers live here; photos stay on the device
-- unless the user opts in (they then go to the private body-photos bucket, never in this table).
create table measurements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  household_id uuid not null default my_household() references households (id) on delete cascade,
  client_id text not null,
  date date not null,
  front jsonb, side jsonb, back jsonb,
  waist_cm numeric check (waist_cm > 0 and waist_cm < 300),
  height_cm int check (height_cm between 100 and 230),
  reliable boolean not null default false,
  indices jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (profile_id, client_id)
);
alter table measurements enable row level security;
create policy measurements_all on measurements for all to authenticated
  using (household_id = my_household())
  with check (household_id = my_household() and exists (select 1 from profiles p where p.id = profile_id and p.household_id = my_household()));
grant select, insert, update, delete on measurements to authenticated;
revoke all on measurements from anon;
