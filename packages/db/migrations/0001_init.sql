-- Forenod, first schema. Everything that belongs to a person carries user_id and is guarded by row-level security:
-- the app works as role forenod_app with app.user_id set for the transaction, and can then see one person only.
create table users (
  id text primary key, pub text not null unique, email text unique, name text, anonymous boolean not null default true, lang text not null default 'en', tz text not null default 'UTC',
  settings jsonb not null default '{}', created_at timestamptz not null default now(), joined_at timestamptz, seen_at timestamptz, ref text
);
create table web_sessions ( id text primary key, user_id text not null references users on delete cascade, created_at timestamptz not null default now(), fresh_at timestamptz, expires_at timestamptz not null, ua text );
create index on web_sessions (user_id);
create table login_tokens ( hash text primary key, email text not null, anon_user text, next text, lang text not null default 'en', created_at timestamptz not null default now(), expires_at timestamptz not null, used_at timestamptz );
create table identities ( provider text not null, subject text not null, user_id text not null references users on delete cascade, login text, created_at timestamptz not null default now(), primary key (provider, subject) );
create table passkeys ( id text primary key, user_id text not null references users on delete cascade, public_key text not null, counter integer not null default 0, transports jsonb not null default '[]', name text, created_at timestamptz not null default now(), used_at timestamptz );
create table challenges ( id text primary key, kind text not null, value text not null, user_id text, data jsonb not null default '{}', expires_at timestamptz not null );

create table devices ( id text primary key, user_id text not null references users on delete cascade, name text not null, os text, agents jsonb not null default '[]', cli_version text, created_at timestamptz not null default now(), seen_at timestamptz, revoked_at timestamptz );
create index on devices (user_id);
create table device_tokens ( hash text primary key, device_id text not null references devices on delete cascade, user_id text not null references users on delete cascade, kind text not null, created_at timestamptz not null default now(), expires_at timestamptz not null, replaced_at timestamptz );
create index on device_tokens (device_id);
create table device_codes ( hash text primary key, user_code text not null unique, name text not null, os text, cli_version text, created_at timestamptz not null default now(), expires_at timestamptz not null, polled_at timestamptz, user_id text references users on delete cascade, state text not null default 'waiting' );

create table heads ( user_id text primary key references users on delete cascade, n integer not null default 0, hash text not null );
create table events ( user_id text not null references users on delete cascade, n integer not null, id text not null unique, type text not null, ts text not null, source jsonb not null, data jsonb not null, prev text not null, hash text not null, at timestamptz not null default now(), primary key (user_id, n) );
create index on events (user_id, type, n);
create table seals ( id text primary key, user_id text not null references users on delete cascade, kind text not null, ref text, commitment text not null, salt text, payload jsonb, sealed_by text not null default 'server', created_at timestamptz not null default now(), opened_at timestamptz );
create index on seals (user_id, kind, created_at);
create index on seals (ref);

create table decisions (
  id text primary key, user_id text not null references users on delete cascade, at timestamptz not null default now(), device_id text, agent text not null, session text, repo text,
  type text not null, types jsonb not null default '[]', never text, shape text, features jsonb not null default '{}', rehearsal boolean not null default false, asked_by text, status text not null default 'open',
  seal_id text, sealed_by text, p double precision, baseline double precision, guess text, challenger_p double precision, llm_p double precision, outcome text, y smallint, rt_ms integer, auto boolean not null default false, grant_id text, quiet boolean not null default false, feedback text, resolved_at timestamptz, note text
);
create index on decisions (user_id, at desc);
create index on decisions (user_id, type, at);
create table grants ( id text primary key, user_id text not null references users on delete cascade, type text not null, level text not null, agent text not null, scope jsonb not null default '"*"', min_p double precision not null default 0.9, status text not null default 'active', rehearsal boolean not null default false, created_at timestamptz not null default now(), quiet_at timestamptz, expires_at timestamptz, ended_at timestamptz, end_reason text, offer_id text );
create index on grants (user_id, status);
create table offers ( id text primary key, user_id text not null references users on delete cascade, type text not null, agent text not null, level text not null, status text not null default 'open', rehearsal boolean not null default false, evidence jsonb not null default '{}', created_at timestamptz not null default now(), decided_at timestamptz, mailed_at timestamptz );
create index on offers (user_id, status);
create table rollbacks ( id text primary key, user_id text not null references users on delete cascade, type text not null, grant_id text, why text not null, rehearsal boolean not null default false, at timestamptz not null default now() );
create index on rollbacks (user_id, at);
-- what agents did without asking: counts by day, and a few examples to ask about in the game
create table ran ( user_id text not null references users on delete cascade, day date not null, agent text not null, type text not null, n integer not null default 0, primary key (user_id, day, agent, type) );
create table ran_items ( id text primary key, user_id text not null references users on delete cascade, at timestamptz not null default now(), agent text not null, type text not null, shape text, features jsonb not null default '{}', asked_at timestamptz );
create index on ran_items (user_id, at desc);

