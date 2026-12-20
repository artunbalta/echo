-- An echo lent to a team. The loan belongs to whoever lends it: for whom, for which projects, for which kinds of fork.
create table loans (
  id text primary key, org_id text not null references orgs on delete cascade, user_id text not null references users on delete cascade, handle text not null,
  everyone boolean not null default false, people text[] not null default '{}', projects text[], kinds text[], shows boolean not null default false,
  status text not null default 'on', terms integer not null, made_at timestamptz not null, changed_at timestamptz not null, ended_at timestamptz, end_reason text
);
create unique index on loans (user_id) where status <> 'ended';
create unique index on loans (org_id, handle) where status <> 'ended';
create index on loans (org_id);
-- Every fork a lent echo was asked about, in letters and counts. The words are in `questions`, with the person whose echo it is, and go when they say so.
create table asks (
  id text primary key, loan_id text not null references loans on delete cascade, org_id text not null references orgs on delete cascade, user_id text not null references users on delete cascade,
  asker text references users on delete set null, client text, kind text not null, question text references questions on delete set null, again boolean not null default false, ways integer not null,
  said text not null, drawn boolean not null default false, p double precision, pick text, beside text, answer text,
  at timestamptz not null, looked_at timestamptz, settled_at timestamptz, told_at timestamptz, forgotten boolean not null default false, unique (question, asker)
);
create index on asks (org_id, at);
create index on asks (user_id, at desc);
create index on asks (asker, settled_at);
do $$ declare t text; begin
  foreach t in array array['loans', 'asks'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own on %I to forenod_app using (user_id = current_setting(''app.user_id'', true)) with check (user_id = current_setting(''app.user_id'', true))', t);
  end loop;
end $$;
grant select, insert, update on loans, asks to forenod_app;
