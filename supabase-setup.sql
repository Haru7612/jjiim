-- Run in the Supabase SQL Editor as the project owner.
begin;
create schema if not exists jjiim_private;
revoke all on schema jjiim_private from public, anon, authenticated;
create table if not exists jjiim_private.workspace (
  id integer primary key check (id = 1),
  code_hash bytea not null,
  revision bigint not null default 0,
  data jsonb
);
create table if not exists jjiim_private.members (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table jjiim_private.workspace enable row level security;
alter table jjiim_private.members enable row level security;
revoke all on all tables in schema jjiim_private from public, anon, authenticated;

create or replace function public.jjiim_join(p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_code is null or length(p_code) > 256 or not exists (
    select 1 from jjiim_private.workspace where id = 1 and code_hash = sha256(convert_to(p_code, 'UTF8'))
  ) then return false; end if;
  insert into jjiim_private.members(user_id) values (auth.uid()) on conflict do nothing;
  return true;
end $$;

create or replace function public.jjiim_read() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from jjiim_private.members where user_id = auth.uid()) then
    raise exception 'Membership required' using errcode = '42501';
  end if;
  select jsonb_build_object('revision', revision, 'data', data) into result from jjiim_private.workspace where id = 1;
  return result;
end $$;

create or replace function public.jjiim_write(p_revision bigint, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from jjiim_private.members where user_id = auth.uid()) then
    raise exception 'Membership required' using errcode = '42501';
  end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object'
    or jsonb_typeof(p_data->'places') is distinct from 'array'
    or jsonb_typeof(p_data->'drinkOrders') is distinct from 'array'
    or jsonb_typeof(p_data->'unavailableDates') is distinct from 'object'
    or jsonb_typeof(p_data->'voteSchedule') is distinct from 'object'
    or octet_length(p_data::text) > 8388608 then
    raise exception 'Invalid data' using errcode = '22023';
  end if;
  update jjiim_private.workspace set data = p_data, revision = revision + 1
    where id = 1 and revision = p_revision
    returning jsonb_build_object('revision', revision, 'data', data) into result;
  if result is null then return jsonb_build_object('conflict', true); end if;
  return result;
end $$;
create or replace function public.jjiim_check(p_since bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from jjiim_private.members where user_id = auth.uid()) then
    raise exception 'Membership required' using errcode = '42501';
  end if;
  select jsonb_build_object('revision', revision, 'data', case when revision = p_since then null else data end)
    into result from jjiim_private.workspace where id = 1;
  return result;
end $$;
revoke all on function public.jjiim_join(text), public.jjiim_read(), public.jjiim_write(bigint,jsonb) from public, anon;
grant execute on function public.jjiim_join(text), public.jjiim_read(), public.jjiim_write(bigint,jsonb) to authenticated;
revoke all on function public.jjiim_check(bigint) from public, anon;
grant execute on function public.jjiim_check(bigint) to authenticated;
commit;

-- The code is returned only on first setup. Save it privately for your team.
with code as (select replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') as value),
inserted as (insert into jjiim_private.workspace(id, code_hash)
  select 1, sha256(convert_to(value, 'UTF8')) from code on conflict do nothing returning id)
select code.value as team_access_code from code where exists (select 1 from inserted);
