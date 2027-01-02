import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  alignContradictingDriveTime,
  CAMP_STORE_CARD_DESC,
  CAMP_STORE_CARD_LINK_HREF,
  CAMP_STORE_CARD_LINK_LABEL,
  CAMP_STORE_CARD_NAME,
  CAMP_STORE_CARD_NOTE,
  CAMP_STORE_FULL_DESC,
  fixPublicCopy,
  fixPublicCopyDeep,
} from './public-copy-fixes.ts';

const STALE_CLIMBER =
  "The park sits on a bend in the Crooked River, with crags rising directly above the water. The rock is welcoming — large holds, positive placements, crimpy sections to sloppy depending on the formation. If you're a climber, Smith Rock is the main reason to be here.";

const STALE_TRAILS =
  'The Crooked River Loop Trail (7.7 miles) circles the park and offers non-climbers excellent canyon hiking. Misery Ridge climbs 500 feet in roughly a mile and delivers views across the entire bend (3.7 miles round trip). The River Trail provides a gentler, beginner-friendly option that hugs the water. Monkey Face, the iconic 350-foot formation, can be viewed from multiple angles without climbing. The Burma Road traverses the opposite side with spectacular formation views.';

const STALE_BIKES =
  "Mountain biking dominates recreation — Phil's trail, a flow trail with banked turns and berms, sits within minutes of downtown. Fly fishing on the Deschutes is excellent in summer and fall.";

const STALE_BREWERY =
  "The brewery scene is the city's primary draw. Deschutes Brewery, 10 Barrel Brewing, and Crux Fermentation lead the pack, with dozens of smaller producers rounding out the scene. Follow the Ale Trail to visit multiple taprooms. Food quality is consistently high across the downtown and mill district.";

const NEW_TRAILS =
  "You don't have to be a climber to enjoy Smith Rock State Park. The River Trail is an easy walk right along the water, while Misery Ridge climbs 500 feet in about a mile for big canyon views and a great look at Monkey Face. If you want a longer hike around the state park, the 7.7-mile Crooked River Loop and Burma Road both give you wide-open views of the rock formations.";

const NEW_BIKES =
  "It's easy to fill a day outdoors around Bend. If you brought bikes, Phil's Trail is minutes from downtown, and summer and fall bring great fly fishing right on the Deschutes.";

const NEW_BREWERY =
  "Once you're ready to wind down, the town is hard to beat for food and beer. Well-known spots like Deschutes Brewery, 10 Barrel, and Crux Fermentation sit alongside dozens of smaller taprooms along the Bend Ale Trail, with solid places to eat all through downtown and the Old Mill District.";

