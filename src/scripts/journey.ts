import {voiceAt} from '../lib/voices';

const journey = document.querySelector<HTMLElement>('.journey')!;
const caption = journey.querySelector<HTMLElement>('#journey-line')!;
const choices = [...journey.querySelectorAll<HTMLButtonElement>('button[data-scene]')];
const computer = document.querySelector<HTMLElement>('.computer')!;
const scope = computer.querySelectorAll<SVGPathElement>('.studio-scope g path');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

let observer: IntersectionObserver | undefined;
let frame = 0;
let active: HTMLElement | undefined;
let start = 0;
let end = 0;

function stopMotion() {
  cancelAnimationFrame(frame);
  computer.classList.remove('tracing');
  active?.classList.remove('acting','touring');
  active = undefined;
}

function updateMonitor(now: number) {
  if (now >= end) return stopMotion();
  const phase = (now-start)/(end-start);
  scope.forEach((path,i) => {
    let d = '';
    for (let k=0; k<=56; k++) {
      const {center,slope} = voiceAt(k/56,1-i,phase, 1);
      d += (k ? ' ' : 'M') + (k*2.82).toFixed(1) + ' ' + Math.round((center+slope)*19);
    }
    path.setAttribute('d',d);
  });
  frame = requestAnimationFrame(updateMonitor);
}

function animate(target: HTMLElement) {
  stopMotion();
  if (reduced.matches || document.hidden) return;
  const tour = target === journey;
  active = target;
  // One pass. Re-selecting a stop restarts just that vignette.
  void target.offsetWidth;
  target.classList.add(tour ? 'touring' : 'acting');
  computer.classList.add('tracing');
  start = performance.now();
  end = start + (tour ? 4650 : 1250);
  frame = requestAnimationFrame(updateMonitor);
}

choices.forEach(button => {
  button.disabled = false;
  button.addEventListener('click', () => {
    observer?.disconnect();
    const select = button.getAttribute('aria-pressed') !== 'true';
    for (const item of choices) item.setAttribute('aria-pressed',String(select && item===button));
    caption.textContent = (select ? button.dataset.story : caption.dataset.intro)!;
    animate(select ? button.parentElement! : journey);
  });
});
if (!reduced.matches && 'IntersectionObserver' in window) {
  observer = new IntersectionObserver(([item])=>{
    if (item.isIntersecting && item.intersectionRatio >= .8) {
      observer?.disconnect();
      animate(journey);
    }
  },{threshold:.8});
  observer.observe(journey.querySelector('.journey-stops')!);
}
reduced.addEventListener('change',stopMotion);
document.addEventListener('visibilitychange',() => {
  if (document.hidden) stopMotion();
});
