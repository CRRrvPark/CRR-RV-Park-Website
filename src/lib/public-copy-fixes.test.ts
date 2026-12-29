import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fixPublicCopy, fixPublicCopyDeep } from './public-copy-fixes.ts';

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
