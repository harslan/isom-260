-- ISOM 260 · Demo Fair (Session 13). Applied to the inclass-ai Supabase project on Nov 30, 2026.
create schema if not exists demo_fair;

create table demo_fair.days (
  day date primary key,
  label text not null,
  code text not null unique,
  admin text not null,
  open boolean not null default true
);

create table demo_fair.stations (
  id serial primary key,
  day date not null references demo_fair.days(day),
  wave text not null check (wave in ('A','B')),
  name text not null,
  sentence text not null default '',
  token text not null,
  created_at timestamptz not null default now(),
  unique (day, name)
);

create table demo_fair.votes (
  id serial primary key,
  station_id int not null references demo_fair.stations(id) on delete cascade,
  voter text not null,
  voter_name text not null default '',
  works int not null check (works between 1 and 5),
  real int not null check (real between 1 and 5),
  trust int not null check (trust between 1 and 5),
  compelling int not null check (compelling between 1 and 5),
  question text not null default '',
  created_at timestamptz not null default now(),
  unique (station_id, voter)
);

alter table demo_fair.days enable row level security;
alter table demo_fair.stations enable row level security;
alter table demo_fair.votes enable row level security;
-- No policies: every read and write goes through the demo-fair edge function (service role).
