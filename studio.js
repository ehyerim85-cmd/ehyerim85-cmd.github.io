const frame = document.getElementById('frame');

// Keep navigation native. Only the project opened by this tab's Works grid
// gets an entrance, never a restore, reload, deep link or Home shortcut.
(() => {
  const grid = frame.querySelector('.work-grid');
  const key = 'portfolio:work-card';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const path = url => url.pathname.replace(/\.html$/, '');
  if (grid) {
    grid.addEventListener('click', event => {
      const card = event.target.closest('a.work-card');
      if (!card || card.target || card.hash || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return;
      try {
        sessionStorage.setItem(key, JSON.stringify({path:path(card), time:Date.now()}));
      } catch { /* Restricted storage leaves the link unchanged. */ }
    });
    return;
  }
  let entry;
  try {
    entry = JSON.parse(sessionStorage.getItem(key));
    if (entry) sessionStorage.removeItem(key);
  } catch { return; }
  if (!entry || entry.path !== path(location) || Date.now() - entry.time > 5000 ||
      location.hash || reduced.matches || performance.getEntriesByType('navigation')[0]?.type !== 'navigate') return;
  frame.classList.add('from-work-card');
  window.addEventListener('pagehide', () => frame.classList.remove('from-work-card'), {once:true});
})();

const films = frame.querySelectorAll('.film-grid video');
films.forEach(film => {
  film.addEventListener('play', () => {
    films.forEach(other => {
      if (other !== film && !other.paused) other.pause();
    });
  });
});
const mast = frame.querySelector('.mast');
const menu = mast.querySelector('.menu');
const toggle = menu.querySelector('.menu-toggle');
const smallScreen = matchMedia('(max-width:760px)');
toggle.hidden = false;

function setMenu(open, returnFocus = false) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  if (returnFocus) toggle.focus();
}
toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('pointerdown', e => {
  // Keep the backdrop in place until the tap finishes. Removing it on
  // pointerdown can send the subsequent click to a link underneath.
  if (e.target === frame && toggle.getAttribute('aria-expanded') === 'true') {
    e.preventDefault();
    return;
  }
  if (!menu.contains(e.target)) setMenu(false);
});
frame.addEventListener('click', e => {
  if (e.target === frame && toggle.getAttribute('aria-expanded') === 'true') setMenu(false);
});
menu.addEventListener('focusout', e => {
  if (!menu.contains(e.relatedTarget)) setMenu(false);
});
smallScreen.addEventListener('change', () => setMenu(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setMenu(false, true);
});

const clock = mast.querySelector('time');
const seoulTime = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Seoul', weekday:'short', day:'numeric', month:'short',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23'
});
function updateTime() {
  const now = new Date();
  clock.textContent = seoulTime.format(now).replace(',', '');
  clock.dateTime = now.toISOString();
}
updateTime();
setInterval(updateTime, 30000);

const tabs = [...frame.querySelectorAll('.chrome nav a')];
const sections = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
const caseTrack = frame.querySelector('.case-track');
const locationLabel = frame.querySelector('[data-location]');
const readingLine = document.createElement('i');
readingLine.className = 'reading-line';
readingLine.setAttribute('aria-hidden', 'true');

// Share a single indicator between the pinned case studies and regular documents.
// The next chapter, not the footer or More works, is the end of this tab's range.
function selectTab(index, position, from, to) {
  const active = tabs[index];
  if (readingLine.parentElement !== active) {
    tabs.forEach(tab => {
      if (tab === active) tab.setAttribute('aria-current','location');
      else {
        tab.removeAttribute('aria-current');
        tab.removeAttribute('aria-description');
      }
    });
    active.append(readingLine);
    if (locationLabel) locationLabel.textContent = (caseTrack ? 'Project ' : '') + active.textContent.trim();
  }
  // Short final sections may already be completely visible on arrival.
  const ratio = position >= to - 1 || to <= from ? 1 : Math.max(0, (position - from) / (to - from));
  readingLine.style.setProperty('--chapter-read', (ratio * 100).toFixed(1) + '%');
  const description = `전체 ${tabs.length}개 중 ${index + 1}번째 섹션, 진행률 ${Math.round(ratio * 100)}%`;
  if (active.getAttribute('aria-description') !== description) active.setAttribute('aria-description', description);
}

