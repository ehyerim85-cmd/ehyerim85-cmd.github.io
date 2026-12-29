// The source decks are flattened 1920 × 1080 sheets. Move a duplicate of the
// photograph inside its own bounds so type, gutters and page marks stay put.
const fullSheet = [0, 0, 1920, 1080];
const still = [1, 960, 540];
const push = (box, x, y, zoom=1.10) => ({box, from:still, to:[zoom,x,y]});
const pull = (box, x, y, zoom=1.10) => ({box, from:[zoom,x,y], to:still});
const pan = ([x,y,r,b], zoom=1.08) => ({
  box:[x,y,r,b], from:[zoom,x,(y+b)/2], to:[zoom,r,(y+b)/2]
});

// No camera move on dense copy, charts and boards with overlapping pictures.
const shots = {
  // Street Heroes — focus on the street vendor, the shared reference and the smile.
  '5_1': [push([714,326,1148,821], 923,579,1.16)],
  '5_3': [pull([1319,431,1848,927], 1580,650,1.08)],
  '5_7': [push([697,388,1154,893], 923,595,1.12)],
  '5_12': [push([428,787,741,1080],584,942,1.16)],
  '5_14': [push([0,0,1851,1080], 1060,300,1.027)],
  '5_16': [pull([0,0,1850,1080], 945,564,1.035)],

  // Kia Connect Store — move along the dashboard, not through the paired stills.
  a1: [push(fullSheet, 1110,562,1.085)],
  a3: [pan(fullSheet,1.055)],
  'toy-story-display': [pull(fullSheet, 1440,810,1.058)],
  a2: [push(fullSheet, 1000,530,1.055)],

  // Yang Yang — alternate real places with motionless strategy pages.
  '4_5': [pull(fullSheet, 960,540,1.045)],
  '4_12': [pan([718,0,1920,1080],1.10)],
  '4_17': [push(fullSheet, 960,550,1.055)],

  // HERA — keep the type and product swatch stable at the portrait boundary.
  '8_3': [pull([0,632,894,1080], 388,820),push([894,632,1862,1080],1280,815)],
  '8_13': [push([832,0,1865,1080],832,906,1.095)],
  '8_16': [pan([222,392,786,852],1.08),pull([1069,388,1634,860],1324,564)],

  // Sulwhasoo — the amber type and vertical lockup remain at their original scale.
  '11_2': [pull([899,0,1862,1080],1650,58,1.045)],
  '11_5': [push([872,0,1862,1080],1452,341,1.085)],

  // Film references — the text above these panels is fixed.
  ou_33: [push([454,609,1283,1080],869,663,1.13)],
  ou_54: [pan([799,321,1841,1080],1.075)],
  '10_10': [push([70,341,1109,970],574,601,1.125)],
  '7_6': [pull(fullSheet,960,540,1.06)],
  '7_10': [pan([0,324,933,947],1.13)],
  '7_14': [push([0,417,592,903],133,594,1.10)]
};

// Exact rows of image panels. Let attention move from left to right once,
// then hold the unobscured board before cutting to the next one.
const sequences = {
  '4_6': [[32,585,450,1006],[483,585,902,1006],[935,585,1353,1006],[1387,585,1805,1006]],
  '8_11': [[0,610,917,1080],[917,610,1862,1080]],
  '9_74': [[67,321,609,759],[697,321,1250,759],[1319,321,1868,759]],
  '12_3': [[70,65,897,880],[958,0,1920,1080]],
  '12_9': [[70,313,1840,608],[70,738,1840,997]],
  '10_9': [[70,375,680,606],[706,375,1240,606],[1267,375,1855,606]]
};

