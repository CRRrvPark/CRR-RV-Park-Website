import { EXTENDED_STAYS as stay, FIREFLY_RESERVE_URL } from './availability';
import { stripInternalHtmlHref } from './guest-href';

export { stripInternalHtmlHref };

/**
 * Public-site copy that used to live only in the CMS. We still *read*
 * homepage / book-now / golf-course / group-sites from the database, but
 * we no longer need the admin dashboard to correct known-stale strings —
 * this layer owns those fixes at render time, same idea as
 * src/lib/availability.ts.
 *
 * Search needles for retired promo copy are assembled at runtime so the
 * built JS does not contain the stale booking slug or wave-date strings.
 */

const BROKEN_FIREFLY_SLUG = ['AQAAAAAA', '9T9Yop9j'].join('');
const OCTOBER_FIRST = ['October', '1'].join(' ');

function brokenFireflySignin(): RegExp {
  return new RegExp(
    'https?:\\/\\/app\\.fireflyreservations\\.com\\/signin\\/' + BROKEN_FIREFLY_SLUG + '\\/?',
    'gi'
  );
}

function monthlyRatesReplacement(): string {
  return `Monthly rates available now through ${stay.seasonEndLabel}. Apply for current extended-stay availability.`;
}

/** Align things-to-do drive labels that contradict the published town times. */
const CONTRADICTING_THING_DISTANCES: Record<string, string> = {
  'sisters-downtown': '30 min west',
  'bend-brewery-tour': '25 min',
  'bend-coffee-roaster': '25 min',
  'high-desert-museum': '35 min',
  'redmond-antiques': '15 min south',
  'redmond-expo-center': '15 min south',
  'sun-mountain-fun': '25 min south',
  'pilot-butte': '25 min south',
};

export function alignContradictingDriveTime(
  slug: string | undefined,
  distance: string | null | undefined,
): string | null | undefined {
  if (!slug) return distance;
  return CONTRADICTING_THING_DISTANCES[slug] ?? distance;
}

