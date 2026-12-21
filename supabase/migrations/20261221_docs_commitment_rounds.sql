-- Applied to project gitkvycewiomelvunxbc on Dec 21, 2026 (record only).
-- 1. Project documents: each document carries data.show = 'off' (default) | 'before' | 'after'.
--    Investors see a document only when its show setting allows it and, for 'after', once they have
--    committed (their investment in that project is at funding, active or paid_out). Enforced on the
--    records table and on the project-docs storage bucket.
create or replace function public.inv_committed(p_offering text) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from inv_investments i where lower(i.email)=me_email() and i.offering_id=p_offering and i.stage in ('funding','active','paid_out'));
$$;
create or replace function public.inv_doc_visible(d jsonb) returns boolean
language sql stable security definer set search_path=public as $$
  select is_owner() or (is_member() and inv_can_see('the-blend') and (
    coalesce(d->>'show','off')='before' or (coalesce(d->>'show','off')='after' and inv_committed('the-blend'))));
$$;
drop policy if exists rec_read on public.records;
create policy rec_read on public.records for select using (
  is_owner() or (is_member() and (
    ((collection = any (array['phases','gates','draws','ledger','updates','project'])) and inv_can_see('the-blend'))
    or (collection='docs' and inv_doc_visible(data))
    or (collection='pledges' and id=me_email()))));
drop policy if exists blend_docs_member_read on storage.objects;
create policy blend_docs_member_read on storage.objects for select using (
  bucket_id='project-docs' and is_member() and exists(
    select 1 from public.records r where r.collection='docs'
      and ((r.data->>'storagePath')=objects.name or (r.data->>'path')=objects.name)
      and public.inv_doc_visible(r.data)));
-- Data: signed JV set to 'off' and retitled; design presentation set to 'after'.

-- 2. Quick Capital rounds: inv_express_interest inserts a new investment (a new round) for
--    quick_capital when no 'interested' row is open; other offerings still allow one at a time.
-- 3. Offering text: Quick Capital no longer renews; The Blend about/sensitivity use the $1.1M sale,
--    status_line 'Permits in progress · Construction starts mid-February 2027'.
