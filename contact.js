(() => {
  const link = document.querySelector('.email-actions a');
  const copy = document.querySelector('.copy-email');
  const message = document.querySelector('.copy-message');
  const label = copy.querySelector('span');
  let timer;
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    message.textContent = '';
    let copied = false;
    try {
      await navigator.clipboard.writeText(link.textContent.trim());
      copied = true;
    } catch {
      // Keep the address selected for a manual copy if clipboard access is blocked.
      const selection = window.getSelection();
      selection.selectAllChildren(link);
      try { copied = document.execCommand('copy'); } catch {}
      if (copied) selection.removeAllRanges();
    }
    copy.classList.toggle('copied', copied);
    message.classList.toggle('success', copied);
    label.textContent = copied ? '복사됨' : '복사';
    message.textContent = copied ? '이메일 주소 복사됨' : '선택된 이메일 주소를 직접 복사해 주세요.';
    timer = setTimeout(() => {
      copy.classList.remove('copied');
      label.textContent = '복사';
      message.textContent = '';
    }, copied ? 2300 : 6000);
  });
})();
