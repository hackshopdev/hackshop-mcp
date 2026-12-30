-- Opt-in email reminders for people who start a build on hackshop.dev.
--
-- Someone types their address on a saved build. Nothing but one confirmation
-- email is sent until they press Confirm in it. After that: at most three
-- reminders (2 quiet days after the last tick, then 5 and 14 more days), none
-- once the build is done or they unsubscribe.
--
-- Two secrets per row. email_token travels only in emails: it confirms and
-- unsubscribes. browser_token goes back to the page that asked, so it can
-- report ticked steps or switch the reminder off, but never confirm.
--
-- Only the service role reaches the table and functions. No idea text, notes
-- or build title is stored. Unconfirmed rows go after 7 days, stopped ones
-- after 30.

create table if not exists public.build_reminders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  email text not null check (char_length(email) between 3 and 254 and email = lower(email)),
  locale text not null check (locale in ('en', 'ja')),
  device_id text not null check (char_length(device_id) between 1 and 100),
  source text check (source is null or char_length(source) <= 40),
  done_steps text[] not null default '{}' check (cardinality(done_steps) <= 40),
  status text not null default 'pending' check (status in ('pending', 'active', 'stopped')),
  stop_reason text check (stop_reason in ('unsubscribed', 'turned_off', 'finished', 'complete', 'failed')),
  email_token uuid not null unique default gen_random_uuid(),
  browser_token uuid not null unique default gen_random_uuid(),
  confirm_count integer not null default 1,
  sent_count integer not null default 0 check (sent_count between 0 and 3),
  fail_count integer not null default 0,
  next_send_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists build_reminders_open_idx
  on public.build_reminders (email, project_id) where status in ('pending', 'active');
create index if not exists build_reminders_due_idx
  on public.build_reminders (next_send_at) where status = 'active';

alter table public.build_reminders enable row level security;
revoke all on table public.build_reminders from public, anon, authenticated;
grant all on table public.build_reminders to service_role;

-- Quiet time before the next reminder, by how many were already sent.
create or replace function public.build_reminder_gap(p_sent integer)
returns interval language sql immutable set search_path = '' as $$
  select case p_sent when 0 then interval '2 days' when 1 then interval '5 days' else interval '14 days' end;
$$;

-- Returns the row to confirm, {"status":"active"} if already on, or
-- {"status":"limited"} after 4 confirmation emails to one address in a day.
create or replace function public.request_build_reminder(
  p_project uuid, p_email text, p_locale text, p_device text, p_source text, p_done text[]
)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_row public.build_reminders;
begin
  perform pg_advisory_xact_lock(hashtext('build_reminder:' || v_email));

  select * into v_row from public.build_reminders r
  where r.email = v_email and r.project_id = p_project and r.status in ('pending', 'active');

  if v_row.status = 'active' then
    return jsonb_build_object('status', 'active', 'browser_token', v_row.browser_token);
  end if;

  if (select coalesce(sum(r.confirm_count), 0) from public.build_reminders r
      where r.email = v_email and r.updated_at > now() - interval '24 hours'
        and r.confirmed_at is null) >= 4 then
    return jsonb_build_object('status', 'limited');
  end if;

  if v_row.id is null then
    insert into public.build_reminders (project_id, email, locale, device_id, source, done_steps)
    values (p_project, v_email, p_locale, p_device, p_source, coalesce(p_done, '{}'))
    returning * into v_row;
  else
    update public.build_reminders r
    set locale = p_locale, device_id = p_device, source = p_source,
        done_steps = coalesce(p_done, '{}'), confirm_count = r.confirm_count + 1, updated_at = now()
    where r.id = v_row.id returning * into v_row;
  end if;
  return to_jsonb(v_row);
end;
$$;

