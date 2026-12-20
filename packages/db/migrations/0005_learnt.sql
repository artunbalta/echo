-- What somebody's own past reviews say about how they choose. Kept: the kind of remark, which way they went, the day, the project and the
-- title it was on, and a short reason in their own words only if they said yes to exactly that. Never the remark itself, never code.
create table learnt (
  id text primary key, user_id text not null references users on delete cascade, source text not null, key text not null, kind text not null, way text not null,
  data jsonb not null default '{}', because text, at timestamptz not null, taken_at timestamptz not null, unique (user_id, source, key)
);
create index on learnt (user_id, at desc);
alter table learnt enable row level security;
create policy own on learnt to forenod_app using (user_id = current_setting('app.user_id', true)) with check (user_id = current_setting('app.user_id', true));
grant select, insert, update, delete on learnt to forenod_app;
