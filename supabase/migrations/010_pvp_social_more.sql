-- The Social Media Wing's second step: local news, replies, ready answers and the numbers for the weekly report.
-- They are kept in pvp.social_records, so only the list of allowed kinds grows. No data is changed.
-- Needs 009_pvp_social.sql. Run once in the Supabase SQL editor (safe to run again).
alter table pvp.social_records drop constraint if exists social_records_kind_check;
alter table pvp.social_records add constraint social_records_kind_check
  check (kind in ('post', 'place', 'news', 'reply', 'answer', 'numbers'));
