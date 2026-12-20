-- ===== supabase/migrations/0001_init.sql =====
-- BRHAMA BULL · fase 4. Un "hogar" por cuenta; todo pertenece a un hogar y RLS lo aísla (SPEC §5, §15).

create table households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table household_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  household_id uuid not null references households (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- The household of the signed-in user. SECURITY DEFINER so policies can read membership without recursing into RLS.
create function my_household() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from household_members where user_id = auth.uid()
$$;

create table household_settings (
  household_id uuid primary key references households (id) on delete cascade,
  music_folder_ids jsonb not null default '{}'::jsonb,       -- {memo: folderId, jahziel: folderId}
  couple_space_m jsonb not null default '[1.5, 1.5]'::jsonb,
  updated_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null default my_household() references households (id) on delete cascade,
  slug text not null check (slug in ('memo', 'jahziel')),
  name text not null,
  theme text not null check (theme in ('memo', 'jahziel')),
  goal text not null default '',
  emphasis jsonb not null default '{}'::jsonb,
  height_cm int check (height_cm between 100 and 230),
  level text not null check (level in ('principiante', 'intermedio')),
  limitations_text text,
  onboarded_at date,
  updated_at timestamptz not null default now(),
  unique (household_id, slug)
);

create table equipment (
  profile_id uuid primary key references profiles (id) on delete cascade,
  household_id uuid not null default my_household() references households (id) on delete cascade,
  dumbbells jsonb not null default '[]'::jsonb,              -- [{kg, pairs, adjustable}]
  barbell jsonb,                                             -- {barKg, plates:[{kg,count}]}
  mat boolean not null default true,
  bench boolean not null default false,
  sturdy_chair boolean not null default false,
  space_m jsonb not null default '[3, 1.5]'::jsonb,
  updated_at timestamptz not null default now()
);

-- One current program per profile (history of programs arrives with the monthly analysis, phase 6).
create table programs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references profiles (id) on delete cascade,
  household_id uuid not null default my_household() references households (id) on delete cascade,
  start_date date not null,
  weeks jsonb not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table couple_sessions (
  id uuid primary key,
  household_id uuid not null default my_household() references households (id) on delete cascade,
  date date not null,
  duration_s int,
  created_at timestamptz not null default now()
);

-- A couple session has two session_logs (one per profile) pointing at the same couple_sessions row.
create table session_logs (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  household_id uuid not null default my_household() references households (id) on delete cascade,
  client_id text not null,                                   -- stable id made on the device: re-sending never duplicates
  date date not null,
  day_key text not null,
  week int not null,
  sets_done jsonb not null default '[]'::jsonb,
  duration_s int,
  completed boolean not null,
  mode text not null check (mode in ('solo', 'pareja')),
  couple_session_id uuid references couple_sessions (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (profile_id, client_id)
);

-- First sign-in: creates the household for the caller (idempotent).
create function create_household() returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select household_id into h from household_members where user_id = auth.uid();
  if h is not null then return h; end if;
  insert into households default values returning id into h;
  insert into household_members (user_id, household_id) values (auth.uid(), h);
  insert into household_settings (household_id) values (h);
  return h;
end $$;

-- Row level security: every row belongs to the caller's household.
alter table households enable row level security;
alter table household_members enable row level security;
alter table household_settings enable row level security;
alter table profiles enable row level security;
alter table equipment enable row level security;
alter table programs enable row level security;
alter table couple_sessions enable row level security;
alter table session_logs enable row level security;

create policy households_read on households for select to authenticated using (id = my_household());
create policy members_read on household_members for select to authenticated using (user_id = auth.uid());
create policy settings_all on household_settings for all to authenticated
  using (household_id = my_household()) with check (household_id = my_household());
create policy profiles_all on profiles for all to authenticated
  using (household_id = my_household()) with check (household_id = my_household());
create policy equipment_all on equipment for all to authenticated
  using (household_id = my_household()) with check (household_id = my_household() and exists (select 1 from profiles p where p.id = profile_id and p.household_id = my_household()));
create policy programs_all on programs for all to authenticated
  using (household_id = my_household()) with check (household_id = my_household() and exists (select 1 from profiles p where p.id = profile_id and p.household_id = my_household()));
create policy couple_all on couple_sessions for all to authenticated
  using (household_id = my_household()) with check (household_id = my_household());
create policy logs_all on session_logs for all to authenticated
  using (household_id = my_household()) with check (household_id = my_household() and exists (select 1 from profiles p where p.id = profile_id and p.household_id = my_household()));

-- Nothing is reachable without signing in.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on profiles, equipment, programs, couple_sessions, session_logs, household_settings to authenticated;
grant select on households, household_members to authenticated;
revoke all on function create_household() from public, anon;
grant execute on function create_household() to authenticated;

-- ===== supabase/migrations/0002_storage.sql =====
-- Private bucket for body photos (phase 5). Path: {household}/{profile}/{yyyy-mm-dd}/{front|side|back}.jpg
-- Never public: the app reads through signed URLs of at most 5 minutes (createSignedUrl(path, 300)).
insert into storage.buckets (id, name, public) values ('body-photos', 'body-photos', false) on conflict (id) do update set public = false;

create policy "body-photos read own household" on storage.objects for select to authenticated
  using (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
create policy "body-photos insert own household" on storage.objects for insert to authenticated
  with check (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
create policy "body-photos update own household" on storage.objects for update to authenticated
  using (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);
create policy "body-photos delete own household" on storage.objects for delete to authenticated
  using (bucket_id = 'body-photos' and (storage.foldername(name))[1] = my_household()::text);

-- ===== supabase/migrations/0003_measurements.sql =====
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

-- ===== supabase/migrations/0004_analyses.sql =====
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

-- ===== supabase/migrations/0005_correctives.sql =====
-- Body analysis v2: posture correctives chosen by the analysis (ids of catalog drills, e.g. ["gato-vaca"]).
alter table profiles add column if not exists correctives jsonb not null default '[]'::jsonb;

