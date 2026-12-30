-- ============================================================================
-- 20261230_guest_reservations.sql — privacy-first Guest Portal lookup table
-- ============================================================================
-- Additive only. Does not alter or drop existing tables.
--
-- Stores the minimum Firefly export fields needed to match a guest and show
-- stay details. Email and phone are stored only in normalized form (lowercase
-- email, digits-only phone). Raw contact values are never kept.
--
-- RLS is enabled with no policies (deny-all). The Netlify functions read and
-- write with the service-role key, which bypasses RLS. The public anon key
-- cannot select, insert, update, or delete these rows.
--
-- Retention: purge_guest_reservations() deletes rows 30 days after departure.
-- A scheduled Netlify function calls that RPC daily. Apply this file with
-- `npm run db:migrate` or paste it into the Supabase SQL editor.
-- ============================================================================

create table if not exists guest_reservations (
  reservation_id         text primary key,
  first_name             text not null,
  last_name              text not null,
  first_name_normalized  text not null,
  last_name_normalized   text not null,
  email_normalized       text,
  phone_normalized       text,
  site_name              text,
  arrival_date           date not null,
  departure_date         date not null,
  status                 text not null,
  imported_at            timestamptz not null default now(),
  constraint guest_reservations_dates_ok check (departure_date >= arrival_date),
  constraint guest_reservations_contact_ok check (
    email_normalized is not null or phone_normalized is not null
  )
);

create index if not exists idx_guest_reservations_lookup
  on guest_reservations (last_name_normalized, arrival_date);

create index if not exists idx_guest_reservations_email
  on guest_reservations (email_normalized)
  where email_normalized is not null;

create index if not exists idx_guest_reservations_phone
  on guest_reservations (phone_normalized)
  where phone_normalized is not null;

create index if not exists idx_guest_reservations_departure
  on guest_reservations (departure_date);

alter table guest_reservations enable row level security;

revoke all on table guest_reservations from anon, authenticated, public;

create or replace function purge_guest_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from guest_reservations
  where departure_date < (current_date - 30);
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function purge_guest_reservations() from public, anon, authenticated;
grant execute on function purge_guest_reservations() to service_role;

comment on table guest_reservations is
  'Guest Portal lookup rows imported from Firefly CSV exports. Deny-all RLS; service role only.';
comment on function purge_guest_reservations() is
  'Deletes guest_reservations rows whose departure_date is more than 30 days ago.';
