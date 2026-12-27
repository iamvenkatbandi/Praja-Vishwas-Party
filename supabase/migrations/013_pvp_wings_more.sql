-- Lets the tables of 012_pvp_wings.sql keep the records of four more wings: Professionals now; Women, Workers and Traders when their pages are ready.
-- Nothing is deleted or changed in the records that are there. Run once in the Supabase SQL editor (safe to run again), after 012_pvp_wings.sql.
-- Until then the Professionals Wing page shows only the team map, and no problem can be passed to it.
begin;
alter table pvp.wing_records drop constraint if exists wing_records_wing_check;
alter table pvp.wing_records add constraint wing_records_wing_check
  check (wing in ('farmers', 'students', 'youth', 'professionals', 'women', 'workers', 'traders'));
commit;