create table game_sessions ( id text primary key, user_id text not null references users on delete cascade, kind text not null, lang text not null default 'en', started_at timestamptz not null default now(), finished_at timestamptz, n integer not null default 0, hits integer not null default 0, pending jsonb, result jsonb );
create index on game_sessions (user_id, started_at desc);
create table game_choices ( id text primary key, user_id text not null references users on delete cascade, session_id text not null references game_sessions on delete cascade, i integer not null, scene text not null, version integer not null default 1, option text not null, position integer, guess text not null, p double precision not null, baseline double precision, hit boolean not null, rt_ms integer, seal_id text not null, at timestamptz not null default now(), unique (session_id, i) );
create index on game_choices (user_id, at);
create table self_reports ( user_id text primary key references users on delete cascade, data jsonb not null, at timestamptz not null default now() );
create table questions ( id text primary key, user_id text not null references users on delete cascade, kind text not null, type text, data jsonb not null default '{}', status text not null default 'open', answer text, client text, created_at timestamptz not null default now(), answered_at timestamptz );
create index on questions (user_id, status);
create table profile_edits ( user_id text not null references users on delete cascade, key text not null, status text not null, en text, tr text, at timestamptz not null default now(), primary key (user_id, key) );
create table shares ( id text primary key, user_id text not null references users on delete cascade, kind text not null, data jsonb not null, created_at timestamptz not null default now(), views integer not null default 0 );
create table duels ( id text primary key, user_id text not null references users on delete cascade, lang text not null, scenes jsonb not null, friend jsonb, friend_name text, friend_seal jsonb, created_at timestamptz not null default now(), finished_at timestamptz );

create table mcp_checks ( id text primary key, user_id text not null references users on delete cascade, client_id text, client_name text, domain text not null, type text not null, features jsonb not null default '{}', p double precision not null, baseline double precision, recommendation text not null, outcome text, y smallint, plan_id text, step integer, note text, at timestamptz not null default now(), resolved_at timestamptz );
create index on mcp_checks (user_id, at desc);
create table oauth_clients ( id text primary key, kind text not null, data jsonb not null, created_at timestamptz not null default now(), fetched_at timestamptz );
create table oauth_codes ( hash text primary key, client_id text not null, user_id text not null references users on delete cascade, redirect_uri text not null, challenge text not null, scope text not null, resource text not null, family text not null, expires_at timestamptz not null, used_at timestamptz );
create table oauth_tokens ( hash text primary key, family text not null, kind text not null, client_id text not null, client_name text, user_id text not null references users on delete cascade, scope text not null, resource text not null, created_at timestamptz not null default now(), expires_at timestamptz not null, replaced_at timestamptz, revoked_at timestamptz, used_at timestamptz );
create index on oauth_tokens (family);
create index on oauth_tokens (user_id);

create table orgs ( id text primary key, name text not null, owner text not null, domain text, policy jsonb not null default '{}', created_at timestamptz not null default now() );
create table org_members ( org_id text not null references orgs on delete cascade, user_id text not null unique references users on delete cascade, role text not null default 'member', joined_at timestamptz not null default now(), shares boolean not null default false, primary key (org_id, user_id) );
create table org_invites ( hash text primary key, org_id text not null references orgs on delete cascade, email text not null, role text not null default 'member', created_at timestamptz not null default now(), expires_at timestamptz not null, used_at timestamptz );
create table plans ( owner text primary key, plan text not null default 'free', status text not null default 'active', cycle text, seats integer, period_end timestamptz, cancel_at_end boolean not null default false, grace_until timestamptz, trial_until timestamptz, trial_used boolean not null default false, founding boolean not null default false, customer text, subscription text, updated_at timestamptz not null default now() );
create index on plans (customer);
create table stripe_events ( id text primary key, type text not null, at timestamptz not null default now() );

create table roots ( date date primary key, root text not null, size integer not null, sig text not null, body jsonb not null, created_at timestamptz not null default now() );
create table root_leaves ( date date not null references roots on delete cascade, pub text not null, n integer not null, hash text not null, path jsonb not null, primary key (date, pub) );
create index on root_leaves (pub);
create table outbox ( id text primary key, kind text not null, recipient text not null, subject text not null, html text not null, body text not null, created_at timestamptz not null default now(), sent_at timestamptz, provider_id text, error text );
create table analytics ( id text primary key, at timestamptz not null default now(), name text not null, user_id text references users on delete set null, anon text, props jsonb not null default '{}' );
create index on analytics (name, at);
create table waitlist ( email text primary key, created_at timestamptz not null default now(), source text, lang text not null default 'en', position serial );
create table rate ( key text not null, win bigint not null, n integer not null default 0, primary key (key, win) );
create table jobs ( name text primary key, ran_at timestamptz not null default now(), result jsonb not null default '{}' );
create table admin_log ( id text primary key, at timestamptz not null default now(), actor text not null, action text not null, target text, data jsonb not null default '{}' );

do $$ begin if not exists (select from pg_roles where rolname = 'forenod_app') then create role forenod_app nologin; end if; end $$;
grant usage on schema public to forenod_app;
do $$ declare t text; begin
  foreach t in array array['devices','heads','events','seals','decisions','grants','offers','rollbacks','ran','ran_items','game_sessions','game_choices','self_reports','questions','profile_edits','shares','duels','mcp_checks','passkeys'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own on %I to forenod_app using (user_id = current_setting(''app.user_id'', true)) with check (user_id = current_setting(''app.user_id'', true))', t);
  end loop;
end $$;
grant select, insert, update on devices, heads, seals, decisions, grants, offers, rollbacks, ran, ran_items, game_sessions, game_choices, self_reports, questions, profile_edits, shares, duels, mcp_checks, passkeys to forenod_app;
-- the record can be added to and read; the app has no right to change or remove a line of it
grant select, insert on events to forenod_app;
grant delete on profile_edits, passkeys to forenod_app;
alter table users enable row level security;
create policy me on users to forenod_app using (id = current_setting('app.user_id', true)) with check (id = current_setting('app.user_id', true));
grant select, update on users to forenod_app;
-- the stand-in for Stripe that answers when there is no key, on this computer only
create table practice ( id text primary key, kind text not null, data jsonb not null, at timestamptz not null default now() );
