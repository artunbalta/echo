-- The first night (C131): twelve adults who do not know each other in one copy of the village for forty
-- minutes; leaving, each says privately of everyone they met whether they would like to see them again;
-- where two said yes to each other, they are introduced the next day at noon.
--
-- `nights` is one night: its village and room, its hours, and when the answers are shown (`reveal_at`).
--
-- `night_guests` is PERSONAL DATA: one row a guest, by their number in the night (1 to 12). The link they
-- were given is kept only as its SHA-256 (`key_hash`); `subject` is their signed identity when they had one
-- on coming in, for erasure (§13); `track` their yes to their walk being kept, empty by default; `again`
-- whether they would come to a second night; `contact` what they left to be given to someone who said yes
-- to them as they did, erased `contact_days` after the answers are shown.
--
-- `night_pairs` is who met whom, as the room saw it: when they first came close or spoke, the seconds they
-- stood closer than five metres, whether a line passed. Two numbers, the smaller first.
--
-- `night_votes` is what one guest said of another, and only they: yes, no, or nothing yet (`yes` null), and
-- whether they stopped seeing them (`block`). Never shown to anyone, the host included; the result page
-- shows each guest only the yeses that were mutual.
--
-- `night_tracks` is PERSONAL DATA, kept only for a guest who said yes: one row a guest a stretch of their
-- walk, sixteen bytes a sample (`@echo/shared` night.ts). Of a line, only when, to whom and how many
-- letters; the line itself is written nowhere.
--
-- Pairs, votes and tracks go with either guest's row (`on delete cascade`, both sides), so a guest who
-- erases the night, or themselves, is gone from everyone else's lists too. RLS on with zero policies, per
-- 0015–0023: only the service role reads or writes any of it.

create table if not exists nights (
  id text primary key check (char_length(id) between 8 and 64),
  cell text not null,
  code text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  reveal_at timestamptz not null,
  made_by text,
  made_at timestamptz not null default now(),
  check (end_at > start_at and reveal_at >= end_at)
);

alter table nights enable row level security;

create unique index if not exists nights_code_idx on nights (code);

create table if not exists night_guests (
  night_id text not null references nights (id) on delete cascade,
  n smallint not null check (n between 1 and 12),
  key_hash text not null check (char_length(key_hash) = 64),
  subject text,
  adult boolean not null default false,
  track boolean not null default false,
  entered_at timestamptz,
  left_at timestamptz,
  stayed boolean not null default false,
  removed_at timestamptz,
  again boolean,
  contact text check (contact is null or char_length(contact) <= 120),
  answered_at timestamptz,
  primary key (night_id, n)
);

alter table night_guests enable row level security;

create unique index if not exists night_guests_key_idx on night_guests (key_hash);
create index if not exists night_guests_subject_idx on night_guests (subject);

create table if not exists night_pairs (
  night_id text not null,
  a smallint not null,
  b smallint not null,
  first_at timestamptz,
  seconds real not null default 0 check (seconds >= 0),
  talked boolean not null default false,
  primary key (night_id, a, b),
  check (a < b),
  foreign key (night_id, a) references night_guests (night_id, n) on delete cascade,
  foreign key (night_id, b) references night_guests (night_id, n) on delete cascade
);

alter table night_pairs enable row level security;

create table if not exists night_votes (
  night_id text not null,
  from_n smallint not null,
  to_n smallint not null,
  yes boolean,
  block boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (night_id, from_n, to_n),
  check (from_n <> to_n),
  foreign key (night_id, from_n) references night_guests (night_id, n) on delete cascade,
  foreign key (night_id, to_n) references night_guests (night_id, n) on delete cascade
);

alter table night_votes enable row level security;

create table if not exists night_tracks (
  night_id text not null,
  n smallint not null,
  part integer not null check (part >= 0),
  bytes bytea not null check (octet_length(bytes) <= 65536),
  primary key (night_id, n, part),
  foreign key (night_id, n) references night_guests (night_id, n) on delete cascade
);

alter table night_tracks enable row level security;
