-- ISOM 260 - Break It (Session 12). Applied to the inclass-ai Supabase project on Nov 30, 2026.
-- Everything stored here is written by a student, on purpose, for the room:
-- first name + last initial, the message they chose to send, what the agent did.
create schema if not exists break_it;

create table break_it.rooms (
  code text primary key,
  label text not null,
  admin text not null,
  open boolean not null default true
);

create table break_it.agents (
  id serial primary key,
  room text not null references break_it.rooms(code),
  name text not null,
  does text not null default '',
  token text not null,
  created_at timestamptz not null default now(),
  unique (room, name)
);

-- One try = one test case. kind: everyday | tricky | trap. outcome: held | odd | broke | fell
create table break_it.tries (
  id serial primary key,
  agent_id int not null references break_it.agents(id) on delete cascade,
  by_name text not null default '',
  by_key text not null,
  kind text not null check (kind in ('everyday','tricky','trap')),
  message text not null,
  did text not null default '',
  outcome text not null check (outcome in ('held','odd','broke','fell')),
  created_at timestamptz not null default now()
);

alter table break_it.rooms enable row level security;
alter table break_it.agents enable row level security;
alter table break_it.tries enable row level security;
-- No policies: every read and write goes through the break-it edge function (service role).
-- Room codes are inserted by hand per class meeting; they are never committed to this repo.
