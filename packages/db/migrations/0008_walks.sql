-- Their echo in the village, sent out by one of their own agents. What is written here is a wish: the village's page in their own browser picks it
-- up, does it, and brings back what came of it. `who` is a fingerprint that page makes, so that the village can say it is back when the page is shut.
create table walks (
  id text primary key, user_id text not null references users on delete cascade, client text, asked_room text,
  state text not null default 'asked', why text, cell text, room text, place text, how text, who text,
  since timestamptz, until timestamptz, ended_at timestamptz,
  seen jsonb, seen_at timestamptz, look_at timestamptz, stop_at timestamptz, at timestamptz not null, taken_at timestamptz
);
create index on walks (user_id, at desc);
create index on walks (room) where state = 'out';
alter table walks enable row level security;
create policy own on walks to forenod_app using (user_id = current_setting('app.user_id', true)) with check (user_id = current_setting('app.user_id', true));
grant select, insert, update, delete on walks to forenod_app;
