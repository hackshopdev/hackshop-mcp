-- Keep bots out of the public "Recently planned with agents" feed, and count
-- hosted MCP tool calls per day.
--
-- agent_plans.hidden   leaves a row in place but out of recent_agent_plans().
--                      Used for plans that turned out to be bots or our own
--                      tests; new bot calls are no longer recorded at all.
-- mcp_tool_daily       totals per day (Chicago time, like Google Analytics),
--                      traffic class, client label and tool. Fixed labels and
--                      counters only: no user agent, IP, id or argument.

alter table public.agent_plans add column if not exists hidden boolean not null default false;

create or replace function public.recent_agent_plans(p_limit integer default 30)
returns table (
  last_at timestamptz,
  tool text,
  device_id text,
  use_slug text,
  size text,
  interaction text,
  sensing text,
  budget text,
  plan_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    max(p.created_at) as last_at,
    (array_agg(p.tool order by p.created_at desc))[1] as tool,
    p.device_id,
    (array_agg(p.use_slug order by p.created_at desc) filter (where p.use_slug is not null))[1] as use_slug,
    p.size,
    p.interaction,
    p.sensing,
    p.budget,
    count(*)::integer as plan_count
  from public.agent_plans p
  where p.created_at <= now() - interval '30 minutes'
    and p.created_at > now() - interval '90 days'
    and not p.hidden
  group by
    p.device_id, p.size, p.interaction, p.sensing, p.budget,
    date_trunc('day', p.created_at at time zone 'UTC')
  order by last_at desc, p.device_id
  limit least(greatest(coalesce(p_limit, 30), 1), 30);
$$;

revoke all on function public.recent_agent_plans(integer) from public;
grant execute on function public.recent_agent_plans(integer) to anon, authenticated, service_role;

create table if not exists public.mcp_tool_daily (
  day date not null,
  traffic_class text not null check (traffic_class in ('caller', 'unidentified', 'qa', 'known_scanner')),
  client text not null check (client ~ '^[a-z]{2,20}$'),
  tool text not null check (tool ~ '^[a-z_]{2,60}$'),
  calls integer not null default 0 check (calls >= 0),
  errors integer not null default 0 check (errors >= 0),
  primary key (day, traffic_class, client, tool)
);

alter table public.mcp_tool_daily enable row level security;
revoke all on table public.mcp_tool_daily from public, anon, authenticated;
grant all on table public.mcp_tool_daily to service_role;

create or replace function public.count_mcp_tool_call(
  p_traffic_class text, p_client text, p_tool text, p_ok boolean
)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.mcp_tool_daily as d (day, traffic_class, client, tool, calls, errors)
  values (
    (now() at time zone 'America/Chicago')::date,
    p_traffic_class, p_client, p_tool, 1, case when p_ok then 0 else 1 end
  )
  on conflict (day, traffic_class, client, tool)
  do update set calls = d.calls + 1, errors = d.errors + excluded.errors;
$$;

revoke all on function public.count_mcp_tool_call(text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.count_mcp_tool_call(text, text, text, boolean) to service_role;
