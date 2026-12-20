-- A parcel held for someone for two days, and kept once they leave an email (C115). And where a step came
-- from: the `?ref=` a link carried.
--
-- WHY A HOLD. The page that ends the first game says "Parcel 84a1b2c is held for you for 48 hours. Leave
-- your email to keep it." That sentence has to be true of each person who reads it, so a parcel is drawn
-- for each of them and nobody else can be given it until it lapses. The primary key is the promise: one
-- cell, one row, one holder.
--
-- `parcel_holds` names nobody while it is only a hold: the cell, the hash of a random key the browser
-- keeps, and when it lapses. Once kept it points at a waitlist row, and goes with it: deleting the row
-- puts the parcel back (`on delete cascade`).
--
-- `step_sources` is `step_days` (0041) split by link: a day, a step, a short tag, a count. A tag names a
-- link ("x", "friend", "mail"), never a person, and a request leaves nothing else of itself.
--
-- RLS on with zero policies, per 0015–0043. Every writer is the service role.

create table if not exists parcel_holds (
  cell text primary key check (cell ~ '^[0-9a-f]{15}$'),
  -- SHA-256 of the key in the browser that was shown this parcel. The key itself is never stored.
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  held_until timestamptz not null,
  kept_at timestamptz,
  waitlist_id uuid references waitlist (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint parcel_holds_kept_by_someone check ((kept_at is null) = (waitlist_id is null))
);

alter table parcel_holds enable row level security;

create index if not exists parcel_holds_waitlist_idx on parcel_holds (waitlist_id) where waitlist_id is not null;
create index if not exists parcel_holds_lapsed_idx on parcel_holds (held_until) where kept_at is null;

-- Hold one cell. Returns when it lapses, or null if it is somebody else's: held, kept or already sold.
--
-- One statement decides it, so two people drawn the same cell in the same instant cannot both be told it
-- is theirs: the second waits on the first's row and then finds it held.
create or replace function parcel_hold(p_cell text, p_key_hash text, p_hours int)
returns timestamptz
language plpgsql
as $$
declare
  v_until timestamptz;
begin
  -- Holds that lapsed a week ago are of no use to anyone. Swept here because nothing else visits them.
  delete from parcel_holds where kept_at is null and held_until < now() - interval '7 days';

  if exists (select 1 from parcels where h3_index = p_cell) then
    return null;
  end if;

  insert into parcel_holds as h (cell, key_hash, held_until)
  values (p_cell, p_key_hash, now() + make_interval(hours => p_hours))
  on conflict (cell) do update
    set key_hash = excluded.key_hash, held_until = excluded.held_until, created_at = now()
    where h.kept_at is null and h.held_until < now()
  returning h.held_until into v_until;
  return v_until;
end;
$$;

revoke all on function parcel_hold(text, text, int) from public, anon, authenticated;

-- Keep a held cell for a person on the waitlist: 'kept' when this call did it, 'already' when it was theirs
-- before, 'no' when it cannot be. The first two are told apart so that one email is sent, not one a press.
--
-- The key must be the one the cell was held under. A hold that has lapsed can still be kept for as long as
-- nobody else has been given the cell. One address keeps at most three: someone who plays on a phone and
-- again on a computer is not refused, and nobody fills the planet from one inbox.
create or replace function parcel_keep(p_cell text, p_key_hash text, p_email text)
returns text
language plpgsql
as $$
declare
  v_person uuid;
begin
  select id into v_person from waitlist where email = p_email and status = 'confirmed' for update;
  if v_person is null then
    return 'no';
  end if;

  if exists (select 1 from parcel_holds where cell = p_cell and key_hash = p_key_hash and waitlist_id = v_person) then
    return 'already';
  end if;

  if (select count(*) from parcel_holds where waitlist_id = v_person) >= 3 then
    return 'no';
  end if;

  update parcel_holds
     set kept_at = now(), waitlist_id = v_person
   where cell = p_cell and key_hash = p_key_hash and kept_at is null;
  return case when found then 'kept' else 'no' end;
end;
$$;

revoke all on function parcel_keep(text, text, text) from public, anon, authenticated;

create table if not exists step_sources (
  day date not null,
  step text not null check (char_length(step) between 1 and 32),
  ref text not null check (ref ~ '^[a-z0-9_-]{1,16}$'),
  n integer not null default 0 check (n >= 0),
  primary key (day, step, ref)
);

alter table step_sources enable row level security;

-- Count a step that came by a tagged link: the day's total as `step_hit` does, and the tag's own number.
-- Anyone can type a tag into an address, so a day holds forty of them and the rest are "other".
create or replace function step_hit_from(p_step text, p_ref text)
returns void
language plpgsql
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_ref text := p_ref;
begin
  perform step_hit(p_step);
  if not exists (select 1 from step_sources where day = v_day and ref = v_ref)
     and (select count(distinct ref) from step_sources where day = v_day) >= 40 then
    v_ref := 'other';
  end if;
  insert into step_sources (day, step, ref, n)
  values (v_day, p_step, v_ref, 1)
  on conflict (day, step, ref) do update set n = step_sources.n + 1;
end;
$$;

revoke all on function step_hit_from(text, text) from public, anon, authenticated;

-- The owner's table: each step over the last so many days, in all (`ref` null) and by link.
create or replace function step_funnel(p_days int)
returns table (step text, ref text, n bigint)
language sql
stable
as $$
  select d.step, null::text, sum(d.n)
    from step_days d
   where d.day > (now() at time zone 'utc')::date - p_days
   group by d.step
  union all
  select s.step, s.ref, sum(s.n)
    from step_sources s
   where s.day > (now() at time zone 'utc')::date - p_days
   group by s.step, s.ref;
$$;

revoke all on function step_funnel(int) from public, anon, authenticated;