function updateScroll() {
  mast.classList.toggle('glass', frame.scrollTop > 8);
  if (!sections.length || caseTrack) return;
  const bounds = frame.getBoundingClientRect();
  const marker = bounds.top + parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 2;
  const remaining = frame.scrollHeight - frame.clientHeight - frame.scrollTop;
  const boxes = sections.map(section => section.getBoundingClientRect());
  const offsets = boxes.map(box => Math.min(box.top - marker, remaining));
  let index = 0;
  offsets.forEach((offset, i) => { if (offset <= 0) index = i; });
  const end = offsets[index+1] ?? Math.min(remaining, boxes[index].bottom - bounds.bottom);
  selectTab(index, 0, offsets[index], end);
}
if (tabs.length) {
  // Retain native Tab/Enter and browser shortcuts. Arrows only move link focus.
  tabs[0].parentElement.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const index = tabs.indexOf(e.target);
    if (index < 0) return;
    e.preventDefault();
    const step = e.key === 'ArrowRight' ? 1 : -1;
    tabs[(index + step + tabs.length) % tabs.length].focus({preventScroll:true});
  });
  if (!caseTrack) {
    window.addEventListener('hashchange', updateScroll);
    new ResizeObserver(updateScroll).observe(frame.querySelector('.document'));
  }
}
frame.addEventListener('scroll', updateScroll, {passive:true});
window.addEventListener('resize', updateScroll);
window.addEventListener('pageshow', updateScroll);
updateScroll();

const proposalIndex = frame.querySelector('.proposal-grid');
if (proposalIndex) {
  const groups = [...frame.querySelectorAll('[data-category]')];
  const brands = [...frame.querySelectorAll('.brand-row [data-filter]')];
  const count = frame.querySelector('output');
  function filterProjects() {
    const brand = brands.find(b => location.hash === '#' + b.dataset.filter);
    const selected = brand ? null : groups.find(b => location.hash === '#group-' + b.dataset.category) || groups[0];
    for (const b of brands) b.setAttribute('aria-pressed', String(brand === b));
    for (const b of groups) b.setAttribute('aria-pressed', String(selected === b));
    let visible = 0;
    for (const card of proposalIndex.children) {
      card.hidden = brand ? card.dataset.brand !== brand.dataset.filter :
        selected !== groups[0] && !card.dataset.group.split(' ').includes(selected.dataset.category);
      if (!card.hidden) visible++;
    }
    count.textContent = visible + '개';
  }
  for (const b of [...groups, ...brands]) b.addEventListener('click', () => {
    let hash = b.dataset.filter ? '#' + b.dataset.filter : '#group-' + b.dataset.category;
    if (b.dataset.filter && hash === location.hash) hash = '#group-0';
    try { history.replaceState(null, '', hash); }
    catch { location.hash = hash; }
    filterProjects();
  });
  window.addEventListener('hashchange', filterProjects);
  filterProjects();
}

