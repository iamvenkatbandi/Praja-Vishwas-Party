-- FUTURE (not used yet): fully normalised schema with per-district row-level security, for when membership grows past tens of thousands. Today the app uses migrations/001_pvp_store.sql.
-- Region: ap-south-1 (Mumbai), so personal data stays in India.
-- Mirrors the types in src/lib/db.ts. The website writes through server code
-- using the service role; admin staff read through row-level security (RLS)
-- that limits each person to their state or district.

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type member_kind   as enum ('member', 'founder', 'volunteer');
create type verify_status as enum ('pending', 'verified', 'needs_info', 'rejected');
create type founder_stage as enum ('registered', 'affidavit_sent', 'affidavit_received', 'notarised', 'accepted');
create type app_stage     as enum ('applied', 'eligibility', 'panel', 'interview', 'background', 'approval', 'onboarded', 'talent_pool', 'rejected');
create type message_status as enum ('new', 'replied', 'closed');
create type admin_role    as enum ('founder', 'state_coordinator', 'district_coordinator', 'verification_officer', 'recruitment_panel');

-- ---------- Staff (linked to Supabase Auth users) ----------
create table admins (
  id             uuid primary key references auth.users(id) on delete cascade,
  name           text not null,
  email          text not null unique,
  role           admin_role not null,
  scope_state    text check (scope_state in ('AP', 'TG', 'OTHER')),
  scope_district text,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

-- ---------- Members, founding members, volunteers ----------
create sequence member_no_seq;
create table members (
  id              uuid primary key default gen_random_uuid(),
  member_no       text not null unique,          -- PVP-AP-000001
  kinds           member_kind[] not null,
  name            text not null check (char_length(name) between 2 and 120),
  mobile          text not null unique check (mobile ~ '^[6-9][0-9]{9}$'),
  email           text,
  dob             date,
  gender          text check (gender in ('female', 'male', 'other', 'na')),
  state           text not null check (state in ('AP', 'TG', 'OTHER')),
  district        text not null,
  constituency    text,
  village         text,
  epic            text,                          -- voter ID; sensitive
  language        text not null default 'te' check (language in ('te', 'en', 'hi')),
  occupation      text,
  skills          text[] not null default '{}',
  hours           text,
  referred_by     text,
  referral_code   text not null unique,
  consent_membership timestamptz not null,       -- DPDP: when consent was given
  consent_updates    timestamptz,
  consent_public     timestamptz,
  status          verify_status not null default 'pending',
  status_note     text,
  verified_by     uuid references admins(id),
  verified_at     timestamptz,
  founder_stage   founder_stage,
  tags            text[] not null default '{}',
  source          text,
  deleted_at      timestamptz,                   -- erasure request: scrub then mark
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index members_area_idx   on members (state, district);
create index members_status_idx on members (status, created_at);
create unique index members_epic_idx on members (epic) where epic is not null;

create table member_notes (
  id         bigint generated always as identity primary key,
  member_id  uuid not null references members(id) on delete cascade,
  by_admin   uuid references admins(id),
  text       text not null,
  created_at timestamptz not null default now()
);

-- ---------- Core team applications ----------
create sequence app_no_seq;
create table applications (
  id           uuid primary key default gen_random_uuid(),
  app_no       text not null unique,            -- APP-00001
  role         text not null,
  name         text not null,
  mobile       text not null,
  email        text,
  state        text not null,
  district     text not null,
  epic         text,
  occupation   text,
  experience   text,
  statement    text not null check (char_length(statement) >= 150),
  profile_url  text,
  video_url    text,
  decl_cases   boolean not null,
  decl_party   boolean not null,
  decl_truth   boolean not null,
  stage        app_stage not null default 'applied',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index applications_stage_idx on applications (role, stage);

create table application_scores (
  application_id uuid not null references applications(id) on delete cascade,
  by_admin       uuid not null references admins(id),
  commitment     smallint not null check (commitment between 1 and 5),
  experience     smallint not null check (experience between 1 and 5),
  communication  smallint not null check (communication between 1 and 5),
  integrity      smallint not null check (integrity between 1 and 5),
  network        smallint not null check (network between 1 and 5),
  comment        text,
  created_at     timestamptz not null default now(),
  primary key (application_id, by_admin)
);

create table application_notes (
  id             bigint generated always as identity primary key,
  application_id uuid not null references applications(id) on delete cascade,
  by_admin       uuid references admins(id),
  text           text not null,
  created_at     timestamptz not null default now()
);

-- ---------- Contact messages ----------
create table messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  mobile     text,
  email      text,
  topic      text not null,
  body       text not null,
  status     message_status not null default 'new',
  created_at timestamptz not null default now()
);

-- ---------- OTP (server only; never exposed to clients) ----------
create table otps (
  mobile         text primary key,
  hash           text not null,
  expires_at     timestamptz not null,
  attempts       smallint not null default 0,
  verified_token text
);

-- ---------- Audit log (append only) ----------
create table audit_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor      text not null,
  action     text not null,
  target     text,
  detail     text
);
create rule audit_no_update as on update to audit_log do instead nothing;
create rule audit_no_delete as on delete to audit_log do instead nothing;

-- ---------- Helpers for row-level security ----------
create or replace function me() returns admins
language sql stable security definer set search_path = public as $$
  select * from admins where id = auth.uid() and active
$$;

create or replace function in_my_area(p_state text, p_district text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case
      when a.role in ('founder', 'recruitment_panel') then true
      else (a.scope_state is null or a.scope_state = p_state)
       and (a.scope_district is null or a.scope_district = p_district)
    end
    from admins a where a.id = auth.uid() and a.active
  ), false)
