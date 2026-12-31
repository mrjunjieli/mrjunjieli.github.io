import {smooth, voiceAt, weavePaths} from '../lib/voices';
import {tapePaths, visibleStart} from '../lib/reel';

const figure = document.querySelector<HTMLElement>('.voice-weave')!;
const button = figure.querySelector('button')!;
const label = button.querySelector('span')!;
const drawing = figure.querySelector<SVGSVGElement>('#voice-drawing')!;
const description = drawing.getAttribute('aria-label')!;
const paths = Array.from(drawing.querySelectorAll('g.amber, g.jade'), g => g.querySelectorAll('path'));
const markers = drawing.querySelector<SVGGElement>('.tracers')!;
const dots = markers.querySelectorAll('circle');
const reel = document.querySelector<HTMLElement>('.reel-scene')!;
const rotor = reel.querySelector<SVGGElement>('.reel-rotor')!;
const ink = reel.querySelectorAll<SVGPathElement>('.tape-print path');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

let separated = false;
let split = 0;
let startSplit = 0;
let transitioning = false;
let changedAt = 0;
let hover: number | undefined;
let ratio = 1;
let tapeStart = 0;
let frame = 0;
const duration = 4100;
const intro = {visible:false, elapsed:0};
const outro = {visible:false, elapsed:0};
let previous = 0;

// Only draw while the illustration is in view. Each introduction runs once,
// with a stationary illustration for reduced motion and non-scripted browsers.
function requestDraw() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
}
function measure() {
  if (drawing.clientWidth) ratio = drawing.clientHeight / drawing.clientWidth * (2400/320);
  const box = reel.getBoundingClientRect();
  tapeStart = visibleStart(box.left,box.width);
  requestDraw();
}

function trace(progress: number | undefined, phase: number) {
  if (progress === undefined || reduce.matches) {
    markers.setAttribute('visibility','hidden');
    return;
  }
  markers.setAttribute('visibility','visible');
  dots.forEach((dot,i) => {
    const {center} = voiceAt(progress, i, phase, split);
    dot.setAttribute('transform',`translate(${2400*progress} ${160+148*center}) scale(${ratio} 1)`);
  });
}

function drawReel(phase: number) {
  const box = reel.getBoundingClientRect();
  const visible = smooth((innerHeight-box.top) / Math.min(innerHeight,box.height));
  const angle = reduce.matches ? 0 : -92*(1-visible) - 24*Math.sin(phase*Math.PI);
  rotor.setAttribute('transform',`rotate(${angle})`);
  const traces = tapePaths(phase,split,angle,tapeStart);
  ink.forEach((path,i) => path.setAttribute('d',traces[i]));
}

function draw(now: number) {
  frame = 0;
  const dt = previous ? Math.min(56, now - previous) : 0;
  previous = now;
  if (transitioning) {
    const amount = reduce.matches ? 1 : smooth((now - changedAt)/850);
    split = startSplit + (Number(separated)-startSplit)*amount;
    transitioning = amount < 1;
  }
  let moving = transitioning;
  for (const scene of [intro, outro]) {
    if (!scene.visible) continue;
    scene.elapsed = reduce.matches ? duration : Math.min(duration,scene.elapsed+dt);
    const p = scene.elapsed/duration;
    const active = p<1;
    const phase = active ? smooth(p) : 0;
    if (scene === intro) {
      for (let voice=0; voice<2; voice++) {
        const d = weavePaths(voice,phase,split);
        paths[voice].forEach((path,j) => path.setAttribute('d',d[j]));
      }
      trace(hover ?? (active ? p : undefined),phase);
    } else {
      drawReel(phase);
    }
    moving ||= active;
  }
  if (moving) requestDraw();
  else previous = 0;
}

button.hidden = false;
export function separateVoices(value: boolean) {
  if (value === separated) return;
  separated = value;
  startSplit = split;
  changedAt = performance.now();
  transitioning = true;
  figure.classList.toggle('separated',separated);
  label.textContent = (separated ? button.dataset.weave : button.dataset.separate)!;
  drawing.setAttribute('aria-label',separated ? drawing.dataset.split! : description);
  button.setAttribute('aria-pressed',String(value));
  requestDraw();
}
button.addEventListener('click', () => separateVoices(!separated));
figure.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || reduce.matches) return;
  const rect = drawing.getBoundingClientRect();
  const x = (e.clientX-rect.left)/rect.width;
  hover = x >= 0 && x <= 1 ? x : undefined;
  if (intro.elapsed === duration && !transitioning) trace(hover,0);
});
figure.addEventListener('pointerleave', () => {
  hover = undefined;
  if (intro.elapsed === duration) trace(undefined,0);
});

function trackScroll() {
  if (outro.visible && !reduce.matches) {
    window.addEventListener('scroll',requestDraw,{passive:true});
  } else {
    window.removeEventListener('scroll',requestDraw);
  }
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const scene = entry.target === drawing ? intro : outro;
    scene.visible = entry.isIntersecting && (scene === outro || entry.intersectionRatio >= .25);
    if (scene === intro && !scene.visible) {
      hover = undefined;
      trace(undefined, 0);
    }
  }
  trackScroll();
  measure();
}, {threshold:[0,.25]});
observer.observe(drawing);
observer.observe(reel);
window.addEventListener('resize',measure);
window.addEventListener('pageshow',measure);
document.addEventListener('visibilitychange',() => {
  previous = 0;
  if (!document.hidden) requestDraw();
});
reduce.addEventListener('change',() => {
  hover = undefined;
  trackScroll();
  if (reduce.matches) {
    intro.elapsed = outro.elapsed = duration;
  }
  requestDraw();
});
