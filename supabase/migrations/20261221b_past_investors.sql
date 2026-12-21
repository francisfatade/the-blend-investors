-- Past investors: staff role, earlier programs, payments, contracts and files.
-- Applied to the live project as migration "inv_past_investors" on Dec 21, 2026.

-- 1. Staff ("admin") can run the investor back office alongside the owner.
alter table public.members drop constraint members_role_check;
alter table public.members add constraint members_role_check check (role in ('owner','admin','investor'));
create or replace function public.is_owner() returns boolean language sql stable security definer set search_path to ''
as $$ select exists(select 1 from public.members m where m.email = public.me_email() and m.role in ('owner','admin')) $$;
update public.members set role='admin' where email='damilola.a@xtrimcabinets.com';

-- 2. Earlier programs (before the portal): amount, rate, dates, status.
create table public.inv_past (
  id uuid primary key default gen_random_uuid(),
  email text not null references public.members(email) on update cascade on delete cascade,
  program text not null,
  brand text not null default 'xtrim' check (brand in ('xtrim','fatatelier')),
  amount numeric not null check (amount > 0),
  rate numeric not null default 0 check (rate >= 0),          -- as a fraction, e.g. 0.02
  rate_period text not null default 'month' check (rate_period in ('month','year')),
  start_date date not null,
  stopped_on date,                                             -- interest stopped accruing on this day
  status text not null default 'paying' check (status in ('paying','paused','finished','moved')),
  moved_to uuid references public.inv_investments(id) on delete set null,
  investor_note text,                                          -- shown to the investor
  visible boolean not null default true,
  created_by text default public.me_email(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 3. Every payment made, for past programs or portal investments.
create table public.inv_payments (
  id uuid primary key default gen_random_uuid(),
  email text not null references public.members(email) on update cascade on delete cascade,
  past_id uuid references public.inv_past(id) on delete cascade,
  investment_id uuid references public.inv_investments(id) on delete cascade,
  paid_on date not null,
  amount numeric not null check (amount > 0),
  kind text not null default 'interest' check (kind in ('interest','principal')),
  note text,
  created_by text default public.me_email(),
  created_at timestamptz not null default now(),
  check (past_id is not null or investment_id is not null)
);
-- 4. Contracts and other files kept under the investor.
create table public.inv_files (
  id uuid primary key default gen_random_uuid(),
  email text not null references public.members(email) on update cascade on delete cascade,
  past_id uuid references public.inv_past(id) on delete set null,
  investment_id uuid references public.inv_investments(id) on delete set null,
  title text not null,
  kind text not null default 'contract' check (kind in ('contract','statement','id','tax','other')),
  path text not null,                                          -- investor-files/<email>/...
  signed_on date,
  visible boolean not null default true,
  created_by text default public.me_email(),
  created_at timestamptz not null default now()
);
create index on public.inv_past(email); create index on public.inv_payments(email); create index on public.inv_payments(past_id);
create index on public.inv_payments(investment_id); create index on public.inv_files(email);
create index on public.inv_past(moved_to); create index on public.inv_files(past_id); create index on public.inv_files(investment_id);

alter table public.inv_past enable row level security;
alter table public.inv_payments enable row level security;
alter table public.inv_files enable row level security;
create policy inv_past_owner on public.inv_past for all using (public.is_owner()) with check (public.is_owner());
create policy inv_past_read on public.inv_past for select using (email = public.me_email() and visible);
create policy inv_pay_owner on public.inv_payments for all using (public.is_owner()) with check (public.is_owner());
create policy inv_pay_read on public.inv_payments for select using (email = public.me_email()
  and (past_id is null or exists(select 1 from public.inv_past p where p.id = past_id and p.visible)));
create policy inv_files_owner_rows on public.inv_files for all using (public.is_owner()) with check (public.is_owner());
create policy inv_files_read_rows on public.inv_files for select using (email = public.me_email() and visible);

-- Internal notes about a person go in inv_touches (owner only); everything in these tables can be shown to that investor.
