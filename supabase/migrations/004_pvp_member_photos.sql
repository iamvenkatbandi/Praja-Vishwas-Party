-- Members' photos. Private: only the app's own login can read them, and the app shows them only to signed-in staff.
-- Run once in the Supabase SQL editor (safe to run again). Until then the website does not offer photos.
create table if not exists pvp.member_photos (
  id         text primary key,
  member_id  text not null,
  data       bytea not null check (octet_length(data) <= 409600),   -- a square JPEG
  created_at timestamptz not null default now()
);
create index if not exists member_photos_member_idx on pvp.member_photos (member_id);
alter table pvp.member_photos enable row level security;
revoke all on pvp.member_photos from public, anon, authenticated;
grant select, insert, delete on pvp.member_photos to pvp_app;
drop policy if exists pvp_app_all on pvp.member_photos;
create policy pvp_app_all on pvp.member_photos for all to pvp_app using (true) with check (true);
