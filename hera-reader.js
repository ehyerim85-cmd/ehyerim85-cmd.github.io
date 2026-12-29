// The automatic pass and the manual reader share the same scroll position.
(() => {
  const screen = document.querySelector('[data-hera-reader] .preview-screen');
  if (!screen) return;
  const preview = screen.closest('.proposal-preview');
  const title = preview.dataset.heraReader || '헤라';
  const pages = [...screen.children];
  // HERA's full deck follows the four static direction choices. Other excerpts
  // still advance as soon as they enter the viewport.
  const tools = preview.querySelector('.archive-tools');
  const select = tools?.querySelector('select');
  const autoplay = tools?.querySelector('.auto-read');
  const sources = tools ? [...preview.closest('article').querySelectorAll('.direction-cut')] : [];
  const shortcuts = [...preview.querySelectorAll('.key-sheets a')];
  let shownPage = -1;
  let restoring = !!tools;
  let playing = !tools;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const first = Number(new URLSearchParams(location.search).get('start'));
  const last = pages.length - 1;
  const travel = 1500;
  const track = document.createElement('div');
  track.className = 'reading-track';
  track.id = 'proposal-sheets';
  track.tabIndex = -1;
  const rail = document.createElement('input');
  rail.type = 'range';
  rail.className = 'reading-scroll';
  rail.min = 1;
  rail.max = pages.length;
  rail.step = 'any';
  rail.tabIndex = -1;
  rail.setAttribute('aria-controls', track.id);
  rail.setAttribute('aria-label', title + ' 장표 위치');
  rail.setAttribute('aria-orientation', 'vertical');

  // Only the last-to-first transition needs a temporary, non-interactive copy.
  const wrap = pages[0].cloneNode(true);
  wrap.removeAttribute('id');
  wrap.setAttribute('aria-hidden', 'true');
  wrap.inert = true;
  const clamp = n => Math.min(last, Math.max(0, n));
  const at = n => Math.round(pages[n].offsetTop);
  let index = Number.isInteger(first) && first >= 1 && first <= pages.length ? first - 1 : 0;
  let stride = 0, position = index, elapsed = 0, previous = 0, raf = 0;
  let visible = false, hovered = false, keyboard = false, dragging = false;
  let manual = false, enteredAt = 0, settle = null;

  // Evaluate the original cubic-bezier(.36,0,.34,1) on the native scroller.
  function ease(t) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i++) {
      const s = (lo + hi) / 2;
      if (s * (1.08 + s * (-1.14 + 1.06 * s)) < t) lo = s;
      else hi = s;
    }
    return lo * lo * (3 - 2 * lo);
  }

  function draw(n) {
    position = n;
    track.scrollTop = Math.round(n * stride);
    indicate(n);
  }

  function indicate(n) {
    if (!tools) return;
    const page = Math.round(clamp(n));
    if (shownPage === page) return;
    shownPage = page;
    select.selectedIndex = page;
    for (const link of shortcuts) {
      if (link.hash === '#' + pages[page].id) link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
  }

  function setPlaying(value) {
    playing = value;
    autoplay.textContent = value ? '일시정지' : '자동 재생';
    autoplay.setAttribute('aria-pressed', String(value));
    mode();
  }

  function choose(i) {
    if (i < 0 || i > last || reduce.matches) return;
    setPlaying(false);
    wrap.remove();
    index = i;
    elapsed = previous = 0;
    settle = null;
    draw(index);
    readPosition();
    enteredAt = position;
  }

  function updatePageHash(i) {
    const hash = '#' + pages[i].id;
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
  }

  // A focused sheet can be centred below the previous chapter on narrow screens.
  // Keep the archive in view and its deep link in sync with an explicit choice.
  function rememberPage(i) {
    const bounds = screen.closest('.case-reader').getBoundingClientRect();
    const gap = screen.getBoundingClientRect().top - bounds.top;
    const remaining = screen.closest('article').getBoundingClientRect().bottom - bounds.bottom;
    if (gap > 42 && remaining > 0) screen.closest('#frame').scrollBy({top:Math.min(remaining,gap-24), behavior:'instant'});
    updatePageHash(i);
  }

  // Align the internal scroll position before the outer page follows the hash.
  function openSource(hash, focus = false) {
    const i = pages.findIndex(page => page.id && '#' + page.id === hash);
    if (i < 0) return;
    choose(i);
    if (focus) {
      const target = reduce.matches ? pages[i] : screen;
      if (reduce.matches) target.tabIndex = -1;
      target.focus({preventScroll:true});
    }
  }

  function measure() {
    if (reduce.matches || !track.isConnected) return;
    stride = pages[last].offsetTop / last;
    draw(position);
  }

  function tick(now) {
    raf = 0;
    if (previous) elapsed += now - previous;
    previous = now;
    if (settle !== null) {
      const t = Math.min(1, elapsed / 240);
      draw(settle + (index - settle) * (1 - Math.pow(1 - t, 3)));
      if (t === 1) {
        settle = null;
        elapsed = 0;
      }
    } else {
      const hold = Number(pages[index].dataset.hold);
      if (elapsed >= hold) {
        if (index === last && !wrap.isConnected) track.append(wrap);
        const t = (elapsed - hold) / travel;
        if (t < 1) draw(index + ease(t));
        else {
          index = (index + 1) % pages.length;
          draw(index);
          wrap.remove();
          elapsed = 0;
        }
      }
    }
    raf = requestAnimationFrame(tick);
  }

  function sync() {
    const play = visible && !document.hidden && !manual && !reduce.matches;
    if (play && !raf) raf = requestAnimationFrame(tick);
    if (!play && raf) {
      cancelAnimationFrame(raf);
      previous = raf = 0;
    }
  }

  function readPosition() {
    if (!manual || !stride) return;
    // The outer reader sets its actual height after this script runs. A native
    // fragment scroll can arrive before ResizeObserver reports that change.
    if (tools && pages[last].offsetTop !== Math.round(last * stride)) measure();
    if (!stride) return;
    position = track.scrollTop / stride;
    indicate(position);
    rail.value = clamp(position) + 1;
    rail.setAttribute('aria-valuetext', Math.round(clamp(position)) + 1 + ' / ' + pages.length);
  }

  // Wheel, touch and rail share the selector's page boundary. A scroll must
  // neither recenter the outer case study nor create an entry per sheet.
  function onManualScroll() {
    if (restoring) return;
    const before = shownPage;
    readPosition();
    if (tools && before !== shownPage) updatePageHash(shownPage);
  }

  function mode() {
    const next = !reduce.matches && (!playing || hovered || keyboard || dragging);
    if (next === manual) return;
    if (!next) readPosition();
    manual = next;
    // Also release a manual bookmark when playback resumes after hover.
    if (tools && !manual && playing && location.hash.startsWith('#sheet-')) {
      history.replaceState(history.state, '', '#highlights');
    }
    screen.classList.toggle('is-manual', manual);
    if (manual) {
      readPosition();
      enteredAt = position;
    } else if (Math.abs(position - enteredAt) * stride > 1) {
      // Resume at the sheet the visitor actually left in view.
      index = clamp(Math.round(position));
      if (position > last + .5) {
        index = 0;
        draw(0);
      }
      wrap.remove();
      settle = Math.abs(position - index) * stride > 1 ? position : null;
      elapsed = 0;
    }
    sync();
  }

  function setup() {
    hovered = keyboard = dragging = false;
    if (tools) {
      tools.hidden = reduce.matches;
      setPlaying(false);
    }
    mode();
    wrap.remove();
    preview.classList.toggle('is-reel', !reduce.matches);
    if (reduce.matches) {
      screen.removeAttribute('tabindex');
      screen.removeAttribute('aria-label');
      screen.removeAttribute('role');
      screen.replaceChildren(...pages);
    } else {
      screen.tabIndex = 0;
      screen.setAttribute('role','region');
      screen.setAttribute('aria-label', title + ' 기획안. 위아래 방향키로 장표 이동');
      track.replaceChildren(...pages);
      screen.replaceChildren(track, rail);
      position = index;
      elapsed = 0;
      settle = null;
      measure();
      if (tools) {
        readPosition();
        openSource(location.hash);
      }
    }
    sync();
  }

  if (tools) {
    [...sources, ...shortcuts].forEach(link => link.addEventListener('click', e => {
      if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) openSource(link.hash, !e.detail);
    }));
    window.addEventListener('hashchange', () => openSource(location.hash));
    // Native fragment scrolling may run after setup, before the deck reaches
    // its final size. Re-align once on direct loads, never on bfcache restore.
    window.addEventListener('pageshow', e => {
      if (!e.persisted) {
        measure();
        openSource(location.hash);
      }
      restoring = false;
    });
    select.addEventListener('change', () => {
      choose(select.selectedIndex);
      rememberPage(index);
    });
    autoplay.addEventListener('click', () => setPlaying(!playing));
  }

  screen.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return;
    hovered = true;
    mode();
  });
  screen.addEventListener('pointerleave', () => { hovered = false; mode(); });
  screen.addEventListener('focusin', e => {
    keyboard = e.target.matches(':focus-visible') && !dragging;
    mode();
  });
  screen.addEventListener('focusout', e => {
    if (screen.contains(e.relatedTarget)) return;
    keyboard = false;
    mode();
  });
  screen.addEventListener('keydown', e => {
    if (reduce.matches || e.metaKey || e.altKey || e.ctrlKey) return;
    const here = Math.round(position);
    const to = {ArrowDown:here+1, PageDown:here+1, ArrowUp:here-1, PageUp:here-1, Home:0, End:last};
    if (!Object.hasOwn(to, e.key)) return;
    e.preventDefault();
    keyboard = true;
    mode();
    const target = clamp(to[e.key]);
    if (tools) {
      choose(target);
      rememberPage(target);
    } else {
      track.scrollTop = at(target);
      readPosition();
    }
  });
  rail.addEventListener('pointerdown', e => {
    dragging = true;
    keyboard = false;
    rail.setPointerCapture(e.pointerId);
    mode();
  });
  rail.addEventListener('lostpointercapture', () => {
    dragging = false;
    hovered = screen.matches(':hover');
    mode();
  });
  rail.addEventListener('input', () => {
    track.scrollTop = Math.round((rail.valueAsNumber - 1) * stride);
    onManualScroll();
  });
  track.addEventListener('scroll', onManualScroll, {passive:true});
  reduce.addEventListener('change', setup);
  document.addEventListener('visibilitychange', sync);
  setup();
  new ResizeObserver(measure).observe(screen);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .46;
    sync();
  }, {threshold:[0,.46]}).observe(screen);
})();
