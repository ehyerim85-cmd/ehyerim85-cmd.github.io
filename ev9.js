(() => {
  const doc = document.querySelector('.ev9-doc');
  const movies = [...doc.querySelectorAll('video')];
  const controls = doc.querySelectorAll('.ev9-switch button');
  doc.addEventListener('play', e => {
    for (const movie of movies) if (movie !== e.target) movie.pause();
  }, true);

  // Keep a single, user-controlled full film. Each cue is also the time
  // used to extract the still shown next to the original production board.
  const usp = doc.querySelector('#usp');
  const player = usp.querySelector('#usp-player');
  const film = player.querySelector('video');
  const back = player.querySelector('.usp-back');
  const reader = doc.closest('.case-reader');
  const frame = doc.closest('#frame');
  const intro = usp.querySelector('.usp-watch');
  let origin = intro;
  const fitFilm = () => {
    const available = reader.clientHeight - player.querySelector('.usp-tools').offsetHeight
      - player.querySelector('.ev9-credit').offsetHeight - 58;
    player.style.setProperty('--usp-width', Math.max(260, available * 16 / 9) + 'px');
  };
  new ResizeObserver(fitFilm).observe(reader);
  fitFilm();
  function showAtTop(block, focus) {
    const offset = block.getBoundingClientRect().top - reader.getBoundingClientRect().top;
    frame.scrollBy({top: offset - 16, behavior: 'instant'});
    requestAnimationFrame(() => focus.focus({preventScroll: true}));
  }
  intro.addEventListener('click', () => { origin = intro; });
  usp.querySelectorAll('[data-usp-ms]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.closest('.usp-row')) origin = button;
      const at = Number(button.dataset.uspMs) / 1000;
      film.currentTime = at;
      // Some mobile players load metadata only after the first play gesture.
      if (film.readyState === 0) {
        film.onloadedmetadata = () => {
          film.onloadedmetadata = null;
          film.currentTime = at;
        };
      }
      film.play().catch(() => film.focus({preventScroll: true}));
      showAtTop(player, film);
    });
  });
  back.addEventListener('click', () => {
    film.pause();
    showAtTop(origin.closest('.usp-row') || usp, origin);
  });

  for (const choice of controls) choice.addEventListener('click', () => {
    for (const button of controls) {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      const selected = choice === button;
      button.setAttribute('aria-pressed', String(selected));
      if (!selected) panel.querySelector('video').pause();
      panel.hidden = !selected;
    }
  });
})();
