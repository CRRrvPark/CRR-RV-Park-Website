/** Same Firefly labels as src/lib/firefly-handoff.ts. Keep these in sync. */
export const FIREFLY_UNIT_TYPE_LABEL = 'UNIT TYPE';
export const FIREFLY_RV_SITE = 'RV Site';
export const FIREFLY_TENT_SITE = 'Tent Site';
export const FIREFLY_ARRIVING = 'ARRIVING';
export const FIREFLY_DEPARTING = 'DEPARTING';
export const FIREFLY_SEARCH = 'SEARCH AVAILABILITY';

export function fireflyUnitLabel(hookup) {
  if (hookup === 'tent-dry' || hookup === 'tent' || hookup === 'dry-camp') {
    return FIREFLY_TENT_SITE;
  }
  return FIREFLY_RV_SITE;
}

export function fireflyNudge(options = {}) {
  const unit = fireflyUnitLabel(options.hookup);
  const parts = [
    `On the next screen, choose ${unit} under ${FIREFLY_UNIT_TYPE_LABEL}, then your ${FIREFLY_ARRIVING} and ${FIREFLY_DEPARTING} dates, then ${FIREFLY_SEARCH}.`,
  ];
  if (options.hookup === 'full-hookup' || options.hookup === 'water-electric') {
    parts.push('Firefly lists both full hookup and water & electric as RV Site. After you search, pick a site with the hookups you want.');
  }
  if (options.siteCode) {
    parts.push(`Look for Site ${options.siteCode}.`);
  }
  return parts.join(' ');
}
