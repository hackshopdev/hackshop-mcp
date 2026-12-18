-- Anonymous record of plans made through the hosted MCP (/mcp), shown as
-- "Recently planned with agents" on hackshop.dev/kits.
--
-- One row per successful plan_gadget (or get_build_plan) call from ordinary
-- callers (QA traffic and known scanners are skipped in the app). Rows hold
-- only fixed categories and catalog ids derived from the validated tool
-- input and output: never the idea text, free-text arguments, notes, IP,
-- request id, user agent or install id. The check constraints make that
-- structural: every column is an enum or a catalog-id slug.
--
-- Security model:
--   agent_plans          no client access. The server writes with the
--                        service-role key.
--   recent_agent_plans() callable by anon. Returns rows older than 30
--                        minutes (so a plan never shows up while its maker
--                        is still on the page), collapses repeats of the same
--                        board and answers on the same UTC day into one row
--                        with a count, newest first, at most 30.

create table if not exists public.agent_plans (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  tool text not null check (tool in ('plan_gadget', 'get_build_plan')),
  device_id text not null check (device_id ~ '^[a-z0-9][a-z0-9-]{0,99}$'),
  use_slug text check (use_slug in (
    'fridge-calendar', 'desk-buddy', 'ai-charm', 'muse-stopwatch',
    'claude-lamp', 'push-to-talk-remote', 'old-echo-muse-speaker'
  )),
  size text check (size in ('pocket', 'desk', 'wall', 'hidden')),
  interaction text check (interaction in ('voice', 'touch', 'light-button')),
  sensing text check (sensing in ('camera', 'air-quality', 'none')),
  budget text check (budget in ('under-25', 'under-50', 'under-100', 'no-limit'))
);

create index if not exists agent_plans_created_idx on public.agent_plans (created_at desc);

alter table public.agent_plans enable row level security;
revoke all on table public.agent_plans from public, anon, authenticated;
grant all on table public.agent_plans to service_role;
-- RLS on and no policies: anon and authenticated can neither read nor write.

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
  group by
    p.device_id, p.size, p.interaction, p.sensing, p.budget,
    date_trunc('day', p.created_at at time zone 'UTC')
  order by last_at desc, p.device_id
  limit least(greatest(coalesce(p_limit, 30), 1), 30);
$$;

revoke all on function public.recent_agent_plans(integer) from public;
grant execute on function public.recent_agent_plans(integer) to anon, authenticated, service_role;
