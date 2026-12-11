-- Account identifiers and pending suggestions stay private. Only the server can
-- write after authenticating with Clerk. The public reader returns review text
-- and score, never the account ID.
create table public.device_reviews (
  device_id text not null check (length(device_id) between 1 and 150),
  author_id text not null,
  rating smallint not null check (rating between 1 and 5),
  body text not null default '' check (length(body) <= 1200),
  updated_at timestamptz not null default now(),
  hidden boolean not null default false,
  primary key (device_id, author_id)
);
create index device_reviews_visible on public.device_reviews(device_id, updated_at desc) where not hidden;
create table public.device_suggestions (
  author_id text not null,
  model_key text not null,
  model text not null check (length(model) between 2 and 140),
  reason text not null check (length(reason) between 5 and 1200),
  source_url text check (source_url ~ '^https?://' and length(source_url) <= 600),
  created_at timestamptz not null default now(),
  primary key (author_id, model_key)
);
alter table public.device_reviews enable row level security;
alter table public.device_suggestions enable row level security;
revoke all on public.device_reviews, public.device_suggestions from public, anon, authenticated;
grant all on public.device_reviews, public.device_suggestions to service_role;

create function public.device_review_page(p_device text, p_page int default 0)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'count', count(*),
    'average', round(avg(rating), 1),
    'items', coalesce((
      select jsonb_agg(to_jsonb(r) order by r.updated_at desc, r.body, r.rating)
      from (select rating, body, updated_at from public.device_reviews
            where device_id = p_device and not hidden order by updated_at desc, author_id
            limit 10 offset greatest(0, least(coalesce(p_page, 0), 100000)) * 10) r
    ), '[]'::jsonb)
  ) from public.device_reviews where device_id = p_device and not hidden;
$$;
revoke all on function public.device_review_page(text, int) from public;
grant execute on function public.device_review_page(text, int) to anon, authenticated, service_role;
