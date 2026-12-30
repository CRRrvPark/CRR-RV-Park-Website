import {
  countMatching,
  hookupClass,
  hookupLabel,
  isStaffOnly,
  nightlyRate,
  siteState,
} from '/scripts/park-map-booking.js';
import { fireflyNudge } from '/scripts/firefly-handoff.js?v=2';

const sites = JSON.parse(document.getElementById('lpm-sites').textContent);
const fireflyUrl = document.getElementById('lpm-firefly-url').textContent.trim();
const overlay = document.getElementById('lpm-overlay');
const tooltip = document.getElementById('lpm-tooltip');
const countEl = document.getElementById('lpm-count');
const drawer = document.getElementById('lpm-drawer');
const drawerBody = document.getElementById('lpm-drawer-body');
const lengthEl = document.getElementById('lpm-length');
const hookupEl = document.getElementById('lpm-hookup');
const pullEl = document.getElementById('lpm-pull');

const state = {
  selected: null,
};

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function currentFilters() {
  return {
    lengthFt: Number(lengthEl.value) || 0,
    hookup: hookupEl.value || 'all',
    pullOnly: pullEl.checked,
  };
}

function siteByCode(code) {
  return sites.find((site) => site.code === code);
}

function renderMap() {
  const filters = currentFilters();
  overlay.innerHTML = '';
  for (const site of sites) {
    const status = siteState(site, filters, state.selected);
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', `lpm-site lpm-site-${status}`);
    group.setAttribute('data-code', site.code);
    group.setAttribute('tabindex', status === 'filtered' ? '-1' : '0');
    group.setAttribute('role', 'button');
    group.setAttribute('aria-label', `Site ${site.code}`);

    const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    polygon.setAttribute('points', site.points);
    const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    label.setAttribute('x', String(site.labelX));
    label.setAttribute('y', String(site.labelY));
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'central');
    label.textContent = site.code;
    group.append(polygon, label);
    overlay.append(group);
  }

  const matching = countMatching(sites, filters);
  countEl.textContent = `${matching} sites match these filters`;
}

function showTooltip(site, event) {
  const length = site.length ? `${site.length} ft max` : 'Tent site';
  tooltip.hidden = false;
  tooltip.innerHTML = `<strong>Site ${escapeHtml(site.code)}</strong><span>${escapeHtml(hookupLabel(site.type))}</span><span>${escapeHtml(length)}</span>`;
  const map = document.getElementById('lpm-map').getBoundingClientRect();
  const x = Math.min(event.clientX - map.left + 12, map.width - 180);
  const y = Math.min(event.clientY - map.top + 12, map.height - 90);
  tooltip.style.left = `${Math.max(8, x)}px`;
  tooltip.style.top = `${Math.max(8, y)}px`;
}

function hideTooltip() {
  tooltip.hidden = true;
}

function photoMarkup(site) {
  if (!site.heroImage) return '';
  return `<img class="lpm-photo" src="${escapeHtml(site.heroImage)}" alt="Site ${escapeHtml(site.code)} at Crooked River Ranch RV Park" width="640" height="320" loading="lazy" />`;
}

function openDrawer(site) {
  state.selected = site.code;
  drawer.hidden = false;
  const length = site.length ? `${site.length} ft max` : 'Tent site';
  const amp = site.amp ? `${site.amp} amp` : 'No electric hookup';
  const hookup = hookupClass(site.type);
  const rate = nightlyRate(site);
  const staff = isStaffOnly(site);
  const nudge = fireflyNudge({ hookup, siteCode: site.code });
  const note = staff
    ? `<p class="lpm-fine">${escapeHtml(site.statusNote || 'Call the RV park office at 541-923-1441 to book this site.')}</p>`
    : `<p class="firefly-nudge">${escapeHtml(nudge)}</p>`;
  const action = staff
    ? `<a class="btn-p" href="tel:5419231441" data-cta="park_map_call_office">Call 541-923-1441</a>`
    : `<a class="btn-p" href="${escapeHtml(fireflyUrl)}" data-cta="park_map_book_site" data-firefly-nudge="${escapeHtml(nudge)}">Book on Firefly</a>`;

  drawerBody.innerHTML = `
    <div class="lpm-drawer-scroll">
      ${photoMarkup(site)}
      <p class="lpm-kicker">Loop ${escapeHtml(site.loop)}</p>
      <h2>Site ${escapeHtml(site.code)}</h2>
      <ul class="lpm-specs">
        <li>${escapeHtml(hookupLabel(site.type))}</li>
        <li>${escapeHtml(length)}</li>
        <li>${escapeHtml(amp)}</li>
        <li>${site.pullThrough ? 'Pull-through' : 'Back-in'}</li>
        <li>$${rate}/night</li>
      </ul>
      <p class="lpm-fine">This map shows the RV park layout. Open sites and dates are on Firefly.</p>
      ${note}
    </div>
    ${action}
  `;
  renderMap();
}

function closeDrawer() {
  drawer.hidden = true;
  state.selected = null;
  renderMap();
}

function onSiteActivate(code) {
  const site = siteByCode(code);
  if (!site) return;
  const status = siteState(site, currentFilters(), state.selected);
  if (status === 'filtered') return;
  openDrawer(site);
}

overlay.addEventListener('pointermove', (event) => {
  const group = event.target.closest('.lpm-site');
  if (!group) {
    hideTooltip();
    return;
  }
  showTooltip(siteByCode(group.getAttribute('data-code')), event);
});
overlay.addEventListener('pointerleave', hideTooltip);
overlay.addEventListener('click', (event) => {
  const group = event.target.closest('.lpm-site');
  if (group) onSiteActivate(group.getAttribute('data-code'));
});
overlay.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const group = event.target.closest('.lpm-site');
  if (!group) return;
  event.preventDefault();
  onSiteActivate(group.getAttribute('data-code'));
});

document.getElementById('lpm-close').addEventListener('click', closeDrawer);

for (const el of [lengthEl, hookupEl, pullEl]) {
  el.addEventListener('change', () => {
    if (state.selected) {
      const site = siteByCode(state.selected);
      if (!site || siteState(site, currentFilters(), null) === 'filtered') closeDrawer();
      else renderMap();
    } else {
      renderMap();
    }
  });
}

const params = new URLSearchParams(window.location.search);
const hookup = params.get('site') || params.get('hookup') || 'all';
const length = params.get('length') || '';
if (['full-hookup', 'water-electric', 'tent-dry', 'all'].includes(hookup)) hookupEl.value = hookup;
if (length) lengthEl.value = length;
renderMap();
