import {translate} from '../lib/profile';

const contact = document.querySelector<HTMLElement>('#contact')!;
const t = translate(document.documentElement.lang === 'en' ? 'en' : 'zh');
const buttons = contact.querySelectorAll<HTMLButtonElement>('.copy-email');
const feedback = contact.querySelector<HTMLElement>('.mail-feedback')!;
let timer = 0;
let request = 0;

buttons.forEach(copy => {
  const address = copy.closest('.mail-actions')!.querySelector<HTMLElement>('.mail-text')!;
  const email = address.textContent!.trim();
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const id = ++request;
    window.clearTimeout(timer);
    buttons.forEach(button => button.classList.remove('is-copied'));
    feedback.textContent = '';
    try {
      await navigator.clipboard.writeText(email);
      if (id !== request) return;
      copy.classList.add('is-copied');
      feedback.textContent = copy.dataset.copied!;
    } catch {
      if (id !== request) return;
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      feedback.textContent = selection?.toString().trim() === email
        ? t('Copy the selected address', '请手动复制已选中的邮箱')
        : t('Select the address to copy it', '请选中邮箱地址后复制');
    }
    timer = window.setTimeout(() => {
      feedback.textContent = '';
      copy.classList.remove('is-copied');
    }, 2400);
  });
});
