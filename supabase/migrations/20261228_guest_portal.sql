-- ============================================================================
-- 20261228_guest_portal.sql — Guest Portal request + feedback tables
-- ============================================================================
-- Idempotent. Apply in the Supabase SQL editor (or `npm run db:migrate`)
-- whenever the park is ready. The Guest Portal APIs email the office even
-- if these tables do not exist yet.
--
-- RLS is enabled with no anon/authenticated policies. The Netlify functions
-- write with the service-role key, which bypasses RLS. Guest PII never
-- goes through the public anon key.
-- ============================================================================

create table if not exists guest_requests (
  id            uuid primary key default gen_random_uuid(),
  reference_id  text not null unique,
  category      text not null,
  urgency       text not null,
  site_number   text,
  guest_name    text,
  contact       text,
  description   text not null,
  has_photo     boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists guest_feedback (
  id            uuid primary key default gen_random_uuid(),
  reference_id  text not null unique,
  topic         text not null,
  site_number   text,
  guest_name    text,
  contact       text,
  message       text not null,
  created_at    timestamptz not null default now()
);

create index if not exists idx_guest_requests_created on guest_requests (created_at desc);
create index if not exists idx_guest_requests_urgency on guest_requests (urgency, created_at desc);
create index if not exists idx_guest_feedback_created on guest_feedback (created_at desc);

alter table guest_requests enable row level security;
alter table guest_feedback enable row level security;

-- Intentionally no GRANT/policies for anon or authenticated. Service role
-- bypasses RLS for insert (API) and select (future staff tools).
