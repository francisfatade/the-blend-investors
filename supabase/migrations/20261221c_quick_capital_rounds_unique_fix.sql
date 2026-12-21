-- Applied as migration "inv_quick_capital_rounds_unique_fix" (Dec 21, 2026).
-- The old unique index allowed only one open investment per person per offer, which blocked a second Quick Capital round.
-- Now: projects keep one open investment per person; Quick Capital allows many rounds, but only one un-acted-on interest at a time.
drop index if exists public.inv_investments_open_one;
create or replace function public.inv_one_open_per_project() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.stage in ('declined','withdrawn','paid_out') then return new; end if;
  if (select kind from public.inv_offerings where id = new.offering_id) = 'quick_capital' then
    if new.stage = 'interested' and exists(select 1 from public.inv_investments where email = new.email and offering_id = new.offering_id and stage = 'interested' and id <> new.id) then
      raise exception 'already has an open interest' using errcode = '23505';
    end if;
    return new;
  end if;
  if exists(select 1 from public.inv_investments where email = new.email and offering_id = new.offering_id and id <> new.id and stage not in ('declined','withdrawn','paid_out')) then
    raise exception 'duplicate open investment in this project' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger inv_one_open_per_project before insert or update of stage, email, offering_id on public.inv_investments
  for each row execute function public.inv_one_open_per_project();
