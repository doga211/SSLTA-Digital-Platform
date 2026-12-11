-- SSLTA newsletter security enhancements.
-- Additive migration: preserves all existing subscriber records.

-- Store only hashes of unsubscribe tokens.
alter table public.newsletter_subscribers
  add column if not exists unsubscribe_token_hash text;

create unique index if not exists
  newsletter_subscribers_unsubscribe_token_hash_uidx
  on public.newsletter_subscribers (unsubscribe_token_hash)
  where unsubscribe_token_hash is not null;

-- Private rate-limit records. Raw IP addresses are never stored.
create table if not exists public.newsletter_subscription_requests (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default pg_catalog.now(),
  constraint newsletter_subscription_requests_ip_hash_format
    check (ip_hash ~ '^[a-f0-9]{64}$')
);

create index if not exists
  newsletter_subscription_requests_ip_created_idx
  on public.newsletter_subscription_requests (ip_hash, created_at desc);

create index if not exists
  newsletter_subscription_requests_created_idx
  on public.newsletter_subscription_requests (created_at);

alter table public.newsletter_subscription_requests
  enable row level security;

revoke all on table public.newsletter_subscription_requests
  from public, anon, authenticated;

grant select, insert, delete
  on table public.newsletter_subscription_requests
  to service_role;

-- Atomic rate-limit check.
-- Defaults: 5 attempts per 10 minutes per hashed client IP.
create or replace function public.consume_newsletter_rate_limit(
  p_ip_hash text,
  p_window_seconds integer default 600,
  p_max_requests integer default 5
)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog
as $function$
declare
  v_window_seconds integer;
  v_max_requests integer;
  v_request_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[a-f0-9]{64}$' then
    return false;
  end if;

  v_window_seconds :=
    greatest(60, least(coalesce(p_window_seconds, 600), 3600));

  v_max_requests :=
    greatest(1, least(coalesce(p_max_requests, 5), 20));

  -- Serialize requests for this identifier to prevent concurrent bypasses.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_ip_hash, 0)
  );

  -- Clean expired records only for this identifier during requests.
  -- A scheduled maintenance task can periodically prune all expired rows.
  delete from public.newsletter_subscription_requests
  where ip_hash = p_ip_hash
    and created_at < pg_catalog.now() - interval '1 day';

  select count(*)::integer
    into v_request_count
  from public.newsletter_subscription_requests
  where ip_hash = p_ip_hash
    and created_at >=
      pg_catalog.now() - pg_catalog.make_interval(secs => v_window_seconds);

  if v_request_count >= v_max_requests then
    return false;
  end if;

  insert into public.newsletter_subscription_requests (ip_hash)
  values (p_ip_hash);

  return true;
end;
$function$;

revoke all
  on function public.consume_newsletter_rate_limit(text, integer, integer)
  from public, anon, authenticated;

grant execute
  on function public.consume_newsletter_rate_limit(text, integer, integer)
  to service_role;

comment on column public.newsletter_subscribers.unsubscribe_token_hash is
  'SHA-256 hash of a random unsubscribe token; plaintext tokens are never stored.';

comment on table public.newsletter_subscription_requests is
  'Private rate-limit records using server-generated HMAC hashes, not raw IP addresses.';

comment on function public.consume_newsletter_rate_limit(text, integer, integer) is
  'Atomically limits newsletter subscription requests by hashed client identifier.';
