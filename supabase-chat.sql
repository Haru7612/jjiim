-- Run once in the Supabase SQL Editor after supabase-setup.sql.
begin;
create table if not exists jjiim_private.chat_webhooks (
  group_id text primary key check (group_id in ('information', 'leaders')),
  webhook_url text not null
);
alter table jjiim_private.chat_webhooks enable row level security;
revoke all on jjiim_private.chat_webhooks from public, anon, authenticated;

-- Only the server-side Edge Function may read or update webhook credentials.
create or replace function public.jjiim_chat_config(p_group text, p_url text default null, p_update boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare destination text;
begin
  if p_group is null or p_group not in ('information', 'leaders') then
    raise exception 'Invalid group' using errcode = '22023';
  end if;
  if p_update then
    if coalesce(p_url, '') = '' then
      delete from jjiim_private.chat_webhooks where group_id = p_group;
    else
      if length(p_url) > 2048 or p_url !~ '^https://chat[.]googleapis[.]com/v1/spaces/[^/?#]+/messages[?]' then
        raise exception 'Invalid webhook URL' using errcode = '22023';
      end if;
      insert into jjiim_private.chat_webhooks(group_id, webhook_url) values (p_group, p_url)
        on conflict (group_id) do update set webhook_url = excluded.webhook_url;
    end if;
  end if;
  select webhook_url into destination from jjiim_private.chat_webhooks where group_id = p_group;
  return jsonb_build_object('url', destination);
end $$;
revoke all on function public.jjiim_chat_config(text,text,boolean) from public, anon, authenticated;
grant execute on function public.jjiim_chat_config(text,text,boolean) to service_role;
commit;
