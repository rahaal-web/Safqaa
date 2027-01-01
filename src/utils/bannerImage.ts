import { useEffect, useState } from 'react';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';

export const RECOMMENDED_BANNER_IMAGE_SIZE = 800;
export const RECOMMENDED_BANNER_SIZE_LABEL_AR =
  'المقاس الموصى به: 800×800 بكسل (نسبة 1:1 — يُفضل PNG أو WebP بخلفية شفافة، ويتم القص والضغط تلقائياً)';
export const RECOMMENDED_BANNER_SIZE_LABEL_EN =
  'Recommended size: 800×800 px (1:1 ratio — transparent PNG/WebP preferred; auto-cropped & compressed on upload)';

export const RECOMMENDED_FULL_BANNER_WIDTH = 1400;
export const RECOMMENDED_FULL_BANNER_SIZE_LABEL_AR =
  'المقاس المقترح: 1200×400 بكسل (نسبة عرض 3:1 — JPG أو WebP أو PNG تملأ البانر بالكامل بدون قص مربع)';
export const RECOMMENDED_FULL_BANNER_SIZE_LABEL_EN =
  'Recommended size: 1200×400 px (3:1 wide landscape — JPG, WebP, or PNG; fills the whole banner without square cropping)';

export const RECOMMENDED_PORTRAIT_BANNER_MAX_WIDTH = 1080;
export const RECOMMENDED_PORTRAIT_BANNER_MAX_HEIGHT = 1680;
export const RECOMMENDED_CATEGORY_BANNER_WIDTH = 1080;
export const RECOMMENDED_CATEGORY_BANNER_HEIGHT = 1350;
export const RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_AR =
  'المقاس المقترح: 1080×1350 بكسل (نسبة 4:5 طولية — يُعرض بالكامل مع الحفاظ على التناسق)';
export const RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_EN =
  'Recommended size: 1080×1350 px (4:5 portrait — optional, shown cleanly without distortion)';

const cutoutBlobCache = new Map<string, string>();
const pendingCutouts = new Map<string, Promise<string>>();

export async function cropAndCompressBannerImage(file: File): Promise<{
  file: File;
  width: number;
  height: number;
  wasCropped: boolean;
}> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return {
      file,
      width: RECOMMENDED_BANNER_IMAGE_SIZE,
      height: RECOMMENDED_BANNER_IMAGE_SIZE,
      wasCropped: false,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid or corrupted image file'));
    image.src = dataUrl;
  });

  const srcW = img.naturalWidth || img.width || RECOMMENDED_BANNER_IMAGE_SIZE;
  const srcH = img.naturalHeight || img.height || RECOMMENDED_BANNER_IMAGE_SIZE;
  const squareSide = Math.min(srcW, srcH);
  const sx = Math.max(0, Math.floor((srcW - squareSide) / 2));
  const sy = Math.max(0, Math.floor((srcH - squareSide) / 2));
  const wasCropped = Math.abs(srcW - srcH) > 4;

  const targetSize = Math.min(RECOMMENDED_BANNER_IMAGE_SIZE, Math.max(400, squareSide));
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { file, width: srcW, height: srcH, wasCropped: false };
  }

  ctx.clearRect(0, 0, targetSize, targetSize);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, squareSide, squareSide, 0, 0, targetSize, targetSize);

  const supportsTransparency =
    file.type === 'image/png' || file.type === 'image/webp' || /\.png$|\.webp$/i.test(file.name);

  let outMime = 'image/webp';
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), outMime, 0.86)
  );

  if (!blob || blob.size === 0) {
    outMime = supportsTransparency ? 'image/png' : 'image/jpeg';
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outMime, 0.86)
    );
  }

  if (!blob) {
    return { file, width: srcW, height: srcH, wasCropped: false };
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'banner-cutout';
  const ext = outMime === 'image/png' ? 'png' : outMime === 'image/jpeg' ? 'jpg' : 'webp';
  const processedFile = new File([blob], `${baseName}.${ext}`, {
    type: outMime,
    lastModified: Date.now(),
  });

  return {
    file: processedFile,
    width: targetSize,
    height: targetSize,
    wasCropped,
  };
}