function setupProposalPreview(preview) {
  const pages = [...preview.querySelectorAll('.preview-page')];
  const screen = preview.querySelector('.preview-screen');
  const note = preview.querySelector('.sheet-note');
  const resume = preview.querySelector('.selection-links button');
  const links = [...preview.closest('article').querySelectorAll('.sheet-link')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dissolve = 720;
  let current = 0, visible = false;
  let animations = [];
  let lastPage;

  function clear(page) {
    page?.querySelectorAll('.shot-window').forEach(layer => layer.remove());
  }
  function cancel() {
    for (const animation of animations) animation.cancel();
    animations = [];
  }
  function sync() {
    for (const animation of animations) {
      if (animation.playState === 'finished') continue;
      if (visible && !document.hidden) animation.play();
      else animation.pause();
    }
  }
  function run(target, frames, timing) {
    const animation = target.animate(frames, timing);
    animations.push(animation);
    return animation;
  }
  function layer(page, [x,y,r,b], original) {
    const window = document.createElement('span');
    window.className = 'shot-window';
    window.setAttribute('aria-hidden','true');
    window.style.clipPath = 'inset(' + [y/10.8,(1920-r)/19.2,(1080-b)/10.8,x/19.2].join('% ') + '%)';
    if (original) window.append(original.cloneNode(true));
    page.append(window);
    return window;
  }
  function transform([scale,x,y]) {
    return 'translate(' + (1-scale)*x/19.2 + '%, ' + (1-scale)*y/10.8 + '%) scale(' + scale + ')';
  }
  function compose(page, duration, previous) {
    const cue = page.dataset.cue;
    for (const shot of shots[cue] || []) {
      const image = layer(page, shot.box, page.querySelector('.slide-art img')).firstChild;
      image.style.transformOrigin = '0 0';
      const end = transform(shot.to);
      image.style.transform = end;
      run(image, [{transform:transform(shot.from)}, {transform:end}], {
        duration:duration-150, easing:'cubic-bezier(.24,.02,.22,1)'
      });
    }
    (sequences[cue] || []).forEach((box,i) => {
      const shade = layer(page,box);
      shade.style.background = '#10141c';
      run(shade,[{opacity:.25},{opacity:0}],{delay:300 + i*335, duration:870, fill:'backwards'});
      shade.style.opacity = '0';
    });
    // The two adidas KVs share the same wall. Change the posters in sequence.
    if (cue === '9_56' && previous?.dataset.cue === '9_38') {
      [[635,145,1200,1014],[1200,145,1772,1014]].forEach((box,i) => {
        const poster = layer(page,box,previous.querySelector('.slide-art img'));
        poster.style.opacity = '0';
        run(poster,[{opacity:1},{opacity:0}],{delay:360+i*580,duration:790,easing:'ease-in-out',fill:'backwards'});
      });
    }
  }
  function updateNote(page) {
    if (!note) return;
    for (const link of links) {
      if (link.hash === '#' + page.id) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    }
    preview.classList.toggle('is-linked', !!page.dataset.point);
    note.querySelector('.sheet-source').textContent = '원본 ' + page.dataset.page + '쪽';
    note.querySelector('.sheet-caption').textContent = page.dataset.note || page.dataset.caption || '';
  }

  function show(index, {fade = false, linked = false} = {}) {
    cancel();
    clear(lastPage);
    const previous = fade ? pages[current] : null;
    const page = pages[index];
    if (!fade) clear(pages[current]);
    current = index;
    lastPage = previous;
    pages.forEach(p => p.setAttribute('aria-hidden', String(p !== page)));
    updateNote(page);
    // Keep a deliberately selected source on screen until the visitor resumes.
    if (resume) resume.hidden = !linked;
    if (linked) return;
    const duration = Number(page.dataset.hold) + 1450;
    compose(page, duration, previous);
    if (previous) {
      // One opaque outgoing frame under the new one prevents a white flash.
      const back = run(previous,[{visibility:'visible'},{visibility:'visible'}],{duration:dissolve});
      back.onfinish = () => clear(previous);
      run(page,[{opacity:0},{opacity:1}],{duration:dissolve,easing:'ease-in-out'});
    }
    const timer = run(page,[],{duration});
    timer.onfinish = () => {
      if (animations.includes(timer)) show((index+1)%pages.length,{fade:true});
    };
    sync();
  }

  function reveal(hash, focus=false) {
    const i = pages.findIndex(page => page.id && '#' + page.id === hash);
    if (i < 0) return false;
    if (!reduced.matches) show(i,{linked:true});
    else updateNote(pages[i]);
    if (focus) {
      pages[i].tabIndex = -1;
      pages[i].focus({preventScroll:true});
    }
    return true;
  }
  function configure() {
    cancel();
    preview.classList.toggle('is-reel', !reduced.matches);
    if (reduced.matches) {
      // Expose every sheet in document order without forcing any playback.
      preview.classList.remove('is-linked');
      pages.forEach(page => { clear(page); page.removeAttribute('aria-hidden'); });
      links.forEach(link => link.removeAttribute('aria-current'));
    } else if (!reveal(location.hash)) show(current);
  }
  resume?.addEventListener('click', () => {
    if (location.hash.startsWith('#sheet-')) history.replaceState(history.state, '', '#highlights');
    if (resume.matches(':focus-visible')) note.querySelector('a').focus({preventScroll:true});
    show(current);
  });
  links.forEach(link => link.addEventListener('click', e => {
    if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) reveal(link.hash,e.detail === 0);
  }));
  note?.querySelector('a').addEventListener('click', e => {
    if (!e.detail) (links.find(link => link.closest('#summary') && link.hasAttribute('aria-current')) || links[0]).focus({preventScroll:true});
  });
  window.addEventListener('hashchange', () => reveal(location.hash));
  reduced.addEventListener('change', configure);
  document.addEventListener('visibilitychange', sync);
  configure();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .46;
    sync();
  }, {threshold:[0,.46]}).observe(screen);
}

