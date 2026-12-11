alter table public.device_suggestions
  add column id uuid not null default gen_random_uuid() unique,
  add column status text not null default 'pending' check (status in ('pending','reviewed','declined'));
alter table public.device_reviews add column id uuid not null default gen_random_uuid() unique;
create index device_suggestions_pending on public.device_suggestions(created_at) where status='pending';
create index device_suggestions_author_date on public.device_suggestions(author_id, created_at);
create or replace function public.limit_new_device_suggestions()
returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('device-suggestion:' || new.author_id, 0));
  if not exists(select 1 from public.device_suggestions where author_id=new.author_id and model_key=new.model_key)
    and (select count(*) from public.device_suggestions where author_id=new.author_id and created_at > now() - interval '24 hours') >= 8 then
    raise exception 'suggestion_daily_limit';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_new_device_suggestions() from public, anon, authenticated;
create trigger device_suggestions_rate before insert on public.device_suggestions for each row execute function public.limit_new_device_suggestions();