const desktop = frame.querySelector('.desktop');
if (desktop) {
  const peek = desktop.querySelector('.peek');
  const photo = peek.querySelector('img');
  const hint = peek.querySelector(':scope > span');
  let selected, visible, showTimer, hideTimer;
  let pointer = 'mouse';

  function place() {
    if (!visible) return;
    const area = desktop.getBoundingClientRect();
    const icon = visible.querySelector('.tile').getBoundingClientRect();
    const width = peek.offsetWidth, height = peek.offsetHeight;
    const x = icon.left - area.left + (icon.width - width) / 2;
    let y = icon.top - area.top - height - 10;
    if (y < 4) y = visible.getBoundingClientRect().bottom - area.top + 8;
    peek.style.left = Math.max(4, Math.min(x, area.width - width - 4)) + 'px';
    peek.style.top = Math.max(4, Math.min(y, area.height - height - 4)) + 'px';
  }
  function show(link) {
    clearTimeout(hideTimer);
    visible = link;
    peek.dataset.project = link.dataset.project;
    photo.src = link.dataset.photo;
    peek.querySelector('strong').textContent = link.dataset.name;
    peek.querySelector('small').textContent = link.dataset.kind;
    peek.querySelector('p').textContent = link.dataset.copy;
    hint.textContent = pointer !== 'mouse' ? '한 번 더 탭해서 열기' :
      selected === link ? '한 번 더 클릭해서 열기' : '더블클릭으로 열기';
    peek.hidden = false;
    place();
  }
  function clear() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    selected?.classList.remove('chosen');
    selected = visible = null;
    peek.hidden = true;
  }
  desktop.querySelectorAll('.shortcut').forEach(link => {
    link.addEventListener('pointerenter', e => {
      pointer = e.pointerType;
      clearTimeout(hideTimer);
      if (pointer === 'mouse') {
        clearTimeout(showTimer);
        showTimer = setTimeout(() => show(link), 350);
      }
    });
    link.addEventListener('pointerleave', () => {
      clearTimeout(showTimer);
      if (selected !== link) hideTimer = setTimeout(() => {
        if (selected) show(selected);
        else { visible = null; peek.hidden = true; }
      }, 120);
    });
    link.addEventListener('pointerdown', e => { pointer = e.pointerType; });
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.detail === 0) return;
      if (selected === link) return;
      e.preventDefault();
      selected?.classList.remove('chosen');
      selected = link;
      link.classList.add('chosen');
      show(link);
    });
    link.addEventListener('dblclick', e => {
      if (pointer !== 'mouse' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      location.assign(link.href);
    });
    link.addEventListener('keydown', e => {
      if (e.key !== ' ') return;
      e.preventDefault();
      if (visible === link) clear();
      else show(link);
    });
    link.addEventListener('blur', () => { if (visible === link) clear(); });
  });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.shortcut')) clear(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') clear(); });
  window.addEventListener('resize', place);
  // Keep bookmarks to the previous single-page work index usable.
  if (location.hash === '#work') location.replace('works.html');
}
// Keep native Enter/Space activation and offer direct selection with arrow keys.
function connectChoices(group, buttons, select, vertical = false) {
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    select?.(i);
  }));
  group.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const i = buttons.indexOf(event.target);
    if (i < 0) return;
    const row = vertical && buttons[2].offsetTop !== buttons[0].offsetTop ? 2 : 1;
    const next = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:buttons.length-1};
    if (vertical) { next.ArrowUp = i-row; next.ArrowDown = i+row; }
    if (next[event.key] === undefined) return;
    event.preventDefault();
    const target = buttons[(next[event.key]+buttons.length) % buttons.length];
    target.focus({preventScroll:true});
    target.click();
  });
}

const cover = frame.querySelector('.cover-photo');
if (cover) {
  const picker = cover.querySelector('.cover-select');
  const photos = cover.querySelectorAll('.enlarge');
  const buttons = [...picker.querySelectorAll('button')];
  const shots = cover.querySelector('.cover-shots');
  const number = cover.querySelector('.cover-count b');
  const caption = cover.querySelector('.cover-caption');
  let current = 0;
  picker.hidden = false;
  connectChoices(picker, buttons, i => {
    current = i;
    photos.forEach((photo, j) => photo.hidden = i !== j);
    number.textContent = buttons[i].textContent;
    caption.textContent = photos[i].querySelector('img').alt;
  });
  // A tap still opens the full photo. Leave vertical gestures to the reader.
  let touch;
  shots.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  shots.addEventListener('touchcancel', () => { touch = null; });
  shots.addEventListener('touchend', event => {
    if (!touch) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - touch.clientX, dy = end.clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.4)) {
      buttons[(current + (dx < 0 ? 1 : -1) + buttons.length) % buttons.length].click();
    }
  }, {passive:true});
}
const routes = frame.querySelector('.club-doc .routes');
if (routes) {
  const headings = [...routes.querySelectorAll('.route-choice')];
  const proofs = [...routes.querySelectorAll('.route-proof')];
  function setProofActions(index) {
    proofs.forEach((button, i) => {
      const active = index === i;
      button.setAttribute('aria-label', button.dataset.name + (active ? ' 확대' : ' 선택'));
      if (active) button.setAttribute('aria-haspopup', 'dialog');
      else button.removeAttribute('aria-haspopup');
    });
  }
  connectChoices(routes, headings, setProofActions, true);
  setProofActions(0);
}

