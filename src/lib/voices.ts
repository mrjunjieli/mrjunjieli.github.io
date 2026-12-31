// An illustration of two overlapping voices. Phase is measured in whole cycles.
// The same section of each line bundle can be drawn on paper or on the reel.
const cycle = 2 * Math.PI;
const {sin, cos} = Math;
export function smooth(x: number) {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
}

export function voiceAt(x: number, voice: number, phase: number, split: number) {
  const side = voice === 0 ? -1 : 1;
  const t = cycle * phase;
  const u = cycle * x;
  // The voices enter on separate paths, trade places twice, and leave apart.
  const knot = smooth((x - .065) / .87);
  const twist = knot * cycle * 2 + .44 * sin(t) * sin(knot * Math.PI);
  const band = sin(Math.PI * x);
  const envelope = band * band;
  const radius = .31 + .1 * sin(3 * u + .48 * sin(t));
  const lane = side * ((1 - split) * radius * cos(twist) + split * .49);
  // Use different spacing and emphasis, so a voice keeps its identity when isolated.
  const carrier = (voice ? 4 : 3) * u - t + (voice ? .19 : .81) + .49 * sin(2 * u + voice);
  const breath = (.1 + .9 * Math.sqrt(Math.max(0, band))) * (.84 + .16 * cos(3 * u + side - t));
  const flutter = .158 * sin(carrier) + .067 * sin(carrier * 2 + side);
  const center = lane + breath * flutter + .054 * (1 - split) * envelope * sin(5*u - t);
  const thickness = (.55 - split * .27) * breath;
  const slope = thickness * (.86 * cos(carrier + .46 * side) + .14 * cos(2*carrier));
  const curl = .43 * thickness * sin(carrier + .68 * side);
  return {center, slope, curl};
}

export function strand({center, slope, curl}: ReturnType<typeof voiceAt>, f: number) {
  return center + f * (slope + f * curl + .078 * Math.sin(f*5) * slope);
}

export const strands = 17;
export function weavePaths(voice: number, phase = 0, split = 0) {
  const paths = Array<string>(strands).fill('');
  for (let i=0; i<=160; i++) {
    const section = voiceAt(i/160, voice, phase, split);
    const prefix = (i ? ' ' : 'M') + i * 15 + ' ';
    for (let j=0; j<strands; j++) {
      const y = strand(section, 2 * j / (strands-1) - 1);
      paths[j] += prefix + Math.round(160 + y * 148);
    }
  }
  return paths;
}
