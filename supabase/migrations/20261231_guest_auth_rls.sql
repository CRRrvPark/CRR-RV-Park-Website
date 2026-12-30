-- ============================================================================
-- 20261231_guest_auth_rls.sql — keep guest Auth users out of staff data
-- ============================================================================
-- Additive only. Does not alter or drop tables.
--
-- Guest Portal sign-in creates Supabase Auth users that are NOT staff.
-- Admin roles still live only in app_users. Policies that previously treated
-- any signed-in JWT as staff (`auth.uid() is not null` or `to authenticated`)
-- now require an active app_users row via current_user_role().
--
-- guest_reservations stays deny-all for anon and authenticated. Stay data is
-- served by a Netlify route that verifies the guest JWT, then reads with the
-- service role and an email filter.
-- ============================================================================

drop policy if exists app_users_select_all on app_users;
create policy app_users_select_all on app_users
  for select
  using (current_user_role() is not null);

drop policy if exists pages_auth_read on pages;
create policy pages_auth_read on pages
  for select using (current_user_role() is not null);

drop policy if exists sections_auth_read on sections;
create policy sections_auth_read on sections
  for select using (current_user_role() is not null);

drop policy if exists publishes_auth_read on publishes;
create policy publishes_auth_read on publishes
  for select using (current_user_role() is not null);

drop policy if exists snapshots_auth_read on snapshots;
create policy snapshots_auth_read on snapshots
  for select using (current_user_role() is not null);

drop policy if exists audit_log_auth_read on audit_log;
create policy audit_log_auth_read on audit_log
  for select using (current_user_role() is not null);

drop policy if exists sync_runs_auth_read on sync_runs;
create policy sync_runs_auth_read on sync_runs
  for select using (current_user_role() is not null);

drop policy if exists runbook_auth_read on runbook_content;
create policy runbook_auth_read on runbook_content
  for select using (current_user_role() is not null);

drop policy if exists trails_auth_read on trails;
create policy trails_auth_read on trails
  for select using (current_user_role() is not null);

drop policy if exists things_auth_read on things_to_do;
create policy things_auth_read on things_to_do
  for select using (current_user_role() is not null);

drop policy if exists places_auth_read on local_places;
create policy places_auth_read on local_places
  for select using (current_user_role() is not null);

drop policy if exists park_sites_auth_read on park_sites;
create policy park_sites_auth_read on park_sites
  for select using (current_user_role() is not null);

drop policy if exists park_maps_auth_read on park_maps;
create policy park_maps_auth_read on park_maps
  for select using (current_user_role() is not null);

drop policy if exists drafts_contributor_read_own on content_block_drafts;
create policy drafts_contributor_read_own on content_block_drafts
  for select
  using (
    current_user_role() is not null
    and (drafted_by = auth.uid() or is_role_at_least('editor'))
  );

alter table guest_reservations enable row level security;
revoke all on table guest_reservations from anon, authenticated, public;

comment on table guest_reservations is
  'Guest Portal lookup rows imported from Firefly CSV exports. Deny-all RLS; service role only. Guest Auth users never read this table directly.';