const cinema = frame.querySelector('.lpc-case .film-grid');
if (cinema) {
  const list = document.createElement('div');
  list.className = 'film-list';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', '영상 선택');
  const items = Array.from(cinema.children);
  const selectFilm = (index) => {
    items.forEach((item, i) => {
      if (index !== i) item.querySelector('video').pause();
      item.hidden = i !== index;
      list.children[i].setAttribute('aria-pressed', String(i === index));
    });
  };
  items.forEach((item, i) => {
    const video = item.querySelector('video');
    const button = document.createElement('button');
    const thumb = new Image();
    thumb.src = video.poster;
    thumb.alt = '';
    const title = item.querySelector('strong').cloneNode(true);
    const length = item.querySelector('span').cloneNode(true);
    button.append(thumb, title, length);
    button.setAttribute('aria-label', title.textContent + ' 재생');
    button.addEventListener('click', () => {
      selectFilm(i);
      video.play().catch(() => video.focus());
    });
    list.append(button);
  });
  cinema.append(list);
  cinema.classList.add('has-playlist');
  cinema.showFilm = item => selectFilm(items.indexOf(item));
  selectFilm(0);
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) films.forEach(film => film.pause());
  });
  visibility.observe(cinema);
}
const choices = document.querySelector('.collage-choices');
if (choices) {
  const controls = choices.querySelectorAll('input');
  function showCollage() {
    controls.forEach(control => {
      document.getElementById(control.getAttribute('aria-controls')).hidden = !control.checked;
    });
  }
  function useLinkedTechnique() {
    const link = Array.from(controls).find(input => '#' + input.getAttribute('aria-controls') === location.hash);
    if (link) link.checked = true;
    showCollage();
  }
  choices.hidden = false;
  choices.addEventListener('change', showCollage);
  window.addEventListener('hashchange', useLinkedTechnique);
  window.addEventListener('pageshow', useLinkedTechnique);
  useLinkedTechnique();
}

function setupPrints(gallery) {
  const nav = gallery.querySelector('.art-nav');
  const stage = gallery.querySelector('.art-stage');
  const sets = [...stage.children];
  const works = [...stage.querySelectorAll('.enlarge')];
  const [back, next] = nav.querySelectorAll('button');
  const number = n => String(n).padStart(2,'0');
  let selected = 0;
  function render() {
    const work = works[selected];
    const set = work.parentElement;
    const single = smallScreen.matches;
    const page = single ? selected : sets.indexOf(set);
    const count = single ? works.length : sets.length;
    sets.forEach(group => group.hidden = group !== set);
    works.forEach(item => item.hidden = single && item !== work);
    const status = number(page + 1) + ' / ' + number(count);
    const label = set.getAttribute('aria-label');
    nav.querySelector('.art-series').textContent = label;
    nav.querySelector('.art-counter').textContent = status;
    stage.setAttribute('aria-label', label + ' ' + status);
  }
  function move(step) {
    const set = works[selected].parentElement;
    if (smallScreen.matches) selected = (selected + step + works.length) % works.length;
    else selected = works.indexOf(sets[(sets.indexOf(set) + step + sets.length) % sets.length].firstElementChild);
    render();
  }
  function selectLinkedSet() {
    const linked = sets.find(set => '#' + set.id === location.hash);
    if (linked) selected = works.indexOf(linked.firstElementChild);
    render();
  }
  back.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  gallery.addEventListener('keydown', e => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const onPrint = stage.contains(e.target);
    move(e.key === 'ArrowRight' ? 1 : -1);
    if (onPrint) works[selected].focus({preventScroll:true});
  });
  let start;
  stage.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.4 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
  }, {passive:true});
  nav.hidden = false;
  smallScreen.addEventListener('change', render);
  window.addEventListener('hashchange', selectLinkedSet);
  selectLinkedSet();
}
const gallery = frame.querySelector('#collage-gallery');
if (gallery) setupPrints(gallery);

