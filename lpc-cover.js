// LPC only. The shared viewer still opens the original photo in each panel.
(() => {
  const cover = document.querySelector('.lpc-editorial');
  const stage = cover.querySelector('.cover-shots');
  const frames = [...stage.children];
  const info = cover.querySelector('.cover-info');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const viewer = document.querySelector('.viewer');
  const menu = document.querySelector('.menu-toggle');
  const duration = 5200;
  let current = 0, timer, visible = false, paused = false, gesture, revision = 0;
  let settle;
  const shot = i => frames[i].lastElementChild;
  const caption = i => shot(i).querySelector('img').alt;
  function ready(i) {
    return Promise.all([...frames[i].querySelectorAll('img')].map(img => {
      img.loading = 'eager';
      return img.decode();
    }));
  }
  function playing() {
    return visible && !document.hidden && !motion.matches && !paused && !gesture &&
      !viewer.open && menu.getAttribute('aria-expanded') !== 'true';
  }
  function schedule() {
    clearTimeout(timer);
    const run = playing();
    cover.classList.toggle('paused', !run);
    info.setAttribute('aria-live', run ? 'off' : 'polite');
    if (run) {
      ready((current + 1) % frames.length).catch(() => {});
      timer = setTimeout(() => show(current + 1, false), duration);
    }
  }

  async function show(index, manual = true) {
    const next = (index + frames.length) % frames.length;
    const token = ++revision;
    clearTimeout(timer);
    try { await ready(next); }
    catch { if (token === revision) schedule(); return; }
    if (token !== revision || (!manual && !playing())) return;
    if (next === current) { schedule(); return; }

    settle?.();
    const from = frames[current], to = frames[next];
    const focused = from.contains(document.activeElement);
    const backward = index < current;
    const spread = current === 2 && next === 3;
    // Freeze the outgoing crop, so that the table and faces never jump at a cut.
    const still = shot(current).querySelector('img');
    const frozen = getComputedStyle(still).transform;
    from.inert = true;
    from.classList.remove('current');
    still.style.transform = frozen;
    to.inert = false;
    to.hidden = false;
    to.classList.add('current');
    current = next;
    info.querySelector('b').textContent = String(next + 1).padStart(2,'0');
    info.querySelector('.cover-caption').textContent = caption(next);
    if (focused) shot(next).focus({preventScroll:true});
    function finish() {
      from.hidden = true;
      still.style.removeProperty('transform');
    }
    if (motion.matches || !to.animate) finish();
    else {
      // The portrait opens from the right while the wide shot reframes on the left.
      const timing = {duration:manual ? 570 : 950, easing:'cubic-bezier(.72,0,.18,1)'};
      let reveal;
      if (spread) {
        const left = to.firstElementChild;
        left.animate([{width:'100%'},{width:getComputedStyle(left).width}], timing);
        left.querySelector('img').animate([{transform:frozen},{transform:'none'}], timing);
        reveal = shot(next).animate([{transform:'translateX(102%)'},{transform:'none'}], timing);
      } else {
        const start = backward ? 'inset(0 100% 0 0)' :
          next === 4 ? 'inset(100% 0 0 0)' : 'inset(0 0 0 100%)';
        reveal = to.animate([{clipPath:start},{clipPath:'inset(0 0 0 0)'}], timing);
      }
      settle = reveal.onfinish = () => {
        reveal.onfinish = null;
        to.getAnimations({subtree:true}).filter(a => !a.animationName).forEach(a => a.finish());
        finish();
        settle = null;
      };
    }
    schedule();
  }

  stage.addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    const actions = {ArrowLeft:current-1, ArrowRight:current+1, Home:0, End:frames.length-1};
    if (e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) { paused = !paused; schedule(); }
    } else if (Object.hasOwn(actions,e.key)) {
      e.preventDefault();
      paused = true;
      show(actions[e.key]);
    }
  });
  stage.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) { paused = true; schedule(); }
  });
  let dragged = false;
  stage.addEventListener('dragstart', e => e.preventDefault());
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    gesture = {id:e.pointerId, x:e.clientX, y:e.clientY};
    e.target.setPointerCapture(e.pointerId);
    schedule();
  });
  stage.addEventListener('pointerup', e => {
    if (e.pointerId !== gesture?.id) return;
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    gesture = null;
    dragged = Math.abs(dx) > Math.max(32, Math.abs(dy)*1.35);
    if (dragged) show(current + (dx < 0 ? 1 : -1));
    else schedule();
  });
  stage.addEventListener('lostpointercapture', e => {
    if (gesture?.id === e.pointerId) { gesture = null; schedule(); }
  });
  stage.addEventListener('click', e => {
    if (dragged && e.detail) { e.preventDefault(); e.stopPropagation(); }
    dragged = false;
  }, true);

  function followLink() {
    const match = location.hash.match(/^#(?:slide|cut)-(\d+)$/);
    if (match && frames[Number(match[1])-1]) {
      paused = true;
      show(Number(match[1])-1);
    }
  }
  frames[0].classList.add('current');
  followLink();
  window.addEventListener('hashchange', followLink);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) stage.getAnimations({subtree:true}).forEach(a => a.finish());
    schedule();
  });
  const overlay = new MutationObserver(schedule);
  overlay.observe(viewer, {attributes:true, attributeFilter:['open']});
  overlay.observe(menu, {attributes:true, attributeFilter:['aria-expanded']});
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .25;
    schedule();
  }, {threshold:[0,.25]}).observe(stage);
  schedule();
})();
