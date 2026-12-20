-- A daily root is written first and published after. What could not be published is tried again.
alter table roots add column if not exists published_at timestamptz;
alter table roots add column if not exists tried_at timestamptz;