// Slices in the 1600 × 1426 print. The three partial slices end at the white photo border.
const pizzaCuts = [
  [1112,17,120,142, '0 55%,26% 40%,100% 0,86% 100%,65% 97%,32% 83%,14% 72%,0 59%'],
  [1270,73,145,123], [1430,0,129,139],
  [1430,322,125,143], [1285,261,117,146],
  [1127,338,124,94, '1% 76%,9% 64%,100% 0,88% 100%,12% 100%'],
  [1353,617,60,147], [1474,547,126,141],
  [1454,844,123,143], [1353,850,55,86],
  [1131,952,116,71, '0 0,100% 0,85% 100%,55% 85%,30% 56%,10% 27%'],
  [1135,1150,120,145, '0 56%,9% 49%,100% 0,86% 100%,62% 95%,31% 82%,12% 70%,0 58%'],
  [1270,1054,117,147], [1444,1133,129,143], [1257,1290,145,117]
];

function placeSlices(art) {
  const holder = art.querySelector('.toppings');
  const src = art.querySelector('img').src;
  holder.replaceChildren();
  return pizzaCuts.map(([x, y, w, h, polygon], i) => {
    const piece = document.createElement('span');
    Object.assign(piece.style, {
      left: x / 16 + '%', top: y / 14.26 + '%',
      width: w / 16 + '%', height: h / 14.26 + '%',
      backgroundImage: 'url("' + src + '")',
      backgroundSize: (1600 / w * 100) + '% ' + (1426 / h * 100) + '%',
      backgroundPosition: (x / (1600 - w) * 100) + '% ' + (y / (1426 - h) * 100) + '%',
      clipPath: polygon ? 'polygon(' + polygon + ')' : 'none'
    });
    holder.append(piece);
    const at = .04 + i * .044;
    const lift = 'translate(12%,-26%) rotate(' + (i % 2 ? -18 : 16) + 'deg) scale(.65)';
    // One shared cycle lets the completed collage rest before the next round.
    const animation = piece.animate([
      { offset:0, opacity:0, transform:lift },
      { offset:at, opacity:0, transform:lift, easing:'ease-out' },
      { offset:at+.029, opacity:1, transform:'scale(1.065)' },
      { offset:at+.046, opacity:1, transform:'none' },
      { offset:.93, opacity:1, transform:'none' },
      { offset:.99, opacity:0, transform:'none' },
      { offset:1, opacity:0, transform:'none' }
    ], { duration:7200, iterations:Infinity });
    animation.pause();
    return animation;
  });
}

// Only run visible animations. Honour the system preference until the viewer opts in.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
function connectMotion(art, toggle) {
  const pieces = art.matches('.paste') ? placeSlices(art) : [];
  let playing = !reduceMotion.matches;
  let visible = false;
  function update() {
    art.classList.toggle('enabled', playing || !reduceMotion.matches);
    art.classList.toggle('active', visible && playing);
    pieces.forEach(animation => visible && playing ? animation.play() : animation.pause());
    toggle.classList.toggle('playing', playing);
    toggle.setAttribute('aria-label', playing ? '모션 일시정지' : '모션 재생');
  }
  function followPreference() {
    playing = !reduceMotion.matches;
    update();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && art.closest('[hidden]')) pieces.forEach(animation => animation.currentTime = 0);
    update();
  });
  observer.observe(art);
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    playing = !playing;
    update();
  });
  reduceMotion.addEventListener('change', followPreference);
  update();
  return () => {
    observer.disconnect();
    pieces.forEach(animation => animation.cancel());
    reduceMotion.removeEventListener('change', followPreference);
  };
}
frame.querySelectorAll('.collage-panel .motion-art').forEach(art => {
  connectMotion(art, art.closest('figure').querySelector('.motion-toggle'));
});

