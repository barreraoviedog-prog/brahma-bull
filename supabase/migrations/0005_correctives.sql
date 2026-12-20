-- Body analysis v2: posture correctives chosen by the analysis (ids of catalog drills, e.g. ["gato-vaca"]).
alter table profiles add column if not exists correctives jsonb not null default '[]'::jsonb;
