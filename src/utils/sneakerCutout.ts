import { Product } from '../types/store';

const cutoutCache = new Map<string, string>();
const pendingCache = new Map<string, Promise<string>>();

export interface ProductThemePalette {
  bg: string;
  bgGradient: string;
  accent: string;
  ring: string;
}

const CARD_PALETTES: ProductThemePalette[] = [
  {
    bg: '#F22727',
    bgGradient: 'linear-gradient(155deg, #FF3B3B 0%, #E01624 100%)',
    accent: '#DF1B33',
    ring: 'rgba(242, 39, 39, 0.35)',
  },
  {
    bg: '#F9A825',
    bgGradient: 'linear-gradient(155deg, #FBBF24 0%, #EA8C00 100%)',
    accent: '#D97706',
    ring: 'rgba(249, 168, 37, 0.35)',
  },
  {
    bg: '#1E6BFF',
    bgGradient: 'linear-gradient(155deg, #3B82F6 0%, #1654E8 100%)',
    accent: '#1E6BFF',
    ring: 'rgba(30, 107, 255, 0.35)',
  },
  {
    bg: '#0D9488',
    bgGradient: 'linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)',
    accent: '#0D9488',
    ring: 'rgba(13, 148, 136, 0.35)',
  },
  {
    bg: '#7C3AED',
    bgGradient: 'linear-gradient(155deg, #8B5CF6 0%, #6D28D9 100%)',
    accent: '#7C3AED',
    ring: 'rgba(124, 58, 237, 0.35)',
  },
  {
    bg: '#18181B',
    bgGradient: 'linear-gradient(155deg, #27272A 0%, #09090B 100%)',
    accent: '#18181B',
    ring: 'rgba(24, 24, 27, 0.35)',
  },
];

export function getProductCardTheme(
  product: Product,
  indexHint = 0,
  colorOverrideHex?: string
): ProductThemePalette {
  if (colorOverrideHex) {
    const hex = colorOverrideHex.toLowerCase();
    if (hex === '#df1b33' || hex === '#e01624') return CARD_PALETTES[0];
    if (hex === '#eab308' || hex === '#f59e0b' || hex === '#d97706') return CARD_PALETTES[1];
    if (hex === '#2563eb' || hex === '#1e6bff') return CARD_PALETTES[2];
    if (hex === '#16a34a' || hex === '#0d9488') return CARD_PALETTES[3];
    if (hex === '#7c3aed' || hex === '#6d28d9') return CARD_PALETTES[4];
    if (hex !== '#e5e7eb' && hex !== '#ffffff' && hex !== '#f5f5f7') {
      return {
        bg: colorOverrideHex,
        bgGradient: `linear-gradient(155deg, ${colorOverrideHex} 0%, ${colorOverrideHex}dd 100%)`,
        accent: colorOverrideHex,
        ring: `${colorOverrideHex}55`,
      };
    }
  }

  const id = product.id || '';
  if (id.includes('max-lift') || id.includes('001')) return CARD_PALETTES[0];
  if (id.includes('air') || id.includes('002')) return CARD_PALETTES[1];
  if (id.includes('fly') || id.includes('003')) return CARD_PALETTES[2];
  if (id.includes('sport') || id.includes('004')) return CARD_PALETTES[3];
  if (id.includes('run') || id.includes('005')) return CARD_PALETTES[4];
  if (id.includes('max') || id.includes('006')) return CARD_PALETTES[5];

  return CARD_PALETTES[Math.abs(indexHint) % CARD_PALETTES.length];
}

/**
 * Flood-fills neutral studio background pixels starting from all 4 image edges
 * so white sneaker midsoles and uppers inside the silhouette stay 100% crisp,
 * while the surrounding off-white studio backdrop becomes transparent.
 */
