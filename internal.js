// Keep the buttons in place so keyboard focus and the large poster's zoom action stay put.
document.querySelectorAll('.ki-after, .ki-before').forEach(group => {
  const main = group.querySelector('.enlarge');
  const attribute = group.parentElement.querySelector('h4 small');
  group.querySelectorAll('.ki-swap').forEach(slot => {
    function labelSlot() {
      slot.setAttribute('aria-label', slot.querySelector('img').alt + ' 대표 이미지로 보기');
    }
    labelSlot();
    slot.addEventListener('click', () => {
      const previous = main.querySelector('img');
      const selected = slot.querySelector('img');
      main.replaceChildren(selected);
      slot.replaceChildren(previous);
      attribute.textContent = selected.dataset.attribute;
      labelSlot();
      if (matchMedia('(prefers-reduced-motion: no-preference)').matches && selected.animate) {
        const timing = { duration: 210, easing: 'ease-out' };
        for (const poster of [selected, previous]) {
          poster.animate([{opacity: .52, transform: 'scale(1.018)'}, {opacity: 1, transform: 'none'}], timing);
        }
      }
    });
  });
});

// Keep the original still available for zoom, reduced motion and playback failures.
const kiaHero = document.querySelector('.ki-hero');
if (kiaHero) {
  const film = kiaHero.querySelector('video');
  const control = kiaHero.querySelector('.ki-playback');
  const viewer = document.querySelector('dialog.viewer');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = !reduced.matches;
  let inView = false;
  film.muted = true;

  function reflectPlayback() {
    control.classList.toggle('playing', !film.paused);
    control.setAttribute('aria-label', film.paused ? '포스터 영상 재생' : '포스터 영상 일시정지');
  }
  function playCuts() {
    film.play().catch(error => {
      if (error.name !== 'AbortError') {
        enabled = false;
        reflectPlayback();
      }
    });
  }
  function syncPlayback() {
    if (enabled && inView && !document.hidden && !viewer?.open) playCuts();
    else film.pause();
  }
  control.addEventListener('click', () => {
    enabled = film.paused;
    if (enabled) playCuts();
    else film.pause();
  });
  film.addEventListener('playing', () => {
    film.classList.add('ready');
    reflectPlayback();
  });
  film.addEventListener('pause', reflectPlayback);
  film.addEventListener('error', () => {
    enabled = false;
    film.classList.remove('ready');
    control.hidden = true;
  });
  reduced.addEventListener('change', () => {
    enabled = !reduced.matches;
    if (!enabled) film.classList.remove('ready');
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  if (viewer) new MutationObserver(syncPlayback).observe(viewer, {attributeFilter:['open']});
  new IntersectionObserver(([entry]) => {
    // Wait for the lower part of the photo to come into view.
    if (entry.intersectionRatio >= .6) inView = true;
    else if (entry.intersectionRatio < .1) inView = false;
    syncPlayback();
  }, {threshold:[0,.1,.6]}).observe(kiaHero);
  control.hidden = false;
}