describe('area guide CMS copy fixes', () => {
  it('removes the stale Smith Rock climber paragraph without leaving an empty <p>', () => {
    const html = `<div class="ag-detail"><p>${STALE_CLIMBER}</p><p>${STALE_TRAILS}</p></div>`;
    const out = fixPublicCopy(html);
    assert.equal(out.includes(STALE_CLIMBER), false);
    assert.equal(out.includes('<p></p>'), false);
    assert.equal(out.includes('<p> </p>'), false);
    assert.match(out, /<div class="ag-detail"><p>You don't have to be a climber to enjoy Smith Rock State Park\./);
  });

  it('rewrites the Smith Rock trails paragraph so it names the state park', () => {
    const html = `<p>${STALE_TRAILS}</p>`;
    const out = fixPublicCopy(html);
    assert.equal(out, `<p>${NEW_TRAILS}</p>`);
    assert.match(out, /Smith Rock State Park/);
    assert.equal(out.includes('circles the park'), false);
  });

  it('rewrites the two dry Bend paragraphs with natural transitions', () => {
    const html = `<p>${STALE_BIKES}</p><p>${STALE_BREWERY}</p>`;
    const out = fixPublicCopy(html);
    assert.equal(out, `<p>${NEW_BIKES}</p><p>${NEW_BREWERY}</p>`);
    assert.equal(out.includes('Mountain biking dominates recreation'), false);
    assert.equal(out.includes("city's primary draw"), false);
  });

  it('also rewrites the same passages when CMS stores them as plain strings', () => {
    const plain = [STALE_CLIMBER, STALE_TRAILS, STALE_BIKES, STALE_BREWERY].join(' ');
    const out = fixPublicCopy(plain);
    assert.equal(out.includes(STALE_CLIMBER), false);
    assert.match(out, /You don't have to be a climber to enjoy Smith Rock State Park/);
    assert.match(out, /It's easy to fill a day outdoors around Bend/);
    assert.match(out, /Once you're ready to wind down/);
    assert.equal(out.includes('<p>'), false);
  });

  it('rewrites leftover Facebook CRRanch URLs to the confirmed park page', () => {
    assert.equal(
      fixPublicCopy('https://www.facebook.com/CRRanch'),
      'https://www.facebook.com/crr.rvpark',
    );
    assert.equal(
      fixPublicCopy('https://facebook.com/crranch/'),
      'https://www.facebook.com/crr.rvpark',
    );
  });

  it('adds monthly-stay links on the homepage extend section and winter area-guide copy', () => {
    const home = fixPublicCopy('<h2 class="st">Guests who <em>extend their stay.</em></h2>');
    assert.match(home, /href="\/extended-stays">monthly stays<\/a>/);
    const winter = fixPublicCopy(
      '<p><strong>Winter (December–February)</strong> transforms the region. Mt. Bachelor and Hoodoo receive reliable snow. Stargazing is exceptional on clear, cold nights. Winter fly fishing is productive for steelhead and trout. The canyon provides shelter from wind.</p>',
    );
    assert.match(winter, /href="\/extended-stays">monthly stays<\/a>/);
    assert.match(winter, /Smith Rock|winter|April 30/);
    const bookNow = fixPublicCopy(
      'Monthly rates available now through April 30. Apply for current extended-stay availability.',
    );
    assert.match(bookNow, /href="\/extended-stays">monthly rates<\/a>/);
  });

  it('rewrites HtmlEmbed code through fixPublicCopyDeep', () => {
    const puck = {
      content: [
        {
          type: 'HtmlEmbed',
          props: {
            code: `<p>${STALE_CLIMBER}</p><p>${STALE_TRAILS}</p><p>${STALE_BIKES}</p><p>${STALE_BREWERY}</p>`,
          },
        },
      ],
    };
    const out = fixPublicCopyDeep(puck);
    const code = out.content[0].props.code;
    assert.equal(code.includes(STALE_CLIMBER), false);
    assert.equal(code.includes('<p></p>'), false);
    assert.match(code, /Smith Rock State Park/);
    assert.match(code, /Phil's Trail/);
    assert.match(code, /Bend Ale Trail/);
  });
});

describe('retired saltwater pool copy', () => {
  it('rewrites saltwater / salt-water / salt water pool phrasing to swimming pool', () => {
    assert.equal(fixPublicCopy('cool off in the saltwater pool'), 'cool off in the swimming pool');
    assert.equal(fixPublicCopy('cool off in the salt-water pool'), 'cool off in the swimming pool');
    assert.equal(fixPublicCopy('cool off in the salt water pool'), 'cool off in the swimming pool');
    assert.equal(fixPublicCopy('Saltwater Pool'), 'Swimming Pool');
    assert.equal(fixPublicCopy('Saltwater pool (seasonal)'), 'Swimming pool (seasonal)');
  });

  it('keeps an existing seasonal qualifier instead of doubling it', () => {
    assert.equal(
      fixPublicCopy('Seasonal saltwater pool (May through September).'),
      'Seasonal swimming pool (May through September).',
    );
    assert.equal(
      fixPublicCopy('Swim in the seasonal saltwater pool'),
      'Swim in the seasonal swimming pool',
    );
    assert.equal(fixPublicCopy('seasonal seasonal swimming pool'), 'seasonal swimming pool');
  });

  it('collapses saltwater swimming pool without leaving a double swimming', () => {
    assert.equal(fixPublicCopy('Saltwater Swimming Pool'), 'Swimming Pool');
    assert.equal(
      fixPublicCopy('walk to the saltwater swimming pool'),
      'walk to the swimming pool',
    );
    assert.equal(fixPublicCopy('swimming swimming pool'), 'swimming pool');
  });

  it('rewrites a leftover saltwater mention to swimming pool', () => {
    assert.equal(fixPublicCopy('walk to the saltwater'), 'walk to the swimming pool');
  });

  it('leaves a denial that the pool is saltwater unchanged', () => {
    const denial = "It's not a saltwater pool.";
    assert.equal(fixPublicCopy(denial), denial);
    assert.equal(fixPublicCopyDeep({ text: denial }).text, denial);
  });

  it('rewrites amenity cards and JSON-LD names through fixPublicCopyDeep', () => {
    const cms = {
      cards: [{ name: 'Saltwater Pool', desc: 'Seasonal saltwater pool open for guests.' }],
      amenityFeature: [{ name: 'Saltwater Swimming Pool', value: true }],
    };
    const out = fixPublicCopyDeep(cms);
    assert.equal(out.cards[0].name, 'Swimming Pool');
    assert.equal(out.cards[0].desc, 'Seasonal swimming pool open for guests.');
    assert.equal(out.amenityFeature[0].name, 'Swimming Pool');
    assert.equal(JSON.stringify(out).toLowerCase().includes('saltwater'), false);
    assert.equal(JSON.stringify(out).toLowerCase().includes('salt-water'), false);
    assert.equal(JSON.stringify(out).toLowerCase().includes('salt water'), false);
  });
});

const STALE_TRADING_POST_NAME = 'Trading Post & Propane';
const STALE_TRADING_POST_DESC =
  'On-site shop for RV supplies and convenience items. Propane refill available. Hours posted at office.';

describe('retired Trading Post / propane amenity card', () => {
  it('rewrites the stale card title and body so park propane never renders', () => {
    assert.equal(fixPublicCopy(STALE_TRADING_POST_NAME), CAMP_STORE_CARD_NAME);
    assert.equal(fixPublicCopy(`🛒 ${STALE_TRADING_POST_NAME}`), CAMP_STORE_CARD_NAME);
    assert.equal(fixPublicCopy('Trading Post &amp; Propane'), CAMP_STORE_CARD_NAME);
    assert.equal(fixPublicCopy(STALE_TRADING_POST_DESC), CAMP_STORE_CARD_DESC);
    assert.equal(fixPublicCopy(STALE_TRADING_POST_DESC).includes('Propane refill available'), false);
    assert.equal(fixPublicCopy(STALE_TRADING_POST_DESC).includes('On-site shop'), false);
  });

  it('rewrites amenity cards from CMS objects and JSON strings, and adds the Trading Post note', () => {
    const cms = {
      cards: [
        { icon: '🛒', name: STALE_TRADING_POST_NAME, desc: STALE_TRADING_POST_DESC },
      ],
    };
    const out = fixPublicCopyDeep(cms);
    assert.equal(out.cards[0].name, CAMP_STORE_CARD_NAME);
    assert.equal(out.cards[0].desc, CAMP_STORE_CARD_DESC);
    assert.equal(out.cards[0].moreHref, CAMP_STORE_CARD_LINK_HREF);
    assert.equal(out.cards[0].moreLabel, CAMP_STORE_CARD_LINK_LABEL);
    assert.equal(out.cards[0].note, undefined);
    assert.equal(JSON.stringify(out).includes('Propane refill available'), false);
    assert.equal(JSON.stringify(out).includes('Trading Post & Propane'), false);
    assert.equal(JSON.stringify(out).includes(CAMP_STORE_FULL_DESC), false);

    const jsonCards = JSON.stringify(cms.cards);
    const rewrittenJson = JSON.parse(fixPublicCopyDeep(jsonCards));
    assert.equal(rewrittenJson[0].name, CAMP_STORE_CARD_NAME);
    assert.equal(rewrittenJson[0].desc, CAMP_STORE_CARD_DESC);
    assert.equal(rewrittenJson[0].moreHref, CAMP_STORE_CARD_LINK_HREF);
    assert.equal(rewrittenJson[0].note, undefined);
  });

  it('shortens the camp store card and drops the long Trading Post note from the grid', () => {
    const seeded = {
      icon: '🛒',
      name: CAMP_STORE_CARD_NAME,
      desc: CAMP_STORE_FULL_DESC,
      note: CAMP_STORE_CARD_NOTE,
    };
    const out = fixPublicCopyDeep(seeded);
    assert.equal(out.desc, CAMP_STORE_CARD_DESC);
    assert.equal(out.moreHref, CAMP_STORE_CARD_LINK_HREF);
    assert.equal(out.moreLabel, CAMP_STORE_CARD_LINK_LABEL);
    assert.equal(out.note, undefined);
    assert.equal(out.desc.includes('sewer hose connectors'), false);
  });

  it('keeps the full camp store paragraph available for the dedicated section', () => {
    assert.match(CAMP_STORE_FULL_DESC, /Our little camp store is right in the RV Park office lobby/);
    assert.match(CAMP_STORE_FULL_DESC, /we can't take store orders online yet/);
    assert.equal(fixPublicCopy(CAMP_STORE_FULL_DESC), CAMP_STORE_FULL_DESC);
    assert.equal(CAMP_STORE_CARD_DESC, 'Ice, ice cream, RV basics, and park souvenirs, right in the office lobby.');
  });

  it('rewrites JSON-LD amenityFeature names that claimed park propane or a park Trading Post', () => {
    const schema = {
      amenityFeature: [
        { '@type': 'LocationFeatureSpecification', name: 'Trading Post & Propane', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Propane Refill', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Free Wi-Fi', value: true },
      ],
    };
    const out = fixPublicCopyDeep(schema);
    assert.equal(out.amenityFeature[0].name, CAMP_STORE_CARD_NAME);
    assert.equal(out.amenityFeature[1].name, CAMP_STORE_CARD_NAME);
    assert.equal(out.amenityFeature[2].name, 'Free Wi-Fi');
  });

  it('leaves propane BBQ and fire-pit policy copy unchanged', () => {
    const policy =
      'No wood or charcoal fires; BBQs must be propane or electric. Propane fire pits are permitted with flames not exceeding 4 inches.';
    assert.equal(fixPublicCopy(policy), policy);
  });

  it('keeps the clarifying Trading Post note instead of treating it as a park amenity claim', () => {
    assert.equal(fixPublicCopy(CAMP_STORE_CARD_NOTE), CAMP_STORE_CARD_NOTE);
    assert.match(CAMP_STORE_CARD_NOTE, /does not sell propane/);
  });

  it('rewrites booking buttons so availability checks name Firefly', () => {
    assert.equal(fixPublicCopy('Check Availability →'), 'Check availability on Firefly');
    assert.equal(fixPublicCopy('Check Group Availability'), 'Check group availability on Firefly');
    assert.equal(fixPublicCopy('See Availability'), 'See availability on Firefly');
    assert.equal(fixPublicCopy('Check availability for your dates.'), 'Check availability for your dates on Firefly.');
    assert.equal(fixPublicCopy('Pick Your Site →'), 'Book on Firefly');
    assert.equal(fixPublicCopy('Reserve Your Site'), 'Book on Firefly');
    assert.equal(fixPublicCopy('Reserve Your Site →'), 'Book on Firefly');
  });
});

describe('shared tennis and pickleball court copy', () => {
  it('rewrites plural tennis and pickleball court claims to one shared court', () => {
    assert.equal(
      fixPublicCopy('Court space for both sports. Equipment rental available. Leagues and casual play throughout the year.'),
      'One court lined for both, with equipment to rent.',
    );
    assert.equal(fixPublicCopy('Tennis and pickleball courts'), 'One tennis and pickleball court');
    assert.equal(fixPublicCopy('Tennis & Pickleball Courts'), 'Tennis & Pickleball Court');
    assert.equal(
      fixPublicCopy('Play tennis or pickleball at the park courts'),
      'Play tennis or pickleball on one park court',
    );
    assert.equal(
      fixPublicCopy('On-site courts available to guests.'),
      'One court, lined for tennis and pickleball, is available to guests.',
    );
    assert.equal(
      fixPublicCopy('Beyond the pool, the courts are busy most evenings. Tennis, pickleball, basketball, volleyball—all available.'),
      'Beyond the pool, evenings stay busy. One court is lined for tennis and pickleball. Basketball and volleyball are available too.',
    );
    assert.equal(
      fixPublicCopy('Courts on property for pick-up games and organized play.'),
      'Courts on property for pick-up games and organized play.',
    );
  });
});

describe('golf distance copy', () => {
  it('replaces 200-feet golf claims and the amenities canyon-rim heading', () => {
    const amenitiesBody =
      `<p>The course sits within walking distance of every site—about 200 feet from some. It's routed through junipers and sage with views down into the Crooked River Gorge. Eighteen holes designed for challenge and beauty, not to punish.</p><p>Park guests get $10 off 18 holes and $5 off 9 holes on green fees. The pro shop handles reservations and cart rentals, and the practice green is available for warming up before your round. Visit <a href="https://www.crookedriverranchgc.com" target="_blank" rel="noopener noreferrer">crookedriverranchgc.com</a> for current rates and tee times.</p><p>In the off-season, you might have the course to yourself. Summer and weekends get busier, but nothing like a resort course. It's the kind of golf experience where you remember every hole.</p>`;
    const out = fixPublicCopy(amenitiesBody);
    assert.match(out, /The course is a short walk from every site\./);
    assert.equal(/200\s*(feet|ft)/i.test(out), false);
    assert.match(out, /\$10 off 18 holes and \$5 off 9 holes/);
    const heading = fixPublicCopyDeep({
      headline: '18 holes on the',
      headlineItalic: 'canyon rim.',
    });
    assert.equal(heading.headline, '18 holes, a short walk from your site.');
    assert.equal(heading.headlineItalic, '');
    const migratedHeading = fixPublicCopyDeep({
      text: '18 holes on the',
      inlineItalic: 'canyon rim.',
    });
    assert.equal(migratedHeading.text, '18 holes, a short walk from your site.');
    assert.equal(migratedHeading.inlineItalic, '');
    const walk = fixPublicCopyDeep({
      headline: '200 feet from your RV site to the',
      headlineItalic: 'first tee.',
    });
    assert.equal(walk.headline, 'A short walk from your RV to the');
    assert.equal(walk.headlineItalic, 'first tee.');
    const migratedWalk = fixPublicCopyDeep({
      text: '200 feet from your RV site to the',
      inlineItalic: 'first tee.',
    });
    assert.equal(migratedWalk.text, 'A short walk from your RV to the');
    assert.equal(migratedWalk.inlineItalic, 'first tee.');

    assert.equal(fixPublicCopy('Book your canyon rim golf stay.'), 'Book your stay.');
    assert.equal(
      fixPublicCopy('200 feet from your RV site to the <em>first tee.</em>'),
      'A short walk from your RV to the <em>first tee.</em>',
    );
    assert.equal(fixPublicCopy('Tee off 200 feet from your rig'), 'Tee off a short walk from your rig');
    assert.equal(fixPublicCopy("Sunsets hit different when you're 200 feet above the gorge."), "Sunsets hit different when you're above the gorge.");
    assert.equal(fixPublicCopy('3.4 mi 200 ft gain'), '3.4 mi 200-foot gain');
  });
});

describe('honest location copy', () => {
  it('rewrites area-guide copy that put skiing inside 35 minutes or called Smith Rock the park', () => {
    const intro =
      "Crooked River Ranch RV Park sits at the crossroads of Central Oregon's top destinations. Within 15 to 35 minutes of your site, you can access internationally recognized climbing, fly fishing, craft breweries, mountain biking, skiing, desert hiking, and historic small towns. Everything radiates from the canyon rim.";
    const out = fixPublicCopy(intro);
    assert.match(out, /Mt\. Bachelor is about an hour/);
    assert.equal(out.includes('Within 15 to 35 minutes'), false);
    assert.equal(out.includes('Everything radiates from the canyon rim'), false);

    const smithRock =
      'Important for RV travelers: Smith Rock does not permit RV camping. The park has tent camping at the Bivy — a walk-in campground with limited sites — but no hookups, no RV parking for overnight stays, and no dump facilities. CRR is the closest full-hookup option, 15 minutes away with comfortable sites and full services.';
    const rewritten = fixPublicCopy(smithRock);
    assert.match(rewritten, /Smith Rock State Park has walk-in tent camping/);
    assert.equal(rewritten.includes('The park has tent camping'), false);
  });

  it('aligns things-to-do drive labels that contradict the published town times', () => {
    assert.equal(alignContradictingDriveTime('sisters-downtown', '40 min west'), '30 min west');
    assert.equal(alignContradictingDriveTime('bend-brewery-tour', '40 min'), '25 min');
    assert.equal(alignContradictingDriveTime('high-desert-museum', '50 min'), '35 min');
    assert.equal(alignContradictingDriveTime('smith-rock-river-trail', '15 min'), '15 min');
  });
});
