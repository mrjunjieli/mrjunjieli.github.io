import curve from '../data/reel-curve.json';
import {strand, voiceAt} from './voices';

// Rows from the original reel model contain the distance along the tape,
// then projected top and bottom coordinates in thousandths of a reel radius.
const windingRadius = 931;
const end = 6930;
const lines = 7;

export function tapePaths(phase: number, split: number, angle = 0, start = 1700) {
  const pitch = end - start;
  const offset = start - angle * Math.PI / 180 * windingRadius;
  return [0,1].map(voice => {
    const paths = Array<string>(lines).fill('');
    const lastX = new Array<number>(lines);
    const lastY = new Array<number>(lines);
    for (const [index, [s, topX, topY, bottomX, bottomY]] of curve.entries()) {
      const u = (s-offset)/pitch;
      const section = voiceAt(u - Math.floor(u), voice, phase, split);
      for (let j=0; j<lines; j++) {
        const f = .5 + .435 * strand(section, 2*j/(lines-1) - 1);
        const x = Math.round(topX + (bottomX-topX)*f);
        const y = Math.round(topY + (bottomY-topY)*f);
        // Join the projected samples at their midpoints. SVG's smooth
        // quadratic command then uses each sample as the next control point.
        if (index === 0) paths[j] = `M${x} ${y}Q${x} ${y}`;
        else {
          paths[j] += ` ${(lastX[j]+x)/2} ${(lastY[j]+y)/2}`;
          if (index === 1) paths[j] += 'T';
        }
        lastX[j] = x;
        lastY[j] = y;
      }
    }
    return paths.join('');
  });
}

export function visibleStart(left: number, width: number) {
  const boundary = -7100 * left / width;
  // Leave a short lead-in beyond the viewport. On a phone the exposed strip
  // is shorter, so its pattern needs to start closer to the hub.
  const i = curve.findIndex(([, x]) => x >= boundary);
  return i < 1 ? 0 : Math.min(5100,curve[i-1][0]);
}
