-- The Legal Wing's cases, filings and proof. Kept apart from pvp.store, so that no other page ever loads them.
-- Private: only the app's own login can read them, and the app shows a case only to the people working on it,
-- the legal heads of its area and the founder.
-- Run once in the Supabase SQL editor (safe to run again). Until then the Legal Wing page shows only the team map.
create table if not exists pvp.legal_records (
  id         text primary key,
  kind       text not null check (kind in ('case', 'filing')),
  data       jsonb not null,                   -- LegalCase or LegalFiling in src/lib/legal.ts
  updated_at timestamptz not null default now()
);
create index if not exists legal_records_kind_idx on pvp.legal_records (kind);
create table if not exists pvp.legal_files (
  id         text primary key,
  case_id    text not null references pvp.legal_records(id) on delete cascade,
  type       text not null check (type in ('image/jpeg', 'image/png', 'application/pdf')),
  data       bytea not null check (octet_length(data) <= 4194304),
  created_at timestamptz not null default now()
);
create index if not exists legal_files_case_idx on pvp.legal_files (case_id);
do $$
declare t text;
begin
  foreach t in array array['legal_records', 'legal_files'] loop
    execute format('alter table pvp.%I enable row level security', t);
    execute format('revoke all on pvp.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on pvp.%I to pvp_app', t);
    execute format('drop policy if exists pvp_app_all on pvp.%I', t);
    execute format('create policy pvp_app_all on pvp.%I for all to pvp_app using (true) with check (true)', t);
  end loop;
end $$;
