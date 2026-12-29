(() => {
  const grid = document.querySelector('.work-grid');
  const cards = [...grid.querySelectorAll(':scope > .work-card')];
  let preview;

  function previewCard(card) {
    if (card === preview) return;
    preview?.classList.remove('is-previewing');
    preview = card;
    preview?.classList.add('is-previewing');
  }

  // Full's initial filter and count are already in the HTML. Leave them alone
  // on a normal visit or reload; only restore a filtered view on history travel.
  const bar = document.querySelector('.work-filters');
  if (bar) {
    document.addEventListener('DOMContentLoaded', () => {
      const group = bar.querySelector('[role=group]');
      const count = bar.querySelector('output');
      const buttons = [...group.querySelectorAll('button')];
      const topics = buttons.map(button => button.textContent);
      function remember(topic) {
        try { history.replaceState({...history.state, workTopic:topic}, ''); } catch {}
      }
      connectChoices(group, buttons, index => {
        previewCard(null);
        const topic = topics[index];
        let visible = 0;
        for (const card of cards) {
          card.hidden = index !== 0 && !card.dataset.topics.split(' ').includes(topic);
          if (!card.hidden) visible++;
        }
        count.value = visible + '개';
        remember(topic);
      });
      const back = performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
      const saved = topics.indexOf(history.state?.workTopic);
      if (back && saved > 0) buttons[saved].click();
      else if (saved > 0) remember(topics[0]);
    });
  }

  // Mouse and keyboard share one active card. Touch follows the link directly.
  for (const card of cards) {
    card.setAttribute('aria-label', card.querySelector('h2').textContent);
    if (card.dataset.summary) card.setAttribute('aria-description', card.dataset.summary);
    // A keyboard-initiated scroll may put another card under a stationary mouse.
    card.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch' && !grid.querySelector('a:focus-visible')) previewCard(card);
    });
    card.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch' && (event.movementX || event.movementY)) previewCard(card);
    });
    function leave() {
      if (card === preview) previewCard(grid.querySelector('a:focus-visible'));
    }
    card.addEventListener('pointerleave', leave);
    card.addEventListener('pointercancel', leave);
    card.addEventListener('focus', () => {
      if (card.matches(':focus-visible')) previewCard(card);
    });
    card.addEventListener('blur', () => { if (preview === card) previewCard(null); });
  }
})();
