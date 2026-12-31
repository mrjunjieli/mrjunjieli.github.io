// Each page ships with an offline snapshot. Only numbers and dates can be
// replaced by the public data branch; titles and destinations stay local.
import {translate} from '../lib/profile';

type Metrics = {
  schema: number;
  github: Record<string, {stars:number; asOf:string}>;
  scholar: {profile:string; total:number; citations:Record<string,number>; asOf:string};
};

const endpoints = [
  'https://raw.githubusercontent.com/mrjunjieli/mrjunjieli.github.io/google-scholar-stats/site-metrics.json',
  'https://cdn.jsdelivr.net/gh/mrjunjieli/mrjunjieli.github.io@google-scholar-stats/site-metrics.json',
];
const key = 'junjie.site-metrics.v1';
const t = translate(document.documentElement.lang === 'en' ? 'en' : 'zh');
const profile = document.querySelector<HTMLElement>('[data-profile]')?.dataset.profile;
const stars = [...document.querySelectorAll<HTMLElement>('[data-repo]')];
const citations = [...document.querySelectorAll<HTMLElement>('[data-citation]')];
const date = (stamp: number) => new Date(stamp).toISOString().slice(0,10);
const validCount = (n:number) => Number.isSafeInteger(n) && n>=0;
const display = (n:number) => n.toLocaleString('en-US');
let latest:Metrics | undefined;

function validDay(day:string) {
  return typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) && date(Date.parse(day))===day && day<=date(Date.now());
}
function setTime(selector:string, day:string) {
  const label = document.querySelector<HTMLTimeElement>(selector);
  if (label) label.dateTime = label.textContent = day;
}
function replaceNumber(el:HTMLElement,n:number,day:string) {
  if (!validCount(n) || day < (el.dataset.updated || '')) return false;
  el.querySelector('[data-number]')!.textContent = display(n);
  el.dataset.updated = day;
  return true;
}

function render(data:Metrics) {
  if (data?.schema!==1 || !profile || data.scholar?.profile!==profile || !data.github) return false;
  let {scholar,github} = data;
  if (!validDay(scholar.asOf) || !validCount(scholar.total) ||
      !scholar.citations || Array.isArray(scholar.citations) || !Object.keys(scholar.citations).length ||
      !Object.values(scholar.citations).every(validCount) ||
      Array.isArray(github) || !Object.keys(github).length ||
      !Object.values(github).every(item=>item && validDay(item.asOf) && validCount(item.stars))) return false;

  // A CDN may still serve yesterday's file after a direct read succeeded.
  if (latest) {
    if (latest.scholar.asOf > scholar.asOf) scholar = latest.scholar;
    for (const [repo,old] of Object.entries(latest.github)) {
      if (!github[repo] || old.asOf > github[repo].asOf) github[repo] = old;
    }
  }
  latest = {schema:1,scholar,github};

  const total = document.querySelector('[data-total]');
  const stamp = document.querySelector<HTMLTimeElement>('[data-scholar-date]');
  if (total && stamp && stamp.dateTime <= scholar.asOf) {
    total.textContent = display(scholar.total);
    setTime('[data-scholar-date]',scholar.asOf);
  }
  for (const el of citations) {
    if (replaceNumber(el,scholar.citations[el.dataset.citation!],scholar.asOf)) {
      el.title = 'Google Scholar · '+scholar.asOf;
    }
  }
  for (const el of stars) {
    const entry = github[el.dataset.repo!];
    if (!entry || !replaceNumber(el,entry.stars,entry.asOf)) continue;
    const n = display(entry.stars);
    const label = t(n+' GitHub stars', n+' 个 GitHub 星标');
    el.setAttribute('aria-label',label);
    el.title = label+' · '+entry.asOf;
  }
  const dates = stars.filter(el=>el.closest('#open-source')).map(el=>el.dataset.updated!).sort();
  if (dates[0]) setTime('[data-projects-date]', dates[0]);
  return true;
}

const hour = 3600_000;
let checked = 0;
let pending = false;
async function refresh() {
  if (document.hidden || pending || Date.now()-checked<hour) return;
  pending = true;
  checked = Date.now();
  try {
    for (const url of endpoints) {
      const controller = new AbortController();
      const timer = window.setTimeout(()=>controller.abort(),6000);
      try {
        const response = await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if (!response.ok) continue;
        const data:Metrics = await response.json();
        if (!render(data)) continue;
        try {localStorage.setItem(key,JSON.stringify({checked,data:latest}))} catch { /* Private browsing */ }
        return;
      } catch { /* Missing file, network timeout or invalid JSON. */ }
      finally {clearTimeout(timer)}
    }
  } finally { pending = false; }
}

if (location.protocol==='https:' || location.protocol==='http:') {
  // Recheck around the existing 08:00 UTC daily run, including tabs left open.
  try {
    const cache = JSON.parse(localStorage.getItem(key) || 'null');
    if (cache && render(cache.data) && Number.isSafeInteger(cache.checked) && cache.checked<=Date.now()) {
      checked = cache.checked;
    }
  } catch { /* The initial HTML remains usable without storage. */ }
  if (location.hostname==='mrjunjieli.github.io' || [...citations,...stars].some(el=>el.dataset.updated!==date(Date.now()))) {
    void refresh();
  } else {
    checked = Date.now();
  }
  window.addEventListener('pageshow', () => { if (checked) void refresh(); });
  document.addEventListener('visibilitychange',refresh);
  window.setInterval(refresh,hour);
}
