-- The Social Media Wing's third step: mandal and village supporters with their own phone page, and election time.
-- They are kept in pvp.social_records, so only the list of allowed kinds grows. No data is changed.
-- Needs 009_pvp_social.sql, and takes the place of 010_pvp_social_more.sql (do not run 010 again after this one).
-- Run once in the Supabase SQL editor (safe to run again).
alter table pvp.social_records drop constraint if exists social_records_kind_check;
alter table pvp.social_records add constraint social_records_kind_check
  check (kind in ('post', 'place', 'news', 'reply', 'answer', 'numbers', 'local', 'election'));
-- A phone page is found by the secret code in its link, and a lead's list by the constituency.
create unique index if not exists social_local_code_idx on pvp.social_records ((data->>'code')) where kind = 'local';
create index if not exists social_local_place_idx on pvp.social_records ((data->>'place')) where kind = 'local';
