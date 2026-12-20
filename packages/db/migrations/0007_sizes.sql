-- A team takes a size and not so many chairs: `seats` holds the size (10, 25 or 75). A trial is paid once (cycle 'once') and ends by itself.
-- `credit` is what was paid for the trial and has not come off a month yet, in cents; `trial_payment` is that payment, in case it is given back.
alter table plans add column credit integer not null default 0;
alter table plans add column trial_payment text;
create index on plans (trial_payment) where trial_payment is not null;
