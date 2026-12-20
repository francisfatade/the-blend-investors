-- Applied to project gitkvycewiomelvunxbc on 2026-12-20 (three migrations: inv_brands_and_access,
-- inv_express_interest_respects_access, inv_owner_settings). Kept here as the record.

-- Brands, coming-soon projects, and per-investor access switches (enforced here, not just in the app).
alter table public.inv_offerings add column if not exists brand text not null default 'fatatelier';
alter table public.inv_offerings drop constraint if exists inv_offerings_brand_check;
alter table public.inv_offerings add constraint inv_offerings_brand_check check (brand in ('xtrim','fatatelier'));
update public.inv_offerings set brand='xtrim' where kind='quick_capital';
alter table public.inv_offerings drop constraint if exists inv_offerings_status_check;
alter table public.inv_offerings add constraint inv_offerings_status_check check (status in ('draft','coming_soon','open','closing','full','closed'));

-- One row per switch that is ON. scope = 'brand:xtrim' | 'brand:fatatelier' | an offering id. No rows = sees nothing.
create table if not exists public.inv_access (
  email text not null references public.members(email) on delete cascade,
  scope text not null,
  granted_at timestamptz not null default now(),
  primary key (email, scope));
alter table public.inv_access enable row level security;
create policy inv_access_owner on public.inv_access for all using (public.is_owner()) with check (public.is_owner());
create policy inv_access_read on public.inv_access for select using (email = public.me_email());

-- An investor sees an offering if they already invested in it, or if both its brand switch and its own switch are on.
create or replace function public.inv_can_see(p_offering text)
returns boolean language sql stable security definer set search_path to '' as $$
  select public.is_owner() or (public.is_member() and (
    exists(select 1 from public.inv_investments i where i.offering_id = p_offering and i.email = public.me_email())
    or exists(select 1 from public.inv_offerings o
      where o.id = p_offering and o.status <> 'draft'
        and exists(select 1 from public.inv_access a where a.email = public.me_email() and a.scope = 'brand:'||o.brand)
        and exists(select 1 from public.inv_access a where a.email = public.me_email() and a.scope = o.id))))
$$;
revoke all on function public.inv_can_see(text) from public;
grant execute on function public.inv_can_see(text) to authenticated;

drop policy if exists inv_off_read on public.inv_offerings;
create policy inv_off_read on public.inv_offerings for select using (public.inv_can_see(id));

-- The Blend room (records) follows The Blend switch.
drop policy if exists rec_read on public.records;
create policy rec_read on public.records for select using (
  public.is_owner() or (public.is_member() and (
    (collection = any (array['phases','gates','draws','ledger','updates','project','docs']) and public.inv_can_see('the-blend'))
    or (collection = 'pledges' and id = public.me_email()))));

-- Today's investors keep exactly what they saw before.
insert into public.inv_access(email, scope)
select m.email, s.scope from public.members m
cross join (values ('brand:xtrim'),('brand:fatatelier'),('quick-capital'),('the-blend')) s(scope)
where m.role <> 'owner' on conflict do nothing;

-- "I'm interested" refuses offerings the investor can't see, and coming-soon ones.
-- (inv_express_interest re-created with: if not public.inv_can_see(p_offering) then raise exception 'offering is not open';
--  and status in ('draft','coming_soon','closed','full') refused.)

-- Owner-only settings (Quick Capital limit). Investors can't read this table.
create table if not exists public.inv_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
alter table public.inv_settings enable row level security;
create policy inv_settings_owner on public.inv_settings for all using (public.is_owner()) with check (public.is_owner());
insert into public.inv_settings(key, value) values ('qc_limit', '150000'::jsonb) on conflict do nothing;

-- Verified as Dami (rolled back): today -> quick-capital,the-blend + 9 room rows; Blend switch off -> quick-capital only, 0 room rows;
-- brand-new invite -> 0 offerings, 0 room rows; investor reads 0 rows of inv_settings.
