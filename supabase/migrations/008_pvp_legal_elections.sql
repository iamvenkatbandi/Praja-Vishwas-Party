-- Lets the Legal Wing's private table also keep candidates' paper checks and polling day calls. No data is changed.
-- Run once in the Supabase SQL editor, after 007 (safe to run again). Until then the Elections tab says "Not switched on yet".
alter table pvp.legal_records drop constraint if exists legal_records_kind_check;
alter table pvp.legal_records add constraint legal_records_kind_check check (kind in ('case', 'filing', 'lawyer', 'paper', 'candidate', 'pollcall'));
