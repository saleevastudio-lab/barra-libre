create table public.telegram_report_requests (
  fingerprint text primary key,
  requested_at timestamptz not null default now()
);

alter table public.telegram_report_requests enable row level security;
revoke all on public.telegram_report_requests from public, anon, authenticated;
grant select, insert, delete on public.telegram_report_requests to service_role;

create function public.reserve_telegram_report(fingerprint text)
returns text
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(761520950);
  delete from public.telegram_report_requests where requested_at < now() - interval '1 minute';
  if exists (select 1 from public.telegram_report_requests as r where r.fingerprint = $1) then
    return 'duplicate';
  end if;
  if (select count(*) from public.telegram_report_requests) >= 10 then
    return 'limited';
  end if;
  insert into public.telegram_report_requests (fingerprint) values ($1);
  return 'accepted';
end;
$$;

revoke all on function public.reserve_telegram_report(text) from public, anon, authenticated;
grant execute on function public.reserve_telegram_report(text) to service_role;
