// Generates the PNG favicons into /public. (og-image.png is a screenshot of the opening scene.)
// Run with: node scripts/generate-images.mjs
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';


const pub = new URL('../public/', import.meta.url);
const out = (name) => fileURLToPath(new URL(name, pub));
const favicon = await readFile(new URL('favicon.svg', pub));

await sharp(favicon, { density: 600 }).resize(32, 32).png().toFile(out('favicon-32.png'));
await sharp(favicon, { density: 1200 })
  .resize(180, 180)
  .flatten({ background: '#0B66EE' })
  .png()
  .toFile(out('apple-touch-icon.png'));

console.log('Generated favicon-32.png and apple-touch-icon.png in /public');
