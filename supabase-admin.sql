-- Run in the project SQL Editor after supabase-setup.sql.
-- The one-time code is shown only when the administrator record is first created.
begin;
create table if not exists jjiim_private.settings_admin (
  id integer primary key check (id = 1),
  code_hash bytea not null
);
alter table jjiim_private.settings_admin enable row level security;
revoke all on jjiim_private.settings_admin from public, anon, authenticated;

create or replace function public.jjiim_admin_verify(p_code text)
returns boolean language sql security definer set search_path = '' as $$
  select auth.uid() is not null
    and exists (select 1 from jjiim_private.members where user_id = auth.uid())
    and length(p_code) between 32 and 128
    and exists (select 1 from jjiim_private.settings_admin
      where id = 1 and code_hash = sha256(convert_to(p_code, 'UTF8')));
$$;
revoke all on function public.jjiim_admin_verify(text) from public, anon;
grant execute on function public.jjiim_admin_verify(text) to authenticated;
commit;

-- Copy the returned code privately to 박상일, the settings administrator.
-- No code is returned if the administrator record already exists.
with code as (
  select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') as value
), inserted as (
  insert into jjiim_private.settings_admin(id, code_hash)
  select 1, sha256(convert_to(value, 'UTF8')) from code
  on conflict do nothing returning id
)
select code.value as admin_access_code from code where exists (select 1 from inserted);
