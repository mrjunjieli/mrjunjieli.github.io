import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

// Read only our 16-bit mono PCM samples at build time. No waveform requests in the browser.
export function waveform(track: string) {
  const file = readFileSync(resolve('public/audio', track + '.wav'));
  const header = file.indexOf('data');
  if (header < 0 || file.readUInt16LE(20) !== 1 || file.readUInt16LE(22) !== 1 || file.readUInt16LE(34) !== 16) {
    throw new Error(`Expected a mono 16-bit WAV for ${track}`);
  }
  const count = file.readUInt32LE(header + 4) / 2;
  const duration = count / file.readUInt32LE(24);
  const peaks = Array.from({length: 112}, (_, i) => {
    const from = Math.floor(i * count / 112);
    const end = Math.floor((i + 1) * count / 112);
    let energy = 0;
    for (let k = from; k < end; k++) energy += file.readInt16LE(header + 8 + k * 2) ** 2;
    return Math.sqrt(energy / (end - from));
  });
  const max = Math.max(...peaks);
  const path = peaks.map((amp, i) => {
    const height = Math.round(1 + 20 * Math.sqrt(amp / max));
    return `M${i * 4 + 2} ${24-height}v${2*height}`;
  }).join('');
  return {duration, path};
}
