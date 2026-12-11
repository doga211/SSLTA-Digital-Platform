-- SSLTA public newsletter subscriptions.
-- Public visitors must use trusted server-side subscription APIs.
-- Existing federation notifications remain separate.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  email text not null,
  preferences text[] not null default array['general']::text[],
  status text not null default 'pending'
    check (status in ('pending', 'active', 'unsubscribed')),
  consent_at timestamptz not null,
  consent_source text not null default 'website',
  verification_token_hash text unique,
  verification_expires_at timestamptz,
  verified_at timestamptz,
  unsubscribed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint newsletter_subscribers_email_format
    check (
      email = lower(btrim(email))
      and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    ),
  constraint newsletter_subscribers_preferences_valid
    check (
      cardinality(preferences) between 1 and 7
      and preferences <@ array[
        'general',
        'tournaments',
        'players_rankings',
        'development',
        'coaching',
        'officiating',
        'events'
      ]::text[]
    )
);

create unique index if not exists newsletter_subscribers_email_lower_uidx
  on public.newsletter_subscribers (lower(email));

create index if not exists newsletter_subscribers_status_created_idx
  on public.newsletter_subscribers (status, created_at desc);

create index if not exists newsletter_subscribers_preferences_gin_idx
  on public.newsletter_subscribers using gin (preferences);

alter table public.newsletter_subscribers enable row level security;

revoke all on table public.newsletter_subscribers from anon, authenticated;
grant select, insert, update, delete
  on table public.newsletter_subscribers to service_role;

comment on table public.newsletter_subscribers is
  'Public website newsletter subscriptions; accessed only by trusted server-side service-role APIs.';

comment on column public.newsletter_subscribers.preferences is
  'Allowed categories: general, tournaments, players_rankings, development, coaching, officiating, events.';
