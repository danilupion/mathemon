// Makes the icons that can't be an SVG (browser tabs that need an .ico, home screens) out of src/app/icon.svg. Run by
// hand when it changes: node scripts/make-icons.js
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SKY = '#a9dcff';
const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const svg = await readFile(at('src/app/icon.svg'));

const ball = async (size) =>
  sharp(svg, { density: (72 * size) / 16 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

/** The ball on the sky, which home screens crop to their own shape. */
const onSky = async (size, part, path) =>
  sharp({ create: { width: size, height: size, channels: 4, background: SKY } })
    .composite([{ input: await ball(Math.round(size * part)) }])
    .png({ compressionLevel: 9 })
    .toFile(at(path));

/** An .ico is a list of images, each with 16 bytes that say its size and where it is. */
const ico = async (sizes) => {
  const images = await Promise.all(sizes.map(ball));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  for (const [index, image] of images.entries()) {
    const entry = 6 + 16 * index;
    head.writeUInt8(sizes[index], entry);
    head.writeUInt8(sizes[index], entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(image.length, entry + 8);
    head.writeUInt32LE(offset, entry + 12);
    offset += image.length;
  }
  return Buffer.concat([head, ...images]);
};

await writeFile(at('src/app/favicon.ico'), await ico([16, 32, 48]));
await onSky(180, 0.8, 'src/app/apple-icon.png');
await onSky(512, 0.62, 'public/icons/maskable-512.png');
for (const size of [192, 512]) {
  await writeFile(at(`public/icons/icon-${size}.png`), await ball(size));
}
