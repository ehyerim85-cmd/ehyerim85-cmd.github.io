(() => {
  const page = document.querySelector('.frame.about');
  const head = page.querySelector('.companion');
  const face = head.querySelector('.portrait');
  const mail = page.querySelector('.about-mail h2');
  const rows = [...page.querySelectorAll(
    '#experience-label, .timeline details, #skills-label, .skill-dock'
  )];
  const portraitSize = parseFloat(getComputedStyle(page).getPropertyValue('--portrait-size')) || 1;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const clamp = n => Math.min(1, Math.max(0,n));
  const ease = n => n*n*(3-2*n);
  const bends = rows.map(() => 0);
  let frame = 0;
  let last = 0;
  function draw(time = performance.now()) {
    const elapsed = Math.min(80, Math.max(1,time-last));
    last = time;
    frame = 0;
    const H = page.clientHeight;
    const track = !still.matches && H >= 550;
    const width = face.offsetWidth;
    const lift = Math.min(mobile.matches?100:115, Math.max(72,innerHeight*.115));
    page.classList.toggle('tracking', track);
    // A still portrait docks in the header on short screens or reduced motion.
    const pinned = !track && page.scrollTop >= Math.max(550,H)/2 - lift - width*.4 - 66;
    page.classList.toggle('portrait-pinned', pinned);
    if (!track) {
      bends.fill(0);
      face.removeAttribute('style');
      if (pinned) face.style.setProperty('--pin-scale',46*portraitSize/width);
      if (pinned && !mobile.matches) {
        const menu = page.querySelector('.menu').getBoundingClientRect();
        const actions = page.querySelector('.actions').getBoundingClientRect();
        face.style.left = (menu.right+actions.left)/2-page.getBoundingClientRect().left+'px';
      }
      return;
    }
    face.style.removeProperty('left');

    const progress = ease(clamp(page.scrollTop / (H*.53)));
    const middle = head.getBoundingClientRect().top;
    // Stop above the mail icon, accounting for the taller mobile footer.
    const mailTop = mail.getBoundingClientRect().top;
    const stop = Math.max(page.getBoundingClientRect().top + 75 + width*.41,
                          mailTop - width*.44 - 68);
    const rise = Math.min(-lift*(1-progress),stop-middle);
    const center = middle + rise;
    const distance = rows.map(row => {
      const rect = row.getBoundingClientRect();
      return Math.max(rect.top - center, center - rect.bottom);
    });
    // Only the lettering moves horizontally. The head keeps its centre line.
    const phone = mobile.matches;
    const lane = phone ? Math.min(innerWidth*.14,60) : Math.min(124,innerHeight*.14);
    const margin = Math.min(...distance);
    const pivot = ease(clamp((width*.48 + 126 - margin)/126));
    // Scale the mobile clearance with the portrait, including when the rows part.
    const clearanceWidth = (lane-9) * (phone ? portraitSize : 1);
    const scale = 1 - pivot * (1 - Math.min(1,clearanceWidth/(.34*width)));
    face.style.setProperty('--rise',rise+'px');
    face.style.setProperty('--scale',scale);
    // Anticipate the portrait, then ease back without delaying native touch scrolling.
    // The inner curve keeps the lettering clear even on an instant page jump.
    const radius = width*scale*.40;
    const blend = 1 - Math.exp(-elapsed/76);
    rows.forEach((row,i) => {
      const gap = distance[i] - radius;
      const reach = row.closest('.about-skills') ? 80 : (phone ? 106 : 128);
      const target = ease(clamp(1 - gap/reach));
      const clearance = ease(clamp(1 - gap/48));
      const next = Math.max(clearance, bends[i] + (target-bends[i])*blend);
      bends[i] = Math.abs(target-next) < .001 ? target : next;
      row.style.setProperty('--bend',bends[i].toFixed(4));
      if (bends[i] !== target) update();
    });
  }
  function update() {
    if (!frame) frame=requestAnimationFrame(draw);
  }
  page.addEventListener('scroll',update,{passive:true});
  page.addEventListener('toggle',update,true);
  // Keyboard navigation must not leave the focused link hidden behind the portrait.
  page.addEventListener('focusin', event => {
    const item = event.target;
    if (!page.classList.contains('tracking') || !item.matches('summary:focus-visible, a:focus-visible')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== item) return;
      const box = item.getBoundingClientRect();
      const mask = face.getBoundingClientRect();
      if (box.bottom > mask.top && box.top < mask.bottom &&
          box.left < mask.right && box.right > mask.left) {
        const top = page.getBoundingClientRect().top + 88;
        const delta = mask.top - 14 - box.bottom;
        page.scrollTop -= box.top + delta >= top ? delta : mask.bottom + 14 - box.top;
      }
    });
  });
  still.addEventListener('change',update);
  window.addEventListener('resize',update);
  window.addEventListener('pageshow',update);
  const observer = new ResizeObserver(update);
  observer.observe(page.querySelector('.about-story'));
  // Ease discrete wheel steps only. Touch, keyboard, zoom and fine trackpad
  // movements keep their native behaviour and can interrupt a pending step.
  let wheelFrame = 0, destination = 0, previous = 0, position = 0;
  function cancelWheel() {
    cancelAnimationFrame(wheelFrame);
    wheelFrame = 0;
  }
  function glide(time) {
    const remaining = destination - position;
    const step = 1 - Math.exp(-Math.max(1,time-previous)/145);
    previous = time;
    if (Math.abs(remaining) < .75) {
      page.scrollTop = destination;
      wheelFrame = 0;
      return;
    }
    position += remaining*step;
    page.scrollTop = position;
    wheelFrame = requestAnimationFrame(glide);
  }
  page.addEventListener('wheel',event => {
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || event.deltaMode || (!wheelFrame && Math.abs(event.deltaY) < 40) ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY) || !page.classList.contains('tracking')) {
      cancelWheel();
      return;
    }
    event.preventDefault();
    const start = wheelFrame && (destination-page.scrollTop)*event.deltaY > 0
      ? destination : page.scrollTop;
    destination = Math.min(page.scrollHeight-page.clientHeight, Math.max(0,start+event.deltaY));
    if (!wheelFrame) {
      position = page.scrollTop;
      previous = performance.now()-16;
      wheelFrame = requestAnimationFrame(glide);
    }
  },{passive:false});
  for (const event of ['keydown','pointerdown','touchstart','focusin']) {
    document.addEventListener(event,cancelWheel,{passive:true,capture:true});
  }
  still.addEventListener('change',cancelWheel);
  window.addEventListener('resize',cancelWheel);
  draw();
})();
