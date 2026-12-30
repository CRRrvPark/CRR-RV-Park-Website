# Guest Portal reservation lookup

Signed-in guests can also open **My stays** on `/guest`. That flow is documented in `GUEST-AUTH.md`.

Privacy-first stay lookup on `/guest`. Guests must sign in first. Then they enter last name and either email or phone. Arrival date is optional and only narrows the result. The site returns that guest’s current and upcoming stays (departure on or after today in America/Los_Angeles): a hashed reference, first name, site, arrival, departure, and status. Email, phone, last name, the raw Firefly code, and other guests are never returned. A signed-in guest cannot retrieve a stay whose stored email belongs to someone else.

Firefly has no public API. Office staff export a Reservations CSV and import it.

## Expected Firefly CSV columns

Export **Reports → Reservations** (include cancelled rows if you want those stays removed on import). Column order does not matter. Header spelling is matched loosely.

| Canonical field | Accepted headers (examples) | Stored as |
|---|---|---|
| Reservation id | `Confirmation Number`, `Confirmation #`, `Reservation Number`, `Reservation ID`, `Conf #` | `reservation_id` |
| First name | `First Name`, `Guest First Name` | `first_name` + lowercase `first_name_normalized` |
| Last name | `Last Name`, `Guest Last Name`, `Surname` | `last_name` + lowercase `last_name_normalized` |
| Combined name | `Guest`, `Guest Name`, `Name` | Split into first + last when those columns are absent |
| Email | `Email`, `Email Address`, `Guest Email`, `E-mail Address` | lowercase `email_normalized` only |
| Phone | `Phone`, `Phone Number`, `Mobile`, `Mobile Phone`, `Cell` | digits-only `phone_normalized` (leading US `1` dropped) |
| Site | `Unit`, `Unit Name`, `Site`, `Site Number`, `Site Name` | `site_name` |
| Arrival | `Arrival`, `Arrival Date`, `Check In`, `Check-In Date` | `arrival_date` |
| Departure | `Departure`, `Departure Date`, `Check Out`, `Check-Out` | `departure_date` |
| Status | `Status`, `Reservation Status` | `status` |

Required to import a row: reservation id, first name, last name, arrival, departure, and at least one of email or phone.

Cancelled / void / no-show / incomplete rows are deleted, not stored. Rows whose departure is more than 30 days ago are treated as stale and removed.

A fake fixture lives at `src/lib/fixtures/firefly-reservations-fake.csv`. Do not commit real Firefly exports.

## Import

Admin session (`editor` or `owner`) or `Authorization: Bearer $GUEST_RESERVATIONS_IMPORT_TOKEN`:

```bash
curl -X POST "$SITE_URL/api/guest/reservations-import" \
  -H "Authorization: Bearer $GUEST_RESERVATIONS_IMPORT_TOKEN" \
  -H "Content-Type: text/csv" \
  --data-binary @reservations.csv
```

Add `?full=1` only when the CSV is a complete current-and-upcoming export. Full mode deletes reservation ids that are not in the file.

Manual CLI (needs Supabase service role in `.env`):

```bash
npm run import:firefly-reservations -- path/to/export.csv
npm run import:firefly-reservations -- path/to/export.csv --full
```

Optional JSON body: `{ "csv": "...", "guestsCsv": "...", "full": false, "mapping": { "reservationId": "Conf #" } }`.

Staff can also import from `/admin/reservations`. That page is limited to owner and editor sessions.

### Reservation Guests email join

Firefly's **Reservation Guests** CSV uses columns `First`, `Last`, `Organization`, `Address`, `Apt`, `City`, `State`, `Zip`, `Phone`, `Email`, `Subscribed`. Address fields (`Organization`, `Address`, `Apt`, `City`, `State`, `Zip`) and `Subscribed` are ignored and never stored.

Join rule:
1. Match a reservation to guest rows on normalized first + last name.
2. When the reservation and a guest row both have a phone, keep only guests whose phone digits match.
3. Fill a missing reservation email only when that leaves exactly one email: the name match is unique, or the phone confirms a single guest.
4. If two guests share the same name and the phone does not confirm one row, leave the email blank.

A fake guests fixture lives at `src/lib/fixtures/firefly-reservation-guests-fake.csv`.

## Database

Apply `supabase/migrations/20261230_guest_reservations.sql` (`npm run db:migrate` or the SQL editor). The table has RLS enabled and no policies. Only the service role can read or write it.

Retention: SQL function `purge_guest_reservations()` plus the scheduled Netlify function `guest-reservations-purge` (`41 8 * * *` UTC). Manual fallback: `POST /api/guest/reservations-purge` with an editor/owner session or `x-cron-secret: $SCHEDULED_FN_SECRET`. GET is rejected.

Staging seed (fake rows only):

```bash
npm run seed:guest-reservations-fake
```

or run `scripts/sql/seed-guest-reservations-fake.sql`. Never load real guest data into git or fixtures.

## Lookup API

`POST /api/guest/reservation-lookup`

Requires `Authorization: Bearer <guest access token>` from a verified Guest Portal session.

```json
{ "lastName": "Lookup", "email": "pat.lookup@example.test" }
```

Phone may replace email. `arrivalDate` is optional. Unauthenticated requests get 401. A successful response is `{ "ok": true, "reservations": [ ... ] }` with up to 10 stays, sorted by arrival. If nothing matches, the API returns `{ "error": "not found" }`. Rate limit: 8 requests per IP per 10 minutes. Payload max 2 KB. Lookup inputs are not written to logs. Client IP comes only from `x-nf-client-connection-ip`.

## Staff search

`POST /api/admin/reservations` requires an admin session (editor or owner). Unauthenticated requests get 401. Body: `{ "q": "Lookup", "from": "2027-01-01", "to": "2027-01-31", "page": 1 }`. Search matches last name, first name, email, phone digits, site, or Firefly lookup code. Results are paginated at 50 rows and include first name, last name, email, phone, site, arrival, departure, status, and lookup code. Search terms are not written to logs.
