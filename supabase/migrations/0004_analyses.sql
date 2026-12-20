-- Phase 6: AI reports. Only the JSON report is stored (never photos: they travel in the request and are discarded).
create table analyses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  household_id uuid not null default my_household() references households (id) on delete cascade,
  measurement_client_id text not null,
  report jsonb not null,
  model text not null,
  created_at timestamptz not null default now(),
  unique (profile_id, measurement_client_id)
);
alter table analyses enable row level security;
create policy analyses_all on analyses for all to authenticated
  using (household_id = my_household())
  with check (household_id = my_household() and exists (select 1 from profiles p where p.id = profile_id and p.household_id = my_household()));
grant select, insert, update, delete on analyses to authenticated;
revoke all on analyses from anon;

alter table programs add column analysis_id uuid references analyses (id) on delete set null;