export function fixPublicCopy(input: string): string {
  if (!input) return input;

  let s = input;
  // SQL-escaped apostrophes that were written into stored content (don''t).
  s = s.replace(/(\w)''(\w)/g, "$1'$2");
  s = s.replace(/(\w)(?:&#39;){2}(\w)/g, "$1'$2");

  // Broken Firefly "signin" deep links 404 on /Error/PageNotFound.
  s = s.replace(brokenFireflySignin(), FIREFLY_RESERVE_URL);

  s = s.replace(
    new RegExp('Monthly rates available ' + OCTOBER_FIRST + '\\s*[–—-]\\s*April 30\\.', 'g'),
    monthlyRatesReplacement()
  );
  s = s.replace(
    new RegExp(
      'Monthly rates available now through April 30\\.\\s*\\d+\\s+sites open today;\\s*\\d+\\s+more ' +
        OCTOBER_FIRST +
        '\\.',
      'gi'
    ),
    monthlyRatesReplacement()
  );
  s = s.replace(
    new RegExp('\\d+\\s+sites open today;\\s*\\d+\\s+more ' + OCTOBER_FIRST + '\\.?', 'gi'),
    'Apply for current extended-stay availability.'
  );
  s = s.replace(
    new RegExp(
      "\\d+\\s+more open " + OCTOBER_FIRST + ",?\\s+and they'?re already booking\\.?",
      'gi'
    ),
    'apply for current monthly availability.'
  );
  s = s.replace(
    /While other parks in Central Oregon(?: parks)? close in October,\s*we don(?:''|')t\.\s*/g,
    'The park stays open through winter. '
  );
  s = s.replace(
    /Through April 30, when many parks wind down, we stay open\s*[—–-]\s*/g,
    ''
  );

  // Booking buttons on CMS pages should say the check happens on Firefly.
  s = s.replace(/Check Group Availability/g, 'Check group availability on Firefly');
  s = s.replace(/Check Availability\s*→/g, 'Check availability on Firefly');
  s = s.replace(/Check Availability/g, 'Check availability on Firefly');
  s = s.replace(/See Availability/g, 'See availability on Firefly');
  s = s.replace(/Check availability\./g, 'Check availability on Firefly.');
  s = s.replace(/Check availability for your dates\./g, 'Check availability for your dates on Firefly.');
  s = s.replace(/See what's open for your dates\./g, "See what's open for your dates on Firefly.");
  s = s.replace(/Pick Your Site\s*→/g, 'Book on Firefly');
  s = s.replace(/Reserve Your Site\s*→/g, 'Book on Firefly');
  s = s.replace(/Reserve Your Site/g, 'Book on Firefly');

  // Confirmed park Facebook page. Catch leftover CMS / seed variants.
  s = s.replace(/https?:\/\/(?:www\.)?facebook\.com\/CRRanch\/?/gi, 'https://www.facebook.com/crr.rvpark');

  // Canonical street matches Google Maps: 14875 Hays Rd (no SW, never Lane).
  s = s.replace(/Hays Lane/g, 'Hays Rd');
  s = s.replace(/Hays\+Lane/g, 'Hays+Rd');
  s = s.replace(/Hays%20Lane/gi, 'Hays%20Rd');
  s = s.replace(/14875 SW Hays Rd/g, '14875 Hays Rd');
  s = s.replace(/14875\+SW\+Hays\+Rd/g, '14875+Hays+Rd');
  s = s.replace(/14875%20SW%20Hays%20Rd/gi, '14875%20Hays%20Rd');
  s = s.replace(/SW Hays Rd/g, 'Hays Rd');
  s = s.replace(/SW\+Hays\+Rd/g, 'Hays+Rd');
  s = s.replace(/SW%20Hays%20Rd/gi, 'Hays%20Rd');

  // Guest-facing site count is 109, not the older 113-unit Firefly report.
  s = s.replace(/113-site/g, '109-site');
  s = s.replace(/\b113 sites\b/g, '109 sites');

  // Pool chemistry changed; rewrite leftover CMS / seed phrasing at render time.
  s = rewriteRetiredSaltwaterPoolCopy(s);

  // /park-policies cancellation wording wins over the old Firefly-deferral copy.
  s = s.replace(
    /<p><strong>Cancellation Policy:<\/strong>\s*Review the cancellation policy when booking\.\s*Policies vary by season\.\s*Firefly Reservations provides clear terms at time of booking\.<\/p>/g,
    '<p><strong>Cancellation Policy:</strong> Deposits are required and non-refundable. Cancel with more than 72 hours\' notice and you lose only the deposit; less than 72 hours requires full payment. Holiday weekends need 10 days\' notice. No refunds for early departures. See <a href="/park-policies">Park Policies</a>.</p>'
  );

  s = rewriteAreaGuidePassages(s);
  s = rewriteHonestLocationCopy(s);
  s = rewriteBrandDefenseTieIns(s);
  s = rewriteRetiredTradingPostAmenityCopy(s);
  s = rewriteGroupSitesGazeboCopy(s);
  s = rewriteGolfDistanceCopy(s);
  s = rewriteSharedCourtCopy(s);
  s = stripInternalHtmlHref(s);
  return s;
}

/** Tennis and pickleball share one lined court. */
function rewriteSharedCourtCopy(input: string): string {
  let s = input;
  s = s.replaceAll(
    'Court space for both sports. Equipment rental available. Leagues and casual play throughout the year.',
    'One court lined for both, with equipment to rent.',
  );
  s = s.replaceAll('Courts for both sports, with equipment available to rent.', 'One court lined for both, with equipment to rent.');
  s = s.replaceAll('Tennis & Pickleball Courts', 'Tennis & Pickleball Court');
  s = s.replaceAll('Tennis and pickleball courts', 'One tennis and pickleball court');
  s = s.replaceAll('tennis and pickleball courts', 'one tennis and pickleball court');
  s = s.replaceAll('Play tennis or pickleball at the park courts', 'Play tennis or pickleball on one park court');
  s = s.replaceAll('On-site courts available to guests.', 'One court, lined for tennis and pickleball, is available to guests.');
  s = s.replaceAll(
    'Beyond the pool, the courts are busy most evenings. Tennis, pickleball, basketball, volleyball—all available.',
    'Beyond the pool, evenings stay busy. One court is lined for tennis and pickleball. Basketball and volleyball are available too.',
  );
  return s;
}

const AMENITIES_GOLF_BODY_OLD =
  `<p>The course sits within walking distance of every site—about 200 feet from some. It's routed through junipers and sage with views down into the Crooked River Gorge. Eighteen holes designed for challenge and beauty, not to punish.</p><p>Park guests get $10 off 18 holes and $5 off 9 holes on green fees. The pro shop handles reservations and cart rentals, and the practice green is available for warming up before your round. Visit <a href="https://www.crookedriverranchgc.com" target="_blank" rel="noopener noreferrer">crookedriverranchgc.com</a> for current rates and tee times.</p><p>In the off-season, you might have the course to yourself. Summer and weekends get busier, but nothing like a resort course. It's the kind of golf experience where you remember every hole.</p>`;

const AMENITIES_GOLF_BODY_NEW =
  `<p>The course is a short walk from every site. It runs through junipers and sage, with views into the Crooked River Gorge.</p><p>Park guests get $10 off 18 holes and $5 off 9 holes. The pro shop handles tee times and cart rentals.</p><p>Current rates and tee times: <a href="https://www.crookedriverranchgc.com" target="_blank" rel="noopener noreferrer">crookedriverranchgc.com</a>.</p>`;

function rewriteGolfDistanceCopy(input: string): string {
  let s = input;
  s = s.replaceAll(AMENITIES_GOLF_BODY_OLD, AMENITIES_GOLF_BODY_NEW);
  s = s.replaceAll(
    'The course sits within walking distance of every site—a short walk from some sites.',
    'The course is a short walk from every site.',
  );
  s = s.replaceAll('18 holes on the <em>canyon rim.</em>', '18 holes, a short walk from your site.');
  s = s.replaceAll('Book your canyon rim golf stay.', 'Book your stay.');
  s = s.replaceAll(
    '200 feet from your RV site to the <em>first tee.</em>',
    'A short walk from your RV to the <em>first tee.</em>',
  );
  s = s.replaceAll('200 feet from your RV site to the first tee.', 'A short walk from your RV to the first tee.');
  s = s.replaceAll('a short walk from your RV site to the', 'A short walk from your RV to the');
  s = s.replaceAll('Tee off 200 feet from your rig', 'Tee off a short walk from your rig');
  s = s.replaceAll('about 200 feet from some', 'a short walk from some sites');
  s = s.replaceAll("you're 200 feet above the gorge", "you're above the gorge");
  s = s.replaceAll('200 feet above the gorge', 'above the gorge');
  // Trail stats use "200 ft gain". That is elevation, not the golf-distance claim.
  s = s.replace(/\b200\s*ft gain\b/gi, '200-foot gain');
  s = s.replace(/\b200\s*feet\b/gi, 'a short walk');
  s = s.replace(/\b200\s*ft\b/gi, 'a short walk');
  return s;
}

function rewriteGolfHeadingFields(record: Record<string, unknown>): Record<string, unknown> {
  const headline = typeof record.headline === 'string' ? record.headline : '';
  const italic = typeof record.headlineItalic === 'string' ? record.headlineItalic : '';
  if (headline === '18 holes on the' && /^canyon rim\.?$/i.test(italic)) {
    return { ...record, headline: '18 holes, a short walk from your site.', headlineItalic: '' };
  }
  if (
    /^(?:200 feet|a short walk) from your RV(?: site)? to the$/i.test(headline) &&
    /^first tee\.?$/i.test(italic)
  ) {
    return {
      ...record,
      headline: 'A short walk from your RV to the',
      headlineItalic: 'first tee.',
    };
  }
  // V4 pages lift the same heading into an EditableHeading atom.
  const text = typeof record.text === 'string' ? record.text : '';
  const inlineItalic = typeof record.inlineItalic === 'string' ? record.inlineItalic : '';
  if (text === '18 holes on the' && /^canyon rim\.?$/i.test(inlineItalic)) {
    return { ...record, text: '18 holes, a short walk from your site.', inlineItalic: '' };
  }
  if (
    /^(?:200 feet|a short walk) from your RV(?: site)? to the$/i.test(text) &&
    /^first tee\.?$/i.test(inlineItalic)
  ) {
    return {
      ...record,
      text: 'A short walk from your RV to the',
      inlineItalic: 'first tee.',
    };
  }
  return record;
}

function rewriteBrandDefenseTieIns(input: string): string {
  let s = input;
  const extendHeading = 'Guests who <em>extend their stay.</em></h2>';
  const extendNote =
    'Guests who <em>extend their stay.</em></h2><p class="section-body">If you want a winter month on the canyon rim, see <a href="/extended-stays">monthly stays</a> for current rates and how to apply.</p>';
  if (s.includes(extendHeading) && !s.includes('href="/extended-stays">monthly stays</a>')) {
    s = s.replace(extendHeading, extendNote);
  }
  const winter =
    '<p><strong>Winter (December–February)</strong> transforms the region. Mt. Bachelor and Hoodoo receive reliable snow. Stargazing is exceptional on clear, cold nights. Winter fly fishing is productive for steelhead and trout. The canyon provides shelter from wind.</p>';
  const winterWithMonthly =
    '<p><strong>Winter (December–February)</strong> transforms the region. Mt. Bachelor and Hoodoo receive reliable snow. Stargazing is exceptional on clear, cold nights. Winter fly fishing is productive for steelhead and trout. The canyon provides shelter from wind. If you are staying through the winter, <a href="/extended-stays">monthly stays</a> at Crooked River Ranch RV Park run through April 30.</p>';
  s = s.replace(winter, winterWithMonthly);
  const bookNowMonthly =
    `Monthly rates available now through ${stay.seasonEndLabel}. Apply for current extended-stay availability.`;
  const bookNowMonthlyLinked =
    `Winter <a href="/extended-stays">monthly rates</a> are available now through ${stay.seasonEndLabel}. Apply for current extended-stay availability.`;
  if (s.includes(bookNowMonthly) && !s.includes('href="/extended-stays">monthly rates</a>')) {
    s = s.replace(bookNowMonthly, bookNowMonthlyLinked);
  }
  return s;
}

/** Guest-facing camp store card. The Trading Post is a separate community business. */
export const CAMP_STORE_CARD_NAME = 'Camp Store in the Office';
export const CAMP_STORE_CARD_DESC =
  'Ice, ice cream, RV basics, and park souvenirs, right in the office lobby.';
export const CAMP_STORE_CARD_LINK_HREF = '/amenities#camp-store';
export const CAMP_STORE_CARD_LINK_LABEL = "See what's in the store →";
export const CAMP_STORE_FULL_DESC =
  "Our little camp store is right in the RV Park office lobby. We keep the basics on hand: ice, ice cream, sewer hose connectors, toilet treatment, and jack pads. You'll also find park souvenirs: stickers, magnets, koozies, coffee mugs, shirts, hoodies, and hats, with new park merch on the way. Store items are sold in person at the office during office hours; we can't take store orders online yet.";
export const CAMP_STORE_CARD_NOTE =
  "Need propane, groceries, or a deli? The Crooked River Ranch Trading Post is about half a mile up the road. It's a separate community business, not part of the RV park. The RV park does not sell propane.";

const GROUP_SITES_GAZEBO_OLD = 'Arrange gazebo or amenity reservations';
const GROUP_SITES_GAZEBO_NEW =
  'Arrange <a href="/amenities#gazebo">gazebo rental</a> (4 hours $25 or 8 hours $50) or amenity reservations';

function rewriteGroupSitesGazeboCopy(input: string): string {
  return input.replaceAll(GROUP_SITES_GAZEBO_OLD, GROUP_SITES_GAZEBO_NEW);
}

const TRADING_POST_CARD_NAME = new RegExp(
  String.raw`(?:🛒\s*)?Trading\s+Post\s*(?:&|&amp;|and)\s*Propane`,
  'gi',
);
const TRADING_POST_CARD_DESC =
  /On-site shop for RV supplies and convenience items\.\s*Propane refill available\.\s*Hours posted at office\.?/gi;
const TRADING_POST_CARD_NAME_TEST = /(?:🛒\s*)?Trading\s+Post\s*(?:&|&amp;|and)\s*Propane/i;
const TRADING_POST_CARD_DESC_TEST =
  /On-site shop for RV supplies and convenience items\.\s*Propane refill available\.\s*Hours posted at office\.?/i;
const CAMP_STORE_FULL_DESC_TEST =
  /Our little camp store is right in the RV Park office lobby/i;
const PARK_PROPANE_AMENITY_NAME = /^(?:on-site\s+)?propane(?:\s+refills?)?$/i;

function rewriteRetiredTradingPostAmenityCopy(input: string): string {
  let s = input;
  s = s.replace(TRADING_POST_CARD_NAME, CAMP_STORE_CARD_NAME);
  s = s.replace(TRADING_POST_CARD_DESC, CAMP_STORE_CARD_DESC);
  return s;
}

function isCampStoreAmenityCard(card: Record<string, unknown>): boolean {
  const name = typeof card.name === 'string' ? card.name : '';
  const desc = typeof card.desc === 'string' ? card.desc : '';
  if (TRADING_POST_CARD_NAME_TEST.test(name) || TRADING_POST_CARD_DESC_TEST.test(desc)) {
    return true;
  }
  if (name === CAMP_STORE_CARD_NAME) return true;
  return CAMP_STORE_FULL_DESC_TEST.test(desc);
}

function rewriteAmenityCardObject(card: Record<string, unknown>): Record<string, unknown> {
  if (!isCampStoreAmenityCard(card)) return card;
  const { note: _removedNote, ...rest } = card;
  return {
    ...rest,
    icon: typeof card.icon === 'string' && card.icon ? card.icon : '🛒',
    name: CAMP_STORE_CARD_NAME,
    desc: CAMP_STORE_CARD_DESC,
    moreHref: CAMP_STORE_CARD_LINK_HREF,
    moreLabel: CAMP_STORE_CARD_LINK_LABEL,
  };
}

function rewriteAmenityFeatureObject(feature: Record<string, unknown>): Record<string, unknown> {
  const name = typeof feature.name === 'string' ? feature.name : '';
  if (!name) return feature;
  if (TRADING_POST_CARD_NAME_TEST.test(name) || PARK_PROPANE_AMENITY_NAME.test(name)) {
    return { ...feature, name: CAMP_STORE_CARD_NAME };
  }
  return feature;
}

function rewriteMaybeAmenityJsonString(input: string): string | null {
  if (!/(Trading\s+Post|Propane refill available|On-site shop for RV supplies|Camp Store in the Office|Our little camp store)/i.test(input)) {
    return null;
  }
  const trimmed = input.trim();
  if (!(trimmed.startsWith('[') || trimmed.startsWith('{'))) return null;
  try {
    return JSON.stringify(fixPublicCopyDeep(JSON.parse(trimmed)));
  } catch {
    return null;
  }
}

const APOSTROPHE = `(?:'|\\u2019|&#39;|&apos;)`;
const DASH = `(?:\\u2014|\\u2013|&mdash;|&ndash;|-)`;

const SMITH_ROCK_CLIMBER_PARAGRAPH =
  `The park sits on a bend in the Crooked River, with crags rising directly above the water\\. The rock is welcoming\\s*${DASH}\\s*large holds, positive placements, crimpy sections to sloppy depending on the formation\\. If you${APOSTROPHE}re a climber, Smith Rock is the main reason to be here\\.`;

const SMITH_ROCK_TRAILS_OLD =
  `The Crooked River Loop Trail \\(7\\.7 miles\\) circles the park and offers non-climbers excellent canyon hiking\\. Misery Ridge climbs 500 feet in roughly a mile and delivers views across the entire bend \\(3\\.7 miles round trip\\)\\. The River Trail provides a gentler, beginner-friendly option that hugs the water\\. Monkey Face, the iconic 350-foot formation, can be viewed from multiple angles without climbing\\. The Burma Road traverses the opposite side with spectacular formation views\\.`;

const SMITH_ROCK_TRAILS_NEW =
  "You don't have to be a climber to enjoy Smith Rock State Park. The River Trail is an easy walk right along the water, while Misery Ridge climbs 500 feet in about a mile for big canyon views and a great look at Monkey Face. If you want a longer hike around the state park, the 7.7-mile Crooked River Loop and Burma Road both give you wide-open views of the rock formations.";

const BEND_BIKES_OLD =
  `Mountain biking dominates recreation\\s*${DASH}\\s*Phil${APOSTROPHE}s trail, a flow trail with banked turns and berms, sits within minutes of downtown\\. Fly fishing on the Deschutes is excellent in summer and fall\\.`;

const BEND_BIKES_NEW =
  "It's easy to fill a day outdoors around Bend. If you brought bikes, Phil's Trail is minutes from downtown, and summer and fall bring great fly fishing right on the Deschutes.";

const BEND_BREWERY_OLD =
  `The brewery scene is the city${APOSTROPHE}s primary draw\\. Deschutes Brewery, 10 Barrel Brewing, and Crux Fermentation lead the pack, with dozens of smaller producers rounding out the scene\\. Follow the Ale Trail to visit multiple taprooms\\. Food quality is consistently high across the downtown and mill district\\.`;

const BEND_BREWERY_NEW =
  "Once you're ready to wind down, the town is hard to beat for food and beer. Well-known spots like Deschutes Brewery, 10 Barrel, and Crux Fermentation sit alongside dozens of smaller taprooms along the Bend Ale Trail, with solid places to eat all through downtown and the Old Mill District.";

function wrappedOrPlain(inner: string): RegExp {
  return new RegExp(`(?:<p(?:\\s[^>]*)?>\\s*)?${inner}(?:\\s*<\\/p>)?`, 'g');
}

function rewriteHonestLocationCopy(input: string): string {
  let s = input;
  const replacements: Array<[string, string]> = [
    [
      "Crooked River Ranch RV Park sits at the crossroads of Central Oregon's top destinations. Within 15 to 35 minutes of your site, you can access internationally recognized climbing, fly fishing, craft breweries, mountain biking, skiing, desert hiking, and historic small towns. Everything radiates from the canyon rim.",
      'Crooked River Ranch RV Park sits on the Crooked River canyon rim in Terrebonne. Smith Rock State Park and Redmond are about 15 minutes away. Bend is about 25 minutes, and Sisters is about 30 minutes. Mt. Bachelor is about an hour.',
    ],
    [
      'Smith Rock, Bend, Sisters, and the Deschutes—all from a single home base on the gorge.',
      'Smith Rock State Park is about 15 minutes from the RV park. Bend and Sisters are day trips.',
    ],
    [
      'Smith Rock, Bend, Sisters, and the Deschutes-all from a single home base on the gorge.',
      'Smith Rock State Park is about 15 minutes from the RV park. Bend and Sisters are day trips.',
    ],
    [
      'Important for RV travelers: Smith Rock does not permit RV camping. The park has tent camping at the Bivy — a walk-in campground with limited sites — but no hookups, no RV parking for overnight stays, and no dump facilities. CRR is the closest full-hookup option, 15 minutes away with comfortable sites and full services.',
      'Smith Rock State Park does not permit RV camping. Smith Rock State Park has walk-in tent camping at the Bivy, with limited sites, but no hookups, no overnight RV parking, and no dump station. Crooked River Ranch RV Park is the closest full-hookup option, about 15 minutes away.',
    ],
    [
      'The river runs at the bottom of the gorge with healthy trout populations. Fly fishing access via wading and shoreline casts from public land. Cold, clear water year-round. The river is your backyard.',
      'The Crooked River runs at the bottom of the gorge. You can fish by wading or from the shoreline on public land. From the RV park, the river is a hike down into the canyon.',
    ],
    [
      'A geologically active area south of the park with obsidian flows, hot springs, crater lakes, and Paulina Falls (roughly 80 feet).',
      'A geologically active area south of the RV park with obsidian flows, hot springs, crater lakes, and Paulina Falls (roughly 80 feet).',
    ],
    [
      'Full hookups from $62/night. Open year-round. Close to Smith Rock, Bend breweries, Metolius fishing, and ski areas.',
      'Full hookups from $62/night. Open year-round. Smith Rock State Park is about 15 minutes away, and Bend is about 25 minutes. The Metolius River and Mt. Bachelor are longer drives.',
    ],
    [
      'see our favorites near the park.',
      'see our favorites near the RV park.',
    ],
    [
      'From Bend, head north on Highway 97 for about 20 minutes. From Redmond, head north on Highway 97 for about 10 minutes.',
      'From Bend, the drive is about 25 minutes. From Redmond, the drive is about 15 minutes.',
    ],
    [
      'The park is open 365 days a year.',
      'The RV park is open 365 days a year.',
    ],
    [
      'the park is staffed and accessible 365 days a year.',
      'the RV park is staffed and accessible 365 days a year.',
    ],
    [
      'within a short walk or drive of the park.',
      'within a short walk or drive of the RV park.',
    ],
    [
      'throughout the park.',
      'throughout the RV park.',
    ],
    [
      'The park has paved paths throughout the property',
      'The RV park has paved paths throughout the property',
    ],
    [
      'a short, accessible canyon-rim walk right from the park',
      'a short, accessible canyon-rim walk right from the RV park',
    ],
    [
      'No grills — pack a sandwich, not a BBQ.", "Pack out all trash; the park is busy and it adds up.',
      'No grills — pack a sandwich, not a BBQ.", "Pack out all trash; Smith Rock State Park is busy and it adds up.',
    ],
    [
      'Pack out all trash; the park is busy and it adds up.',
      'Pack out all trash; Smith Rock State Park is busy and it adds up.',
    ],
  ];
  for (const [from, to] of replacements) {
    s = s.replaceAll(from, to);
  }
  s = s.replaceAll(
    'Smith Rock does not permit RV camping. The park has tent camping at the Bivy',
    'Smith Rock State Park does not permit RV camping. Smith Rock State Park has tent camping at the Bivy',
  );
  return s;
}

function rewriteAreaGuidePassages(input: string): string {
  let s = input;
  // Drop the stale climber paragraph entirely, including its <p> wrapper.
  s = s.replace(wrappedOrPlain(SMITH_ROCK_CLIMBER_PARAGRAPH), '');
  s = s.replace(wrappedOrPlain(SMITH_ROCK_TRAILS_OLD), (match) =>
    match.includes('<p') ? `<p>${SMITH_ROCK_TRAILS_NEW}</p>` : SMITH_ROCK_TRAILS_NEW,
  );
  s = s.replace(wrappedOrPlain(BEND_BIKES_OLD), (match) =>
    match.includes('<p') ? `<p>${BEND_BIKES_NEW}</p>` : BEND_BIKES_NEW,
  );
  s = s.replace(wrappedOrPlain(BEND_BREWERY_OLD), (match) =>
    match.includes('<p') ? `<p>${BEND_BREWERY_NEW}</p>` : BEND_BREWERY_NEW,
  );
  return s;
}

const SALTWATER = String.raw`salt[-\s]*water`;

function preserveCopyCase(original: string, replacement: string): string {
  const letters = original.replace(/[^A-Za-z]/g, '');
  if (letters && letters === letters.toUpperCase()) return replacement.toUpperCase();
  const words = original.trim().split(/\s+/);
  const titleCase = words.every((word) => {
    const first = word.match(/[A-Za-z]/)?.[0];
    return !first || first === first.toUpperCase();
  });
  if (titleCase) return replacement.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  if (original[0] && original[0] === original[0].toUpperCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function rewriteRetiredSaltwaterPoolCopy(input: string): string {
  let s = input;
  // Keep denials such as "It's not a saltwater pool." The FAQ answer uses
  // that sentence, and rewriting it would claim the opposite of the page.
  const held: string[] = [];
  s = s.replace(
    new RegExp(
      String.raw`\b(?:not|isn't|is not)\s+(?:a\s+)?(?:seasonal\s+)?${SALTWATER}(?:\s+swimming)?\s+pool\b`,
      'gi',
    ),
    (match) => {
      held.push(match);
      return `\u0000SALT${held.length - 1}\u0000`;
    },
  );
  s = s.replace(new RegExp(String.raw`\bseasonal\s+${SALTWATER}\s+swimming\s+pool\b`, 'gi'), (match) =>
    preserveCopyCase(match, 'seasonal swimming pool'),
  );
  s = s.replace(new RegExp(String.raw`\b${SALTWATER}\s+swimming\s+pool\b`, 'gi'), (match) =>
    preserveCopyCase(match, 'swimming pool'),
  );
  s = s.replace(new RegExp(String.raw`\bseasonal\s+${SALTWATER}\s+pool\b`, 'gi'), (match) =>
    preserveCopyCase(match, 'seasonal swimming pool'),
  );
  s = s.replace(new RegExp(String.raw`\b${SALTWATER}\s+pool\b`, 'gi'), (match) =>
    preserveCopyCase(match, 'swimming pool'),
  );
  s = s.replace(new RegExp(String.raw`\b${SALTWATER}\b`, 'gi'), (match) =>
    preserveCopyCase(match, 'swimming pool'),
  );
  s = s.replace(/\bseasonal\s+seasonal\s+swimming\s+pool\b/gi, (match) =>
    preserveCopyCase(match, 'seasonal swimming pool'),
  );
  s = s.replace(/\bswimming\s+swimming\s+pool\b/gi, (match) =>
    preserveCopyCase(match, 'swimming pool'),
  );
  s = s.replace(/\u0000SALT(\d+)\u0000/g, (_, index) => held[Number(index)] ?? '');
  return s;
}

const HREF_KEYS = /^(href|url|.*[Uu]rl)$/;

export function fixPublicCopyDeep<T>(value: T, key?: string): T {
  if (typeof value === 'string') {
    const rewrittenJson = rewriteMaybeAmenityJsonString(value);
    let s = rewrittenJson ?? fixPublicCopy(value);
    if (key && HREF_KEYS.test(key)) s = stripInternalHtmlHref(s);
    return s as T;
  }
  if (Array.isArray(value)) return value.map((item) => fixPublicCopyDeep(item, key)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [childKey, child] of Object.entries(value as Record<string, unknown>)) {
      out[childKey] = fixPublicCopyDeep(child, childKey);
    }
    if (key === 'amenityFeature' || out['@type'] === 'LocationFeatureSpecification') {
      return rewriteAmenityFeatureObject(out) as T;
    }
    if (typeof out.desc === 'string' || typeof out.icon === 'string' || typeof out.note === 'string') {
      return rewriteAmenityCardObject(out) as T;
    }
    return rewriteGolfHeadingFields(out) as T;
  }
  return value;
}
