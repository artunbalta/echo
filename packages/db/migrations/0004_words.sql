-- What somebody wrote in their own words after a scene about talking. It is theirs to take back, so it stays out of the record that cannot be changed.
alter table game_choices add column if not exists said text;

-- What an agent once asked about somebody's project is in that agent's words. They can take it back, and then it is gone.
grant delete on questions to forenod_app;
