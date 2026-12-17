const PALETTE_CACHE_KEY = 'clinic2.logo.brandPalette';

export interface LogoBrandTokens {
  h: number;
  s: number;
  lightRgb: string;
  darkRgb: string;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Extracts the dominant chromatic brand RGB from RGBA image pixel data. */
export function extractDominantBrandRgb(pixels: Uint8ClampedArray): [number, number, number] | null {
  const BINS = 24;
  const weights = new Float64Array(BINS);
  const sumR = new Float64Array(BINS);
  const sumG = new Float64Array(BINS);
  const sumB = new Float64Array(BINS);

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (a < 128) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const [h, s, l] = rgbToHsl(r, g, b);
    // Ignore near-white, near-black, and neutral grey pixels.
    if (s < 0.16 || l < 0.12 || l > 0.9) continue;
    const bin = Math.min(BINS - 1, Math.floor((h / 360) * BINS));
    const w = s * (1 - Math.abs(l - 0.5) * 1.4);
    if (w <= 0) continue;
    weights[bin] += w;
    sumR[bin] += r * w;
    sumG[bin] += g * w;
    sumB[bin] += b * w;
  }

  let bestBin = -1;
  let bestWeight = 0;
  for (let b = 0; b < BINS; b++) {
    if (weights[b] > bestWeight) {
      bestWeight = weights[b];
      bestBin = b;
    }
  }
  if (bestBin < 0 || bestWeight <= 0) return null;
  return [
    Math.round(sumR[bestBin] / bestWeight),
    Math.round(sumG[bestBin] / bestWeight),
    Math.round(sumB[bestBin] / bestWeight),
  ];
}

/** Derives WCAG-safe light & dark brand tokens from an extracted RGB colour. */
export function deriveBrandTokensFromRgb(rgb: [number, number, number]): LogoBrandTokens {
  const [rawH, rawS] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const h = Math.round(rawH);
  const s = Math.round(Math.max(48, Math.min(86, rawS * 100)));
  // Slightly deepen lightness for naturally bright hues (yellow/green/cyan) so white button text stays >= 4.5:1.
  const lightL = h >= 42 && h <= 185 ? 0.38 : 0.48;
  const darkL = 0.62;
  const lightRgb = hslToRgb(h, s / 100, lightL).join(', ');
  const darkRgb = hslToRgb(h, Math.min(92, s + 6) / 100, darkL).join(', ');
  return { h, s, lightRgb, darkRgb };
}

function quickKey(src: string): string {
  let hash = 0;
  for (let i = 0; i < src.length; i++) {
    hash = ((hash << 5) - hash + src.charCodeAt(i)) | 0;
  }
  return `${src.length}:${hash}`;
}

function applyTokensToRoot(tokens: LogoBrandTokens | null) {
  if (typeof document === 'undefined') return;
  const style = document.documentElement.style;
  if (!tokens) {
    style.removeProperty('--brand-h');
    style.removeProperty('--brand-s');
    style.removeProperty('--brand-rgb');
    style.removeProperty('--brand-dark-rgb');
    return;
  }
  style.setProperty('--brand-h', String(tokens.h));
  style.setProperty('--brand-s', `${tokens.s}%`);
  style.setProperty('--brand-rgb', tokens.lightRgb);
  style.setProperty('--brand-dark-rgb', tokens.darkRgb);
}

/** Restores cached logo brand palette synchronously before first React paint. */
export function restoreCachedLogoPalette() {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(PALETTE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { tokens?: LogoBrandTokens };
    if (parsed?.tokens && typeof parsed.tokens.h === 'number') {
      applyTokensToRoot(parsed.tokens);
    }
  } catch {
    // Ignore cache parse errors.
  }
}

/** Extracts and applies the clinic logo's dominant brand colour across the entire app. */
export function applyLogoBrandPalette(logoDataUrl?: string | null) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!logoDataUrl) {
    applyTokensToRoot(null);
    try {
      localStorage.removeItem(PALETTE_CACHE_KEY);
    } catch {
      // Ignore storage errors.
    }
    return;
  }

  const key = quickKey(logoDataUrl);
  try {
    const cached = localStorage.getItem(PALETTE_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as { key?: string; tokens?: LogoBrandTokens };
      if (parsed.key === key && parsed.tokens) {
        applyTokensToRoot(parsed.tokens);
        return;
      }
    }
  } catch {
    // Ignore cache errors.
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const size = 48;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, size, size);
      const pixels = ctx.getImageData(0, 0, size, size).data;
      const dominant = extractDominantBrandRgb(pixels);
      const tokens = dominant ? deriveBrandTokensFromRgb(dominant) : null;
      applyTokensToRoot(tokens);
      try {
        if (tokens) localStorage.setItem(PALETTE_CACHE_KEY, JSON.stringify({ key, tokens }));
        else localStorage.removeItem(PALETTE_CACHE_KEY);
      } catch {
        // Ignore storage errors.
      }
    } catch {
      // Canvas tainted or unreadable; keep default palette.
    }
  };
  img.src = logoDataUrl;
}
