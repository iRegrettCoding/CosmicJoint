// Generates the PNG favicons into /public and the profile picture into /brand. (og-image.png is a screenshot of the opening scene.)
// Run with: node scripts/generate-images.mjs
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';


const pub = new URL('../public/', import.meta.url);
const out = (name) => fileURLToPath(new URL(name, pub));
const favicon = await readFile(new URL('favicon.svg', pub));

await sharp(favicon, { density: 600 }).resize(32, 32).png().toFile(out('favicon-32.png'));
await sharp(await readFile(new URL('../brand/cosmicjoint-icon.svg', import.meta.url)), { density: 1200 })
  .resize(180, 180)
  .flatten({ background: '#04050B' })
  .png()
  .toFile(out('apple-touch-icon.png'));

// Square, for WhatsApp, Instagram and Google profiles (they crop it to a circle)
const brand = new URL('../brand/', import.meta.url);
await sharp(await readFile(new URL('cosmicjoint-icon-square.svg', brand)), { density: 1200 })
  .resize(1024, 1024)
  .png()
  .toFile(fileURLToPath(new URL('cosmicjoint-profile-1024.png', brand)));

console.log('Generated the favicons in /public and the profile picture in /brand');
