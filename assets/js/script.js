/* Meiyaku Design: site behaviour (smooth anchors, nav highlight, reveals, endless auto-playing carousels, FAQ, footer curtain + marquee). */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = reduce ? 'auto' : 'smooth';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Run fn at most once per frame
  const onFrame = fn => {
    let queued = false;
    return () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; fn(); });
    };
  };

  // In-page links glide to their target (the footer link goes to the end of the page)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href'), el = id.length > 1 ? document.querySelector(id) : null;
    if (id.length > 1 && !el) return;
    e.preventDefault();
    const y = !el ? 0 : el.classList.contains('site-footer') ? document.documentElement.scrollHeight - innerHeight : el.getBoundingClientRect().top + scrollY - 72;
    scrollTo({ top: y, behavior });
  });

  // Nav highlight: the link whose section crosses a line 40% down the screen lights up.
  // At the very bottom of the page the last link ("Get in touch") wins.
  const navLinks = [...document.querySelectorAll('.nav-links a[href^="#"]:not([href="#"])')];
  const spyTargets = navLinks.map(a => {
    const el = document.querySelector(a.getAttribute('href'));
    // The footer can be pinned in place, so judge "contact" by its wrapper, which scrolls normally
    return el && el.classList.contains('site-footer') ? el.parentElement : el;
  });
  const spy = () => {
    const line = innerHeight * 0.4;
    let current = -1;
    spyTargets.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) current = i;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = spyTargets.length - 1;
    navLinks.forEach((a, i) => {
      const on = i === current;
      a.classList.toggle('is-current', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  };
  const spyOnFrame = onFrame(spy);
  addEventListener('scroll', spyOnFrame, { passive: true });
  addEventListener('resize', spyOnFrame);
  spy();

  // Reveal on scroll: stop observing once revealed
  const reveal = new IntersectionObserver((entries, obs) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('active'); obs.unobserve(e.target); }
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
  document.querySelectorAll('.reveal:not(.active)').forEach(el => reveal.observe(el));

  // Carousels: endless loop (a full set of copies on each side), neighbours peek in on both sides,
  // auto-advance every few seconds while on screen. Hover, touch, drag or focus pauses it for a while.
  const AUTOPLAY_MS = 4500;
  document.querySelectorAll('.carousel-article').forEach((article, ai) => {
    const slider = article.querySelector('.slider-container');
    const projectName = article.querySelector('h2')?.textContent.trim();
    const prev = article.querySelector('.carousel-prev');
    const next = article.querySelector('.carousel-next');
    const originals = [...slider.children];
    const n = originals.length;
    const looping = n > 1;

    if (looping) {
      const copy = li => {
        const c = li.cloneNode(true);
        c.classList.remove('is-active');
        c.setAttribute('aria-hidden', 'true');
        c.querySelectorAll('img').forEach(img => { img.alt = ''; });
        return c;
      };
      slider.prepend(...originals.map(copy));
      slider.append(...originals.map(copy));
    }
    const slides = [...slider.children];
    const gap = () => parseFloat(getComputedStyle(slider).columnGap) || 0;
    const step = () => slides[0].offsetWidth + gap();
    let activeIdx = looping ? n : 0;
    let down = false;

    // Slide i is centred when scrollLeft = i * step (the CSS padding centres the first slide)
    const home = () => { if (looping) slider.scrollTo({ left: (n + (activeIdx % n)) * step(), behavior: 'instant' }); };

    // Active slide = the one crossing the centre band. No scroll handler, no layout reads.
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        e.target.classList.toggle('is-active', e.isIntersecting);
        if (e.isIntersecting) activeIdx = slides.indexOf(e.target);
      }
    }, { root: slider, rootMargin: '0px -40% 0px -40%' });
    slides.forEach(s => io.observe(s));

    if (looping) {
      home();
      // Off-screen articles may not be laid out yet, so settle on the middle set again when first seen
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { home(); o.disconnect(); } }).observe(article);

      // Once scrolling settles in a copy set, jump (invisibly) to the identical slide in the middle set
      let settle = 0;
      slider.addEventListener('scroll', () => {
        clearTimeout(settle);
        settle = setTimeout(() => {
          if (down) return;
          const s = step();
          if (!s) return;
          const i = Math.round(slider.scrollLeft / s);
          if (i < n) slider.scrollTo({ left: slider.scrollLeft + n * s, behavior: 'instant' });
          else if (i >= 2 * n) slider.scrollTo({ left: slider.scrollLeft - n * s, behavior: 'instant' });
        }, 120);
      }, { passive: true });

      let lastW = innerWidth;
      addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; home(); } });
    }

    // Any interaction pauses auto-advance for a while
    let pausedUntil = 0, hovering = false, inView = false;
    const hold = () => { pausedUntil = Date.now() + 8000; };
    slider.addEventListener('pointerdown', hold);
    slider.addEventListener('wheel', hold, { passive: true });
    article.addEventListener('focusin', hold);
    article.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hovering = true; });
    article.addEventListener('pointerleave', () => { hovering = false; });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.5 }).observe(slider);

    if (looping && !reduce) {
      // Slightly different periods so five carousels never move in lockstep
      setInterval(() => {
        if (!inView || hovering || down || document.hidden || Date.now() < pausedUntil) return;
        slider.scrollBy({ left: step(), behavior: 'smooth' });
      }, AUTOPLAY_MS + ai * 400);
    }

    // Prev / next buttons
    if (projectName) {
      prev?.setAttribute('aria-label', `Previous ${projectName} image`);
      next?.setAttribute('aria-label', `Next ${projectName} image`);
    }
    prev?.addEventListener('click', () => { hold(); slider.scrollBy({ left: -step(), behavior }); });
    next?.addEventListener('click', () => { hold(); slider.scrollBy({ left: step(), behavior }); });

    // Mouse drag (touch uses native scrolling). Snap is paused while dragging, then eased to the nearest slide.
    let startX = 0, startLeft = 0, target = 0, raf = 0, timer = 0;
    slider.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; startX = e.clientX; startLeft = slider.scrollLeft; target = startLeft;
      clearTimeout(timer);
      slider.style.scrollSnapType = 'none';
      slider.setPointerCapture(e.pointerId);
    });
    slider.addEventListener('pointermove', e => {
      if (!down) return;
      target = startLeft - (e.clientX - startX) * 2.5;
      raf = raf || requestAnimationFrame(() => { slider.scrollLeft = target; raf = 0; });
    });
    const release = () => {
      if (!down) return;
      down = false;
      cancelAnimationFrame(raf); raf = 0;
      const c = slider.getBoundingClientRect(), mid = c.left + c.width / 2;
      let best = Infinity;
      for (const s of slides) {
        const r = s.getBoundingClientRect(), d = r.left + r.width / 2 - mid;
        if (Math.abs(d) < Math.abs(best)) best = d;
      }
      slider.scrollBy({ left: best, behavior });
      timer = setTimeout(() => { if (!down) slider.style.scrollSnapType = ''; }, reduce ? 0 : 500);
    };
    slider.addEventListener('pointerup', release);
    slider.addEventListener('pointercancel', release);
  });

  // FAQ: one open at a time
  document.querySelectorAll('.faq-q').forEach(btn => btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item'), open = !item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(i => { i.classList.remove('open'); i.querySelector('.faq-q').setAttribute('aria-expanded', 'false'); });
    item.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
  }));

  // Footer. Two separate jobs:
  //  1. Curtain: when the footer fits on one screen it is pinned with pure CSS (see .curtain) and the page above
  //     slides away to uncover it. Pinning is not scroll-driven JS, so it cannot lag. A footer taller than the
  //     screen just scrolls normally. JS only measures here, on load and resize.
  //  2. Marquee: the two big text lines drift in opposite directions. Copies are added so the line always fills the screen.
  const footer = document.querySelector('.site-footer');
  const wrap = footer && footer.parentElement;
  if (footer && wrap) {
    const tracks = [...footer.querySelectorAll('.fx-r, .fx-l')];
    const SPEED = 26; // px per second, deliberately slow
    const buildMarquee = () => {
      for (const t of tracks) {
        const first = t.firstElementChild, w = first && first.offsetWidth;
        if (!w) continue;
        const count = Math.max(3, Math.ceil(innerWidth / w) + 2);
        while (t.children.length < count) t.appendChild(first.cloneNode(true));
        while (t.children.length > count) t.lastElementChild.remove();
        t.style.setProperty('--n', count);
        t.style.setProperty('--dur', (w / SPEED).toFixed(1) + 's');
      }
    };

    // --p (0 -> 1) is how far the footer has been uncovered; it drives the soft fade/slide of the inner layers.
    const update = () => {
      const r = wrap.getBoundingClientRect();
      footer.style.setProperty('--p', clamp((innerHeight - r.top) / r.height, 0, 1).toFixed(3));
    };
    const onScroll = onFrame(update);

    // Phone browsers resize the viewport as the address bar hides, so judge "fits on one screen" against the
    // small viewport height (100svh), which does not change while scrolling.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    const screenH = () => probe.offsetHeight || innerHeight;

    const measure = () => {
      wrap.classList.remove('curtain', 'is-tall');
      wrap.style.height = '';
      const h = footer.offsetHeight;
      if (h > screenH() + 1) wrap.classList.add('is-tall');
      else { wrap.classList.add('curtain'); wrap.style.height = h + 'px'; }
    };

    if (!reduce) {
      let live = false;
      footer.style.setProperty('--p', 0);
      measure();
      buildMarquee();
      update();
      const refresh = onFrame(() => { measure(); buildMarquee(); update(); });
      // Height-only resizes (address bar) must not flip the footer between modes mid-scroll
      let lastW = innerWidth;
      addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; refresh(); } else onScroll(); });
      addEventListener('load', refresh);
      if (document.fonts) document.fonts.ready.then(refresh);
      // Listeners (and the marquee, see CSS) only run while the footer is near the viewport
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting === live) return;
        live = e.isIntersecting;
        footer.classList.toggle('live', live);
        if (live) { update(); addEventListener('scroll', onScroll, { passive: true }); }
        else removeEventListener('scroll', onScroll);
      }, { rootMargin: '0px 0px 15% 0px' }).observe(wrap);
    }
  }
})();
