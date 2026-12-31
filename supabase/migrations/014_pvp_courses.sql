-- The party school: courses, how far each member has come, and the certificates given.
-- Kept apart from pvp.store, because a phone reports every few seconds while a lesson plays.
-- Private: only the app's own login can read them. The answers to the questions never leave the server.
-- Run once in the Supabase SQL editor (safe to run again). Until then the Courses pages stay hidden.
create table if not exists pvp.courses (
  id         text primary key,
  data       jsonb not null,                   -- title, lessons, questions (see src/lib/courses.ts). The videos are in Cloudflare R2.
  updated_at timestamptz not null default now()
);
create table if not exists pvp.course_progress (
  course_id  text not null,
  member_id  text not null,
  data       jsonb not null,                   -- seconds heard of each lesson, tests, date passed
  updated_at timestamptz not null default now(),
  primary key (course_id, member_id)
);
create table if not exists pvp.course_certificates (
  no         text primary key,                 -- CERT-2027-00001
  course_id  text not null,
  member_id  text not null,
  title      jsonb not null,                   -- the course name on that day
  lessons    integer not null,
  issued_at  timestamptz not null default now(),
  unique (course_id, member_id)
);
do $$
declare t text;
begin
  foreach t in array array['courses', 'course_progress', 'course_certificates'] loop
    execute format('alter table pvp.%I enable row level security', t);
    execute format('revoke all on pvp.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on pvp.%I to pvp_app', t);
    execute format('drop policy if exists pvp_app_all on pvp.%I', t);
    execute format('create policy pvp_app_all on pvp.%I for all to pvp_app using (true) with check (true)', t);
  end loop;
end $$;
