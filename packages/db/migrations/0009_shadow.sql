-- One question asked in the dark (docs/MODEL.md): does how somebody plays say anything about how they decide at work? Off for everybody until they say
-- yes to it themselves, and gone with their no. `sig` is how their echo answers the same 256 moments as everybody else's, in 64 numbers; `start` is where
-- a guess about them would begin, learnt from the others. The guesses are read by the report and by nothing that answers, allows or shows.
create table shadows (
  user_id text primary key references users on delete cascade,
  net text not null, sig jsonb not null, ticks int not null, at timestamptz not null, start jsonb, fit_at timestamptz
);
create table shadow_guesses (
  question text primary key references questions on delete cascade, user_id text not null references users on delete cascade,
  payload jsonb not null, salt text not null, commitment text not null, at timestamptz not null
);
create index on shadow_guesses (user_id);
do $$ declare t text; begin
  foreach t in array array['shadows', 'shadow_guesses'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own on %I to forenod_app using (user_id = current_setting(''app.user_id'', true)) with check (user_id = current_setting(''app.user_id'', true))', t);
    execute format('grant select, insert, update, delete on %I to forenod_app', t);
  end loop;
end $$;
