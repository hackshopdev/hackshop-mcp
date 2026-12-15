-- Private library queue: weekly scan leads for the hackshop library, reviewed in /admin/library-queue.
-- Existing Hackshop Supabase project. Same posture as the discovery inbox: RLS on, no client policies,
-- anon/authenticated revoked, service_role only. Authorization lives in the server routes.
-- Nothing here writes library files or publishes; approval stores a draft artifact for a human PR.
-- SECURITY INVOKER is intentional: service_role already bypasses RLS.

create table if not exists public.library_queue_scans (
  id uuid primary key default gen_random_uuid(),
  scan_key text not null unique check (scan_key ~ '^[a-z0-9][a-z0-9._-]{2,119}$'),
  digest text not null check (digest ~ '^[a-f0-9]{64}$'),
  mode text not null check (mode in ('weekly','manual','seed')),
  started_at timestamptz not null,
  finished_at timestamptz not null check (finished_at >= started_at),
  coverage jsonb not null default '[]' check (jsonb_typeof(coverage) = 'array' and pg_column_size(coverage) <= 20000),
  item_count integer not null check (item_count between 0 and 200),
  added integer not null default 0, updated integer not null default 0, unchanged integer not null default 0,
  received_at timestamptz not null default now()
);

create table if not exists public.library_queue_items (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique check (char_length(dedupe_key) between 3 and 300),
  aliases text[] not null check (cardinality(aliases) between 1 and 60),
  kind text not null check (kind in ('board','build','robot','reverse_engineering','firmware','sensor','software','use_case')),
  library_target text not null check (library_target in ('catalog','community-builds','build-guides','re-examples','firmware-playbooks','uses','software')),
  title text not null check (char_length(title) between 3 and 200),
  candidate jsonb not null check (jsonb_typeof(candidate) = 'object' and pg_column_size(candidate) <= 30000),
  content_hash text not null check (content_hash ~ '^[a-f0-9]{64}$'),
  edits jsonb not null default '{}' check (jsonb_typeof(edits) = 'object' and pg_column_size(edits) <= 8000),
  source text not null check (char_length(source) between 1 and 80),
  confidence text not null check (confidence in ('high','medium','low')),
  score integer not null check (score between 0 and 100),
  status text not null default 'pending' check (status in ('pending','approved','rejected','snoozed','published')),
  snoozed_until date,
  note text not null default '' check (char_length(note) <= 4000),
  version integer not null default 1 check (version >= 1),
  publish_artifact jsonb check (publish_artifact is null or (jsonb_typeof(publish_artifact) = 'object' and pg_column_size(publish_artifact) <= 40000)),
  decided_by text check (decided_by is null or char_length(decided_by) between 1 and 128),
  decided_at timestamptz,
  first_scan_id uuid references public.library_queue_scans(id),
  last_scan_id uuid references public.library_queue_scans(id),
  seen_count integer not null default 1 check (seen_count >= 1),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'snoozed') = (snoozed_until is not null)),
  check (status not in ('approved','published') or publish_artifact is not null)
);
create index if not exists library_queue_items_review_idx on public.library_queue_items (status, score desc, updated_at desc);
create index if not exists library_queue_items_aliases_idx on public.library_queue_items using gin (aliases);

create table if not exists public.library_queue_events (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.library_queue_items(id),
  actor text not null check (char_length(actor) between 1 and 128),
  action text not null check (action in ('ingest','evidence_updated','approve','reject','snooze','edit','note','reopen','mark_published','handoff')),
  from_status text, to_status text, version integer not null,
  note text not null default '' check (char_length(note) <= 4000),
  metadata jsonb not null default '{}' check (jsonb_typeof(metadata) = 'object' and pg_column_size(metadata) <= 8000),
  created_at timestamptz not null default now()
);
create index if not exists library_queue_events_item_idx on public.library_queue_events (item_id, created_at);

