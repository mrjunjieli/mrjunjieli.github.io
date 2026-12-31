document.querySelectorAll<HTMLElement>('#listening-demo').forEach((demo) => {
  const tracks = Array.from(demo.querySelectorAll<HTMLButtonElement>('button[data-track]'));
  const toggles = demo.querySelectorAll<HTMLButtonElement>('button[data-play-toggle]');
  const time = demo.querySelector<HTMLElement>('#demo-time')!;
  const seek = demo.querySelector<HTMLInputElement>('#demo-seek')!;
  const error = demo.querySelector<HTMLElement>('#demo-error')!;
  const duration = Number(seek.max);
  const controls = demo.querySelector<HTMLElement>('#demo-controls')!;
  const signals = [...demo.querySelectorAll<SVGPathElement>('[data-signal]')];
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');

  let context: AudioContext;
  let loading: Promise<AudioBuffer[]> | undefined;
  let buffers: AudioBuffer[] = [];
  let voices: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  let active = 0;
  let offset = 0;
  let started = 0;
  let frame = 0;
  let request = 0;
  let lastSignal = -1;
  let state: 'idle' | 'loading' | 'playing' = 'idle';

  function setState(next: typeof state) {
    state = next;
    demo.classList.toggle('is-playing', state === 'playing');
    demo.classList.toggle('is-loading', state === 'loading');
    demo.setAttribute('aria-busy', String(state === 'loading'));
    toggles.forEach((button) => {
      button.setAttribute('aria-label', demo.dataset[state === 'idle' ? 'play' : 'pause']!);
      button.setAttribute('aria-pressed', String(state !== 'idle'));
    });
  }

  function select(index: number) {
    active = index;
    demo.dataset.activeTrack = tracks[index].dataset.track;
    tracks.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    voices.forEach(({ gain }, i) => {
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setTargetAtTime(i === active ? 1 : 0, context.currentTime, 0.008);
    });
  }

  function position() {
    return voices.length ? Math.min(duration, offset + Math.max(0, context.currentTime - started)) : offset;
  }

  // The two small traces in the illustration use the actual separated audio.
  function drawSignals(seconds: number) {
    if (still.matches || !voices.length || Math.abs(seconds - lastSignal) < 1 / 24) return;
    lastSignal = seconds;
    signals.forEach((signal, i) => {
      const buffer = buffers[i + 1];
      const samples = buffer.getChannelData(0);
      const start = Math.floor(seconds * buffer.sampleRate);
      const stride = Math.round(buffer.sampleRate * 0.004);
      let path = '';
      for (let bar = 0; bar < 35; bar++) {
        const at = start + (bar - 17) * stride;
        let peak = 0;
        for (let j = at; j < at + stride; j += 6) peak = Math.max(peak, Math.abs(samples[j] || 0));
        const h = Math.min(23, Math.round(1 + peak * 64));
        path += `M${bar * 5} -${h}v${h * 2}`;
      }
      signal.setAttribute('d', path);
    });
  }

  function draw() {
    const seconds = position();
    drawSignals(seconds);
    const stamp = `0:${String(Math.floor(seconds)).padStart(2, '0')}`;
    if (time.textContent !== stamp || !seek.hasAttribute('aria-valuetext')) {
      time.textContent = stamp;
      seek.setAttribute('aria-valuetext', stamp);
    }
    seek.valueAsNumber = seconds;
    demo.style.setProperty('--progress', `${seconds / duration * 100}%`);
    if (voices.length) frame = requestAnimationFrame(draw);
  }

  function release() {
    cancelAnimationFrame(frame);
    voices.forEach(({ source, gain }) => {
      source.onended = null;
      gain.gain.cancelScheduledValues(context.currentTime);
      gain.gain.setTargetAtTime(0, context.currentTime, 0.003);
      source.stop(context.currentTime + 0.02);
    });
    voices = [];
  }

  function pause(at = position()) {
    ++request; // A decode finishing after pause or pagehide must not restart sound.
    release();
    offset = at;
    setState('idle');
    draw();
  }

  function start() {
    // All three recordings share one clock. Switching only changes their gains.
    started = context.currentTime + 0.01;
    voices = buffers.map((buffer, i) => {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(context.destination);
      gain.gain.value = 0;
      if (i === active) gain.gain.setTargetAtTime(1, started, 0.003);
      source.start(started, offset);
      return { source, gain };
    });
    voices[0].source.onended = () => pause(duration);
    setState('playing');
    draw();
  }

  async function play() {
    const id = ++request;
    error.textContent = '';
    if (offset >= duration) offset = 0;
    setState('loading');
    try {
      context ??= new AudioContext();
      const resumed = context.resume(); // iOS requires this inside the original gesture.
      loading ??= Promise.all(tracks.map(async (button) => {
        const response = await fetch(button.dataset.src!);
        if (!response.ok) throw new Error(String(response.status));
        return context.decodeAudioData(await response.arrayBuffer());
      })).catch((reason) => {
        loading = undefined;
        throw reason;
      });
      [buffers] = await Promise.all([loading, resumed]);
      if (id === request) start();
    } catch {
      if (id !== request) return;
      pause();
      error.textContent = demo.dataset.error!;
    }
  }

  toggles.forEach((button) => button.addEventListener('click', () => {
    if (state !== 'idle') return pause();
    void play();
    if (button.classList.contains('computer') && controls.getBoundingClientRect().bottom > innerHeight) {
      controls.scrollIntoView({block:'nearest'});
    }
  }));
  tracks.forEach((button, i) => button.addEventListener('click', () => {
    select(i);
    if (state === 'idle') void play();
  }));
  seek.addEventListener('input', () => {
    const value = seek.valueAsNumber;
    if (duration - value < Number(seek.step) / 2) return pause(duration);
    release();
    offset = value;
    if (state === 'playing') start();
    else draw();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('pagehide', () => pause());

  select(0);
  setState('idle');
  draw();
});
