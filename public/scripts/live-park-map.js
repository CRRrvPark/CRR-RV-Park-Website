import {
  countAvailable,
  fallbackPhoto,
  hookupLabel,
  isStaffOnly,
  nightlyRate,
  nightsBetween,
  siteState,
} from '/scripts/park-map-booking.js';

const sites = JSON.parse(document.getElementById('lpm-sites').textContent);
const overlay = document.getElementById('lpm-overlay');
const tooltip = document.getElementById('lpm-tooltip');
const countEl = document.getElementById('lpm-count');
const drawer = document.getElementById('lpm-drawer');
const drawerBody = document.getElementById('lpm-drawer-body');
const checkinEl = document.getElementById('lpm-checkin');
const checkoutEl = document.getElementById('lpm-checkout');
const lengthEl = document.getElementById('lpm-length');
const hookupEl = document.getElementById('lpm-hookup');
const pullEl = document.getElementById('lpm-pull');

const state = {
  selected: null,
  view: 'map',
};

function iso(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function defaultStay() {
  const start = new Date();
  start.setDate(start.getDate() + 3);
  const end = new Date(start);
  end.setDate(start.getDate() + 2);
  return { checkin: iso(start), checkout: iso(end) };
}

function readQuery() {
  const params = new URLSearchParams(window.location.search);
  const fallback = defaultStay();
  const checkin = params.get('checkin') || params.get('arrival') || fallback.checkin;
  const checkout = params.get('checkout') || params.get('departure') || fallback.checkout;
  const hookup = params.get('site') || params.get('hookup') || 'all';
  const length = params.get('length') || '';
  return { checkin, checkout, hookup, length };
}

function currentStay() {
  return { checkin: checkinEl.value, checkout: checkoutEl.value };
}

function currentFilters() {
  return {
    lengthFt: Number(lengthEl.value) || 0,
    hookup: hookupEl.value || 'all',
    pullOnly: pullEl.checked,
  };
}

function money(amount) {
  return `$${amount.toFixed(0)}`;
}

function siteByCode(code) {
  return sites.find((site) => site.code === code);
}

function renderMap() {
  const stay = currentStay();
  const filters = currentFilters();
  overlay.innerHTML = '';
  for (const site of sites) {
    const status = siteState(site, stay, filters, state.selected);
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('class', `lpm-site lpm-site-${status}`);
    group.setAttribute('data-code', site.code);
    group.setAttribute('tabindex', status === 'available' || status === 'selected' ? '0' : '-1');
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

  const available = countAvailable(sites, stay, filters);
  countEl.textContent = `${available} of 109 sites available for your dates`;
}

function showTooltip(site, event) {
  const rate = nightlyRate(site);
  const length = site.length ? `${site.length} ft max` : 'Tent site';
  const status = siteState(site, currentStay(), currentFilters(), state.selected);
  const statusLabel = status === 'booked'
    ? (isStaffOnly(site) ? 'Office booking only' : 'Booked for these dates')
    : status === 'filtered'
      ? 'Doesn’t match your filters'
      : `${money(rate)}/night`;
  tooltip.hidden = false;
  tooltip.innerHTML = `<strong>Site ${site.code}</strong><span>${hookupLabel(site.type)}</span><span>${length}</span><span>${statusLabel}</span>`;
  const map = document.getElementById('lpm-map').getBoundingClientRect();
  const x = Math.min(event.clientX - map.left + 12, map.width - 180);
  const y = Math.min(event.clientY - map.top + 12, map.height - 90);
  tooltip.style.left = `${Math.max(8, x)}px`;
  tooltip.style.top = `${Math.max(8, y)}px`;
}

function hideTooltip() {
  tooltip.hidden = true;
}

function photoFor(site) {
  return site.heroImage || fallbackPhoto(site);
}

function pricingBlock(site) {
  const nights = nightsBetween(checkinEl.value, checkoutEl.value);
  const rate = nightlyRate(site);
  const stayTotal = rate * nights;
  return `
    <dl class="lpm-price">
      <div><dt>${money(rate)} × ${nights} night${nights === 1 ? '' : 's'}</dt><dd>${money(stayTotal)}</dd></div>
      <div><dt>Reservation fee</dt><dd>$6</dd></div>
      <div><dt>Resort fees</dt><dd>None</dd></div>
      <div class="lpm-price-total"><dt>Preview total before tax</dt><dd>${money(stayTotal + 6)}</dd></div>
    </dl>
    <p class="lpm-fine">Tax is added at booking. No surprise resort fees.</p>
  `;
}

function openDrawer(site) {
  state.selected = site.code;
  state.view = 'detail';
  drawer.hidden = false;
  const length = site.length ? `${site.length} ft` : 'Tent site';
  const amp = site.amp ? `${site.amp} amp` : 'No electric';
  drawerBody.innerHTML = `
    <img class="lpm-photo" src="${photoFor(site)}" alt="Site ${site.code} at Crooked River Ranch RV Park" width="640" height="320" />
    <p class="lpm-kicker">Loop ${site.loop}</p>
    <h2>Site ${site.code}</h2>
    <ul class="lpm-specs">
      <li>${hookupLabel(site.type)}</li>
      <li>${length} max rig</li>
      <li>${amp}</li>
      <li>${site.pullThrough ? 'Pull-through' : 'Back-in'}</li>
    </ul>
    ${pricingBlock(site)}
    <button type="button" class="btn-p lpm-reserve" id="lpm-reserve">Reserve Site ${site.code} Here →</button>
  `;
  drawerBody.querySelector('#lpm-reserve').addEventListener('click', () => openCheckout(site));
  renderMap();
}

function openCheckout(site) {
  state.view = 'checkout';
  const lengthValue = lengthEl.value || (site.length ? String(site.length) : '');
  drawerBody.innerHTML = `
    <p class="lpm-kicker">On-site checkout preview</p>
    <h2>Reserve Site ${site.code}</h2>
    <p class="lpm-fine">${checkinEl.value} to ${checkoutEl.value}. You stay on crookedriverranchrv.com for this preview.</p>
    <form id="lpm-checkout-form" class="lpm-checkout">
      <label>Name <input name="name" required autocomplete="name" /></label>
      <label>Email <input name="email" type="email" required autocomplete="email" /></label>
      <label>Phone <input name="phone" type="tel" required autocomplete="tel" /></label>
      <label>RV type
        <select name="rvType">
          <option>Travel trailer</option>
          <option>Fifth wheel</option>
          <option>Motorhome</option>
          <option>Van</option>
          <option>Tent</option>
        </select>
      </label>
      <label>RV length
        <input name="rvLength" value="${lengthValue}" inputmode="numeric" />
      </label>
      <label>Pets
        <select name="pets">
          <option value="0">No pets</option>
          <option value="1">1 pet</option>
          <option value="2">2 pets</option>
        </select>
      </label>
      <fieldset class="lpm-pay">
        <legend>Demo Payment Preview</legend>
        <p>Preview Only · No Real Payment Processed</p>
        <div class="lpm-pay-card" aria-hidden="true">
          <span>Card number</span>
          <strong>•••• •••• •••• 4242</strong>
          <span>Expiry 12/30 · CVC •••</span>
        </div>
      </fieldset>
      ${pricingBlock(site)}
      <button type="submit" class="btn-p">Complete Demo Booking</button>
    </form>
  `;
  drawerBody.querySelector('#lpm-checkout-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    showConfirmation(site, String(form.get('name') || 'Guest'));
  });
}

function showConfirmation(site, name) {
  state.view = 'confirm';
  const code = `CRR-DEMO-${site.code}-${checkinEl.value.replaceAll('-', '')}`;
  drawerBody.innerHTML = `
    <p class="lpm-kicker">Demo confirmation</p>
    <h2>You’re set, ${escapeHtml(name.split(' ')[0] || 'Guest')}.</h2>
    <p>This preview did not charge a card or create a real reservation.</p>
    <dl class="lpm-confirm">
      <div><dt>Confirmation</dt><dd>${code}</dd></div>
      <div><dt>Site</dt><dd>${site.code}</dd></div>
      <div><dt>Dates</dt><dd>${checkinEl.value} to ${checkoutEl.value}</dd></div>
      <div><dt>Check-in</dt><dd>14875 Hays Rd, Terrebonne, OR 97760<br />Check-in 2:00 PM</dd></div>
    </dl>
    <a class="btn-p" href="/guest">Open the Guest App</a>
  `;
}

function closeDrawer() {
  drawer.hidden = true;
  state.selected = null;
  state.view = 'map';
  renderMap();
}

function showUnavailable(site, status) {
  state.selected = null;
  state.view = 'detail';
  drawer.hidden = false;
  const reason = status === 'filtered'
    ? 'This site doesn’t match the length, hookup, or pull-through filters you picked.'
    : isStaffOnly(site)
      ? 'This site is booked through the office. Call 541-923-1441.'
      : 'This site is booked for the dates you chose.';
  drawerBody.innerHTML = `
    <p class="lpm-kicker">Loop ${site.loop}</p>
    <h2>Site ${site.code}</h2>
    <p>${reason}</p>
    <p class="lpm-fine">${hookupLabel(site.type)}${site.length ? ` · ${site.length} ft max` : ''}</p>
  `;
  renderMap();
}

function onSiteActivate(code) {
  const site = siteByCode(code);
  if (!site) return;
  const status = siteState(site, currentStay(), currentFilters(), state.selected);
  if (status === 'available' || status === 'selected') openDrawer(site);
  else showUnavailable(site, status);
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

function syncFromControls() {
  if (checkoutEl.value && checkinEl.value && checkoutEl.value <= checkinEl.value) {
    const next = new Date(`${checkinEl.value}T12:00:00`);
    next.setDate(next.getDate() + 1);
    checkoutEl.value = iso(next);
  }
  if (state.selected) {
    const site = siteByCode(state.selected);
    const status = siteState(site, currentStay(), currentFilters(), null);
    if (status !== 'available') closeDrawer();
    else if (state.view === 'detail') openDrawer(site);
    else renderMap();
  } else {
    renderMap();
  }
}

for (const el of [checkinEl, checkoutEl, lengthEl, hookupEl, pullEl]) {
  el.addEventListener('change', syncFromControls);
}

const query = readQuery();
checkinEl.min = iso(new Date());
checkinEl.value = query.checkin;
checkoutEl.value = query.checkout;
if (['full-hookup', 'water-electric', 'tent-dry', 'all'].includes(query.hookup)) hookupEl.value = query.hookup;
if (query.length) lengthEl.value = query.length;
renderMap();
