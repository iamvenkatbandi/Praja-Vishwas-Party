-- Lets the Legal Wing's private table also keep lawyers' details and ready papers. No data is changed.
-- Run once in the Supabase SQL editor, after 006 (safe to run again). Until then those two tabs say "Not switched on yet".
alter table pvp.legal_records drop constraint if exists legal_records_kind_check;
alter table pvp.legal_records add constraint legal_records_kind_check check (kind in ('case', 'filing', 'lawyer', 'paper'));
