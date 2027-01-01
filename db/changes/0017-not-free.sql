-- "I am not free": an entry on the own list that also takes its hours away from buyers. What is already promised stays.
alter table tasks add column hides boolean not null default false;
