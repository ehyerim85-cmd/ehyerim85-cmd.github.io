// Keep image buttons in the document so the existing lightbox handles each
// original and each clipped print. Only the selected view is in the tab order.
document.addEventListener('DOMContentLoaded', () => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const group of document.querySelectorAll('[data-study-switch]')) {
    const buttons = [...group.querySelectorAll('button[aria-controls]')];
    const views = buttons.map(b => document.getElementById(b.getAttribute('aria-controls')));
    if (!buttons.length || views.some(view => !view)) continue;
    let current = 0;
    function show(index) {
      views.forEach((view, i) => { view.hidden = i !== index; });
      if (index !== current && !reduced.matches) {
        views[index].animate?.([{opacity:.4}, {opacity:1}], {duration:180, easing:'ease-out'});
      }
      current = index;
    }
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0)));
    show(0);
    connectChoices(group, buttons, show);
    // In the two-row menu, move vertically within the same column.
    group.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      const row = buttons.findIndex(b => b.offsetTop > buttons[0].offsetTop + 2);
      const index = buttons.indexOf(event.target);
      if (row <= 0 || index < 0) return;
      const next = buttons[index + (event.key === 'ArrowDown' ? row : -row)];
      if (!next) return;
      event.preventDefault();
      next.focus({preventScroll:true});
      next.click();
    });
    (group.closest('.lu-meaning') || group).hidden = false;
  }
});