document.querySelectorAll('.proposal-preview:not([data-hera-reader])').forEach(setupProposalPreview);

// One reference and its source excerpt stay together. Non-adjacent excerpts
// have separate players and timecodes, so they never imply an original cut.
function setupEffectStudy(study) {
  const stage = study.querySelector('.effect-stage');
  const examples = [...stage.querySelectorAll('.effect-example')];
  const videos = examples.map(el => el.querySelector('video'));
  const choices = study.querySelector('.example-choices');
  const buttons = [...study.querySelectorAll('.example-choices button')];
  const controls = study.querySelector('.effect-controls');
  const toggle = controls.querySelector('.effect-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let paused = reduced.matches;
  let visible = false;
  let nextTimer, paintId;

  const tracks = examples.map(el => ({
    slider: el.querySelector('input'),
    cuts: el.dataset.cuts.split(',').filter(Boolean).map(Number),
    cues: [...el.querySelectorAll('.cut-units i, .plan-art img')]
  }));

  function paint() {
    const video = videos[current];
    const {slider, cuts, cues} = tracks[current];
    const time = video.ended ? Number(slider.max) : video.currentTime;
    slider.value = time;
    slider.parentElement.style.setProperty('--elapsed', (time / slider.max * 100) + '%');
    if (cues.length > 1) {
      const frame = Math.floor(time * 24000 / 1001);
      const index = cuts.filter(cut => cut <= frame).length;
      cues.forEach((cue, i) => cue.classList.toggle('on-screen', i === index));
    }
    if (!video.paused) paintId = requestAnimationFrame(paint);
  }

  function sync() {
    clearTimeout(nextTimer);
    cancelAnimationFrame(paintId);
    const video = videos[current];
    const active = visible && !document.hidden && !paused;
    toggle.classList.toggle('paused', paused);
    toggle.title = paused ? '장면 재생' : '장면 일시정지';
    toggle.setAttribute('aria-label', toggle.title);
    if (!active) {
      video.pause();
    } else if (video.ended) {
      // Leave time to read the comparison before advancing.
      const hold = Math.max(850, 5200 - video.duration * 1000);
      nextTimer = setTimeout(() => show((current + 1) % videos.length), hold);
    } else if (video.paused) {
      video.play().catch(error => {
        if (error.name === 'AbortError' || video !== videos[current] || paused) return;
        paused = true;
        sync();
      });
    }
    paint();
  }

  function show(index) {
    videos[current].pause();
    current = index;
    examples.forEach((el, i) => { el.hidden = i !== current; });
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
    const video = videos[current];
    if (video.currentTime || video.ended) video.currentTime = 0;
    sync();
  }

  function togglePlay() {
    paused = !paused;
    if (!paused && videos[current].ended) show(current);
    else sync();
  }

  videos.forEach((video, i) => {
    const slider = tracks[i].slider;
    video.controls = false;
    video.muted = true;
    video.addEventListener('click', togglePlay);
    video.addEventListener('ended', () => { if (i === current) sync(); });
    video.addEventListener('seeked', () => {
      if (i === current && paused) paint();
    });
    slider.parentElement.hidden = false;
    slider.addEventListener('input', () => {
      paused = true;
      video.pause();
      video.currentTime = slider.valueAsNumber;
      sync();
    });
  });
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    paused = false;
    show(i);
  }));
  toggle.addEventListener('click', togglePlay);
  controls.querySelector('.effect-replay').addEventListener('click', () => {
    paused = false;
    show(current);
  });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { paused = reduced.matches; sync(); });
  controls.hidden = false;
  if (choices) choices.hidden = false;
  show(0);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .35;
    sync();
  }, {threshold:[0, .35]});
  observer.observe(stage);
}

document.querySelectorAll('.effect-study').forEach(setupEffectStudy);
