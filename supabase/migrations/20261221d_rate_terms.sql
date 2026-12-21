-- A past program's rate can cover 1, 3, 4, 6, 9 or 12 months. Interest is spread evenly over the months of the term.
alter table inv_past drop constraint if exists inv_past_rate_period_check;
alter table inv_past add constraint inv_past_rate_period_check check (rate_period in ('month','3m','4m','6m','9m','year'));
