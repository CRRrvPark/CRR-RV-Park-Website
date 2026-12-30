-- Fake Guest Portal lookup rows for staging / deploy-preview checks only.
-- Do NOT run this against production with real guest data.
-- Reservation ids all start with FAKE-. Emails use example.test. Phones use 555.
--
-- Apply after supabase/migrations/20261230_guest_reservations.sql.

insert into guest_reservations (
  reservation_id,
  first_name,
  last_name,
  first_name_normalized,
  last_name_normalized,
  email_normalized,
  phone_normalized,
  site_name,
  arrival_date,
  departure_date,
  status,
  imported_at
) values
  (
    'FAKE-1001', 'Pat', 'Lookup', 'pat', 'lookup',
    'pat.lookup@example.test', '5415550101', 'T1',
    '2027-01-15', '2027-01-18', 'Confirmed', now()
  ),
  (
    'FAKE-1002', 'Riley', 'Sample', 'riley', 'sample',
    'riley.sample@example.test', '5415550102', 'A12',
    '2027-01-20', '2027-01-22', 'Reserved', now()
  ),
  (
    'FAKE-1003', 'Casey', 'Twin', 'casey', 'twin',
    'casey.twin@example.test', '5415550103', 'B3',
    '2027-02-01', '2027-02-03', 'Confirmed', now()
  ),
  (
    'FAKE-1004', 'Jordan', 'Twin', 'jordan', 'twin',
    'jordan.twin@example.test', '5415550104', 'B4',
    '2027-02-01', '2027-02-03', 'Confirmed', now()
  ),
  (
    'FAKE-1007', 'Quinn', 'Phoneonly', 'quinn', 'phoneonly',
    null, '5415550107', 'MAGIC',
    '2027-03-15', '2027-03-18', 'Confirmed', now()
  ),
  (
    'FAKE-1100', 'Jamie', 'Repeat', 'jamie', 'repeat',
    'jamie.repeat@example.test', '5415550111', 'C4',
    '2026-12-18', '2026-12-20', 'Checked Out', now()
  ),
  (
    'FAKE-1101', 'Jamie', 'Repeat', 'jamie', 'repeat',
    'jamie.repeat@example.test', '5415550111', 'T2',
    '2027-04-10', '2027-04-12', 'Confirmed', now()
  ),
  (
    'FAKE-1102', 'Jamie', 'Repeat', 'jamie', 'repeat',
    'jamie.repeat@example.test', '5415550111', 'A9',
    '2027-05-01', '2027-05-04', 'Reserved', now()
  ),
  (
    'FAKE-1103', 'Jamie', 'Repeat', 'jamie', 'repeat',
    'jamie.repeat@example.test', '5415550111', 'B7',
    '2027-06-15', '2027-06-18', 'Confirmed', now()
  )
on conflict (reservation_id) do update set
  first_name = excluded.first_name,
  last_name = excluded.last_name,
  first_name_normalized = excluded.first_name_normalized,
  last_name_normalized = excluded.last_name_normalized,
  email_normalized = excluded.email_normalized,
  phone_normalized = excluded.phone_normalized,
  site_name = excluded.site_name,
  arrival_date = excluded.arrival_date,
  departure_date = excluded.departure_date,
  status = excluded.status,
  imported_at = now();
