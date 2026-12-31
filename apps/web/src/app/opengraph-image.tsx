/* eslint-disable @next/next/no-img-element, react/only-export-components -- it's a picture, not a page */
import type { PropsWithChildren } from 'react';

import { messages } from '@mathemon/i18n/catalog';
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { decompress } from 'wawoff2';

const { name, tagline, card } = messages.es.app;

export const alt = card;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/jpeg';

const INK = '#16233d';

/** Who's in the meadow, and how big. */
const SHOWN = [
  { species: 1, width: 262 },
  { species: 4, width: 270 },
  { species: 25, width: 306 },
  { species: 7, width: 262 },
];

/** A file of the app's, which is only here while it's built: the comment keeps them all out of the server's image. */
const read = async (path: string): Promise<Buffer> =>
  readFile(join(/* turbopackIgnore: true */ process.cwd(), path));

const inline = (image: Buffer, type: string): string =>
  `data:${type};base64,${image.toString('base64')}`;

/** The titles' font, which comes in a format that drawing doesn't read. */
const font = async (weight: 700 | 800) => ({
  name: 'Baloo 2',
  weight,
  data: Buffer.from(
    await decompress(
      await read(`node_modules/@fontsource/baloo-2/files/baloo-2-latin-${weight}-normal.woff2`),
    ),
  ),
});

const svg = (viewBox: string, inside: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none">${inside}</svg>`)}`;

// The front page's meadow (ui/Meadow.tsx), by day.
const CLOUD = svg(
  '0 -10 100 50',
  '<path fill="#fff" d="M18 40a14 14 0 0 1 2-27.8A22 22 0 0 1 61 11a16 16 0 0 1 22 8 10.6 10.6 0 0 1-1 21z"/>',
);
const HILLS = svg(
  '0 0 800 120',
  '<path fill="#a5dd84" d="M0 46C120 4 240 4 380 44S660 84 800 26V120H0z"/><path fill="#79c661" d="M0 84C150 50 300 60 440 82S700 96 800 70V120H0z"/>',
);

const Fraction = ({ n, d }: { n: number; d: number }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 0.95 }}>
    <span style={{ padding: '4px 8px 0' }}>{n}</span>
    <span style={{ padding: '7px 8px 0', borderTop: `5px solid ${INK}` }}>{d}</span>
  </div>
);

const Exercise = ({ tilt, children }: PropsWithChildren<{ tilt: number }>) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '4px 28px',
      borderRadius: 26,
      background: '#fff',
      boxShadow: '0 10px 30px -8px #16233d66',
      fontSize: 46,
      transform: `rotate(${tilt}deg)`,
    }}
  >
    {children}
  </div>
);

/**
 * What a link to Mathemon looks like in a chat or a social network. It's drawn when the app is built, since it has
 * Pokémon in it, which this repository doesn't. Some crop it to a square: what matters is in the middle.
 */
const Card = async (): Promise<Response> => {
  const ball = inline(await read('src/app/icon.svg'), 'image/svg+xml');
  const shown = await Promise.all(
    SHOWN.map(async ({ species, width }) => ({
      width,
      // Drawing doesn't read WebP, and says nothing about it.
      src: inline(
        await sharp(await read(`public/pokemon/${species}.webp`))
          .png()
          .toBuffer(),
        'image/png',
      ),
    })),
  );
  const drawn = new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: 'linear-gradient(#8fd2ff, #d8f1ff 75%)',
        color: INK,
        fontFamily: 'Baloo 2',
        fontWeight: 800,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 32,
          right: 56,
          width: 104,
          height: 104,
          borderRadius: 52,
          background: '#ffe066',
        }}
      />
      <img
        alt=""
        src={CLOUD}
        width={170}
        height={85}
        style={{ position: 'absolute', top: 24, left: 28 }}
      />
      <img
        alt=""
        src={CLOUD}
        width={120}
        height={60}
        style={{ position: 'absolute', top: 108, right: 28 }}
      />
      <img
        alt=""
        src={HILLS}
        width={1200}
        height={300}
        style={{ position: 'absolute', bottom: 0, left: 0 }}
      />
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          marginTop: 24,
          fontSize: 104,
          lineHeight: 1,
        }}
      >
        <img alt="" src={ball} width={92} height={92} />
        <span style={{ paddingTop: 13 }}>{name}</span>
      </div>
      <div style={{ fontSize: 46, fontWeight: 700, lineHeight: 1.2, marginTop: 4 }}>{tagline}</div>
      <div
        style={{
          position: 'absolute',
          bottom: 14,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 6,
        }}
      >
        {shown.map(({ src, width }) => (
          <img alt="" key={src} src={src} width={width} height={width} />
        ))}
      </div>
      {/* From the 2nd year of primary to the 6th. */}
      <div
        style={{
          position: 'absolute',
          top: 218,
          left: 40,
          right: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Exercise tilt={-6}>7 × 8 = ?</Exercise>
        <Exercise tilt={2}>
          <Fraction n={3} d={4} />
          <span>+</span>
          <Fraction n={5} d={6} />
          <span>= ?</span>
        </Exercise>
        <Exercise tilt={5}>m.c.m. (12, 18) = ?</Exercise>
      </div>
    </div>,
    { ...size, fonts: await Promise.all([font(700), font(800)]) },
  );
  // WhatsApp leaves out an image that weighs too much.
  const light = await sharp(Buffer.from(await drawn.arrayBuffer()))
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(light), { headers: { 'content-type': contentType } });
};

export default Card;
