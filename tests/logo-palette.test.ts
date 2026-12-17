import { describe, expect, it } from 'vitest';
import {
  deriveBrandTokensFromRgb,
  extractDominantBrandRgb,
} from '../src/client/logo-palette.js';

function makePixels(entries: Array<[number, number, number, number]>) {
  const arr = new Uint8ClampedArray(entries.length * 4);
  entries.forEach(([r, g, b, a], idx) => {
    arr[idx * 4] = r;
    arr[idx * 4 + 1] = g;
    arr[idx * 4 + 2] = b;
    arr[idx * 4 + 3] = a;
  });
  return arr;
}

describe('Dynamic logo brand palette extraction', () => {
  it('ignores white, black, grey, and transparent pixels to pick the logo brand colour', () => {
    const pixels = makePixels([
      [255, 255, 255, 255],
      [255, 255, 255, 255],
      [20, 20, 20, 255],
      [128, 128, 128, 255],
      [0, 0, 0, 0],
      [16, 148, 136, 255], // clinic teal
      [16, 148, 136, 255],
    ]);
    const rgb = extractDominantBrandRgb(pixels);
    expect(rgb).toEqual([16, 148, 136]);
    const tokens = deriveBrandTokensFromRgb(rgb!);
    expect(tokens.h).toBeGreaterThanOrEqual(165);
    expect(tokens.h).toBeLessThanOrEqual(185);
    expect(tokens.s).toBeGreaterThanOrEqual(48);
  });

  it('returns null for purely monochrome logos so default Clinical Blue applies', () => {
    const pixels = makePixels([
      [255, 255, 255, 255],
      [0, 0, 0, 255],
      [110, 110, 110, 255],
    ]);
    expect(extractDominantBrandRgb(pixels)).toBeNull();
  });

  it('extracts crimson/red logo hues accurately', () => {
    const pixels = makePixels([
      [233, 45, 48, 255],
      [233, 45, 48, 255],
      [255, 255, 255, 255],
    ]);
    const rgb = extractDominantBrandRgb(pixels);
    expect(rgb).toEqual([233, 45, 48]);
    const tokens = deriveBrandTokensFromRgb(rgb!);
    expect(tokens.h === 359 || tokens.h <= 5).toBe(true);
  });
});