export async function compressFullBannerImage(file: File): Promise<{
  file: File;
  width: number;
  height: number;
}> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return {
      file,
      width: 1200,
      height: 400,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid or corrupted image file'));
    image.src = dataUrl;
  });

  const srcW = img.naturalWidth || img.width || 1200;
  const srcH = img.naturalHeight || img.height || 400;
  const scale = Math.min(1, RECOMMENDED_FULL_BANNER_WIDTH / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { file, width: srcW, height: srcH };
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let outMime = 'image/webp';
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), outMime, 0.86)
  );

  if (!blob || blob.size === 0) {
    outMime = 'image/jpeg';
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outMime, 0.86)
    );
  }

  if (!blob) {
    return { file, width: srcW, height: srcH };
  }

  if (blob.size >= file.size && scale === 1) {
    return { file, width: srcW, height: srcH };
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'banner-full';
  const ext = outMime === 'image/jpeg' ? 'jpg' : 'webp';
  const processedFile = new File([blob], `${baseName}.${ext}`, {
    type: outMime,
    lastModified: Date.now(),
  });

  return {
    file: processedFile,
    width: targetW,
    height: targetH,
  };
}

export async function compressPortraitBannerImage(file: File): Promise<{
  file: File;
  width: number;
  height: number;
}> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return {
      file,
      width: RECOMMENDED_PORTRAIT_BANNER_MAX_WIDTH,
      height: RECOMMENDED_PORTRAIT_BANNER_MAX_HEIGHT,
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid or corrupted image file'));
    image.src = dataUrl;
  });

  const srcW = img.naturalWidth || img.width || RECOMMENDED_PORTRAIT_BANNER_MAX_WIDTH;
  const srcH = img.naturalHeight || img.height || RECOMMENDED_PORTRAIT_BANNER_MAX_HEIGHT;
  const scale = Math.min(
    1,
    RECOMMENDED_PORTRAIT_BANNER_MAX_WIDTH / srcW,
    RECOMMENDED_PORTRAIT_BANNER_MAX_HEIGHT / srcH
  );
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { file, width: srcW, height: srcH };
  }

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let outMime = 'image/webp';
  let blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), outMime, 0.86)
  );

  if (!blob || blob.size === 0) {
    outMime = 'image/jpeg';
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outMime, 0.86)
    );
  }

  if (!blob) {
    return { file, width: srcW, height: srcH };
  }

  if (blob.size >= file.size && scale === 1) {
    return { file, width: srcW, height: srcH };
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'banner-portrait';
  const ext = outMime === 'image/jpeg' ? 'jpg' : 'webp';
  const processedFile = new File([blob], `${baseName}.${ext}`, {
    type: outMime,
    lastModified: Date.now(),
  });

  return {
    file: processedFile,
    width: targetW,
    height: targetH,
  };
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

async function processTransparentCutout(resolvedUrl: string): Promise<string> {
  if (!resolvedUrl) return '';
  if (resolvedUrl.startsWith('safqa-visual://')) return resolvedUrl;

  const isLocalOrigin =
    resolvedUrl.startsWith('/') ||
    resolvedUrl.startsWith('./') ||
    resolvedUrl.startsWith('../') ||
    resolvedUrl.startsWith('blob:') ||
    resolvedUrl.startsWith('data:') ||
    (typeof window !== 'undefined' && resolvedUrl.startsWith(window.location.origin));

  if (!isLocalOrigin) {
    return resolvedUrl;
  }

  const cached = cutoutBlobCache.get(resolvedUrl);
  if (cached) return cached;

  const existingPromise = pendingCutouts.get(resolvedUrl);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load error'));
        el.src = resolvedUrl;
      });

      const maxSide = 680;
      const naturalW = img.naturalWidth || img.width;
      const naturalH = img.naturalHeight || img.height;
      if (!naturalW || !naturalH) return resolvedUrl;

      const scale = Math.min(1, maxSide / Math.max(naturalW, naturalH));
      const w = Math.max(1, Math.round(naturalW * scale));
      const h = Math.max(1, Math.round(naturalH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return resolvedUrl;

      ctx.drawImage(img, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;

      // If corners already have real transparency, return untouched image immediately
      const cornerOffsets = [
        0,
        (w - 1) * 4,
        (h - 1) * w * 4,
        ((h - 1) * w + (w - 1)) * 4,
      ];
      let hasExistingAlpha = false;
      for (const idx of cornerOffsets) {
        if (data[idx + 3] < 245) {
          hasExistingAlpha = true;
          break;
        }
      }
      if (hasExistingAlpha) {
        cutoutBlobCache.set(resolvedUrl, resolvedUrl);
        return resolvedUrl;
      }

      // Check if corners share a bright uniform studio backdrop (near white/off-white)
      const bgSamples: Array<[number, number, number]> = [];
      for (const idx of cornerOffsets) {
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        if (r > 218 && g > 218 && b > 218) {
          bgSamples.push([r, g, b]);
        }
      }
      if (bgSamples.length < 3) {
        cutoutBlobCache.set(resolvedUrl, resolvedUrl);
        return resolvedUrl;
      }

      const avgR = bgSamples.reduce((s, c) => s + c[0], 0) / bgSamples.length;
      const avgG = bgSamples.reduce((s, c) => s + c[1], 0) / bgSamples.length;
      const avgB = bgSamples.reduce((s, c) => s + c[2], 0) / bgSamples.length;

      const visited = new Uint8Array(w * h);
      const queue = new Int32Array(w * h);
      let head = 0;
      let tail = 0;

      const tryEnqueue = (x: number, y: number) => {
        if (x < 0 || x >= w || y < 0 || y >= h) return;
        const p = y * w + x;
        if (visited[p]) return;
        const off = p * 4;
        const dist = colorDist(data[off], data[off + 1], data[off + 2], avgR, avgG, avgB);
        if (dist <= 36) {
          visited[p] = 1;
          queue[tail++] = p;
        }
      };

      for (let x = 0; x < w; x++) {
        tryEnqueue(x, 0);
        tryEnqueue(x, h - 1);
      }
      for (let y = 1; y < h - 1; y++) {
        tryEnqueue(0, y);
        tryEnqueue(w - 1, y);
      }

      while (head < tail) {
        const p = queue[head++];
        const x = p % w;
        const y = (p - x) / w;
        const off = p * 4;
        data[off + 3] = 0;

        tryEnqueue(x + 1, y);
        tryEnqueue(x - 1, y);
        tryEnqueue(x, y + 1);
        tryEnqueue(x, y - 1);
      }

      // Soft anti-aliased 1px edge feathering on pixels adjacent to removed background
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          if (visited[p]) continue;
          const touchesBg =
            visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w];
          if (touchesBg) {
            const off = p * 4;
            const dist = colorDist(data[off], data[off + 1], data[off + 2], avgR, avgG, avgB);
            if (dist < 58) {
              data[off + 3] = Math.round(((dist - 24) / 34) * 180);
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) return resolvedUrl;

      const objUrl = URL.createObjectURL(blob);
      cutoutBlobCache.set(resolvedUrl, objUrl);
      return objUrl;
    } catch {
      return resolvedUrl;
    } finally {
      pendingCutouts.delete(resolvedUrl);
    }
  })();

  pendingCutouts.set(resolvedUrl, task);
  return task;
}

export function useBannerCutoutUrl(rawUrl: string | undefined): string {
  const resolved = useResolvedAssetUrl(rawUrl);
  const [cutoutUrl, setCutoutUrl] = useState<string>(resolved);

  useEffect(() => {
    let cancelled = false;
    setCutoutUrl(resolved);
    if (!resolved || resolved.startsWith('safqa-visual://')) {
      return;
    }
    void processTransparentCutout(resolved).then((result) => {
      if (!cancelled && result) {
        setCutoutUrl(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [resolved]);

  return cutoutUrl;
}
