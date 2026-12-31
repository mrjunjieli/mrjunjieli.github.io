import { cp, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
const folders = ['images', 'pdf', 'videos', 'demo_page', 'assets'];

for (const folder of folders) {
  const target = resolve(output, folder);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await cp(resolve(root, folder), target, {
    recursive: true,
    dereference: true,
    // Keep the old Jekyll profile photo in the source archive only.
    filter: path => !path.endsWith('.bak') && !path.endsWith('.DS_Store')
      && path !== resolve(root, 'images/Junjie.jpg'),
  });
}

console.log(`Copied ${folders.join(', ')} into dist/`);