const viewer = document.querySelector('.viewer');
if (viewer) {
  const photo = viewer.querySelector('img');
  const caption = viewer.querySelector('p');
  let releaseMotion;
  viewer.addEventListener('close', () => {
    releaseMotion?.();
    releaseMotion = null;
    viewer.querySelector('.motion-toggle')?.remove();
    viewer.querySelector('.art-print, .motion-art')?.remove();
  });
  document.querySelectorAll('.enlarge').forEach(button => {
    button.addEventListener('click', () => {
      if (button.classList.contains('route-proof') && !button.hasAttribute('aria-haspopup')) {
        button.closest('li').querySelector('.route-choice').click();
        return;
      }
      const selected = button.querySelector('img');
      const print = button.querySelector('.art-print, .motion-art');
      photo.hidden = !!print;
      if (print) {
        const enlarged = print.cloneNode(true);
        enlarged.querySelectorAll('img').forEach(img => img.loading = 'eager');
        if (print.matches('.motion-art')) {
          const toggle = button.closest('figure').querySelector('.motion-toggle').cloneNode(true);
          photo.before(toggle);
          releaseMotion = connectMotion(enlarged, toggle);
        }
        caption.before(enlarged);
      } else {
        photo.src = selected.src;
        photo.alt = selected.alt;
      }
      caption.textContent = selected.alt;
      viewer.showModal();
      viewer.scrollTop = 0;
    });
  });
  viewer.querySelector('button').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
}

