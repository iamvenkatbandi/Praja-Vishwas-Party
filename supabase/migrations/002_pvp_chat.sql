-- Team room chat messages (high volume, so a real table instead of the JSON store).
create table if not exists pvp.chat (
  id      bigint generated always as identity primary key,
  room    text not null,
  by_id   text not null,
  by_name text not null,
  by_role text not null,
  body    text not null check (char_length(body) between 1 and 4000),
  at      timestamptz not null default now()
);
create index if not exists chat_room_id_idx on pvp.chat (room, id desc);
alter table pvp.chat enable row level security;
revoke all on pvp.chat from public, anon, authenticated;
grant select, insert on pvp.chat to pvp_app;
drop policy if exists pvp_app_chat on pvp.chat;
create policy pvp_app_chat on pvp.chat for all to pvp_app using (true) with check (true);
