-- The daily work of the community wings (Farmers first; Students and Youth will use the same tables).
-- Kept apart from pvp.store, so that no other page ever loads these records.
-- Private: only the app's own login can read them, and the app shows a record only to the people of that wing and area.
-- Run once in the Supabase SQL editor (safe to run again). Until then the Farmers Wing page shows only the team map.
create table if not exists pvp.wing_records (
  id         text not null,
  wing       text not null check (wing in ('farmers', 'students', 'youth')),
  kind       text not null,                    -- the kinds are listed in server/wing-work.ts
  data       jsonb not null,                   -- for farmers: the types in src/lib/farmers.ts
  updated_at timestamptz not null default now(),
  primary key (wing, kind, id)
);
create table if not exists pvp.wing_files (
  id         text primary key,
  wing       text not null,
  record_id  text not null,
  type       text not null check (type in ('image/jpeg', 'image/png', 'application/pdf')),
  data       bytea not null check (octet_length(data) <= 4194304),
  created_at timestamptz not null default now()
);
create index if not exists wing_files_record_idx on pvp.wing_files (wing, record_id);
do $$
declare t text;
begin
  foreach t in array array['wing_records', 'wing_files'] loop
    execute format('alter table pvp.%I enable row level security', t);
    execute format('revoke all on pvp.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on pvp.%I to pvp_app', t);
    execute format('drop policy if exists pvp_app_all on pvp.%I', t);
    execute format('create policy pvp_app_all on pvp.%I for all to pvp_app using (true) with check (true)', t);
  end loop;
end $$;
