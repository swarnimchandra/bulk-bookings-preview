// Bulk Bookings page behaviour. Plain JS, no dependencies.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { size: 50, region: 'in', email: 'bulkbooking@district.in' };

// 1. Hero group-size picker: count-up number + a personality caption per size.
// Placeholder copy until the team confirms "what you get at this size" tiers.
const QUIPS = {
  10: 'A proper gang. Someone is definitely running late.',
  25: 'Officially too many for one cab. Or one group photo.',
  50: 'That’s a crowd. Expect at least three “where are you?” calls.',
  100: 'One booking, a hundred people. You’re basically a promoter now.',
  500: 'You’re not booking tickets anymore. You’re bringing the crowd.',
};
(function () {
  const buttons = [...document.querySelectorAll('.bk-size')];
  const countEl = document.querySelector('[data-count]');
  const planLabel = document.querySelector('[data-plan-label]');
  const quip = document.querySelector('[data-quip]');
  if (!buttons.length) return;
  const TOTAL = 500;

  let shown = 0;
  let raf = 0;
  function animateCount(to) {
    cancelAnimationFrame(raf);
    const from = shown;
    const start = performance.now();
    const dur = reduceMotion ? 0 : 500;
    const step = (now) => {
      const t = dur ? Math.min(1, (now - start) / dur) : 1;
      const eased = 1 - Math.pow(1 - t, 3);
      shown = Math.round(from + (to - from) * eased);
      countEl.textContent = to >= TOTAL && t === 1 ? '500+' : String(shown);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function setSize(n) {
    state.size = n;
    buttons.forEach((b) => {
      const sel = Number(b.dataset.size) === n;
      b.classList.toggle('is-selected', sel);
      b.setAttribute('aria-pressed', String(sel));
    });
    planLabel.textContent = `${n >= TOTAL ? '500+' : n} people`;
    if (quip) {
      quip.textContent = QUIPS[n] || '';
      quip.classList.remove('is-swapping');
      void quip.offsetWidth;
      quip.classList.add('is-swapping');
    }
    animateCount(n);
  }

  buttons.forEach((b) => b.addEventListener('click', () => setSize(Number(b.dataset.size))));
  setSize(state.size);
})();

// 3. Who it's for: accordion, one row open at a time.
(function () {
  const items = [...document.querySelectorAll('.bk-acc__item')];
  if (!items.length) return;
  function setOpen(item, open) {
    item.classList.toggle('is-open', open);
    item.querySelector('.bk-acc__toggle').setAttribute('aria-expanded', String(open));
    const panel = item.querySelector('.bk-acc__panel');
    panel.inert = !open;
  }
  items.forEach((item) => {
    item.querySelector('.bk-acc__toggle').addEventListener('click', () => {
      // Like Stripe: one row is always open; clicking the open row does nothing.
      if (item.classList.contains('is-open')) return;
      items.forEach((other) => setOpen(other, other === item));
    });
  });
})();

// 5. Contact: region toggle (ARIA radio group) + call-back form.
// TODO: confirm these city lists with the business.
const CITIES = {
  in: ['Bengaluru', 'Chennai', 'Delhi NCR', 'Hyderabad', 'Kolkata', 'Mumbai', 'Pune', 'Other'],
  ae: ['Abu Dhabi', 'Dubai', 'Sharjah', 'Other'],
};
(function () {
  const opts = [...document.querySelectorAll('.bk-region__opt')];
  const city = document.querySelector('[data-city-select]');
  if (!opts.length) return;
  function fillCities() {
    if (!city) return;
    city.querySelectorAll('option:not([disabled])').forEach((o) => o.remove());
    CITIES[state.region].forEach((name) => city.add(new Option(name, name)));
    city.selectedIndex = 0;
  }
  function select(opt, focus) {
    opts.forEach((o) => {
      const on = o === opt;
      o.setAttribute('aria-checked', String(on));
      o.tabIndex = on ? 0 : -1;
    });
    state.region = opt.dataset.region;
    state.email = opt.dataset.email;
    fillCities();
    if (focus) opt.focus();
  }
  opts.forEach((opt, i) => {
    opt.addEventListener('click', () => select(opt));
    opt.addEventListener('keydown', (e) => {
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        select(opts[(i + dir + opts.length) % opts.length], true);
      }
    });
  });
  fillCities();
})();

// No backend yet: a valid submission opens a pre-filled email to the selected
// region's Corporate Sales inbox. Swap for a real endpoint when one exists.
(function () {
  const form = document.querySelector('[data-callback-form]');
  if (!form) return;
  const status = form.querySelector('[data-form-status]');
  const fields = [...form.elements].filter((el) => el.name);
  const headcount = form.elements.namedItem('headcount');
  document.querySelector('[data-plan-link]')?.addEventListener('click', () => {
    if (headcount.value === '' && !headcount.validity.badInput && state.size < 500) {
      headcount.value = String(state.size);
      headcount.removeAttribute('aria-invalid');
    }
  });
  fields.forEach((el) => el.addEventListener('input', () => el.removeAttribute('aria-invalid')));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    fields.forEach((el) => {
      const ok = el.value.trim() !== '' && el.checkValidity();
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok && !firstBad) firstBad = el;
    });
    if (firstBad) {
      status.textContent = firstBad === headcount
        ? 'Enter a head count of at least 1 person, using a whole number.'
        : 'Please fill in all the fields.';
      firstBad.focus();
      return;
    }
    const v = Object.fromEntries(fields.map((el) => [el.name, el.value.trim()]));
    const size = Number(v.headcount);
    const subject = `Call back request - ${v.category} - ${size} ${size === 1 ? 'person' : 'people'}`;
    const body = [
      `Name: ${v.name}`, `Email: ${v.email}`, `Phone: ${v.phone}`,
      `Category: ${v.category}`, `City: ${v.city}`, `Head count: ${size}`, '', v.message,
    ].join('\n');
    window.location.href = `mailto:${state.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    status.textContent = `Opening your email app to send this to ${state.email}.`;
  });
})();

// Coordinate the scroll indicator, section links and sticky CTA.
(function () {
  const navCTA = document.querySelector('.nav__cta');
  const heroCTA = document.querySelector('.bulk-hero__copy .btn-primary');
  const nav = navCTA.closest('nav');
  const navLinks = nav.querySelector('.nav__links');
  const sectionLinks = [...navLinks.querySelectorAll('a[href^="#"]')];
  const sections = sectionLinks.map((link) => document.getElementById(link.hash.slice(1)));
  let activeLink = null;
  let destination = null;
  let scrollSettleTimer;

  function highlight(nextLink) {
    if (nextLink) {
      const bounds = nextLink.getBoundingClientRect();
      navLinks.style.setProperty('--nav-indicator-left', (bounds.left - navLinks.getBoundingClientRect().left) + 'px');
      navLinks.style.setProperty('--nav-indicator-width', bounds.width + 'px');
    }
    if (nextLink === activeLink) return;
    activeLink?.removeAttribute('aria-current');
    nextLink?.setAttribute('aria-current', 'location');
    activeLink = nextLink;
  }

  function updateNav() {
    const navBottom = nav.getBoundingClientRect().bottom;
    navCTA.hidden = heroCTA.getBoundingClientRect().bottom > navBottom;

    const sectionLine = navBottom + 1;
    const activeIndex = sections.at(-1).getBoundingClientRect().bottom > sectionLine
      ? sections.findLastIndex((section) => section.getBoundingClientRect().top <= sectionLine)
      : -1;
    highlight(destination ? sectionLinks[sections.indexOf(destination)] ?? null : sectionLinks[activeIndex] ?? null);
  }

  function resumeScrollTracking() {
    clearTimeout(scrollSettleTimer);
    if (!destination) return;
    destination = null;
    updateNav();
  }

  function scheduleScrollTracking() {
    clearTimeout(scrollSettleTimer);
    scrollSettleTimer = setTimeout(resumeScrollTracking, 180);
  }

  document.querySelectorAll('.nav a[href^="#"], a[href="#contact"]').forEach((link) => {
    const hash = link.hash;
    const section = document.getElementById(hash.slice(1));
    if (!section) return;
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      destination = section;
      updateNav();
      scheduleScrollTracking();
      if (window.location.hash !== hash) history.pushState(null, '', hash);
      section.focus({ preventScroll: true });
      section.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth' });
    });
  });

  window.addEventListener('scroll', () => {
    if (destination) scheduleScrollTracking();
    updateNav();
  }, { passive: true });
  window.addEventListener('wheel', resumeScrollTracking, { passive: true });
  window.addEventListener('touchmove', resumeScrollTracking, { passive: true });
  window.addEventListener('popstate', resumeScrollTracking);
  window.addEventListener('resize', updateNav);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(updateNav);
    observer.observe(document.querySelector('.bulk-hero'));
    observer.observe(nav);
    sectionLinks.forEach((link) => observer.observe(link));
    sections.forEach((section) => observer.observe(section));
  }
  updateNav();
})();

// Scroll reveal: same behaviour as the Publisher page.
(function () {
  const items = document.querySelectorAll('[data-reveal]');
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js-reveal');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-revealed');
      io.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  items.forEach((el) => io.observe(el));
})();
