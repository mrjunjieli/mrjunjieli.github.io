const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const zh = document.documentElement.lang.startsWith('zh');

// The pivot is fixed to the rod. Integrate a damped angular spring only while
// the pointer is moving or the lanyard is settling back to its resting angle.
function suspend(slot: HTMLElement) {
  const hanging = slot.querySelector<HTMLElement>('.pendulum')!;
  let angle = 0;
  let speed = 0;
  let target = 0;
  let frame = 0;
  let previous = 0;

  function update(time: number) {
    const dt = Math.min(1 / 30, Math.max(0,(time - previous) / 1000));
    previous = time;
    speed += dt * ((target - angle) * 135 - speed * 12);
    angle += speed * dt;
    if (Math.abs(angle - target) < .01 && Math.abs(speed) < .05 || reduced.matches) {
      angle = reduced.matches ? 0 : target;
      speed = 0;
      frame = 0;
    } else {
      frame = requestAnimationFrame(update);
    }
    hanging.style.setProperty('--swing', angle.toFixed(3) + 'deg');
  }
  function move(to: number, impulse = 0) {
    if (reduced.matches) return;
    target = to;
    speed = Math.max(-40,Math.min(40, speed + impulse));
    if (frame) return;
    previous = performance.now();
    frame = requestAnimationFrame(update);
  }
  function lean(event: PointerEvent) {
    if (event.pointerType === 'touch' || reduced.matches || slot.classList.contains('flipped')) return;
    const rect = slot.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 2 - 1;
    hanging.style.setProperty('--lean', (x * 6).toFixed(2)+'deg');
    move(-x * 2.6);
  }
  slot.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || slot.classList.contains('flipped')) return;
    lean(event);
    move(target, target >= 0 ? 17 : -17);
  });
  slot.addEventListener('pointermove', lean);
  const reset = () => {
    hanging.style.removeProperty('--lean');
    move(0);
  };
  slot.addEventListener('pointerleave',reset);
  slot.addEventListener('pointercancel',reset);
  reduced.addEventListener('change',reset);
  return (direction: number) => {
    reset();
    move(0,direction * 25);
  };
}

