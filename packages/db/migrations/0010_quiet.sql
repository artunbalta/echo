-- For its first weeks a lent echo only keeps score (docs/TEAMS.md): it answers nobody, every question goes to its owner, and its guess stays sealed.
-- `quiet_until` is when that ends or ended. `would` is written down for a question of that time: whether it would have answered. Null for any other.
alter table loans add column quiet_until timestamptz;
alter table asks add column would boolean;