alter table public.library_queue_scans enable row level security;
alter table public.library_queue_items enable row level security;
alter table public.library_queue_events enable row level security;
revoke all on table public.library_queue_scans, public.library_queue_items, public.library_queue_events from public, anon, authenticated;
grant select, insert, update on public.library_queue_scans, public.library_queue_items to service_role;
grant select, insert on public.library_queue_events to service_role;

-- One item with its recent history.
create or replace function public.library_queue_item(p_id uuid)
returns jsonb language sql security invoker set search_path = '' stable as $$
  select jsonb_build_object('item', (
    select to_jsonb(i) || jsonb_build_object('events', coalesce((
      select jsonb_agg(jsonb_build_object('actor',e.actor,'action',e.action,'from_status',e.from_status,'to_status',e.to_status,
        'version',e.version,'note',e.note,'metadata',e.metadata,'created_at',e.created_at) order by e.created_at desc)
      from (select * from public.library_queue_events where item_id = i.id order by created_at desc limit 20) e), '[]'::jsonb))
    from public.library_queue_items i where i.id = p_id))
$$;

-- Store one scan delivery atomically. Same scan_key + same digest = duplicate; changed digest = conflict.
create or replace function public.library_queue_ingest(p_scan jsonb, p_items jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  scan public.library_queue_scans%rowtype; item jsonb; existing public.library_queue_items%rowtype;
  v_aliases text[]; v_added integer := 0; v_updated integer := 0; v_unchanged integer := 0; v_results jsonb := '[]';
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 200 or jsonb_typeof(p_scan) <> 'object' then
    raise exception 'invalid_input';
  end if;
  perform pg_advisory_xact_lock(hashtext('library-queue-ingest'));
  select * into scan from public.library_queue_scans where scan_key = p_scan->>'scan_key';
  if found then
    if scan.digest <> p_scan->>'digest' then raise exception 'scan_conflict'; end if;
    return jsonb_build_object('status','duplicate','scan_id',scan.id,'scan_key',scan.scan_key,'item_count',scan.item_count,
      'added',scan.added,'updated',scan.updated,'unchanged',scan.unchanged);
  end if;
  if (select count(*) from public.library_queue_scans) >= 2000 then raise exception 'capacity_reached'; end if;
  insert into public.library_queue_scans(scan_key,digest,mode,started_at,finished_at,coverage,item_count)
  values (p_scan->>'scan_key', p_scan->>'digest', p_scan->>'mode', (p_scan->>'started_at')::timestamptz,
    (p_scan->>'finished_at')::timestamptz, coalesce(p_scan->'coverage','[]'::jsonb), jsonb_array_length(p_items))
  returning * into scan;

  for item in select value from jsonb_array_elements(p_items) loop
    select array_agg(value) into v_aliases from jsonb_array_elements_text(item->'aliases');
    if v_aliases is null or not (item->>'dedupe_key' = any(v_aliases)) then raise exception 'invalid_input'; end if;
    -- A lead seen before under any alias (canonical URL, X post or title fingerprint) is the same lead.
    select * into existing from public.library_queue_items
      where dedupe_key = item->>'dedupe_key' or aliases && v_aliases
      order by (dedupe_key = item->>'dedupe_key') desc, created_at
      limit 1 for update;
    if not found then
      insert into public.library_queue_items(dedupe_key,aliases,kind,library_target,title,candidate,content_hash,source,confidence,score,first_scan_id,last_scan_id)
      values (item->>'dedupe_key', v_aliases, item->>'kind', item->>'library_target', item->>'title', item->'candidate',
        item->>'content_hash', item->>'source', item->>'confidence', (item->>'score')::integer, scan.id, scan.id)
      returning * into existing;
      insert into public.library_queue_events(item_id,actor,action,to_status,version,metadata)
      values (existing.id, 'scan', 'ingest', 'pending', 1, jsonb_build_object('scan_key', scan.scan_key));
      v_added := v_added + 1;
      v_results := v_results || jsonb_build_object('dedupe_key', item->>'dedupe_key', 'id', existing.id, 'result', 'added');
      continue;
    end if;
    -- Merge aliases, bounded, keeping the existing ones first.
    update public.library_queue_items set
      aliases = (select array_agg(a order by first_ord) from (
                   select a, min(ord) as first_ord from unnest(existing.aliases || v_aliases) with ordinality u(a, ord)
                   where a is not null group by a order by min(ord) limit 60) merged),
      last_seen_at = now(), seen_count = seen_count + 1, last_scan_id = scan.id,
      -- An expired snooze returns to review when the lead is seen again.
      status = case when status = 'snoozed' and snoozed_until <= current_date then 'pending' else status end,
      snoozed_until = case when status = 'snoozed' and snoozed_until <= current_date then null else snoozed_until end
    where id = existing.id;
    -- Changed evidence refreshes undecided leads only. Decisions and reviewer edits are never overwritten.
    if existing.content_hash <> item->>'content_hash' and existing.status in ('pending','snoozed') then
      update public.library_queue_items set candidate = item->'candidate', content_hash = item->>'content_hash',
        score = (item->>'score')::integer, confidence = item->>'confidence',
        title = case when edits ? 'title' then title else item->>'title' end,
        version = version + 1, updated_at = now()
      where id = existing.id;
      insert into public.library_queue_events(item_id,actor,action,from_status,to_status,version,metadata)
      values (existing.id, 'scan', 'evidence_updated', existing.status, existing.status, existing.version + 1,
        jsonb_build_object('scan_key', scan.scan_key, 'source', item->>'source'));
      v_updated := v_updated + 1;
      v_results := v_results || jsonb_build_object('dedupe_key', item->>'dedupe_key', 'id', existing.id, 'result', 'updated');
    else
      v_unchanged := v_unchanged + 1;
      v_results := v_results || jsonb_build_object('dedupe_key', item->>'dedupe_key', 'id', existing.id, 'result', 'unchanged');
    end if;
  end loop;
  update public.library_queue_scans set added = v_added, updated = v_updated, unchanged = v_unchanged where id = scan.id;
  return jsonb_build_object('status','received','scan_id',scan.id,'scan_key',scan.scan_key,'item_count',jsonb_array_length(p_items),
    'added',v_added,'updated',v_updated,'unchanged',v_unchanged,'items',v_results);
end
$$;

-- Filtered, paginated listing for the admin page. "pending" includes snoozes that have expired.
create or replace function public.library_queue_list(p_filter jsonb)
returns jsonb language plpgsql security invoker set search_path = '' stable as $$
declare
  v_status text := coalesce(p_filter->>'status','pending'); v_sort text := coalesce(p_filter->>'sort','score');
  v_offset integer := coalesce((p_filter->>'offset')::integer, 0); v_q text := nullif(btrim(coalesce(p_filter->>'q','')), '');
  v_rows jsonb; v_total integer;
begin
  if v_status not in ('pending','approved','rejected','snoozed','published','all') or v_sort not in ('score','recent')
     or v_offset < 0 or v_offset > 100000 or char_length(coalesce(v_q,'')) > 120 then raise exception 'invalid_input'; end if;
  with filtered as (
    select i.* from public.library_queue_items i
    where (v_status = 'all'
        or (v_status = 'pending' and (i.status = 'pending' or (i.status = 'snoozed' and i.snoozed_until <= current_date)))
        or (v_status = 'snoozed' and i.status = 'snoozed' and i.snoozed_until > current_date)
        or (v_status not in ('pending','snoozed') and i.status = v_status))
      and (p_filter->>'kind' is null or coalesce(i.edits->>'kind', i.kind) = p_filter->>'kind')
      and (p_filter->>'library_target' is null or coalesce(i.edits->>'library_target', i.library_target) = p_filter->>'library_target')
      and (p_filter->>'confidence' is null or i.confidence = p_filter->>'confidence')
      and (p_filter->>'source' is null or i.source = p_filter->>'source')
      and (v_q is null or i.title ilike '%' || replace(replace(replace(v_q,'\','\\'),'%','\%'),'_','\_') || '%'
        or i.candidate->>'summary' ilike '%' || replace(replace(replace(v_q,'\','\\'),'%','\%'),'_','\_') || '%')
  )
  select (select count(*) from filtered),
    coalesce((select jsonb_agg(to_jsonb(p) order by
        case when v_sort = 'score' then p.score end desc nulls last,
        case when v_sort = 'recent' then p.last_seen_at end desc nulls last,
        p.last_seen_at desc, p.id)
      from (select * from filtered f order by
        case when v_sort = 'score' then f.score end desc nulls last,
        case when v_sort = 'recent' then f.last_seen_at end desc nulls last,
        f.last_seen_at desc, f.id limit 50 offset v_offset) p), '[]'::jsonb)
  into v_total, v_rows;
  return jsonb_build_object(
    'items', v_rows, 'total', v_total, 'offset', v_offset, 'has_more', v_offset + 50 < v_total,
    'counts', jsonb_build_object(
      'pending', (select count(*) from public.library_queue_items where status = 'pending' or (status = 'snoozed' and snoozed_until <= current_date)),
      'snoozed', (select count(*) from public.library_queue_items where status = 'snoozed' and snoozed_until > current_date),
      'approved', (select count(*) from public.library_queue_items where status = 'approved'),
      'rejected', (select count(*) from public.library_queue_items where status = 'rejected'),
      'published', (select count(*) from public.library_queue_items where status = 'published'),
      'all', (select count(*) from public.library_queue_items)),
    'scans', coalesce((select jsonb_agg(to_jsonb(s) - 'digest' order by s.received_at desc)
      from (select * from public.library_queue_scans order by received_at desc limit 8) s), '[]'::jsonb));
end
$$;

-- Reviewer decisions with optimistic concurrency (exact version) and an append-only history.
create or replace function public.library_queue_review(p_id uuid, p_actor text, p_input jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  c public.library_queue_items%rowtype; act text := p_input->>'action'; v_until date; v_edits jsonb; v_note text := '';
  v_meta jsonb := '{}'::jsonb; v_to text;
begin
  if char_length(coalesce(p_actor,'')) not between 1 and 128 then raise exception 'invalid_input'; end if;
  select * into c from public.library_queue_items where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  if c.version is distinct from (p_input->>'version')::integer then raise exception 'stale_item'; end if;
  if act = 'approve' then
    if c.status not in ('pending','snoozed') then raise exception 'invalid_transition'; end if;
    if jsonb_typeof(p_input->'publish_artifact') is distinct from 'object' then raise exception 'invalid_input'; end if;
    update public.library_queue_items set status = 'approved', snoozed_until = null, publish_artifact = p_input->'publish_artifact',
      decided_by = p_actor, decided_at = now(), version = version + 1, updated_at = now() where id = p_id;
  elsif act = 'reject' then
    if c.status not in ('pending','snoozed','approved') then raise exception 'invalid_transition'; end if;
    v_note := left(coalesce(p_input->>'reason',''), 600);
    update public.library_queue_items set status = 'rejected', snoozed_until = null, publish_artifact = null,
      decided_by = p_actor, decided_at = now(), version = version + 1, updated_at = now() where id = p_id;
  elsif act = 'snooze' then
    if c.status not in ('pending','snoozed') then raise exception 'invalid_transition'; end if;
    v_until := (p_input->>'until')::date;
    if v_until is null or v_until <= current_date or v_until > current_date + 366 then raise exception 'invalid_input'; end if;
    update public.library_queue_items set status = 'snoozed', snoozed_until = v_until, decided_by = p_actor, decided_at = now(),
      version = version + 1, updated_at = now() where id = p_id;
    v_meta := jsonb_build_object('until', v_until);
  elsif act = 'edit' then
    if c.status not in ('pending','snoozed','approved','rejected') then raise exception 'invalid_transition'; end if;
    v_edits := p_input->'edits';
    if jsonb_typeof(v_edits) is distinct from 'object' or pg_column_size(v_edits) > 8000
       or exists (select 1 from jsonb_object_keys(v_edits) k where k not in ('title','summary','why_fits','kind','library_target')) then
      raise exception 'invalid_input';
    end if;
    -- Editing an approved lead clears the approval: the stored draft no longer matches what was reviewed.
    update public.library_queue_items set edits = v_edits,
      title = coalesce(v_edits->>'title', title),
      status = case when status = 'approved' then 'pending' else status end,
      publish_artifact = case when status = 'approved' then null else publish_artifact end,
      version = version + 1, updated_at = now() where id = p_id;
    v_meta := jsonb_build_object('fields', (select jsonb_agg(k) from jsonb_object_keys(v_edits) k));
  elsif act = 'note' then
    v_note := coalesce(p_input->>'note','');
    if char_length(v_note) > 4000 then raise exception 'invalid_input'; end if;
    update public.library_queue_items set note = v_note, version = version + 1, updated_at = now() where id = p_id;
  elsif act = 'reopen' then
    if c.status not in ('approved','rejected','snoozed') then raise exception 'invalid_transition'; end if;
    update public.library_queue_items set status = 'pending', snoozed_until = null, publish_artifact = null, decided_by = null,
      decided_at = null, version = version + 1, updated_at = now() where id = p_id;
  elsif act = 'mark_published' then
    if c.status <> 'approved' then raise exception 'invalid_transition'; end if;
    if p_input ? 'pr_url' and (p_input->>'pr_url') !~ '^https://github\.com/hackshopdev/hackshop-mcp/(pull|issues)/[0-9]+$' then
      raise exception 'invalid_input';
    end if;
    update public.library_queue_items set status = 'published', version = version + 1, updated_at = now() where id = p_id;
    v_meta := jsonb_strip_nulls(jsonb_build_object('pr_url', p_input->>'pr_url'));
  elsif act = 'handoff' then
    if c.status not in ('pending','snoozed','approved') then raise exception 'invalid_transition'; end if;
    if coalesce(c.edits->>'library_target', c.library_target) <> 're-examples' then raise exception 'invalid_transition'; end if;
    update public.library_queue_items set version = version + 1, updated_at = now() where id = p_id;
    v_meta := jsonb_strip_nulls(jsonb_build_object('discovery_id', p_input->>'discovery_id', 'discovery_url', p_input->>'discovery_url'));
  else
    raise exception 'invalid_input';
  end if;
  select status into v_to from public.library_queue_items where id = p_id;
  insert into public.library_queue_events(item_id,actor,action,from_status,to_status,version,note,metadata)
  values (p_id, p_actor, act, c.status, v_to, c.version + 1, v_note, v_meta);
  return public.library_queue_item(p_id);
end
$$;

-- Approved leads with their stored drafts, for the owner's export.
create or replace function public.library_queue_export()
returns jsonb language sql security invoker set search_path = '' stable as $$
  select jsonb_build_object('items', coalesce((select jsonb_agg(to_jsonb(i) order by i.decided_at)
    from public.library_queue_items i where i.status = 'approved'), '[]'::jsonb))
$$;

revoke all on function public.library_queue_item(uuid) from public, anon, authenticated;
revoke all on function public.library_queue_ingest(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.library_queue_list(jsonb) from public, anon, authenticated;
revoke all on function public.library_queue_review(uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.library_queue_export() from public, anon, authenticated;
grant execute on function public.library_queue_item(uuid) to service_role;
grant execute on function public.library_queue_ingest(jsonb, jsonb) to service_role;
grant execute on function public.library_queue_list(jsonb) to service_role;
grant execute on function public.library_queue_review(uuid, text, jsonb) to service_role;
grant execute on function public.library_queue_export() to service_role;
