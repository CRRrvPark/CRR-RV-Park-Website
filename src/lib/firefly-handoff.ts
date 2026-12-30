/**
 * Firefly cannot pre-fill dates, unit type, or a site number.
 * These strings use the labels on the live reserve form.
 */
export const FIREFLY_UNIT_TYPE_LABEL = 'UNIT TYPE';
export const FIREFLY_RV_SITE = 'RV Site';
export const FIREFLY_TENT_SITE = 'Tent Site';
export const FIREFLY_ARRIVING = 'ARRIVING';
export const FIREFLY_DEPARTING = 'DEPARTING';
export const FIREFLY_SEARCH = 'SEARCH AVAILABILITY';

export type FireflyHookup = 'full-hookup' | 'water-electric' | 'tent-dry' | string;

export function fireflyUnitLabel(hookup: FireflyHookup | null | undefined): string {
  if (hookup === 'tent-dry' || hookup === 'tent' || hookup === 'dry-camp') {
    return FIREFLY_TENT_SITE;
  }
  return FIREFLY_RV_SITE;
}

export function fireflyNudge(options: {
  hookup?: FireflyHookup | null;
  siteCode?: string | null;
} = {}): string {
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
