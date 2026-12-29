/* ============================================
   CROOKED RIVER RANCH RV PARK — Shared JS
   ============================================ */

(function () {
  'use strict';

  /* ---- NAV: scroll background ---- */
  const nav = document.querySelector('nav');
  if (nav) {
    const onScroll = () => {
      nav.classList.toggle('scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---- HAMBURGER toggle ---- */
  const hamburger = document.querySelector('.hamburger');
  const navLinks = document.querySelector('.nav-links');
  function setMenu(open) {
    if (!hamburger || !navLinks) return;
    navLinks.classList.toggle('open', open);
    hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
    hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (hamburger && navLinks) {
    hamburger.addEventListener('click', () => {
      setMenu(!navLinks.classList.contains('open'));
    });
    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => setMenu(false));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setMenu(false);
    });
  }

  /* ---- REVEAL on scroll (IntersectionObserver) ---- */
  const reveals = document.querySelectorAll('.reveal');
  if (reveals.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach(e => {
          if (e.isIntersecting) {
            e.target.classList.add('visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    reveals.forEach(el => io.observe(el));
  } else {
    // Fallback: show everything
    reveals.forEach(el => el.classList.add('visible'));
  }

  /* ---- FORM handler (Netlify Forms via AJAX) ---- */
  document.querySelectorAll('#contact-form').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('.btn-sub');
      var origText = btn.textContent;
      btn.textContent = 'Sending…';
      btn.disabled = true;

      fetch('/__forms.html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString()
      })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        btn.textContent = 'Message Sent ✓';
        btn.style.background = '#16a34a';
        var hp = form.querySelector('[name="bot-field"]');
        if (!(hp && hp.value) && typeof window.crrTrack === 'function') {
          window.crrTrack('contact_form_submit', {
            form_id: form.id || 'contact-form',
            form_name: form.getAttribute('name') || 'contact',
          });
        }
        form.reset();
        setTimeout(function () {
          btn.textContent = origText;
          btn.style.background = '';
          btn.disabled = false;
        }, 4000);
      })
      .catch(function (err) {
        console.error('Form submission error:', err);
        btn.textContent = 'Error — Try Again';
        btn.style.background = '#dc2626';
        setTimeout(function () {
          btn.textContent = origText;
          btn.style.background = '';
          btn.disabled = false;
        }, 3500);
      });
    });
  });

  /* ---- Broken Firefly sign-in URLs → working reserve URL ---- */
  (function () {
    var broken = 'signin/' + ['AQAAAAAA', '9T9Yop9j'].join('');
    var working = 'https://app.fireflyreservations.com/reserve/property/CROOKEDRIVERRANCHRVPARK';
    document.querySelectorAll('a[href*="' + broken + '"]').forEach(function (a) {
      a.setAttribute('href', working);
    });
  })();

  /* ---- COLLAPSIBLE SECTION toggles ---- */
  document.querySelectorAll('.ag-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const detail = btn.nextElementSibling;
      if (detail.classList.contains('open')) {
        detail.style.maxHeight = '0';
        detail.classList.remove('open');
        btn.classList.remove('open');
        btn.textContent = 'Read more';
      } else {
        detail.style.maxHeight = detail.scrollHeight + 'px';
        detail.classList.add('open');
        btn.classList.add('open');
        btn.textContent = 'Show less';
      }
    });
  });

  /* ---- CHECK AVAILABILITY → Firefly ---- */
  const availForm = document.getElementById('check-availability');
  if (availForm) {
    const checkin = availForm.querySelector('#avail-checkin');
    const checkout = availForm.querySelector('#avail-checkout');
    const iso = (d) => d.toISOString().slice(0, 10);
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86400000);
    const dayAfter = new Date(today.getTime() + 2 * 86400000);
    if (checkin && !checkin.value) {
      checkin.min = iso(today);
      checkin.value = iso(tomorrow);
    }
    if (checkout && !checkout.value) {
      checkout.min = iso(tomorrow);
      checkout.value = iso(dayAfter);
    }
    const mapLink = document.getElementById('avail-map-link');
    const siteType = availForm.querySelector('#avail-type');
    const updateMapLink = () => {
      if (!mapLink) return;
      const url = new URL('/park-map', window.location.origin);
      if (checkin && checkin.value) url.searchParams.set('checkin', checkin.value);
      if (checkout && checkout.value) url.searchParams.set('checkout', checkout.value);
      if (siteType && siteType.value) url.searchParams.set('site', siteType.value);
      mapLink.setAttribute('href', url.pathname + url.search);
    };
    updateMapLink();
    if (checkin && checkout) {
      checkin.addEventListener('change', () => {
        checkout.min = checkin.value || iso(tomorrow);
        if (checkout.value && checkout.value <= checkin.value) {
          const next = new Date(checkin.value + 'T12:00:00');
          next.setDate(next.getDate() + 1);
          checkout.value = iso(next);
        }
        updateMapLink();
      });
      checkout.addEventListener('change', updateMapLink);
    }
    if (siteType) siteType.addEventListener('change', updateMapLink);
    availForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = new URL(availForm.getAttribute('action'), window.location.origin);
      const data = new FormData(availForm);
      const arrival = String(data.get('arrival') || '');
      const departure = String(data.get('departure') || '');
      const site = String(data.get('site') || '');
      if (arrival) url.searchParams.set('ArrivalDate', arrival);
      if (departure) url.searchParams.set('DepartureDate', departure);
      if (site === 'tent-dry') url.searchParams.set('UnitType', 'T');
      else if (site === 'full-hookup' || site === 'water-electric') url.searchParams.set('UnitType', 'RV');
      const hop = document.createElement('a');
      hop.href = url.toString();
      hop.rel = 'noopener';
      document.body.appendChild(hop);
      hop.click();
      hop.remove();
    });
  }

  /* ---- ACTIVE NAV LINK highlight ---- */
  const path = (window.location.pathname.replace(/\/+$/, '') || '/');
  document.querySelectorAll('.nav-links a:not(.nav-cta), .nav-tools a.nav-cta').forEach(a => {
    let href = a.getAttribute('href') || '';
    href = href.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    if (href === '/index') href = '/';
    if (href === path) a.classList.add('active');
  });

})();
