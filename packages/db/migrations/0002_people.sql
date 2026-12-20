-- Letting people in by turns, what broke, when an offer was first seen, and when somebody first paid.
alter table users add column if not exists cohort integer;
alter table offers add column if not exists shown_at timestamptz;
alter table plans add column if not exists paid_at timestamptz;

-- One code makes one account. `place` is a number on the list and `held` a keyed digest, so no address is kept here.
create table codes (
  code text primary key, cohort integer not null, place integer unique, made_at timestamptz not null default now(), sent_at timestamptz, tries integer not null default 0,
  held text, used_at timestamptz, used_by text references users on delete set null
);
create index on codes (cohort);

-- Where something broke and what kind of thing it was, counted by day. Never what it said.
create table faults ( day date not null, side text not null, place text not null, kind text not null, n integer not null default 1, last_at timestamptz not null, primary key (day, side, place, kind) );
