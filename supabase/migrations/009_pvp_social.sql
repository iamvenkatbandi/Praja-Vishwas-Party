-- The Social Media Wing's daily work: posts, the accounts of each place, who has posted what, and the pictures.
-- Kept apart from pvp.store, so that no other page ever loads them.
-- Run once in the Supabase SQL editor (safe to run again). Until then the Social Media Wing page shows only the team map.
create table if not exists pvp.social_records (
  id         text primary key,                 -- a post's id, or a place's key such as AP/Guntur/tenali
  kind       text not null check (kind in ('post', 'place')),
  data       jsonb not null,                   -- SocialPost or SocialPlace in src/lib/social.ts
  updated_at timestamptz not null default now()
);
create index if not exists social_records_kind_idx on pvp.social_records (kind);
create table if not exists pvp.social_shares (
  post_id    text not null references pvp.social_records(id) on delete cascade,
  place      text not null,                    -- main, AP, TG or a constituency's key
  data       jsonb not null,                   -- SocialShare in src/lib/social.ts
  updated_at timestamptz not null default now(),
  primary key (post_id, place)
);
create index if not exists social_shares_place_idx on pvp.social_shares (place);
create table if not exists pvp.social_files (
  id         text primary key,
  post_id    text not null references pvp.social_records(id) on delete cascade,
  type       text not null check (type in ('image/jpeg', 'image/png')),
  data       bytea not null check (octet_length(data) <= 4194304),
  created_at timestamptz not null default now()
);
create index if not exists social_files_post_idx on pvp.social_files (post_id);
do $$
declare t text;
begin
  foreach t in array array['social_records', 'social_shares', 'social_files'] loop
    execute format('alter table pvp.%I enable row level security', t);
    execute format('revoke all on pvp.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on pvp.%I to pvp_app', t);
    execute format('drop policy if exists pvp_app_all on pvp.%I', t);
    execute format('create policy pvp_app_all on pvp.%I for all to pvp_app using (true) with check (true)', t);
  end loop;
end $$;
