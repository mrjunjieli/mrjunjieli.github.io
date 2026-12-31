import {translate} from '../lib/profile';

const t = translate(document.documentElement.lang === 'en' ? 'en' : 'zh');
const papers = document.querySelector<HTMLElement>('#publications')!;
const topics = [...papers.querySelectorAll<HTMLButtonElement>('[data-filter]')];
const select = papers.querySelector<HTMLSelectElement>('#topic-filter')!;
const total = papers.querySelector<HTMLElement>('#papers-title sup')!;
const input = papers.querySelector<HTMLInputElement>('#paper-query')!;
const more = papers.querySelector<HTMLButtonElement>('#more-papers')!;
const note = papers.querySelector<HTMLElement>('#paper-count')!;
const empty = papers.querySelector<HTMLElement>('.empty-state')!;
const limit = 5;
const normalize = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[‐‑–—-]/g,' ').toLowerCase();
const entries = [...papers.querySelectorAll<HTMLElement>('.paper')].map(row => ({
  row,
  keywords: normalize(row.textContent + ' ' + row.dataset.keywords),
}));

let chosen = 'all';
let expanded = false;

function render() {
  const terms = normalize(input.value).trim().split(/\s+/);
  let count = 0;
  for (const {row,keywords} of entries) {
    const match = (chosen === 'all' || row.dataset.topic === chosen) && terms.every(term => keywords.includes(term));
    if (match) count++;
    row.hidden = !match || (!expanded && count > limit);
  }
  for (const button of topics) button.setAttribute('aria-pressed',String(button.dataset.filter === chosen));
  total.textContent = String(count);
  select.value = chosen;
  empty.hidden = count !== 0;
  note.textContent = t(`${count} results`, `匹配 ${count} 篇论文`);
  more.hidden = count <= limit;
  more.setAttribute('aria-expanded', String(expanded));
  more.querySelector('span')!.textContent = expanded ? t('Show fewer','收起列表') : t(`Show all ${count} papers`, `查看全部 ${count} 篇`);
}

function filter(topic: string) {
  expanded = false;
  chosen = topic;
  render();
}
input.addEventListener('input', () => filter(chosen));
select.addEventListener('change', () => filter(select.value));
topics.forEach(button => button.addEventListener('click', () => filter(button.dataset.filter!)));
more.addEventListener('click', () => {
  expanded = !expanded;
  render();
  if (!expanded) {
    papers.scrollIntoView();
    const currentFilter = select.offsetWidth ? select : topics.find(button => button.dataset.filter === chosen);
    currentFilter?.focus({preventScroll:true});
  } else {
    const next = entries.filter(({row}) => !row.hidden)[limit]?.row;
    next?.querySelector('a')?.focus({preventScroll:true});
    next?.scrollIntoView({block:'nearest'});
  }
});
papers.querySelector('#clear-search')!.addEventListener('click', () => {
  input.value = '';
  filter('all');
  input.focus();
});

function revealPaper() {
  const paper = entries.find(({row}) => '#' + row.id === location.hash);
  if (!paper) return;
  input.value = '';
  chosen = 'all';
  expanded = true;
  render();
  paper.row.scrollIntoView({behavior:'instant'});
}
render();
revealPaper();
window.addEventListener('hashchange',revealPaper);