for (const rack of document.querySelectorAll<HTMLElement>('.badge-rack')) {
  const section = rack.closest('section')!;
  const track = rack.querySelector<HTMLElement>('.rack-window')!;
  const slots = [...rack.querySelectorAll<HTMLElement>('.badge-slot')];
  const indicator = rack.querySelector<HTMLElement>('[data-range]')!;
  const dots = rack.querySelector<HTMLElement>('.rack-pages')!;
  const next = rack.querySelector<HTMLButtonElement>('[data-move="1"]')!;
  let visible = 0;
  let start = 0;
  let endsAt = 0;
  let step = 0;
  let current = slots.findIndex(slot => '#'+slot.id === location.hash);

  function remember(index:number) {
    current = index;
    const target = slots[index].id;
    if (rack.dataset.study === target) return;
    rack.dataset.study = target;
    rack.dispatchEvent(new Event('studychange'));
  }

  const cards = slots.map((slot, index) => {
    const front = slot.querySelector<HTMLAnchorElement>('[data-turn]')!;
    const back = slot.querySelector<HTMLElement>('.pass-back')!;
    const read = back.querySelector<HTMLAnchorElement>('.read-study')!;
    const close = back.querySelector<HTMLButtonElement>('.unflip')!;
    const swing = suspend(slot);
    front.setAttribute('role','button');
    front.setAttribute('aria-expanded','false');
    front.setAttribute('aria-label',front.dataset.label + '. ' + slot.querySelector('.pass-question')!.textContent);
    function turn(open: boolean, focus = true) {
      if (open === slot.classList.contains('flipped')) return;
      slot.classList.toggle('flipped',open);
      front.setAttribute('aria-expanded',String(open));
      front.inert = open;
      back.inert = !open;
      if (open) remember(index);
      swing(open ? 1 : -1);
      if (focus) (open ? read : front).focus({preventScroll:true});
    }
    front.addEventListener('click',e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      turn(true);
    });
    front.addEventListener('keydown',e => {
      if (e.key === ' ') {
        e.preventDefault();
        turn(true);
      }
    });
    close.addEventListener('click',()=>turn(false));
    read.addEventListener('click',e=>{
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      // A full reload on Back must find the right group, just like a cached page.
      history.replaceState(history.state,'','#'+slot.id);
    });
    slot.addEventListener('keydown',e=>{
      if (e.key === 'Escape') turn(false);
    });
    return {slot,front,read,turn,index};
  });

  function sync() {
    if (!step) return;
    start = Math.max(0,Math.min(endsAt,Math.round(track.scrollLeft / step)));
    if (current < start || current >= start+visible) remember(start);
    const range = visible===1 ? String(start+1) : (start+1)+'–'+(start+visible);
    if (indicator.textContent !== range) indicator.textContent = range;
    for (const {slot,index,turn} of cards) {
      const out = index<start || index>=start+visible;
      if (out && !slot.inert) {
        if (slot.contains(document.activeElement)) next.focus({preventScroll:true});
        turn(false,false);
      }
      if (slot.inert !== out) slot.inert=out;
    }
    const active = start === endsAt ? dots.children.length-1 : Math.floor(start/visible);
    Array.from(dots.children).forEach((dot,i) => dot.setAttribute('aria-current',String(i===active)));
  }
  function go(index:number, instant=false) {
    const destination = Math.max(0, Math.min(endsAt,index));
    track.scrollTo({left:destination*step, behavior:instant || reduced.matches ? 'instant' : 'smooth'});
    sync();
  }
  function page(direction:number) {
    if (direction<0) go(start===0 ? endsAt : Math.floor((start-1)/visible)*visible);
    else go(start===endsAt ? 0 : (Math.floor(start/visible)+1)*visible);
  }
  function resize() {
    const count = parseInt(getComputedStyle(rack).getPropertyValue('--slots'),10);
    const active = cards.find(({slot})=>slot.contains(document.activeElement) || slot.classList.contains('flipped'));
    const previous = active?.index ?? Math.max(current,0);
    step=slots[0].getBoundingClientRect().width;
    if (visible!==count) {
      visible = count;
      endsAt = slots.length - visible;
      dots.replaceChildren();
      for (let i=0; i<slots.length; i+=visible) {
        const index = Math.min(i,endsAt);
        const dot = document.createElement('button');
        dot.type = 'button';
        const names = cards.slice(index,index+visible).map(({slot})=>slot.querySelector('.pass-title')!.textContent).join(', ');
        dot.setAttribute('aria-label',(zh?'查看':'Show ')+names);
        dot.setAttribute('aria-controls',track.id);
        dot.addEventListener('click',()=>go(index));
        dots.append(dot);
      }
    }
    go(Math.floor(previous/visible)*visible,true);
  }
  function alignBookmarks() {
    // WebKit may align a URL fragment after pageshow. Make the browser's
    // own scroll destination identical to the one used by follow().
    const offset = slots[0].getBoundingClientRect().top - section.getBoundingClientRect().top;
    rack.style.setProperty('--rack-offset',offset+'px');
  }
  function follow() {
    const item = cards.find(({slot})=> '#'+slot.id === location.hash);
    if (!item) return;
    go(Math.floor(item.index/visible)*visible,true);
    remember(item.index);
    section.scrollIntoView({block:'start',behavior:'instant'});
  }

  rack.querySelectorAll<HTMLButtonElement>('[data-move]').forEach(btn=>
    btn.addEventListener('click',()=>page(Number(btn.dataset.move))));
  rack.addEventListener('keydown', event=>{
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const direction = event.key==='ArrowLeft' ? -1 : event.key==='ArrowRight' ? 1 : 0;
    if (!direction) return;
    event.preventDefault();
    const current = cards.find(({slot})=>slot.contains(document.activeElement));
    if (!current) return page(direction);
    const target = cards[(current.index+direction+cards.length)%cards.length];
    if (target.slot.inert) go(Math.floor(target.index/visible)*visible,true);
    (target.front.inert ? target.read : target.front).focus({preventScroll:true});
  });
  track.addEventListener('scroll',sync,{passive:true});
  resize();
  alignBookmarks();
  let lastWidth = track.clientWidth;
  let resizeFrame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    // Rebuilding the pager can change the height of the observed section.
    resizeFrame = requestAnimationFrame(() => {
      if (lastWidth !== track.clientWidth) {
        lastWidth = track.clientWidth;
        resize();
      }
      alignBookmarks();
    });
  }).observe(section);
  follow();
  window.addEventListener('hashchange',follow);
  window.addEventListener('pageshow', event => { if (!event.persisted) follow(); else sync(); });
  // The anchor can be auto-scrolled by the browser after the inline module runs.
  window.addEventListener('load',()=>{ if (location.hash.startsWith('#study-')) requestAnimationFrame(follow); },{once:true});
}
export {};
