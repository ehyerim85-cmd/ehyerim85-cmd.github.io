// The same clips play in the portfolio's pinned reader and in the free-scrolling review.
(() => {
  const article = document.querySelector('.lu-doc');
  if (!article) return;
  const reader = article.closest('.case-reader');
  const frame = article.closest('.frame');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const videos = [...article.querySelectorAll('.lu-player video')];
  const records = new Map();
  const fps = 24; // Frame rate of the logo animation and archive clips.

  function start(video) {
    videos.forEach(other => { if (other !== video) other.pause(); });
    const state = records.get(video);
    state.manualPause = false;
    video.play().catch(error => {
      if (error.name === 'AbortError') return;
      // Keep native playback accessible if the browser refuses scripted playback.
      state.manualPause = true;
      video.controls = true;
      state.button.hidden = true;
    });
  }
  function sync() {
    const hidden = document.hidden || document.querySelector('dialog[open]');
    for (const v of videos) {
      if (hidden || records.get(v).ratio < .12) v.pause();
    }
    if (hidden || reduced.matches || videos.some(v => !v.paused)) return;
    const next = videos.filter(v => {
      const state = records.get(v);
      return !state.manualPause && !state.seeking && state.ratio >= .42;
    }).sort((a,b) => records.get(b).ratio - records.get(a).ratio)[0];
    if (next) start(next);
  }
  for (const video of videos) {
    const button = document.createElement('button');
    button.className = 'lu-control';
    button.type = 'button';
    button.setAttribute('aria-controls',video.id);
    video.parentElement.append(button);
    const state = { button, ratio:0, manualPause:false };
    records.set(video,state);
    video.muted = true;
    video.controls = false;
    video.loop = true;
    function update() {
      video.parentElement.classList.toggle('is-playing',!video.paused);
      button.title = video.paused ? '재생' : '일시정지';
      button.setAttribute('aria-label',video.getAttribute('aria-label')+' '+button.title);
    }
    function toggle() {
      state.request = null;
      state.seeking = false;
      if (video.paused) start(video);
      else { state.manualPause = true; video.pause(); }
    }
    button.addEventListener('click',toggle);
    video.addEventListener('click',() => { if (!video.controls) toggle(); });
    video.addEventListener('play',update);
    video.addEventListener('pause',update);
    update();
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => { records.get(e.target).ratio = e.intersectionRatio; });
    sync();
  },{threshold:[0,.12,.25,.42,.55,.75,.9,1]});
  videos.forEach(video => observer.observe(video));
  document.addEventListener('visibilitychange',sync);
  const viewer = document.querySelector('dialog.viewer');
  if (viewer) new MutationObserver(sync).observe(viewer,{attributes:true,attributeFilter:['open']});
  reduced.addEventListener('change',() => {
    if (reduced.matches) videos.forEach(video => video.pause());
    else sync();
  });

  // The pinned reader moves through a transform, so scroll the frame, not the video.
  function showClip(video) {
    const rect = video.getBoundingClientRect();
    if (reader && frame) {
      const bounds = reader.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
        const inset = Math.max(0, (bounds.height - rect.height) / 2);
        frame.scrollBy({top:rect.top - bounds.top - inset, behavior:'instant'});
      }
    } else if (rect.top < 55 || rect.bottom > innerHeight) {
      video.scrollIntoView({block:'center',behavior:'instant'});
    }
  }
  // Static hosts without byte ranges can play an MP4 but report a seekable end of 0.
  // Only those hosts need to buffer the short recording as a local, seekable source.
  async function seekFrame(video, frameNumber) {
    const state = records.get(video);
    const request = state.request = Symbol();
    state.seeking = true;
    state.manualPause = false;
    video.pause();
    showClip(video);
    const time = (frameNumber + .2) / fps;
    const ranges = video.seekable;
    if (state.localSource || (location.protocol !== 'file:' &&
        (!ranges.length || ranges.end(ranges.length - 1) < time))) {
      state.localSource ??= fetch(video.src).then(async response => {
        if (!response.ok) throw new Error('Clip unavailable');
        const source = URL.createObjectURL(await response.blob());
        return new Promise((resolve, reject) => {
          video.addEventListener('loadedmetadata', resolve, {once:true});
          video.addEventListener('error', reject, {once:true});
          video.src = source;
        });
      });
      try { await state.localSource; }
      catch { state.localSource = null; }
    }
    if (request !== state.request) return;
    state.seeking = false;
    video.removeAttribute('poster');
    video.currentTime = time;
    if (!document.hidden) start(video);
  }
  for (const cue of article.querySelectorAll('[data-cue]')) {
    cue.addEventListener('click',() => {
      const video = document.getElementById(cue.dataset.cue);
      seekFrame(video, Number(cue.dataset.frame));
    });
  }
  const logo = article.querySelector('#logoFilm');
  const stages = article.querySelector('.lu-steps');
  if (logo && stages) {
    const buttons = stages.querySelectorAll('[data-cue]');
    function showStage() {
      const t = logo.currentTime;
      // The final turn separates the symbol into the three original shapes.
      const current = buttons[t < 2.65 || t >= 9.65 ? 0 : t < 5.45 || t >= 9.27 ? 1 : 2];
      if (current.hasAttribute('aria-current')) return;
      buttons.forEach(button => button.removeAttribute('aria-current'));
      current.setAttribute('aria-current','step');
    }
    // The poster shows the finished mark until playback starts.
    logo.addEventListener('playing',showStage);
    logo.addEventListener('timeupdate',showStage);
    logo.addEventListener('seeked',showStage);
    stages.hidden = false;
  }
})();
