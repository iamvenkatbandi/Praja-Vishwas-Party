-- Praja Vishwas Party (proposed): launch-phase storage.
-- Everything lives in its own schema "pvp", separate from any other app in the
-- same Supabase project. The schema is not exposed through the Supabase API,
-- row-level security is on with no policies, and only the dedicated login
-- role "pvp_app" (created separately, with its own password) can use it.
create schema if not exists pvp;
revoke all on schema pvp from public, anon, authenticated;

create table if not exists pvp.store (
  collection text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table pvp.store enable row level security;
revoke all on pvp.store from public, anon, authenticated;

insert into pvp.store (collection, data) values
  ('members', '[]'), ('applications', '[]'), ('messages', '[]'), ('otps', '[]'),
  ('audit', '[]'), ('admins', '[]'), ('counters', '{"member":0,"application":0}')
on conflict (collection) do nothing;

-- Run once, with a strong password, to create the app's own login:
--   create role pvp_app login password '<strong password>' noinherit;
--   grant usage on schema pvp to pvp_app;
--   grant select, insert, update on pvp.store to pvp_app;
--   create policy pvp_app_all on pvp.store for all to pvp_app using (true) with check (true);
