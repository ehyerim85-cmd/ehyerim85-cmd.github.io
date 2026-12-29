// Keep the originals in source order for the viewer. Scene controls use the
// actual stills from p. 32 and have an independent four-image sequence.
document.querySelectorAll('.eb-grid[data-evidence], .eb-board').forEach(grid => {
  const board = grid.classList.contains('eb-board');
  const figures = [...grid.querySelectorAll(board ? '.eb-scenes figure' : 'figure')];
  const list = document.createElement('div');
  list.className = board ? 'eb-cuts' : 'eb-findings';
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', board ? '스토리보드 장면 선택' : grid.dataset.evidence + ' · 요약을 선택해 원본 보기');
  const buttons = figures.map((figure, i) => {
    const button = document.createElement('button');
    const image = figure.querySelector('.enlarge');
    const page = figure.querySelector('small').cloneNode(true);
    if (!board) figure.id = 'eb-source-' + image.dataset.image;
    button.type = 'button';
    button.setAttribute('aria-controls', figure.id);
    if (board) {
      const thumb = image.querySelector('img').cloneNode();
      thumb.alt = '';
      button.append(thumb, page);
      button.setAttribute('aria-label', '장면 ' + page.textContent + ' · ' + figure.querySelector('strong').textContent);
    } else if (figure.dataset.phase) {
      const heading = document.createElement('strong');
      heading.lang = 'en';
      heading.textContent = figure.dataset.phase;
      const summary = document.createElement('span');
      summary.textContent = figure.dataset.finding;
      button.append(page, heading, summary);
    } else button.append(page, figure.dataset.finding);
    button.addEventListener('click', () => select(i, true));
    list.append(button);
    return button;
  });
  function select(index, reveal = false) {
    figures.forEach((figure, i) => {
      figure.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
    if (!reveal) return;
    // In the pinned reader a phone may show the list with its source above
    // the viewport. Bring the pair back together without losing key focus.
    const reader = grid.closest('.case-reader').getBoundingClientRect();
    const image = (board ? figures[index].querySelector('.enlarge') : figures[index]).getBoundingClientRect();
    const trigger = buttons[index].getBoundingClientRect();
    const copy = board ? figures[index].querySelector('figcaption').getBoundingClientRect() : trigger;
    const top = Math.min(image.top, trigger.top, copy.top) - reader.top - 8;
    const bottom = Math.max(image.bottom, trigger.bottom, copy.bottom) - reader.bottom + 8;
    if (top >= 0 && bottom <= 0) return;
    const delta = Math.max(trigger.bottom - reader.bottom + 8,
      Math.min(top, trigger.top - reader.top - 8));
    grid.closest('.frame').scrollBy({top:delta,
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
  list.addEventListener('keydown', event => {
    if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const i = buttons.indexOf(event.target);
    const next = {ArrowUp:i-1, ArrowLeft:i-1, ArrowDown:i+1, ArrowRight:i+1,
                  Home:0, End:buttons.length-1}[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = buttons[(next + buttons.length) % buttons.length];
    target.focus({preventScroll:true});
    target.click();
  });
  if (board) grid.querySelector('.eb-scenes').after(list);
  else grid.append(list);
  select(Math.max(0, figures.findIndex(figure => figure.hasAttribute('data-initial'))));
});

/* Optional full-screen viewer for the proposal pages inside the case study. */
(() => {
  const modal = document.getElementById('viewer');
  const sheets = [...document.querySelectorAll('.eb-grid .enlarge')];
  const scenes = [...document.querySelectorAll('.eb-scenes .enlarge')];
  // The caption and the sheet open the same original with a single Tab stop.
  for (const sheet of sheets) {
    if (!sheet.closest('.eb-flow, .eb-board')) continue;
    sheet.id = 'eb-sheet-' + sheet.dataset.image;
    const link = document.createElement('label');
    link.htmlFor = sheet.id;
    link.className = 'eb-original';
    link.textContent = '원본 확대 ↗';
    sheet.nextElementSibling.append(link);
  }
  const panel = modal.querySelector('#large');
  const zoom = modal.querySelector('#zoom');
  const counter = modal.querySelector('#vcount');
  const caption = modal.querySelector('#caption');
  const photo = new Image();
  panel.append(photo);
  let current = 0, pointer, sequence = sheets;
  function magnify(on, x = .5, y = .5) {
    panel.classList.toggle('magnified',on);
    zoom.textContent = on ? '맞춤 보기' : '원본 확대';
    zoom.setAttribute('aria-pressed', String(on));
    panel.scrollLeft = on ? x * panel.scrollWidth - panel.clientWidth/2 : 0;
    panel.scrollTop = on ? y * panel.scrollHeight - panel.clientHeight/2 : 0;
  }
  function open(index, items = sequence) {
    sequence = items;
    current = (index + sequence.length) % sequence.length;
    const sheet = sequence[current];
    const original = sheet.querySelector('img');
    photo.src = original.src;
    photo.alt = original.alt;
    const page = document.createElement('span');
    page.className = 'num';
    page.textContent = sheet.nextElementSibling.querySelector('small').textContent;
    const scene = sequence === scenes;
    const copy = scene ? sheet.nextElementSibling.querySelector('p').textContent : original.alt;
    caption.replaceChildren(page, document.createTextNode(copy));
    const label = scene ? 'Storyboard' : sheet.closest('section').querySelector('.tag').lastChild.textContent.trim();
    counter.textContent = String(current+1).padStart(2,'0') + ' / ' + String(sequence.length).padStart(2,'0') + '　' + label;
    magnify(false);
    if (!modal.open) modal.showModal();
  }
  document.querySelectorAll('.eb-doc [data-image]').forEach(el =>
    el.addEventListener('click', () => open(Number(el.dataset.image), sheets)));
  scenes.forEach((button, index) => button.addEventListener('click', () => open(index, scenes)));
  modal.querySelector('#dismiss').onclick = () => modal.close();
  for (const [name, delta] of [['back',-1],['forward',1]]) {
    const btn = modal.querySelector('#'+name);
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>';
    if (delta < 0) btn.firstChild.style.transform = 'rotate(180deg)';
    btn.onclick = () => open(current+delta);
  }
  zoom.onclick = () => magnify(!panel.classList.contains('magnified'));
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    if (modal.open) open(current+d);
    else document.querySelector('[data-step="'+d+'"]').click();
  });
  panel.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) { pointer = null; return; }
    pointer = {x:e.clientX, y:e.clientY, left:panel.scrollLeft, top:panel.scrollTop};
    panel.setPointerCapture(e.pointerId);
  };
  panel.onpointermove = e => {
    if (!pointer || e.pointerType !== 'mouse' || !panel.classList.contains('magnified')) return;
    panel.scrollLeft = pointer.left + pointer.x - e.clientX;
    panel.scrollTop = pointer.top + pointer.y - e.clientY;
  };
  panel.onpointercancel = () => { pointer = null; };
  panel.onpointerup = e => {
    if (!pointer) return;
    const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
    pointer = null;
    const full = panel.classList.contains('magnified');
    if (!full && Math.abs(dx) > Math.max(40,1.3*Math.abs(dy))) { open(current+(dx<0 ? 1 : -1)); return; }
    if (Math.abs(dx)+Math.abs(dy)>9) return;
    if (full) return magnify(false);
    const box = panel.getBoundingClientRect();
    const ratio = photo.naturalWidth / photo.naturalHeight || 16/9;
    const w = Math.min(box.width, box.height*ratio), h = w/ratio;
    magnify(true, (e.clientX-box.left-(box.width-w)/2)/w, (e.clientY-box.top-(box.height-h)/2)/h);
  };
})();
