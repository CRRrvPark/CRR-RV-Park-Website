/**
 * Park map explore helpers.
 * Guests check open sites on Firefly.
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

export function isStaffOnly(site) {
  return site.status === 'staff_only';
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

export function siteState(site, filters, selectedCode) {
  if (!siteFitsFilters(site, filters)) return 'filtered';
  if (selectedCode && site.code === selectedCode) return 'selected';
  if (isStaffOnly(site)) return 'office';
  return 'open';
}

export function countMatching(sites, filters) {
  return sites.filter((site) => siteFitsFilters(site, filters)).length;
}
