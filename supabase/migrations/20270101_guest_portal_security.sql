-- ============================================================================
-- 20270101_guest_portal_security.sql — close guest-portal RLS holes
-- ============================================================================
-- Additive / policy-only. Does not drop tables or rewrite reservation rows.
-- Apply in the Supabase SQL editor (or `npm run db:migrate`) AFTER
-- 20261231_guest_auth_rls.sql. Do not apply from the public site.
--
-- Why:
--   * page_drafts / page_versions / page_templates currently use `using (true)`
--     so the public anon key can read unpublished builder JSON.
--   * Guest Auth sign-in creates JWTs that are not staff. Any policy that
--     still treats `auth.uid() is not null` or `to authenticated` as staff
--     would leak admin tables to a guest account.
--   * guest_reservations, park_policies, and guest_policy_signatures stay
--     deny-all for anon and authenticated.
-- ============================================================================

-- Re-assert staff-only reads introduced for guest sign-in. Safe to re-run.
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

-- Page builder drafts and versions were world-readable and world-writable.
drop policy if exists page_drafts_select on page_drafts;
drop policy if exists page_drafts_insert on page_drafts;
drop policy if exists page_drafts_update on page_drafts;
drop policy if exists page_drafts_delete on page_drafts;
create policy page_drafts_staff_select on page_drafts
  for select using (current_user_role() is not null);
create policy page_drafts_editor_write on page_drafts
  for all
  using (is_role_at_least('editor'))
  with check (is_role_at_least('editor'));

drop policy if exists page_versions_select on page_versions;
drop policy if exists page_versions_insert on page_versions;
drop policy if exists page_versions_delete on page_versions;
create policy page_versions_staff_select on page_versions
  for select using (current_user_role() is not null);
create policy page_versions_editor_insert on page_versions
  for insert with check (is_role_at_least('editor'));
create policy page_versions_owner_delete on page_versions
  for delete using (current_user_role() = 'owner');

drop policy if exists page_templates_select on page_templates;
drop policy if exists page_templates_insert on page_templates;
drop policy if exists page_templates_delete on page_templates;
create policy page_templates_staff_select on page_templates
  for select using (current_user_role() is not null);
create policy page_templates_editor_insert on page_templates
  for insert with check (is_role_at_least('editor'));
create policy page_templates_owner_delete on page_templates
  for delete using (current_user_role() = 'owner');

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'guest_reservations'
  ) then
    execute 'alter table guest_reservations enable row level security';
    execute 'revoke all on table guest_reservations from anon, authenticated, public';
  end if;
end;
$$;

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'park_policies'
  ) then
    execute 'alter table park_policies enable row level security';
    execute 'revoke all on table park_policies from anon, authenticated, public';
  end if;
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'guest_policy_signatures'
  ) then
    execute 'alter table guest_policy_signatures enable row level security';
    execute 'revoke all on table guest_policy_signatures from anon, authenticated, public';
  end if;
end;
$$;

do $$
begin
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'purge_guest_reservations'
  ) then
    execute 'revoke all on function purge_guest_reservations() from public, anon, authenticated';
    execute 'grant execute on function purge_guest_reservations() to service_role';
  end if;
  if exists (
    select 1 from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'exec_sql'
  ) then
    execute 'revoke all on function exec_sql(text) from public, anon, authenticated';
    execute 'grant execute on function exec_sql(text) to service_role';
  end if;
end;
$$;
