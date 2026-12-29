// Downloads the Pokémon's images into public/pokemon, which git ignores: they are Nintendo's, Creatures' and GAME
// FREAK's, so they aren't in this repository. From PokéAPI's sprites at a fixed commit, made small enough for a page
// that shows a whole region. Only those of the regions some exercise leads to. Images already there are kept.
import { REACHED } from '@mathemon/domain/pokemon/reached';
import { speciesFrom } from '@mathemon/domain/pokemon/regions';
import { access, mkdir, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const COMMIT = 'd7b009d97244ac1454f6ef44ed808ad5b9f8edab';
const SOURCE = `https://raw.githubusercontent.com/PokeAPI/sprites/${COMMIT}/sprites/pokemon/other/official-artwork`;
const FOLDER = fileURLToPath(new URL('../public/pokemon/', import.meta.url));
const SIZE = 320;
const AT_ONCE = 8;
const TRIES = 4;

const exists = async (path) =>
  access(path).then(
    () => true,
    () => false,
  );

const download = async (number) => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(`${SOURCE}/${number}.png`, {
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) {
        throw new Error(`answered ${response.status}`);
      }
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === TRIES) {
        throw new Error(`Pokémon ${number}'s image could not be downloaded`, { cause: error });
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
};

await mkdir(FOLDER, { recursive: true });
const missing = [];
for (const { number } of REACHED.flatMap(speciesFrom)) {
  if (!(await exists(`${FOLDER}${number}.webp`))) {
    missing.push(number);
  }
}
const total = missing.length;
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let number = missing.pop(); number !== undefined; number = missing.pop()) {
      const image = await sharp(await download(number))
        .resize(SIZE, SIZE, { fit: 'inside' })
        .webp({ quality: 82 })
        .toBuffer();
      // Whole or not at all, so a build that was stopped leaves no broken image behind.
      await writeFile(`${FOLDER}${number}.tmp`, image);
      await rename(`${FOLDER}${number}.tmp`, `${FOLDER}${number}.webp`);
    }
  }),
);
if (total > 0) {
  console.log(`${total} Pokémon images downloaded`);
}
