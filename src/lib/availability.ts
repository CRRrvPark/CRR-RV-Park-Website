/**
 * Extended-stay availability — single source of truth for the monthly /
 * extended-stay offer as advertised across the public site.
 *
 * Every public surface that mentions monthly availability reads from here:
 *   - src/pages/extended-stays.astro  (the page itself)
 *   - src/components/AvailabilityBanner.astro  (site-wide announcement bar)
 *   - src/components/Nav.astro + Footer.astro  ("Available Now" flag)
 *   - src/lib/public-copy-fixes.ts (book-now + homepage strings still stored in CMS)
 *
 * To update availability, edit this file and redeploy. Nothing else needs
 * touching, and no dashboard/DB edit is involved — this content is owned by
 * code on purpose.
 *
 * Season note (2026/27): live inventory counts and "second wave opens on
 * <date>" copy go stale the moment a site fills. Public copy is evergreen —
 * invite guests to apply or call for current availability, and keep the
 * monthly rate + season-end date as the only numbers we advertise.
 *
 * Setting `applicationsOpen: false` removes the announcement bar and the
 * nav/footer flags site-wide, and reverts the nav to the top of the viewport.
 */
export const EXTENDED_STAYS = {
  /** Master switch for the banner + nav/footer flags. */
  applicationsOpen: true,
  /** Full-hookup monthly rate. Applies to ANY arrival date this season. */
  monthlyRate: '$850',
  /** Discounted monthly rate for Crooked River Ranch property owners. */
  ownerMonthlyRate: '$800',
  /** Hard end of the monthly season — all monthly guests vacate by this date. */
  seasonEndLabel: 'April 30',
  /** Short label used in the nav/footer flag. Intentionally not a count: a
   *  number baked into every page's nav goes stale the moment one site fills
   *  and would require a deploy to correct. */
  flagLabel: 'Available Now',
  /** Site-wide announcement bar (AvailabilityBanner.astro). Keep short —
   *  the bar is a fixed 40px and hides `.announce-more` on narrow screens. */
  bannerHeadline: 'Extended-stay sites available this winter',
  bannerDetail: " — apply for current monthly availability.",
} as const;

/** Canonical Firefly property reservation URL. Never use the /signin/AQ… slug. */
export const FIREFLY_RESERVE_URL =
  'https://app.fireflyreservations.com/reserve/property/CROOKEDRIVERRANCHRVPARK';
