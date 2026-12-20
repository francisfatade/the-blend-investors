-- FatAtelier investor portal: offerings, investments, messages, introductions, timeline.
-- Additive only. The Blend room's `records` table and the cabinet CRM's tables are untouched.
-- Every new table starts with inv_ because this Supabase project also hosts the Xtrim CRM (which owns `messages`).

-- People: extra fields on the existing members list
alter table public.members
  add column if not exists phone text,
  add column if not exists country text,
  add column if not exists tags text[] not null default '{}',
  add column if not exists next_follow_up date,
  add column if not exists follow_up_note text,
  add column if not exists last_seen timestamptz,
  add column if not exists introduced_by text,
  add column if not exists notes text;

-- Offerings: each way to invest
create table if not exists public.inv_offerings (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('quick_capital','property','product')),
  company text,
  pitch text,
  raise numeric,
  minimum numeric not null default 10000,
  rate numeric not null default 0.12,
  term_months int not null default 12,
  pays text,
  status text not null default 'open' check (status in ('draft','open','closing','full','closed')),
  show_commitments boolean not null default false,
  attorney_reviewed boolean not null default false,
  sort int not null default 0,
  details jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- Investments: one per person per offering, from first interest to paid out
create table if not exists public.inv_investments (
  id uuid primary key default gen_random_uuid(),
  email text not null references public.members(email) on update cascade on delete cascade,
  offering_id text not null references public.inv_offerings(id),
  stage text not null default 'interested'
    check (stage in ('interested','call_done','docs_out','funding','active','paid_out','declined','withdrawn')),
  amount numeric not null check (amount > 0),
  terms_pref text,
  questions text,
  details jsonb not null default '{}',
  suitability jsonb not null default '{}',
  tax_form_path text,
  wire_info text,
  wire_sent_at timestamptz,
  funded numeric not null default 0,
  funded_at date,
  paid_to_date numeric not null default 0,
  terms jsonb,
  stage_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists inv_investments_email on public.inv_investments(email);
create unique index if not exists inv_investments_open_one on public.inv_investments(email, offering_id)
  where stage not in ('declined','withdrawn','paid_out');

-- Messages: one thread per investor per topic ('general' or an offering id)
create table if not exists public.inv_messages (
  id uuid primary key default gen_random_uuid(),
  email text not null references public.members(email) on update cascade on delete cascade,
  topic text not null default 'general',
  sender text not null,
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists inv_messages_thread on public.inv_messages(email, topic, created_at);

-- Introductions: an investor suggests someone; only the owner invites
create table if not exists public.inv_introductions (
  id uuid primary key default gen_random_uuid(),
  introduced_by text not null,
  name text not null,
  email text,
  phone text,
  relation text,
  note text,
  status text not null default 'new' check (status in ('new','invited','hold','declined')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

-- Timeline: every call, note, email and automatic event per person (owner only)
create table if not exists public.inv_touches (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  kind text not null check (kind in ('call','email','meeting','note','event','stage')),
  body text,
  at timestamptz not null default now(),
  by text
);
create index if not exists inv_touches_email on public.inv_touches(email, at desc);

-- Row-level security
alter table public.inv_offerings enable row level security;
alter table public.inv_investments enable row level security;
alter table public.inv_messages enable row level security;
alter table public.inv_introductions enable row level security;
alter table public.inv_touches enable row level security;

drop policy if exists inv_off_read on public.inv_offerings;
create policy inv_off_read on public.inv_offerings for select to authenticated
  using (public.is_owner() or (public.is_member() and status <> 'draft'));
drop policy if exists inv_off_owner on public.inv_offerings;
create policy inv_off_owner on public.inv_offerings for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists inv_inv_read on public.inv_investments;
create policy inv_inv_read on public.inv_investments for select to authenticated
  using (public.is_owner() or email = public.me_email());
drop policy if exists inv_inv_owner on public.inv_investments;
create policy inv_inv_owner on public.inv_investments for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists inv_msg_read on public.inv_messages;
create policy inv_msg_read on public.inv_messages for select to authenticated
  using (public.is_owner() or email = public.me_email());
drop policy if exists inv_msg_owner on public.inv_messages;
create policy inv_msg_owner on public.inv_messages for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
drop policy if exists inv_msg_send on public.inv_messages;
create policy inv_msg_send on public.inv_messages for insert to authenticated
  with check (public.is_member() and email = public.me_email() and sender = public.me_email() and read_at is null);

drop policy if exists inv_intro_read on public.inv_introductions;
create policy inv_intro_read on public.inv_introductions for select to authenticated
  using (public.is_owner() or introduced_by = public.me_email());
drop policy if exists inv_intro_owner on public.inv_introductions;
create policy inv_intro_owner on public.inv_introductions for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists inv_touch_owner on public.inv_touches;
create policy inv_touch_owner on public.inv_touches for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

-- Investor actions go through these functions, which check who is asking and what stage the investment is in.
create or replace function public.inv_express_interest(p_offering text, p_amount numeric, p_pref text default null, p_questions text default null)
returns uuid language plpgsql security definer set search_path to '' as $$
declare v_id uuid; v_min numeric; v_status text; me text := public.me_email();
begin
  if not public.is_member() then raise exception 'not a member'; end if;
  select minimum, status into v_min, v_status from public.inv_offerings where id = p_offering;
  if v_status is null or v_status in ('draft','closed','full') then raise exception 'offering is not open'; end if;
  if p_amount is null or p_amount < v_min then raise exception 'below the minimum'; end if;
  select id into v_id from public.inv_investments
    where email = me and offering_id = p_offering and stage not in ('declined','withdrawn','paid_out');
  if v_id is not null then
    update public.inv_investments set amount = p_amount, terms_pref = p_pref, questions = p_questions, updated_at = now()
      where id = v_id and stage = 'interested';
    if not found then raise exception 'already past the interest step'; end if;
  else
    insert into public.inv_investments(email, offering_id, amount, terms_pref, questions)
      values (me, p_offering, p_amount, p_pref, p_questions) returning id into v_id;
  end if;
  insert into public.inv_touches(email, kind, body, by)
    values (me, 'event', 'Interested in ' || p_offering || ': $' || to_char(p_amount, 'FM999,999,999'), me);
  return v_id;
end $$;

create or replace function public.inv_withdraw(p_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.inv_investments set stage = 'withdrawn', stage_at = now(), updated_at = now()
    where id = p_id and email = public.me_email() and stage = 'interested';
  if not found then raise exception 'cannot withdraw at this stage'; end if;
end $$;

create or replace function public.inv_save_details(p_id uuid, p_details jsonb, p_tax_form text default null)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if p_tax_form is not null and split_part(p_tax_form, '/', 1) <> public.me_email() then raise exception 'bad file path'; end if;
  update public.inv_investments set details = coalesce(p_details, '{}'), tax_form_path = coalesce(p_tax_form, tax_form_path), updated_at = now()
    where id = p_id and email = public.me_email() and stage in ('interested','call_done','docs_out');
  if not found then raise exception 'cannot change details at this stage'; end if;
  insert into public.inv_touches(email, kind, body, by) values (public.me_email(), 'event', 'Saved investor details', public.me_email());
end $$;

create or replace function public.inv_save_suitability(p_id uuid, p_answers jsonb)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.inv_investments set suitability = coalesce(p_answers, '{}') || jsonb_build_object('saved_at', now()), updated_at = now()
    where id = p_id and email = public.me_email() and stage in ('interested','call_done','docs_out');
  if not found then raise exception 'cannot change answers at this stage'; end if;
  insert into public.inv_touches(email, kind, body, by) values (public.me_email(), 'event', 'Completed the suitability questions', public.me_email());
end $$;

create or replace function public.inv_wire_sent(p_id uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.inv_investments set wire_sent_at = now(), updated_at = now()
    where id = p_id and email = public.me_email() and stage = 'funding' and wire_info is not null;
  if not found then raise exception 'not ready for funding'; end if;
  insert into public.inv_touches(email, kind, body, by) values (public.me_email(), 'event', 'Says the wire is sent', public.me_email());
end $$;

create or replace function public.inv_introduce(p_name text, p_email text, p_phone text, p_relation text, p_note text)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_member() then raise exception 'not a member'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  insert into public.inv_introductions(introduced_by, name, email, phone, relation, note)
    values (public.me_email(), trim(p_name), lower(nullif(trim(p_email), '')), nullif(trim(p_phone), ''), p_relation, p_note);
  insert into public.inv_touches(email, kind, body, by) values (public.me_email(), 'event', 'Introduced ' || trim(p_name), public.me_email());
end $$;

create or replace function public.inv_mark_read(p_topic text)
returns void language sql security definer set search_path to '' as $$
  update public.inv_messages set read_at = now()
   where email = public.me_email() and topic = p_topic and sender <> public.me_email() and read_at is null
$$;

create or replace function public.inv_seen()
returns void language sql security definer set search_path to '' as $$
  update public.members set last_seen = now() where email = public.me_email()
$$;

-- Totals any member may see (never who committed what)
create or replace function public.inv_offering_totals()
returns table(offering_id text, committed numeric, funded numeric, investors int)
language sql stable security definer set search_path to '' as $$
  select i.offering_id,
         sum(i.amount) filter (where i.stage in ('docs_out','funding','active')),
         sum(i.funded) filter (where i.stage in ('active','paid_out')),
         count(distinct i.email) filter (where i.stage in ('docs_out','funding','active','paid_out'))::int
  from public.inv_investments i
  where public.is_member()
  group by i.offering_id
$$;

-- Stage moves by the owner are timestamped and logged
create or replace function public.inv_stage_log()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.stage is distinct from old.stage then
    new.stage_at := now();
    insert into public.inv_touches(email, kind, body, by)
      values (new.email, 'stage', old.stage || ' → ' || new.stage || ' (' || new.offering_id || ')', public.me_email());
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists inv_stage_log on public.inv_investments;
create trigger inv_stage_log before update on public.inv_investments for each row execute function public.inv_stage_log();

revoke execute on function public.inv_express_interest(text, numeric, text, text), public.inv_withdraw(uuid),
  public.inv_save_details(uuid, jsonb, text), public.inv_save_suitability(uuid, jsonb), public.inv_wire_sent(uuid),
  public.inv_introduce(text, text, text, text, text), public.inv_mark_read(text), public.inv_seen(), public.inv_offering_totals()
  from public, anon;
grant execute on function public.inv_express_interest(text, numeric, text, text), public.inv_withdraw(uuid),
  public.inv_save_details(uuid, jsonb, text), public.inv_save_suitability(uuid, jsonb), public.inv_wire_sent(uuid),
  public.inv_introduce(text, text, text, text, text), public.inv_mark_read(text), public.inv_seen(), public.inv_offering_totals()
  to authenticated;

-- Private files for tax forms: each investor writes only under their own email folder
insert into storage.buckets(id, name, public, file_size_limit) values ('investor-files', 'investor-files', false, 26214400)
  on conflict (id) do nothing;
drop policy if exists inv_files_own on storage.objects;
create policy inv_files_own on storage.objects for insert to authenticated
  with check (bucket_id = 'investor-files' and public.is_member() and (storage.foldername(name))[1] = public.me_email());
drop policy if exists inv_files_read on storage.objects;
create policy inv_files_read on storage.objects for select to authenticated
  using (bucket_id = 'investor-files' and (public.is_owner() or (storage.foldername(name))[1] = public.me_email()));
drop policy if exists inv_files_owner on storage.objects;
create policy inv_files_owner on storage.objects for all to authenticated
  using (bucket_id = 'investor-files' and public.is_owner()) with check (bucket_id = 'investor-files' and public.is_owner());

-- Live updates
do $$ begin
  begin alter publication supabase_realtime add table public.inv_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.inv_investments; exception when duplicate_object then null; end;
end $$;

-- The two ways to invest, as in the design doc (Dec 16, 2026). Edit in the portal's Offerings screen.
insert into public.inv_offerings(id, name, kind, company, pitch, raise, minimum, rate, term_months, pays, status, show_commitments, sort, details) values
('quick-capital', 'Quick Capital', 'quick_capital', 'Xtrim Cabinets and FatAtelier',
 'A 6-month loan to the business behind Xtrim Cabinets and FatAtelier that pays you every month.',
 null, 10000, 0.12, 6, 'Every month: $100 for every $10,000', 'open', false, 1,
 '{"what":"A loan to the business behind Xtrim Cabinets and FatAtelier","term":"6 months, renewing every 6 months until either side stops, with 30 days'' notice before a term ends","money_back":"At the end of any 6-month term, or early after month 3 if FatAtelier chooses, with interest to that day and no penalty","security":"None: the business''s promise to pay","where":"You wire to the FatAtelier business account","about":"Xtrim Cabinets is the cabinet brand Francis built: kitchens, vanities and closets made in the Newark shop. FatAtelier designs and builds The Blend and the large high-end projects. Quick Capital lends to the business behind both. You share in the business through a fixed monthly payment; a loan carries no ownership or vote.","risks":["This is an unsecured loan to a small business, not a bank deposit. Deposit insurance (FDIC in the US, FSCS in the UK) does not cover it.","If the business has a hard stretch, payments could be late or stop, and you could lose some or all of your money.","Your money is tied up for each 6-month term; you can only take it back at the end of a term with 30 days'' notice.","Payments are in US dollars, so their value in pounds or naira moves with the exchange rate.","Investors outside the US may owe tax where they live; ask your own tax adviser."],"why":["One Newark team designs, makes and builds: FatAtelier is the architect, the fabricator and the general contractor.","Kitchens, vanities, closets, stairs and wall panels are made in our own 10,000 sq ft shop at 115 Hanford St, Newark. You can tour it before you commit.","More than ten years in architectural design and digital fabrication, AIA membership, and work such as the tool-free storefront panel system at RIMOWA''s SoHo and Madison Avenue stores."]}'::jsonb),
('the-blend', 'The Blend', 'property', 'The Blend project LLC',
 'Three homes at 686–688 Bergen Street, Newark, designed, made and built by FatAtelier. A 12-month loan to the project''s own LLC.',
 600000, 25000, 0.12, 12, '12% a year, paid at sale: $10,000 becomes $11,200', 'open', true, 2,
 '{"what":"A loan to The Blend''s own project LLC","term":"12 months, repaid at sale or refinance","money_back":"At sale or refinance","security":"The project, and if you choose, a recorded second mortgage","where":"You wire to the project LLC''s own bank account, never to the app","phase":0,"next":"Building permit","next_date":"","address":"686–688 Bergen Street, Newark","about":"Three homes on Bergen Street. FatAtelier is the architect, fabricator and general contractor, so no design, fabrication or GC fee is charged to the project. $600,000 finishes construction; the land is contributed by the land partner. At a $1,000,000 sale, investors are repaid with 12% and about $98,000 is left for the profit split with the land partner.","sensitivity":"If the price moves: at $1,100,000 about $190,000 is left after investors and the land partner are paid, and at $900,000 about $6,000. Below about $895,000 investors and the land partner are still paid but nothing is left to split.","risks":["This is a loan to a single construction project. If the build stalls or the homes sell for much less than planned, you could lose some or all of your money.","Your money is tied up until the homes sell or are refinanced, about 12 months, and it can take longer.","If a bank or hard-money lender joins later, it will want to be paid first and your loan would stand second.","Without a recorded second mortgage, the loan is unsecured.","This is not a bank deposit and no deposit insurance covers it."],"why":["One firm, drawing to keys: FatAtelier is the architect, the fabricator and the general contractor, and charges no design, fabrication or GC fee to the project. Outside general contractors on a new home usually charge 10% to 20% of the construction budget (HomeGuide): about $62K to $125K on The Blend''s $623K construction budget.","Wall panels, stairs, kitchens, vanities and closets are built at cost in FatAtelier''s Newark shop at 115 Hanford St.","Your money stays in the project: The Blend has its own LLC and bank account, and every draw shows photos and receipts before money is released.","The land partner agreement is signed and notarized, and The Blend is moving through its redevelopment agreement with the City of Newark."]}'::jsonb)
on conflict (id) do nothing;

-- Advisor fix: the trigger function must never be callable through the API.
revoke execute on function public.inv_stage_log() from public, anon, authenticated;