create or replace function public.confirm_build_reminder(p_token uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_row public.build_reminders;
begin
  update public.build_reminders r
  set status = 'active', confirmed_at = now(), updated_at = now(),
      next_send_at = now() + public.build_reminder_gap(0)
  where r.email_token = p_token and r.status = 'pending' and r.created_at > now() - interval '7 days'
  returning * into v_row;
  if v_row.id is null then
    select * into v_row from public.build_reminders r where r.email_token = p_token and r.status = 'active';
  end if;
  if v_row.id is null then return jsonb_build_object('status', 'none'); end if;
  return to_jsonb(v_row);
end;
$$;

-- Unsubscribe from an email: every build reminder for that address stops.
create or replace function public.unsubscribe_build_reminders(p_token uuid)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  update public.build_reminders r
  set status = 'stopped', stop_reason = 'unsubscribed', next_send_at = null, updated_at = now()
  where r.status in ('pending', 'active')
    and r.email = (select t.email from public.build_reminders t where t.email_token = p_token);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- The saved build's page reports ticked steps. New ticks push the next
-- reminder back; p_stop ('finished' or 'turned_off') ends it. Returns the status.
create or replace function public.update_build_reminder(p_token uuid, p_done text[], p_stop text default null)
returns text language plpgsql security invoker set search_path = '' as $$
declare v_status text;
begin
  update public.build_reminders r
  set status = case when p_stop is null then r.status else 'stopped' end,
      stop_reason = p_stop,
      next_send_at = case
        when p_stop is not null then null
        when r.status = 'active' and not (coalesce(p_done, '{}') <@ r.done_steps)
          then greatest(r.next_send_at, now() + public.build_reminder_gap(r.sent_count))
        else r.next_send_at end,
      done_steps = coalesce(p_done, r.done_steps),
      updated_at = case when r.status = 'pending' and p_stop is null then r.updated_at else now() end
  where r.browser_token = p_token and r.status in ('pending', 'active')
  returning r.status into v_status;
  return coalesce(v_status, 'none');
end;
$$;

-- Takes the due reminders, counting each as sent before the email goes out,
-- so two runs at once can't email anyone twice. Also clears old rows.
create or replace function public.claim_build_reminders(p_limit integer default 100)
returns setof public.build_reminders language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.build_reminders r
  where (r.status = 'pending' and r.created_at < now() - interval '7 days')
     or (r.status = 'stopped' and r.updated_at < now() - interval '30 days');

  return query
  update public.build_reminders r
  set sent_count = r.sent_count + 1,
      status = case when r.sent_count >= 2 then 'stopped' else 'active' end,
      stop_reason = case when r.sent_count >= 2 then 'complete' end,
      next_send_at = case when r.sent_count >= 2 then null
        else now() + public.build_reminder_gap(r.sent_count + 1) end,
      updated_at = now()
  where r.id in (
    select d.id from public.build_reminders d
    where d.status = 'active' and d.next_send_at <= now()
    order by d.next_send_at limit least(greatest(p_limit, 1), 200)
    for update skip locked)
  returning r.*;
end;
$$;

-- The email was refused: try again on the next run, and give up after three.
create or replace function public.release_build_reminder(p_id uuid, p_sent integer)
returns void language sql security invoker set search_path = '' as $$
  update public.build_reminders r
  set sent_count = r.sent_count - 1,
      fail_count = r.fail_count + 1,
      status = case when r.fail_count >= 2 then 'stopped' else 'active' end,
      stop_reason = case when r.fail_count >= 2 then 'failed' end,
      next_send_at = case when r.fail_count >= 2 then null else now() end,
      updated_at = now()
  where r.id = p_id and r.sent_count = p_sent and p_sent > 0
    and (r.status = 'active' or r.stop_reason = 'complete');
$$;

revoke execute on function public.build_reminder_gap(integer) from public, anon, authenticated;
revoke execute on function public.request_build_reminder(uuid, text, text, text, text, text[]) from public, anon, authenticated;
revoke execute on function public.confirm_build_reminder(uuid) from public, anon, authenticated;
revoke execute on function public.unsubscribe_build_reminders(uuid) from public, anon, authenticated;
revoke execute on function public.update_build_reminder(uuid, text[], text) from public, anon, authenticated;
revoke execute on function public.claim_build_reminders(integer) from public, anon, authenticated;
revoke execute on function public.release_build_reminder(uuid, integer) from public, anon, authenticated;
grant execute on function public.build_reminder_gap(integer) to service_role;
grant execute on function public.request_build_reminder(uuid, text, text, text, text, text[]) to service_role;
grant execute on function public.confirm_build_reminder(uuid) to service_role;
grant execute on function public.unsubscribe_build_reminders(uuid) to service_role;
grant execute on function public.update_build_reminder(uuid, text[], text) to service_role;
grant execute on function public.claim_build_reminders(integer) to service_role;
grant execute on function public.release_build_reminder(uuid, integer) to service_role;