$$;

create or replace function my_role_in(roles admin_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where id = auth.uid() and active and role = any(roles))
$$;

-- ---------- Row-level security ----------
alter table admins              enable row level security;
alter table members             enable row level security;
alter table member_notes        enable row level security;
alter table applications        enable row level security;
alter table application_scores  enable row level security;
alter table application_notes   enable row level security;
alter table messages            enable row level security;
alter table otps                enable row level security;   -- no policies: service role only
alter table audit_log           enable row level security;

create policy admins_self_or_founder on admins for select
  using (id = auth.uid() or my_role_in(array['founder']::admin_role[]));
create policy admins_founder_write on admins for all
  using (my_role_in(array['founder']::admin_role[])) with check (my_role_in(array['founder']::admin_role[]));

create policy members_read on members for select
  using (deleted_at is null
         and my_role_in(array['founder','state_coordinator','district_coordinator','verification_officer']::admin_role[])
         and in_my_area(state, district));
create policy members_update on members for update
  using (my_role_in(array['founder','state_coordinator','district_coordinator','verification_officer']::admin_role[])
         and in_my_area(state, district))
  with check (in_my_area(state, district));

create policy member_notes_rw on member_notes for all
  using (exists (select 1 from members m where m.id = member_id and in_my_area(m.state, m.district)))
  with check (by_admin = auth.uid());

create policy applications_read on applications for select
  using (my_role_in(array['founder','state_coordinator','recruitment_panel']::admin_role[]) and in_my_area(state, district));
create policy applications_stage on applications for update
  using (my_role_in(array['founder','state_coordinator','recruitment_panel']::admin_role[]) and in_my_area(state, district));
-- Final decisions (onboarded / rejected) are founder only:
create or replace function guard_final_stage() returns trigger language plpgsql as $$
begin
  if new.stage in ('onboarded', 'rejected') and new.stage is distinct from old.stage
     and not my_role_in(array['founder']::admin_role[]) then
    raise exception 'Only the founder can make a final decision';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger applications_final_stage before update on applications
  for each row execute function guard_final_stage();

create policy scores_rw on application_scores for all
  using (my_role_in(array['founder','state_coordinator','recruitment_panel']::admin_role[]))
  with check (by_admin = auth.uid());
create policy app_notes_rw on application_notes for all
  using (my_role_in(array['founder','state_coordinator','recruitment_panel']::admin_role[]))
  with check (by_admin = auth.uid());

create policy messages_rw on messages for all
  using (my_role_in(array['founder','state_coordinator']::admin_role[]));

create policy audit_founder_read on audit_log for select
  using (my_role_in(array['founder']::admin_role[]));

-- Masked view for roles without full contact access (verification officers).
create or replace view members_masked with (security_invoker = true) as
select id, member_no, kinds, name,
       case when my_role_in(array['founder','state_coordinator','district_coordinator']::admin_role[])
            then mobile else left(mobile, 2) || '••••••' || right(mobile, 2) end as mobile,
       state, district, constituency, village,
       case when my_role_in(array['founder','state_coordinator','district_coordinator']::admin_role[])
            then epic else left(epic, 3) || '•••••' || right(epic, 2) end as epic,
       status, founder_stage, created_at
from members;

-- Keep updated_at fresh on members.
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger members_touch before update on members for each row execute function touch_updated_at();
