-- Team room v2: channels, direct messages, threads, reactions, pins, mentions,
-- file attachments, read markers, mute, presence and typing.
-- Run once in the Supabase SQL editor (safe to run again).

create table if not exists pvp.chat_channels (
  id              text primary key,             -- committee rooms: 'all', 'state:AP', …; channels: 'c:<uuid>'; DMs: 'dm:<a>:<b>'
  kind            text not null check (kind in ('committee', 'channel', 'dm')),
  name            text,
  description     text check (description is null or char_length(description) <= 250),
  topic           text check (topic is null or char_length(topic) <= 250),
  is_private      boolean not null default false,
  created_by      text,
  archived_at     timestamptz,
  last_message_at timestamptz,
  created_at      timestamptz not null default now()
);
create unique index if not exists chat_channels_name_uq on pvp.chat_channels (lower(name)) where kind = 'channel';

create table if not exists pvp.chat_members (
  channel_id   text not null references pvp.chat_channels(id) on delete cascade,
  user_id      text not null,
  role         text not null default 'member' check (role in ('owner', 'member')),
  muted        boolean not null default false,
  last_read_at timestamptz not null default now(),
  joined_at    timestamptz not null default now(),
  primary key (channel_id, user_id)
);
create index if not exists chat_members_user_idx on pvp.chat_members (user_id);

create table if not exists pvp.chat_messages (
  id            bigint generated always as identity primary key,
  channel_id    text not null references pvp.chat_channels(id) on delete cascade,
  user_id       text,
  parent_id     bigint references pvp.chat_messages(id) on delete cascade,
  body          text not null default '' check (char_length(body) <= 4000),
  attachments   jsonb not null default '[]'::jsonb,   -- [{id, name, size, type}]
  mentions      text[] not null default '{}',
  reply_count   int not null default 0,
  last_reply_at timestamptz,
  edited_at     timestamptz,
  deleted_at    timestamptz,
  pinned_at     timestamptz,
  pinned_by     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()   -- bumped on every change so clients can sync edits
);
create index if not exists chat_messages_channel_idx on pvp.chat_messages (channel_id, id desc) where parent_id is null;
create index if not exists chat_messages_thread_idx on pvp.chat_messages (parent_id, id) where parent_id is not null;
create index if not exists chat_messages_updated_idx on pvp.chat_messages (channel_id, updated_at);

create table if not exists pvp.chat_reactions (
  message_id bigint not null references pvp.chat_messages(id) on delete cascade,
  user_id    text not null,
  emoji      text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists pvp.chat_files (
  id         text primary key,
  channel_id text not null references pvp.chat_channels(id) on delete cascade,
  user_id    text not null,
  name       text not null,
  type       text not null,
  size       int not null check (size <= 4194304),
  data       bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists pvp.chat_presence (
  user_id        text primary key,
  last_seen      timestamptz not null default now(),
  typing_channel text,
  typing_at      timestamptz
);

-- Bring over messages from the first version of the team room.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'pvp' and table_name = 'chat')
     and not exists (select 1 from pvp.chat_messages) then
    insert into pvp.chat_channels (id, kind, name)
      select distinct room, 'committee', room from pvp.chat on conflict do nothing;
    insert into pvp.chat_messages (channel_id, user_id, body, created_at, updated_at)
      select room, by_id, body, at, at from pvp.chat order by id;
    update pvp.chat_channels c set last_message_at = (select max(created_at) from pvp.chat_messages m where m.channel_id = c.id);
  end if;
end $$;

do $$
declare t text;
begin
  foreach t in array array['chat_channels','chat_members','chat_messages','chat_reactions','chat_files','chat_presence'] loop
    execute format('alter table pvp.%I enable row level security', t);
    execute format('revoke all on pvp.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on pvp.%I to pvp_app', t);
    execute format('drop policy if exists pvp_app_all on pvp.%I', t);
    execute format('create policy pvp_app_all on pvp.%I for all to pvp_app using (true) with check (true)', t);
  end loop;
end $$;
grant usage, select on all sequences in schema pvp to pvp_app;
