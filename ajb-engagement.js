/* Supplemental AJB engagement tracking. Existing page events remain authoritative. */
(function(){
  'use strict';
  const script = document.currentScript;
  const page = script && script.dataset.page;
  if (!page) return;
  const fired = new Set();
  function emit(name, params, once = true){
    if (once && fired.has(name)) return;
    if (once) fired.add(name);
    if (typeof window.gtag === 'function') window.gtag('event', name, Object.assign({page_id: page}, params || {}));
  }
  // Preserve the existing timed events on content pages.
  const times = ['index','thank_you','not_found'].includes(page) ? [8,15,30,60] :
                ['read','bookclub','wholesale'].includes(page) ? [8] : [];
  times.forEach(seconds => setTimeout(() => emit(page + '_stayed_' + seconds + '_seconds', {seconds_on_page: seconds}), seconds * 1000));

  const sections = {
    index: [['.home-hero','hero'],['#books','books'],['#true-story','true_story'],['#reader-reactions','reactions'],['#becoming-details','becoming_details'],['#contact','contact'],['#about','about']],
    order: [],
    read: [['.read-hero','hero'],['.after-chapter','after_chapter']],
    bookclub: [['#organizers','organizers'],['#club-experience','club_experience']],
    wholesale: [['.wholesale-hero','hero']],
    original: [],
    thank_you: [['.thank-you-hero','hero'],['.thank-you-card','confirmation'],['.support-box','share']],
    not_found: [['main','error']]
  };
  const cards = {
    index: [['.book-card','book'],['.true-story-card','true_story']],
    order: [['.order-collectible','character_cards']],
    read: [],
    bookclub: [['.edition-card','edition'],['.benefit-card','benefit'],['.process-card','process']],
    wholesale: [['.edition-card','edition'],['.bundle-edition','bundle']],
    original: [],
    thank_you: [['.thank-you-card','confirmation']],
    not_found: []
  };
  function observe(el, name, threshold, position){
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio >= threshold) {
          emit(name, position ? {card_position: position} : {});
          observer.disconnect();
        }
      });
    }, {threshold});
    observer.observe(el);
  }
  (sections[page] || []).forEach(([selector, label]) => {
    const el = document.querySelector(selector);
    if (el) observe(el, 'view_' + page + '_' + label, .25);
  });
  (cards[page] || []).forEach(([selector, label]) => {
    document.querySelectorAll(selector).forEach((el, index) => {
      const suffix = label + '_' + (index + 1);
      observe(el, 'view_' + page + '_' + suffix, .35, index + 1);
      function engage(method){ emit('engage_' + page + '_' + suffix, {interaction_method: method, card_position: index + 1}); }
      el.addEventListener('mouseenter', () => engage('mouse_hover'));
      el.addEventListener('focusin', () => engage('keyboard_focus'));
    });
  });
  // Existing inline handlers keep their historical click names. Add coverage
  // for uninstrumented actions and a standard checkout-start event for Stripe.
  const actions = [...document.querySelectorAll('a[href], button')];
  const positions = new Map(actions.map((el, i) => [el, i + 1]));
  document.addEventListener('click', event => {
    const el = event.target.closest('a[href], button');
    if (!el || !positions.has(el)) return;
    const href = el.getAttribute('href') || '';
    let url;
    try { url = new URL(href, window.location.href); } catch (_) { return; }
    const stripe = url.hostname === 'buy.stripe.com' || url.hostname === 'checkout.stripe.com';
    if (stripe) emit('begin_checkout', {page_id: page, action_position: positions.get(el)}, false);
    if (el.hasAttribute('onclick') && /gtag\s*\(/.test(el.getAttribute('onclick'))) return;
    if (el.matches('.nav-toggle, #share-becoming-button, [type="submit"], [type="reset"]')) return;
    if (el.tagName === 'BUTTON' && el.closest('form')) return;
    const category = stripe ? 'checkout' : !href ? 'button' :
      url.origin === window.location.origin ? 'internal' : 'outbound';
    emit('click_' + page + '_' + category, {action_position: positions.get(el)}, false);
  });
})();
