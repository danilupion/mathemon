declare module 'wawoff2' {
  /** A font as TrueType, from WOFF2. */
  export const decompress: (font: Uint8Array) => Promise<Uint8Array>;
}