// One scroll surface moves the case study through the stationary browser window.
function setupReader(track) {
  const shell = track.querySelector('.lpc-case');
  const reader = track.querySelector('.case-reader');
  const article = track.querySelector('.lpc-doc');
  const jump = track.querySelector('.jump');
  const steps = [...track.querySelectorAll('[data-step]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const summary = article.querySelector('.proposal-summary');
  const previewIndex = tabs.findIndex(tab => tab.hash === '#highlights');
  const diagrams = [...article.querySelectorAll('[data-motion]')];
  let effects = [];
  let start = 0, end = 0, offsets = [], current = -1;
  track.classList.add('pinned');

  function measure() {
    const top = parseFloat(getComputedStyle(shell).top);
    start = frame.scrollTop + track.getBoundingClientRect().top - frame.getBoundingClientRect().top - top;
    if (summary) article.style.setProperty('--visible-height', reader.clientHeight + 'px');
    end = Math.max(0, article.offsetHeight - reader.clientHeight);
    track.style.height = (end + shell.offsetHeight) + 'px';
    const articleTop = article.getBoundingClientRect().top;
    offsets = sections.map(section => section.getBoundingClientRect().top - articleTop);
    const height = reader.clientHeight;
    effects = diagrams.map(el => ({
      el,
      start: el.getBoundingClientRect().top - articleTop - height * .95,
      span: Math.max(height * .48, Math.min(el.offsetHeight * .98, height * .83))
    }));
    render();
  }
  function render() {
    const progress = Math.max(0, Math.min(frame.scrollTop - start, end));
    article.style.transform = 'translate3d(0,' + (-progress) + 'px,0)';
    for (const effect of effects) {
      const t = reduced.matches ? 1 : Math.min(1, Math.max(0, (progress - effect.start) / effect.span));
      if (effect.last !== t) {
        effect.el.style.setProperty('--progress', (t * t * (3 - 2 * t)).toFixed(3));
        effect.last = t;
      }
    }
    if (!tabs.length) return; // The proposal archive has filters in place of chapter tabs.
    const marker = 42;
    let index = 0;
    offsets.forEach((offset,i) => { if (offset <= progress + marker) index = i; });
    // A short final chapter can be fully visible before reaching the top.
    if (end > 0 && progress >= end - 1) {
      // On tall screens the preview and summary may share the same scroll position.
      index = summary && location.hash === '#highlights' && offsets[previewIndex] >= end - 24 ? previewIndex : tabs.length - 1;
    }
    const from = index === 0 ? 0 : offsets[index] - marker;
    const to = index + 1 < tabs.length ? Math.min(end, offsets[index + 1] - marker) : end;
    selectTab(index, progress, from, to);
    if (index === current) return;
    current = index;
    steps[0].disabled = index === 0;
    steps[1].disabled = index === tabs.length-1;
  }
  function go(hash, smooth = false) {
    if (!jump) return;
    jump.open = false;
    let top = 0;
    if (hash && hash !== '#cover' && hash !== '#main') {
      const target = summary && /^#step-\d+$/.test(hash) ? article.querySelector('#highlights') : document.getElementById(hash.slice(1));
      if (!target || !article.contains(target)) return;
      if (target.matches('.film-grid figure')) cinema.showFilm(target);
      if (target.matches('.cover-select button')) target.click();
      // Keep the technique switcher in view when following an artwork link.
      const anchor = target.matches('.collage-panel') ? choices : target.closest('.cover-photo') || target;
      const offset = anchor.getBoundingClientRect().top - article.getBoundingClientRect().top;
      top = start + Math.min(end, Math.max(0, hash === '#overview' ? 0 : offset - 24));
    }
    frame.scrollTo({top,behavior:smooth && !reduced.matches ? 'smooth' : 'instant'});
    render();
  }
  function visit(hash) {
    if (location.hash !== hash) {
      try { history.pushState(null, '', hash); }
      catch { location.hash = hash; }
    }
    go(hash,true);
  }
  // The LPC thumbnails sit below the player. Only recenter a clipped film.
  cinema?.addEventListener('click', e => {
    if (!e.target.closest('.film-list button')) return;
    const player = cinema.querySelector('figure:not([hidden]) video').getBoundingClientRect();
    const bounds = reader.getBoundingClientRect();
    if (player.top < bounds.top || player.bottom > bounds.bottom) {
      frame.scrollBy({
        top: player.top - bounds.top - (bounds.height - player.height) / 2,
        behavior: reduced.matches ? 'instant' : 'smooth'
      });
    }
  });
  frame.addEventListener('click', e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.classList.contains('skip')) return;
    e.preventDefault();
    visit(link.hash);
  });
  steps.forEach(button => button.addEventListener('click', () => {
    const next = tabs[current + Number(button.dataset.step)];
    if (next) visit(next.hash);
  }));
  if (jump) {
    document.addEventListener('pointerdown',e => {
      if (!jump.contains(e.target)) jump.open = false;
    });
    document.addEventListener('keydown',e => {
      if (e.key === 'Escape' && jump.open) {
        jump.open = false;
        jump.querySelector('summary').focus();
      }
    });
  }
  // Keep the filter bar in place while revealing the first matching cover.
  track.querySelector('.folder-bar')?.addEventListener('click', e => {
    if (e.target.closest('[data-category]') && frame.scrollTop > start) frame.scrollTop = start;
  });
  // Keyboard navigation inside a clipped page must keep the focused control visible.
  article.addEventListener('focusin',e => {
    if (!e.target.matches(':focus-visible') || document.querySelector('dialog[open]')) return;
    const item = e.target.getBoundingClientRect(), bounds = reader.getBoundingClientRect();
    if (item.top < bounds.top || item.bottom > Math.min(bounds.bottom,frame.getBoundingClientRect().bottom)) {
      const offset = item.top - article.getBoundingClientRect().top;
      frame.scrollTop = start + Math.min(end, Math.max(0,offset - 24));
    }
  });
  const observer = new ResizeObserver(measure);
  if (diagrams.length) reduced.addEventListener('change', render);
  [article, shell, frame].forEach(el => observer.observe(el));
  frame.addEventListener('scroll',render,{passive:true});
  window.addEventListener('hashchange', () => go(location.hash));
  window.addEventListener('pageshow', e => {
    measure();
    if (!e.persisted && location.hash) go(location.hash);
  });
  measure();
  if (location.hash) go(location.hash);
}
if (caseTrack) setupReader(caseTrack);
