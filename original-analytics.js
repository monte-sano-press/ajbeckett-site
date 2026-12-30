(function () {
  'use strict';
  const page = 'original';
  const seen = new Set();
  const emit = (name, params = {}) => {
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, {page_id: page, ...params});
    }
  };
  const once = (key, name, params) => {
    if (seen.has(key)) return;
    seen.add(key);
    emit(name, params);
  };
  const cards = [...document.querySelectorAll('.sale-grid .sale-edition')];
  const targets = [];
  [['.sale-hero','hero'], ['#shop','shop'], ['#true-story','true_story']].forEach(([selector, section]) => {
    const el = document.querySelector(selector);
    if (el) targets.push([el, {section_id: section}]);
  });
  cards.forEach(card => {
    const edition = card.dataset.edition;
    if (!edition) return;
    targets.push([card, {section_id: 'edition', edition, cover_version: 'original'}]);
    const checkout = card.querySelector('.sale-checkout');
    if (checkout) checkout.addEventListener('click', () => {
      emit('begin_checkout', {edition, cover_version: 'original', transport_type: 'beacon'});
    });
    let timer;
    let activeMethod;
    const start = method => {
      if (timer || seen.has('qualified:' + edition)) return;
      activeMethod = method;
      timer = setTimeout(() => {
        once('qualified:' + edition, 'edition_engagement', {
          edition, cover_version: 'original', interaction_method: activeMethod
        });
      }, 1000);
    };
    const stop = () => { clearTimeout(timer); timer = null; };
    card.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') {
        once('engage:' + edition + ':hover', 'engage', {element_id: edition, interaction_method: 'hover'});
        start('hover');
      }
    });
    card.addEventListener('pointerleave', stop);
    card.addEventListener('focusin', e => {
      if (!e.target.matches(':focus-visible')) return;
      once('engage:' + edition + ':focus', 'engage', {element_id: edition, interaction_method: 'keyboard_focus'});
      start('keyboard_focus');
    });
    card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) stop(); });
  });
  if ('IntersectionObserver' in window) {
    const labels = new Map(targets);
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.15 || document.hidden) return;
        const params = labels.get(entry.target);
        once('view:' + params.section_id + ':' + (params.edition || ''), 'section_view', params);
        observer.unobserve(entry.target);
      });
    }, {threshold: 0.15});
    targets.forEach(([el]) => observer.observe(el));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) targets.forEach(([el, p]) => {
        if (!seen.has('view:' + p.section_id + ':' + (p.edition || ''))) {
          observer.unobserve(el);
          observer.observe(el);
        }
      });
    });
  }
  const storyLink = document.querySelector('.story-shop-link');
  if (storyLink) storyLink.addEventListener('click', () => emit('cta_click', {element_id: 'story_shop', destination: 'shop'}));
  const milestones = [8, 15, 30, 60];
  let elapsed = 0, started = null, timer = null;
  function pause() {
    if (started !== null) elapsed += performance.now() - started;
    started = null;
    clearTimeout(timer);
  }
  function schedule() {
    if (document.hidden || started !== null) return;
    started = performance.now();
    tick();
  }
  function tick() {
    const total = elapsed + (started === null ? 0 : performance.now() - started);
    milestones.forEach(seconds => {
      if (total >= seconds * 1000) once('time:' + seconds, 'time_on_page', {seconds});
    });
    const next = milestones.find(s => !seen.has('time:' + s));
    if (next && started !== null) timer = setTimeout(tick, Math.max(10, next * 1000 - total));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(); else schedule();
  });
  window.addEventListener('pagehide', pause);
  window.addEventListener('pageshow', schedule);
  schedule();
})();
