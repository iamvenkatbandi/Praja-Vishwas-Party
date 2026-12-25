-- Presentations saved for the team, and the pictures put into them. Private: only the app's own login can read them,
-- and the app shows them only to signed-in staff.
-- Run once in the Supabase SQL editor (safe to run again). Until then presentations are kept only in each person's browser.
create table if not exists pvp.presentations (
  id            text primary key,
  name          text not null,
  lang          text not null,
  slides        jsonb not null,                -- [{key, id, html}]
  version       integer not null default 1,    -- goes up with every save, so that nobody writes over newer work
  created_by    text not null,
  created_by_id text not null,
  created_at    timestamptz not null default now(),
  updated_by    text not null,
  updated_at    timestamptz not null default now()
);
create table if not exists pvp.presentation_pictures (
  id         text primary key,                 -- SHA-256 of the picture
  type       text not null check (type in ('image/jpeg', 'image/png')),
  data       bytea not null check (octet_length(data) <= 4194304),
  created_at timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['presentations', 'presentation_pictures'] loop
    execute format('alter table pvp.%I enable row level security', t);
    execute format('revoke all on pvp.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on pvp.%I to pvp_app', t);
    execute format('drop policy if exists pvp_app_all on pvp.%I', t);
    execute format('create policy pvp_app_all on pvp.%I for all to pvp_app using (true) with check (true)', t);
  end loop;
end $$;
