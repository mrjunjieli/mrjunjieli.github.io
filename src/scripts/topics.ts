import {separateVoices} from './voices';

const root = document.querySelector<HTMLElement>('#topic-demos')!;
const examples = [...root.querySelectorAll<HTMLElement>('[data-example]')];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let current: HTMLElement | undefined;
let timer = 0;
let observer: IntersectionObserver | undefined;

function stopPreview() {
  window.clearTimeout(timer);
  observer?.disconnect();
}

function renderExample(example: HTMLElement, applied: boolean) {
  if (example.dataset.example === 'extraction') {
    separateVoices(applied);
    return;
  }
  const button = example.querySelector<HTMLButtonElement>('.demo-action')!;
  const description = example.querySelector<HTMLElement>('.demo-description')!;
  example.classList.toggle('applied',applied);
  const label = applied ? 'after' : 'before';
  button.querySelector('span')!.textContent = button.dataset[label]!;
  description.textContent = applied && example.classList.contains('alternate')
    ? description.dataset.alternate! : description.dataset[label]!;
}

for (const example of examples) {
  const button = example.querySelector('button')!;
  button.addEventListener('click', () => {
    stopPreview();
    if (example.dataset.example === 'extraction') return;
    if (example.dataset.example === 'recognition' && example.classList.contains('applied')) {
      example.classList.toggle('alternate');
      renderExample(example,reduce.matches);
      if (!reduce.matches) timer = window.setTimeout(() => renderExample(example,true), 950);
    } else {
      renderExample(example,!example.classList.contains('applied'));
    }
  });
}

export function demonstrate(topic:string) {
  stopPreview();
  current = examples.find(node => node.dataset.example === topic);
  root.hidden = !current;
  for (const example of examples) example.hidden = current !== example;
  if (!current) return;
  const visible = current;
  visible.classList.remove('alternate');
  renderExample(visible,false);
  if (reduce.matches || !('IntersectionObserver' in window)) return;

  // Only demonstrate the transformation once its starting state can be seen.
  observer = new IntersectionObserver(([entry])=>{
    window.clearTimeout(timer);
    if (entry.intersectionRatio < .4 || current !== visible) return;
    timer = window.setTimeout(()=>{
      if (current !== visible || document.hidden || reduce.matches) return;
      observer?.disconnect();
      renderExample(visible,true);
    }, 1300);
  },{threshold:[0,.4]});
  observer.observe(visible);
}
reduce.addEventListener('change',stopPreview);
