-- Explicit account preferences. The private inventory and guest choices stay in the browser.
create table public.device_interest (
  device_id text not null check (length(device_id) between 1 and 150),
  account_id text not null check (length(account_id) between 1 and 255),
  choice text not null check (choice in ('own', 'want')),
  primary key (device_id, account_id)
);
create index device_interest_by_account on public.device_interest(account_id);
alter table public.device_interest enable row level security;
revoke all on public.device_interest from public, anon, authenticated;
grant select, insert, update, delete on public.device_interest to service_role;

-- The route supplies a directory ID and derives the account from Clerk. A PUT sets
-- the intended final value, so a repeated request cannot undo a successful change.
create function public.device_interest_totals(p_device text, p_account text, p_action text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  if p_action is null or p_action not in ('read', 'own', 'want', 'clear')
     or (p_action <> 'read' and nullif(p_account, '') is null) then
    raise exception 'invalid_interest';
  end if;
  if p_action = 'clear' then
    delete from public.device_interest where device_id = p_device and account_id = p_account;
  elsif p_action <> 'read' then
    insert into public.device_interest (device_id, account_id, choice)
      values (p_device, p_account, p_action)
      on conflict (device_id, account_id) do update set choice = excluded.choice
      where device_interest.choice is distinct from excluded.choice;
  end if;
  return (
    select jsonb_build_object(
      'own', count(*) filter (where choice = 'own'),
      'want', count(*) filter (where choice = 'want'),
      'mine', max(choice) filter (where account_id = p_account)
    )
    from public.device_interest where device_id = p_device
  );
end;
$$;
revoke all on function public.device_interest_totals(text, text, text) from public, anon, authenticated;
grant execute on function public.device_interest_totals(text, text, text) to service_role;
