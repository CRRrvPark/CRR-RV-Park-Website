-- ============================================================================
-- 20261230_park_policy_signatures.sql — Guest policy acknowledgements
-- ============================================================================
-- Additive only. Creates two new tables; does not alter or drop existing ones.
--
-- park_policies              CMS-editable rules guests sign in /guest
-- guest_policy_signatures    signed acknowledgements (PNG + agreed versions)
--
-- RLS is enabled with no anon/authenticated policies. Public reads and
-- signature inserts go through Netlify functions using the service-role key.
-- ============================================================================

create table if not exists park_policies (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  title         text not null,
  body          text not null,
  version       integer not null default 1,
  active        boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists guest_policy_signatures (
  id                 uuid primary key default gen_random_uuid(),
  reference_id       text not null unique,
  guest_name         text not null,
  site_number        text not null,
  arrival_date       date not null,
  guest_email        text,
  policies_agreed    jsonb not null,
  signature_png      bytea not null,
  signed_at          timestamptz not null default now(),
  emailed_office     boolean not null default false,
  emailed_guest      boolean not null default false
);

create index if not exists idx_park_policies_active_sort
  on park_policies (active, sort_order, title);
create index if not exists idx_guest_policy_signatures_signed
  on guest_policy_signatures (signed_at desc);
create index if not exists idx_guest_policy_signatures_site
  on guest_policy_signatures (site_number, signed_at desc);

alter table park_policies enable row level security;
alter table guest_policy_signatures enable row level security;

-- Intentionally no GRANT/policies for anon or authenticated.

insert into park_policies (slug, title, body, version, active, sort_order)
values
  (
    'quiet-hours',
    'Quiet hours (PLACEHOLDER)',
    'PLACEHOLDER — the park office will replace this text.

Quiet hours are 10:00 PM to 7:00 AM. Please keep voices, music, and generators down so neighbors can rest. This wording is a stand-in until the owner publishes the official quiet-hours rule.',
    1, true, 10
  ),
  (
    'pets',
    'Pets (PLACEHOLDER)',
    'PLACEHOLDER — the park office will replace this text.

Pets must be leashed and cleaned up after. Do not leave pets unattended outside the RV. This wording is a stand-in until the owner publishes the official pet rule.',
    1, true, 20
  ),
  (
    'speed-limit',
    'Speed limit (PLACEHOLDER)',
    'PLACEHOLDER — the park office will replace this text.

Drive slowly inside the park. Watch for children, pets, and pedestrians. This wording is a stand-in until the owner publishes the official speed-limit rule.',
    1, true, 30
  ),
  (
    'check-in-out',
    'Check-in and check-out (PLACEHOLDER)',
    'PLACEHOLDER — the park office will replace this text.

Check-in is 2:00 PM. Check-out is 12:00 noon. Please leave the site ready for the next guest. This wording is a stand-in until the owner publishes the official arrival and departure rule.',
    1, true, 40
  )
on conflict (slug) do nothing;
