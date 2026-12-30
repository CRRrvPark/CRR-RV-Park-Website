# Guest Portal sign-in

Passwordless accounts for `/guest`. Guests enter an email and receive a 6-digit code, with a magic link in the same message as a fallback. There are no guest passwords.

Guest email sign-in is behind `PUBLIC_GUEST_SIGNIN_ENABLED`. The default is off: `/guest` hides My stays, and `POST /api/guest/auth/request-code` returns 404. Staff password sign-in is unchanged. Set the flag to `true` on Netlify only after the Auth dashboard, OTP templates, redirect URLs, and SMTP are configured.

Accounts are created on first successful sign-in. The Firefly import does not create Auth users. After sign-in, **My stays** shows every current or upcoming `guest_reservations` row whose `email_normalized` matches the verified email. If none match, the portal shows a friendly message plus Find my reservation and the Firefly booking link.

The code-request API returns the same message for every valid email, so it never reveals whether that email has a reservation.

## Why stays go through a server route

`guest_reservations` keeps deny-all RLS for `anon` and `authenticated`. `GET /api/guest/stays` verifies the Supabase JWT, then reads with the service role and an email filter.

That is safer here than opening RLS to `auth.jwt()->>'email'`:

- The table holds last name, phone, and the raw Firefly id. A JWT-keyed policy would require granting `authenticated` SELECT and trusting every future policy edit.
- Matching needs lowercase `email_normalized`, current/upcoming dates, and a public field list. The server already does that for lookup.
- Guest Auth users share the same Supabase project as staff. Keeping reservation reads on the service role avoids mixing guest JWTs with table grants.

## Guest vs staff

Staff roles still come only from an active `app_users` row. Guest sign-in never inserts `app_users`. Admin APIs keep using `verifyRequestUser`, which ignores JWT `user_metadata` / `app_metadata` roles.

Guest sessions use a separate browser storage key (`crr-guest-auth`) so they do not overwrite a staff session on the same device. Staff mode on `/guest` does not start from a leftover admin login alone: the visitor must use **Staff sign in** on that tab. Sign out clears the guest session, the staff session, and the staff-mode flag.

## Staff mode in `/guest`

The owner can walk a guest through the same portal UI. A small **Staff sign in** link at the bottom of `/guest` opens a sheet that uses the existing staff email and password (`signInWithPassword`). Staff mode reuses the admin browser session, because those accounts already sign in that way and a guest OTP session must not overwrite it. A guest-code session also counts as staff when that user has an active `app_users` row with role owner or editor.

Staff lookup uses the same stay cards and detail view as guests, plus full name, phone, email, lookup code, and status. Search goes to `POST /api/admin/reservations`. Guests and unauthenticated callers get 401. Search terms are not logged. `/admin/reservations` still works; staff mode in `/guest` is the primary path. The old admin dashboard is unchanged.

Migration `supabase/migrations/20261231_guest_auth_rls.sql` changes staff-only read policies from “any signed-in user” to “has an active `app_users` role”. Apply it with `npm run db:migrate` or the SQL editor. Then apply `supabase/migrations/20270101_guest_portal_security.sql`, which locks page-builder drafts/versions and re-asserts deny-all grants on reservation and policy tables. Do not apply these from the public site.

## Rate limits

Code requests: 8 per IP and 4 per email per 10 minutes. Emails and codes are not written to logs. Rate-limit keys are SHA-256 hashes.

## Supabase dashboard settings the owner must change

Do these in the Supabase dashboard. This repo does not manage Auth settings as code.

1. **Authentication → Providers → Email**
   - Enable Email provider.
   - Enable **Confirm email**.
   - Enable **Email OTP** / magic link sign-in.
   - Set **OTP length** to **6**.
   - Leave password sign-in enabled so `/admin/login` still works.
2. **Authentication → Providers → Email → Allow new users to sign up**
   - Turn **on**. Guest accounts are created on first code request (`shouldCreateUser: true`). Staff invites still go through the admin Users screen.
3. **Authentication → URL configuration**
   - Site URL: `https://www.crookedriverranchrv.com`
   - Redirect URLs, add all of:
     - `https://www.crookedriverranchrv.com/guest`
     - `https://crookedriverranchrv.com/guest`
     - `https://www.crookedriverranchrv.com/guest/**`
     - `http://localhost:4321/guest`
     - `https://*--rvparksite.netlify.app/guest`
     - `https://deploy-preview-<PR-NUMBER>--rvparksite.netlify.app/guest` for each preview under test, if the wildcard is not accepted
     - Do **not** add `https://*.netlify.app/guest`. That wildcard would let any Netlify site receive a magic-link callback.
     - Also keep the existing admin URLs, including `https://www.crookedriverranchrv.com/admin/login`.
4. **Authentication → Email templates → Magic Link**
   - Include both the 6-digit code and the fallback link, for example:

```html
<h2>Your Guest Portal sign-in code</h2>
<p>Your code is: <strong>{{ .Token }}</strong></p>
<p>Or sign in with this link:</p>
<p><a href="{{ .ConfirmationURL }}">Open My stays</a></p>
<p>If you did not ask for this, you can ignore this email.</p>
```

   Keep `{{ .Token }}` so the 6-digit code is in the message. `{{ .ConfirmationURL }}` is the magic-link fallback.
5. **Authentication → Email templates → Confirm signup**
   - Use the same code + link pattern. First-time guest sign-in can send the signup template instead of Magic Link.
6. **Project Settings → Authentication → SMTP**
   - Enable custom SMTP if it is not already on.
   - Sender name: `Crooked River Ranch RV Park`
   - Sender email: `rvpark@crookedriverranch.com` (must match the verified mailbox / domain)
   - Use the park mailbox SMTP host, port, username, and password already used for park mail. Do not leave Auth mail on the default Supabase sender for guest traffic.

OTP expiry can stay at the project default (usually 3600 seconds). Session lifetime can stay at Supabase defaults.

## Apply

```bash
npm run db:migrate
```

Then, after setting `PUBLIC_GUEST_SIGNIN_ENABLED=true`, confirm `/guest` can request a code, sign in, and show My stays. Until that flag is on, unsigned Find my reservation remains the guest path.

Dashboard checks that belong with this migration (do not skip):

1. Authentication → Providers → Email: keep signup on only if guest OTP accounts are required; staff invites still go through Admin → Users.
2. Confirm `20261231_guest_auth_rls.sql` and `20270101_guest_portal_security.sql` are applied on the shared project used by previews and production.
3. After applying, the public anon key must get an empty result or permission error for `page_drafts`, `page_versions`, `guest_reservations`, `app_users`, and `guest_policy_signatures`.
