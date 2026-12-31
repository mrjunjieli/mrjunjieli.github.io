const menu = document.querySelector<HTMLButtonElement>('.menu-btn')!;
const masthead = document.querySelector<HTMLElement>('.masthead')!;
const language = document.querySelector<HTMLAnchorElement>('.language')!;
const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('#site-nav a')];
const sections = [...navLinks, document.querySelector<HTMLAnchorElement>('.contact-btn')!]
  .map(link => document.querySelector<HTMLElement>(link.hash)!);
const research = document.querySelector<HTMLElement>('.badge-rack')!;
const projects = document.querySelector<HTMLElement>('#open-source')!;
const publications = document.querySelector<HTMLElement>('#publications')!;
const aboutPanels = [...document.querySelectorAll<HTMLDetailsElement>('#about details[id]')];

function toggleMenu(open: boolean) {
  menu.setAttribute('aria-expanded', String(open));
  masthead.classList.toggle('menu-open', open);
}

menu.addEventListener('click', event => {
  const open = !masthead.classList.contains('menu-open');
  toggleMenu(open);
  if (open && event.detail === 0) navLinks[0].focus();
});
document.addEventListener('click', e => {
  if (e.target instanceof Element && !menu.contains(e.target)) toggleMenu(false);
});
document.addEventListener('focusin', e => {
  if (e.target instanceof Node && !masthead.contains(e.target)) toggleMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && masthead.classList.contains('menu-open')) {
    toggleMenu(false);
    menu.focus();
  }
});
window.matchMedia('(min-width: 821px)').addEventListener('change', () => toggleMenu(false));

let previous = '';
function syncNav() {
  const position = masthead.offsetHeight + 0.24 * innerHeight;
  const section = sections.filter(s => s.getBoundingClientRect().top <= position).at(-1) ?? sections[0];
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const id = atEnd ? 'contact' : section.id;
  const researchBookmark = projects.getBoundingClientRect().top <= position ? projects.id : research.dataset.study || 'research';
  let bookmark = id === 'research' ? researchBookmark :
    id === 'publications' ? publications.dataset.bookmark || id : id;
  if (id === 'about') {
    const panel = aboutPanels.find(item => {
      if (!item.open) return false;
      const bounds = item.getBoundingClientRect();
      return bounds.top < innerHeight * .7 && bounds.bottom > position;
    });
    if (panel) bookmark = panel.id;
  }
  const hash = id === 'home' ? '' : '#'+bookmark;
  if (language.hash !== hash) language.hash = hash;
  if (id === previous) return;
  previous = id;
  for (const link of navLinks) {
    if (link.hash === '#' + id) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
research.addEventListener('studychange',syncNav);
publications.addEventListener('topicchange',syncNav);
aboutPanels.forEach(item => item.addEventListener('toggle',syncNav));
language.addEventListener('click',syncNav);
window.addEventListener('pageshow',syncNav);
window.addEventListener('scroll', syncNav, {passive:true});
window.addEventListener('resize', syncNav);
syncNav();

// Preserve links from the original Jekyll homepage and earlier portfolio drafts.
const aliases: Record<string, string> = {
  top: 'home', work: 'research', papers: 'publications', '-publications':'publications',
  'about-me':'about', '-educations':'experience', '-internship-experience':'experience',
  '-open-source-toolkit':'open-source', '-honors-and-awards':'honors',
  '-academic-activities':'activities', '-reviewer':'reviewing', community:'open-source',
};
function followBookmark() {
  const id = location.hash.slice(1);
  if (!id) return;
  const target = document.getElementById(aliases[id] || id);
  if (!target) return;
  if (target instanceof HTMLDetailsElement) target.open = true;
  if (id !== target.id) {
    history.replaceState(null, '', '#' + target.id);
    target.scrollIntoView({behavior:'instant'});
  }
}
followBookmark();
window.addEventListener('hashchange', followBookmark);
