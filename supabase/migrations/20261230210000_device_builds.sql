-- Finished builds sent in by visitors, with photos. Nothing here is public:
-- the server reads and writes with the service role after checking Clerk, and
-- shows a build only once a reviewer has published it.
create table public.device_builds (
  id uuid primary key default gen_random_uuid(),
  device_id text not null check (length(device_id) between 1 and 150),
  author_id text not null,
  maker_name text not null default '' check (length(maker_name) <= 60),
  title text not null check (length(title) between 3 and 100),
  body text not null default '' check (length(body) <= 1200),
  link_url text check (link_url ~ '^https://' and length(link_url) <= 600),
  locale text not null default 'en' check (locale in ('en', 'ja')),
  -- [{"w":1600,"h":1200}, ...]; photo n is stored at build-photos/<id>/<n>.webp
  photos jsonb not null default '[]'::jsonb
    check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) between 1 and 3),
  -- uploading: the row is reserved but its photos are not all stored yet.
  status text not null default 'uploading' check (status in ('uploading', 'pending', 'published', 'declined')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);
create index device_builds_published on public.device_builds(device_id, reviewed_at desc) where status = 'published';
create index device_builds_pending on public.device_builds(created_at) where status = 'pending';
create index device_builds_author on public.device_builds(author_id, created_at);
alter table public.device_builds enable row level security;
revoke all on public.device_builds from public, anon, authenticated;
grant all on public.device_builds to service_role;

create function public.limit_new_device_builds()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('device-build:' || new.author_id, 0));
  if (select count(*) from public.device_builds
      where author_id = new.author_id and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'build_daily_limit';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_new_device_builds() from public, anon, authenticated;
create trigger device_builds_rate before insert on public.device_builds
  for each row execute function public.limit_new_device_builds();

-- Private bucket. Storage has no policies for client roles, so only the server can read it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('build-photos', 'build-photos', false, 4194304, array['image/webp'])
on conflict (id) do nothing;
