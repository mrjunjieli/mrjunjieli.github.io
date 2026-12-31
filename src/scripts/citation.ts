import {translate} from '../lib/profile';

const t = translate(document.documentElement.lang === 'en' ? 'en' : 'zh');
const citation = document.querySelector<HTMLDialogElement>('#citation')!;
const bib = citation.querySelector('textarea')!;
const message = citation.querySelector<HTMLElement>('#copy-message')!;
for (const cite of document.querySelectorAll<HTMLButtonElement>('[data-bib]')) {
  cite.addEventListener('click', () => {
    bib.value = cite.dataset.bib!;
    message.textContent = '';
    citation.showModal();
  });
}
citation.querySelector('#copy-citation')!.addEventListener('click',async () => {
  try {
    await navigator.clipboard.writeText(bib.value);
    message.textContent = t('Copied','已复制');
  } catch {
    bib.focus();
    bib.select();
    message.textContent = t('Selected. Use Ctrl+C or ⌘C to copy.','已选中，请用 Ctrl+C 或 ⌘C 复制。');
  }
});
citation.addEventListener('click',e => {
  if (e.target !== citation) return;
  const {left,right,top,bottom} = citation.getBoundingClientRect();
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom) citation.close();
});
