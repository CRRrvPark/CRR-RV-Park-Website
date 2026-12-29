# FILE_LOG.md — RV Park Website Activity Log

Activity log for the `RV Park Website` workspace. Records every file and folder
**added, archived, or moved/renamed** within this folder tree only. These entries
are also mirrored in the master log at `C:\Claude Workspace\FILE_LOG.md`.

Files are never deleted; phased-out files are archived, and the archive action is logged.

**Timestamps** are Pacific Time. Entries marked *Backfilled* were recorded
retroactively on 2026-05-21 for actions taken earlier the same day; times approximate.

## Log

| # | Timestamp (PT)   | Action  | Item                       | Detail                                            | Notes                                       |
|--:|------------------|---------|----------------------------|---------------------------------------------------|---------------------------------------------|
| 1 | 2026-05-21 21:11 | Added   | `RV Park Website\` (folder)| Created at `C:\Claude Workspace\RV Park Website`   | Backfilled; time approximate.               |
| 2 | 2026-05-21 21:12 | Added   | `claude.md` (blank)        | `...\RV Park Website\claude.md`                    | Backfilled; time approximate.               |
| 3 | 2026-05-21 21:13 | Renamed | `claude.md` → `CLAUDE.md`  | in `...\RV Park Website\`                          | Backfilled; case-correction for convention. |
| 4 | 2026-05-21 21:42 | Added   | `FILE_LOG.md`              | `...\RV Park Website\FILE_LOG.md` (this file)      | —                                           |
| 5 | 2026-05-21 21:59 | Added   | `_Archive\` (folder)       | `...\RV Park Website\_Archive\`                    | Workspace archive folder.                   |
| 6 | 2026-04-23 15:30 | Archived | scaffold `CLAUDE.md` (0 bytes placeholder) | moved → `_Archive\CLAUDE_placeholder_2026-04-23_1530.md` | Cleared to make room for the authored charter. |
| 7 | 2026-04-23 15:31 | Added (bulk import) | Full project tree from `C:\dev\CRR-RV-Park-Website\` | `.git\` (full history, 17 MB), `src\`, `public\`, `scripts\`, `supabase\`, `.env`, `.env.example`, plus inherited docs: `README.md`, `RUNBOOK.md`, `SETUP.md`, `PROJECT-DETAILS.md`, `AREA-GUIDE-SETUP.md`, `NETLIFY-DEPLOY.md`, `CHECKIN.md`, `HANDOFF-V1…V4`, `PATCHES-APPLIED.md`, `SECURITY-*.md`, `PEN-TEST-REPORT.md`, `SPEC-PHASE-1.md`, build config (`package.json`, `package-lock.json`, `astro.config.mjs`, `netlify.toml`, `tsconfig.json`, `deno.lock`, `.gitignore`, `.gitattributes`, `.netlifyignore`) | Robocopy with `/E /COPY:DAT`, excluded `node_modules\` (587 MB) + `dist\` (20 MB) + `.netlify\` (regenerable). Source `C:\dev\CRR-RV-Park-Website\` retained per *Never delete files* rule. |
| 8 | 2026-04-23 15:34 | Added   | `CLAUDE.md` (authored)     | `…\RV Park Website\CLAUDE.md` (project charter)    | Aligned with the master root charter; inlines iron-forged rules from `~/.claude/memory/` so they survive porting. |
| 9 | 2026-04-23 15:35 | Added   | `PORT_TO_NEW_COMPUTER.md`  | `…\RV Park Website\PORT_TO_NEW_COMPUTER.md`        | Office-machine porting playbook. |

<!-- Append new entries below this line. One row per file/folder added, archived, or moved/renamed. -->
| 10 | 2026-07-19 ~23:00 | Added (merged + pushed LIVE) | `src/pages/availability.astro`, `src/pages/api/availability.ts`, `src/components/AvailabilityMap.astro`, `Nav.astro` (+1 line) | `main` (ff from `feat/live-availability-map` `8d7bce2`) → pushed to origin → Netlify deploy | Live park-availability map backed by Rimrock's public endpoint; booking remains on the Firefly flow (FF = booking authority). Gate: the Rimrock import-engine 5-cycle idempotency soak PASSED 2026-07-19 (evidence in the Rimrock workspace, `work/evidence/soak-test-2026-07-19/`). Mathew-authorized night run. |
| 11 | 2026-07-19 ~23:25 | Modified (committed local, NOT pushed) | `src/components/AvailabilityMap.astro`, `src/pages/api/availability.ts` | edited in place on `main` | Freshness stamp (night-run WP7): proxy passes through RR's optional `lastSyncedAt`; map renders "Availability updated <relative time>" near the legend (hidden when RR omits the field) + standing caveat "Bookings are confirmed through our reservation office — availability shown is a live snapshot." `npm run build` passed. Push deliberately withheld — orchestrator pushes after the RR-side `lastSyncedAt` (WP4) deploys. |
| 12 | 2026-07-31 ~09:12 | Restored (source on `main`) | Full public site tree → pre-V3 remodel tip | `main` @ `3171b4c` tree-identical to tag `pre-v3-remodel-2026-07-19` / `1496da8`; pushed → Netlify production | Owner: MS Clarity Google-referral sessions showed guest confusion / exit without booking on V3 IA. Non-destructive history (new commit, no force-push). Branch `restore/pre-v3-remodel` also pushed. V3 tip still reachable at `597b43a`. Local WIP stashed as `wip-before-pre-v3-restore-2026-07-31` + `wip2-pre-v3-restore`. |
| 13 | 2026-07-31 ~09:35 | Restored + edited | `public/images/northern-lights-chris-olson.jpg` + Supabase `pages` index Interlude `backgroundImageUrl` | Image restored from `597b43a` → `main` @ `ff557b3`; DB Interlude pointed at `/images/northern-lights-chris-olson.jpg` (was empty → navy gradient). One-shot script archived → `_Archive\one-shot-scripts-2026-07-31\` | Dark Skies home section missing guest aurora/nebula photo after pre-V3 rollback. |
| 14 | 2026-07-31 ~09:46 | Restored + edited | Google Place photo proxy + Area Guide wiring | `place-photo.ts` API + `lib/place-photo.ts` from `597b43a`; LocalPlaceCard / `getRegionMapPins` / things+trails heroes prefer `?place=`; CSP + `.env.example` Maps/Places allowlist restored | Pre-V3 restore had dropped Place-ID refresh + Maps CSP; Area Guide images/map thumbs failed. |
| 15 | 2026-07-31 ~10:00 | Archived | Guest Check Availability page | `src/pages/availability.astro`, `src/pages/api/availability.ts`, `src/components/AvailabilityMap.astro` → `_Archive\retired-availability-page-2026-07-31\`; nav link removed; `/availability` 302 → Firefly | Owner: cannot keep map current; page creates guest friction. |
| 16 | 2026-12-28 | Added | Guest Portal PWA (`/guest`) | `src/pages/guest.astro`, `src/layouts/GuestBase.astro`, `src/components/react/guest/*`, `src/pages/api/guest/*`, `public/manifest.webmanifest`, `public/sw.js`, PWA icons, `supabase/migrations/20261228_guest_portal.sql` | Phase 1 installable guest hub. Not merged to production from this PR. |
| 17 | 2026-12-29 | Added | Local SEO landing pages + shared layout | `src/pages/rv-park-near-smith-rock.astro`, `src/pages/camping-near-redmond-oregon.astro`, `src/pages/rv-park-near-bend-sisters.astro`, `src/components/LocalStayPage.astro`, `src/lib/seo-copy.ts` | Brand and local-query landing pages. Address canonicalized to Google Maps `14875 Hays Rd`. |
| 18 | 2026-12-29 | Added | Area Guide destination links | `src/components/NearbyDestinations.astro` | Landing pages stay off the header/mobile nav; Area Guide, footer, and sitemap keep them reachable. |
