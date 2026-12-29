/**
 * Simulated live availability for the park-map preview.
 * Same inputs always produce the same booked/available set.
 */

export const HOOKUP_GROUPS = {
  'full-hookup': ['full-hookup', 'pull-through-full', 'pull-in-full'],
  'water-electric': ['water-electric', 'pull-through-we'],
  'tent-dry': ['tent', 'dry-camp'],
};

export function hookupClass(type) {
  if (HOOKUP_GROUPS['full-hookup'].includes(type)) return 'full-hookup';
  if (HOOKUP_GROUPS['water-electric'].includes(type)) return 'water-electric';
  if (HOOKUP_GROUPS['tent-dry'].includes(type)) return 'tent-dry';
  return 'full-hookup';
}

export function hookupLabel(type) {
  const group = hookupClass(type);
  if (group === 'water-electric') return 'Water & electric';
  if (group === 'tent-dry') return type === 'dry-camp' ? 'Dry camp' : 'Tent';
  return 'Full hookup';
}

export function nightlyRate(site) {
  if (typeof site.rate === 'number' && site.rate > 0) return site.rate;
  const group = hookupClass(site.type);
  if (group === 'water-electric') return 57;
  if (group === 'tent-dry') return 36;
  return 62;
}

export function nightsBetween(checkin, checkout) {
  const start = Date.parse(`${checkin}T12:00:00`);
  const end = Date.parse(`${checkout}T12:00:00`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.round((end - start) / 86400000);
}

export function stayIncludesWeekend(checkin, checkout) {
  const nights = nightsBetween(checkin, checkout);
  const start = new Date(`${checkin}T12:00:00`);
  for (let i = 0; i < nights; i += 1) {
    const day = new Date(start.getTime() + i * 86400000).getDay();
    if (day === 5 || day === 6) return true;
  }
  return false;
}

function hash32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function isStaffOnly(site) {
  return site.status === 'staff_only';
}

export function isBookedForStay(site, checkin, checkout) {
  if (isStaffOnly(site)) return true;
  if (!checkin || !checkout || nightsBetween(checkin, checkout) < 1) return false;
  const weekend = stayIncludesWeekend(checkin, checkout);
  // Midweek stays land around 65–80% available. Weekends book tighter.
  const bookedShare = weekend ? 0.46 : 0.27;
  const roll = (hash32(`${site.code}|${checkin}|${checkout}`) % 1000) / 1000;
  return roll < bookedShare;
}

export function matchesLength(site, lengthFt) {
  if (!lengthFt) return true;
  if (site.length == null) return false;
  return site.length >= lengthFt;
}

export function matchesHookup(site, hookup) {
  if (!hookup || hookup === 'all') return true;
  return hookupClass(site.type) === hookup;
}

export function matchesPullThrough(site, pullOnly) {
  return !pullOnly || Boolean(site.pullThrough);
}

export function siteFitsFilters(site, filters) {
  return (
    matchesLength(site, filters.lengthFt) &&
    matchesHookup(site, filters.hookup) &&
    matchesPullThrough(site, filters.pullOnly)
  );
}

export function siteState(site, stay, filters, selectedCode) {
  if (!siteFitsFilters(site, filters)) return 'filtered';
  if (isBookedForStay(site, stay.checkin, stay.checkout)) return 'booked';
  if (selectedCode && site.code === selectedCode) return 'selected';
  return 'available';
}

export function countAvailable(sites, stay, filters) {
  return sites.filter((site) => siteState(site, stay, filters, null) === 'available').length;
}

export function fallbackPhoto(site) {
  const group = hookupClass(site.type);
  if (site.code === 'MAGIC') return '/images/gazebo_fall.jpg';
  if (group === 'tent-dry') return '/images/canyon_day.jpg';
  if (site.pullThrough) return '/images/aerial_aloop.jpg';
  if (site.loop === 'A' || site.loop === 'B') return '/images/aerial_canyon_rim.jpg';
  return '/images/winter_sunset.jpg';
}
