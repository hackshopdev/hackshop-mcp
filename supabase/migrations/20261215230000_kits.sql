-- Community kits for hackshop.dev/kits.
--
-- A kit is one kit.md (YAML header + Markdown body, format hackshop-kit/1,
-- https://www.hackshop.dev/kits/format.md). Signed-in people paste one at
-- /kits/new; the API validates it (schema, secrets and personal-details lint)
-- and calls submit_kit(). New kits start pending. The site owner gets an email
-- with one-click Approve and Hide links; the per-kit moderation_token in those
-- links is the secret, so approve_kit() and hide_kit() are callable by anon.
--
-- Auth: same as ideas. Clerk is a Supabase third-party auth provider, so
-- auth.jwt()->>'sub' is the Clerk user id.
--
-- Security model:
--   kits   anon and authenticated read only the public columns of published
--          rows. Column grants keep user_id and moderation_token unreadable.
--          Clients never insert or update directly: submit_kit() inserts,
--          approve_kit() / hide_kit() change status.

create table if not exists public.kits (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$'),
  user_id text not null check (char_length(user_id) between 1 and 128),
  display_name text not null default 'A Hackshop builder'
    check (char_length(display_name) between 1 and 40),
  kit_md text not null check (char_length(kit_md) between 1 and 60000),
  parsed jsonb not null check (jsonb_typeof(parsed) = 'object'),
  status text not null default 'pending'
    check (status in ('pending', 'published', 'hidden')),
  moderation_token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists kits_published_idx
  on public.kits (published_at desc) where status = 'published';
create index if not exists kits_user_created_idx
  on public.kits (user_id, created_at desc);

alter table public.kits enable row level security;

-- Supabase's default privileges grant everything on new public tables to anon
-- and authenticated. Start from nothing and grant back only what is needed.
revoke all on table public.kits from anon, authenticated;

grant select (
  id,
  slug,
  display_name,
  kit_md,
  parsed,
  status,
  created_at,
  published_at
) on table public.kits to anon, authenticated;

grant all on table public.kits to service_role;

create policy "kits_select_published" on public.kits
  for select to anon, authenticated
  using (status = 'published');

-- ---------------------------------------------------------------------------
-- submit_kit: the only way clients create kits. Max 5 per user per 24 h.
-- The API has already validated and linted kit_md; the database re-checks
-- the sizes and slug through the table constraints.
-- ---------------------------------------------------------------------------

create or replace function public.submit_kit(
  p_slug text,
  p_kit_md text,
  p_parsed jsonb,
  p_display_name text default null
)
returns table (id uuid, slug text, moderation_token uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user text := auth.jwt() ->> 'sub';
  v_recent integer;
  v_id uuid;
  v_slug text;
  v_token uuid;
begin
  if v_user is null or v_user = '' then
    raise exception 'sign_in_required' using errcode = '28000';
  end if;

  perform pg_advisory_xact_lock(hashtext('submit_kit:' || v_user));

  select count(*) into v_recent
  from public.kits k
  where k.user_id = v_user
    and k.created_at > now() - interval '24 hours';

  if v_recent >= 5 then
    raise exception 'daily_limit'
      using errcode = 'P0001', hint = 'Max 5 kits per user per 24 hours.';
  end if;

  insert into public.kits as k (user_id, slug, display_name, kit_md, parsed)
  values (
    v_user,
    p_slug,
    coalesce(nullif(btrim(p_display_name), ''), 'A Hackshop builder'),
    p_kit_md,
    p_parsed
  )
  returning k.id, k.slug, k.moderation_token into v_id, v_slug, v_token;

  return query select v_id, v_slug, v_token;
end;
$$;

revoke execute on function public.submit_kit(text, text, jsonb, text) from public, anon;
grant execute on function public.submit_kit(text, text, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- approve_kit / hide_kit: one-click moderation from the owner email. The
-- token is the secret, so anon may call them. Each returns true when the
-- token matched. Approving a hidden kit publishes it again; published_at is
-- set the first time only, so the feed order stays stable.
-- ---------------------------------------------------------------------------

create or replace function public.approve_kit(p_id uuid, p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_id is null or p_token is null then
    return false;
  end if;

  update public.kits k
  set status = 'published',
      published_at = coalesce(k.published_at, now())
  where k.id = p_id and k.moderation_token = p_token;

  return found;
end;
$$;

create or replace function public.hide_kit(p_id uuid, p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_id is null or p_token is null then
    return false;
  end if;

  update public.kits k
  set status = 'hidden'
  where k.id = p_id and k.moderation_token = p_token;

  return found;
end;
$$;

revoke execute on function public.approve_kit(uuid, uuid) from public;
revoke execute on function public.hide_kit(uuid, uuid) from public;
grant execute on function public.approve_kit(uuid, uuid) to anon, authenticated;
grant execute on function public.hide_kit(uuid, uuid) to anon, authenticated;