export async function getSneakerCutoutUrl(src: string): Promise<string> {
  if (!src) return src;
  const cached = cutoutCache.get(src);
  if (cached) return cached;

  const existingPromise = pendingCache.get(src);
  if (existingPromise) return existingPromise;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && !src.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      try {
        const maxW = 680;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // Sample top-left corner to check if this is a light neutral studio shot
        const cR = data[0];
        const cG = data[1];
        const cB = data[2];
        const cornerLuma = (cR + cG + cB) / 3;
        const cornerChroma = Math.max(cR, cG, cB) - Math.min(cR, cG, cB);

        if (cornerLuma < 195 || cornerChroma > 32) {
          cutoutCache.set(src, src);
          resolve(src);
          return;
        }

        const total = w * h;
        const visited = new Uint8Array(total);
        const isBg = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const isBackgroundPixel = (idx: number): boolean => {
          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const chroma = max - min;
          const luma = (r + g + b) / 3;
          // Studio backdrops are neutral low-chroma grays/off-whites (185..255)
          return chroma <= 24 && luma >= 188;
        };

        const pushIfBg = (x: number, y: number) => {
          if (x < 0 || x >= w || y < 0 || y >= h) return;
          const idx = y * w + x;
          if (visited[idx]) return;
          visited[idx] = 1;
          if (isBackgroundPixel(idx)) {
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        };

        // Seed all 4 borders
        for (let x = 0; x < w; x++) {
          pushIfBg(x, 0);
          pushIfBg(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          pushIfBg(0, y);
          pushIfBg(w - 1, y);
        }

        while (head < tail) {
          const curr = queue[head++];
          const cx = curr % w;
          const cy = (curr - cx) / w;
          const p = curr * 4;
          const cr = data[p];
          const cg = data[p + 1];
          const cb = data[p + 2];

          const neighbors = [
            cx > 0 ? curr - 1 : -1,
            cx < w - 1 ? curr + 1 : -1,
            cy > 0 ? curr - w : -1,
            cy < h - 1 ? curr + w : -1,
          ];

          for (let n = 0; n < 4; n++) {
            const nIdx = neighbors[n];
            if (nIdx < 0 || visited[nIdx]) continue;
            visited[nIdx] = 1;
            const np = nIdx * 4;
            const nr = data[np];
            const ng = data[np + 1];
            const nb = data[np + 2];

            const max = Math.max(nr, ng, nb);
            const min = Math.min(nr, ng, nb);
            const chroma = max - min;
            const luma = (nr + ng + nb) / 3;
            const stepDiff =
              Math.abs(nr - cr) + Math.abs(ng - cg) + Math.abs(nb - cb);

            // Prevent bleeding into bright white upper fabric across sharp borders
            if (chroma <= 24 && luma >= 182 && stepDiff <= 38) {
              isBg[nIdx] = 1;
              queue[tail++] = nIdx;
            }
          }
        }

        // Apply transparency and 1px edge feathering
        for (let idx = 0; idx < total; idx++) {
          if (isBg[idx]) {
            data[idx * 4 + 3] = 0;
          } else {
            const x = idx % w;
            const y = (idx - x) / w;
            let bgNeighbors = 0;
            if (x > 0 && isBg[idx - 1]) bgNeighbors++;
            if (x < w - 1 && isBg[idx + 1]) bgNeighbors++;
            if (y > 0 && isBg[idx - w]) bgNeighbors++;
            if (y < h - 1 && isBg[idx + w]) bgNeighbors++;

            if (bgNeighbors > 0) {
              const p = idx * 4;
              const luma = (data[p] + data[p + 1] + data[p + 2]) / 3;
              if (luma > 205) {
                data[p + 3] = Math.round(data[p + 3] * (bgNeighbors >= 2 ? 0.38 : 0.72));
              }
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);

        // Trim transparent margins tightly so the sneaker fills & overlaps cleanly
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        let outCanvas = canvas;
        if (maxX > minX && maxY > minY) {
          const pad = 6;
          const cx = Math.max(0, minX - pad);
          const cy = Math.max(0, minY - pad);
          const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
          const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
          const trimmed = document.createElement('canvas');
          trimmed.width = cw;
          trimmed.height = ch;
          const tCtx = trimmed.getContext('2d');
          if (tCtx) {
            tCtx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);
            outCanvas = trimmed;
          }
        }

        const result = outCanvas.toDataURL('image/png');
        cutoutCache.set(src, result);
        resolve(result);
      } catch {
        cutoutCache.set(src, src);
        resolve(src);
      }
    };

    img.onerror = () => {
      resolve(src);
    };

    img.src = src;
  });

  pendingCache.set(src, task);
  const res = await task;
  pendingCache.delete(src);
  return res;
}
