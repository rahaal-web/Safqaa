import { useEffect, useState } from 'react';
import { useResolvedAssetMedia } from '../hooks/useResolvedAssetUrl';

export const RECOMMENDED_BANNER_IMAGE_SIZE = 800;
export const RECOMMENDED_BANNER_SIZE_LABEL_AR =
  'المقاس الموصى به: 800×800 بكسل (JPG, PNG, WebP, GIF, WebP متحرك أو MP4 قصير — الملفات المتحركة لا تُضغط للحفاظ على الحركة)';
export const RECOMMENDED_BANNER_SIZE_LABEL_EN =
  'Recommended size: 800×800 px (JPG, PNG, WebP, GIF, animated WebP, or short MP4 — animated files are never resized or compressed)';

export const RECOMMENDED_FULL_BANNER_WIDTH = 1400;
export const RECOMMENDED_FULL_BANNER_SIZE_LABEL_AR =
  'المقاس المقترح: 1200×400 بكسل (نسبة 3:1 — يدعم JPG, PNG, WebP, GIF, WebP متحرك و MP4 قصير)';
export const RECOMMENDED_FULL_BANNER_SIZE_LABEL_EN =
  'Recommended size: 1200×400 px (3:1 wide — supports JPG, PNG, WebP, GIF, animated WebP, and short MP4)';

export const RECOMMENDED_PORTRAIT_BANNER_MAX_WIDTH = 1080;
export const RECOMMENDED_PORTRAIT_BANNER_MAX_HEIGHT = 1680;
export const RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_AR =
  'المقاس المقترح: 1080×1680 بكسل (نسبة 9:14 طولية — يدعم JPG, PNG, WebP, GIF, WebP متحرك و MP4 قصير)';
export const RECOMMENDED_PORTRAIT_BANNER_SIZE_LABEL_EN =
  'Recommended size: 1080×1680 px (9:14 portrait — supports JPG, PNG, WebP, GIF, animated WebP, and short MP4)';

export const MAX_BANNER_ANIMATED_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB for GIF / WebP
export const MAX_BANNER_STATIC_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB for JPG / PNG
export const MAX_BANNER_VIDEO_BYTES = 5 * 1024 * 1024; // 5 MB for MP4

export const BANNER_MEDIA_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,video/mp4,.jpg,.jpeg,.png,.webp,.gif,.mp4';

export type BannerMediaKind = 'static_image' | 'animated_image' | 'video';

export function formatBytesMb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

/**
 * Inspects a WebP ArrayBuffer to detect whether it contains animation
 * (VP8X animation flag 0x02 or ANIM/ANMF chunks).
 */
export function isAnimatedWebpBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 20) return false;
  const view = new Uint8Array(buffer);
  // RIFF (0..3) + WEBP (8..11)
  if (
    view[0] !== 0x52 || view[1] !== 0x49 || view[2] !== 0x46 || view[3] !== 0x46 ||
    view[8] !== 0x57 || view[9] !== 0x45 || view[10] !== 0x42 || view[11] !== 0x50
  ) {
    return false;
  }

  let offset = 12;
  const maxOffset = Math.min(view.length - 8, 64 * 1024);
  while (offset <= maxOffset) {
    const c0 = view[offset];
    const c1 = view[offset + 1];
    const c2 = view[offset + 2];
    const c3 = view[offset + 3];
    const chunkSize =
      view[offset + 4] |
      (view[offset + 5] << 8) |
      (view[offset + 6] << 16) |
      (view[offset + 7] << 24);

    // VP8X extended header: animation flag is bit 1 (0x02) of byte 0 of payload
    if (c0 === 0x56 && c1 === 0x50 && c2 === 0x38 && c3 === 0x58) {
      if (offset + 8 < view.length && (view[offset + 8] & 0x02) !== 0) {
        return true;
      }
    }
    // ANIM chunk
    if (c0 === 0x41 && c1 === 0x4e && c2 === 0x49 && c3 === 0x4d) {
      return true;
    }
    // ANMF chunk
    if (c0 === 0x41 && c1 === 0x4e && c2 === 0x4d && c3 === 0x46) {
      return true;
    }
    if (chunkSize < 0) break;
    offset += 8 + chunkSize + (chunkSize & 1);
  }
  return false;
}

export function inferBannerMimeType(file: File): string {
  const rawType = (file.type || '').toLowerCase();
  const lower = (file.name || '').toLowerCase();
  if (rawType === 'video/mp4' || lower.endsWith('.mp4')) return 'video/mp4';
  if (rawType === 'image/gif' || lower.endsWith('.gif')) return 'image/gif';
  if (rawType === 'image/webp' || lower.endsWith('.webp')) return 'image/webp';
  if (rawType === 'image/png' || lower.endsWith('.png')) return 'image/png';
  if (rawType === 'image/jpeg' || rawType === 'image/jpg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (rawType === 'image/apng' || lower.endsWith('.apng')) return 'image/apng';
  return rawType;
}

export function detectBannerMediaKindFromUrl(
  rawUrl?: string,
  mimeType?: string
): 'video' | 'gif' | 'webp' | 'image' {
  const mime = (mimeType || '').toLowerCase();
  if (mime.startsWith('video/')) return 'video';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'image/webp') return 'webp';

  const trimmed = (rawUrl || '').trim().toLowerCase();
  if (!trimmed) return 'image';
  if (trimmed.startsWith('data:video/')) return 'video';
  if (trimmed.startsWith('data:image/gif')) return 'gif';
  if (trimmed.startsWith('data:image/webp')) return 'webp';

  const cleanPath = trimmed.split('#')[0].split('?')[0];
  if (cleanPath.endsWith('.mp4') || cleanPath.endsWith('.m4v') || cleanPath.endsWith('.webm')) {
    return 'video';
  }
  if (cleanPath.endsWith('.gif')) return 'gif';
  if (cleanPath.endsWith('.webp')) return 'webp';
  return 'image';
}

export async function validateBannerMediaFile(
  file: File,
  isAr = true
): Promise<
  | {
      ok: true;
      kind: BannerMediaKind;
      mimeType: string;
      isAnimatedWebp: boolean;
    }
  | { ok: false; message: string }
> {
  const mimeType = inferBannerMimeType(file);
  const allowedMimes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/apng',
    'video/mp4',
  ]);

  if (!allowedMimes.has(mimeType)) {
    return {
      ok: false,
      message: isAr
        ? 'صيغة الملف غير مدعومة. الصيغ المسموحة: JPG, PNG, WebP, GIF, WebP متحرك، و MP4 قصير.'
        : 'Unsupported format. Allowed: JPG, PNG, WebP, GIF, animated WebP, and short MP4.',
    };
  }

  if (mimeType === 'video/mp4') {
    if (file.size > MAX_BANNER_VIDEO_BYTES) {
      return {
        ok: false,
        message: isAr
          ? `حجم الفيديو (${formatBytesMb(file.size)} MB) أكبر من الحد المسموح (5 MB). اضغط الفيديو أو الصق رابط MP4 مباشر بدلاً من الرفع.`
          : `Video size (${formatBytesMb(file.size)} MB) exceeds the 5 MB limit. Compress the file or paste a direct MP4 URL instead.`,
      };
    }
    return { ok: true, kind: 'video', mimeType, isAnimatedWebp: false };
  }

  if (mimeType === 'image/gif' || mimeType === 'image/webp' || mimeType === 'image/apng') {
    if (file.size > MAX_BANNER_ANIMATED_IMAGE_BYTES) {
      return {
        ok: false,
        message: isAr
          ? `حجم الملف (${formatBytesMb(file.size)} MB) أكبر من الحد المسموح لصور GIF/WebP (3 MB). قلّل الحجم أو الصق رابط الصورة المباشر بدلاً من الرفع.`
          : `File size (${formatBytesMb(file.size)} MB) exceeds the 3 MB limit for GIF/WebP. Reduce the file size or paste a direct media URL instead.`,
      };
    }
    let isAnimatedWebp = false;
    if (mimeType === 'image/webp') {
      try {
        const buffer = await file.arrayBuffer();
        isAnimatedWebp = isAnimatedWebpBuffer(buffer);
      } catch {
        isAnimatedWebp = false;
      }
    }
    const isAnimated =
      mimeType === 'image/gif' || mimeType === 'image/apng' || isAnimatedWebp;
    return {
      ok: true,
      kind: isAnimated ? 'animated_image' : 'static_image',
      mimeType,
      isAnimatedWebp,
    };
  }

  if (file.size > MAX_BANNER_STATIC_IMAGE_BYTES) {
    return {
      ok: false,
      message: isAr
        ? `حجم الصورة (${formatBytesMb(file.size)} MB) أكبر من الحد المسموح (5 MB). اختر صورة أصغر أو الصق رابطها مباشرة.`
        : `Image size (${formatBytesMb(file.size)} MB) exceeds the 5 MB limit. Choose a smaller image or paste a direct URL.`,
    };
  }

  return { ok: true, kind: 'static_image', mimeType, isAnimatedWebp: false };
}

async function shouldPreserveOriginalFile(file: File): Promise<{
  preserve: boolean;
  mimeType: string;
  isAnimatedWebp: boolean;
  kind: BannerMediaKind;
}> {
  const mimeType = inferBannerMimeType(file);
  if (mimeType.startsWith('video/')) {
    return { preserve: true, mimeType, isAnimatedWebp: false, kind: 'video' };
  }
  if (mimeType === 'image/gif' || mimeType === 'image/apng' || mimeType === 'image/svg+xml') {
    return { preserve: true, mimeType, isAnimatedWebp: false, kind: 'animated_image' };
  }
  if (mimeType === 'image/webp') {
    try {
      const buffer = await file.arrayBuffer();
      if (isAnimatedWebpBuffer(buffer)) {
        return { preserve: true, mimeType, isAnimatedWebp: true, kind: 'animated_image' };
      }
    } catch {
      // If we can't inspect safely, preserve to avoid breaking potential animation
      return { preserve: true, mimeType, isAnimatedWebp: false, kind: 'animated_image' };
    }
  }
  return { preserve: false, mimeType, isAnimatedWebp: false, kind: 'static_image' };
}

const cutoutBlobCache = new Map<string, string>();
const pendingCutouts = new Map<string, Promise<string>>();

export async function cropAndCompressBannerImage(file: File): Promise<{
  file: File;
  width: number;
  height: number;
  wasCropped: boolean;
  preservedOriginal: boolean;
  mediaKind: BannerMediaKind;
  mimeType: string;
}> {
  const check = await shouldPreserveOriginalFile(file);
  if (check.preserve || !check.mimeType.startsWith('image/')) {
    return {
      file,
      width: 0,
      height: 0,
      wasCropped: false,
      preservedOriginal: true,
      mediaKind: check.kind,
      mimeType: check.mimeType,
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
    return {
      file,
      width: srcW,
      height: srcH,
      wasCropped: false,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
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
    return {
      file,
      width: srcW,
      height: srcH,
      wasCropped: false,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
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
    preservedOriginal: false,
    mediaKind: 'static_image',
    mimeType: outMime,
  };
}

export async function compressFullBannerImage(file: File): Promise<{
  file: File;
  width: number;
  height: number;
  preservedOriginal: boolean;
  mediaKind: BannerMediaKind;
  mimeType: string;
}> {
  const check = await shouldPreserveOriginalFile(file);
  if (check.preserve || !check.mimeType.startsWith('image/')) {
    return {
      file,
      width: 0,
      height: 0,
      preservedOriginal: true,
      mediaKind: check.kind,
      mimeType: check.mimeType,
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
    return {
      file,
      width: srcW,
      height: srcH,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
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
    return {
      file,
      width: srcW,
      height: srcH,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
  }

  if (blob.size >= file.size && scale === 1) {
    return {
      file,
      width: srcW,
      height: srcH,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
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
    preservedOriginal: false,
    mediaKind: 'static_image',
    mimeType: outMime,
  };
}

export async function compressPortraitBannerImage(file: File): Promise<{
  file: File;
  width: number;
  height: number;
  preservedOriginal: boolean;
  mediaKind: BannerMediaKind;
  mimeType: string;
}> {
  const check = await shouldPreserveOriginalFile(file);
  if (check.preserve || !check.mimeType.startsWith('image/')) {
    return {
      file,
      width: 0,
      height: 0,
      preservedOriginal: true,
      mediaKind: check.kind,
      mimeType: check.mimeType,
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
    return {
      file,
      width: srcW,
      height: srcH,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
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
    return {
      file,
      width: srcW,
      height: srcH,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
  }

  if (blob.size >= file.size && scale === 1) {
    return {
      file,
      width: srcW,
      height: srcH,
      preservedOriginal: true,
      mediaKind: 'static_image',
      mimeType: check.mimeType,
    };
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
    preservedOriginal: false,
    mediaKind: 'static_image',
    mimeType: outMime,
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
  const media = useResolvedAssetMedia(rawUrl);
  const resolved = media.url;
  const [cutoutUrl, setCutoutUrl] = useState<string>(resolved);

  useEffect(() => {
    let cancelled = false;
    setCutoutUrl(resolved);
    if (
      !resolved ||
      resolved.startsWith('safqa-visual://') ||
      media.isVideo ||
      media.isGif ||
      media.mimeType.toLowerCase() === 'image/apng'
    ) {
      return;
    }

    const maybeRunCutout = async () => {
      // Never draw animated WebP onto a canvas (it would freeze to frame 1)
      if (media.isWebp) {
        const isLocalOrigin =
          resolved.startsWith('/') ||
          resolved.startsWith('./') ||
          resolved.startsWith('../') ||
          resolved.startsWith('blob:') ||
          resolved.startsWith('data:') ||
          (typeof window !== 'undefined' && resolved.startsWith(window.location.origin));
        if (!isLocalOrigin) {
          return;
        }
        try {
          const resp = await fetch(resolved);
          const buf = await resp.arrayBuffer();
          if (isAnimatedWebpBuffer(buf)) {
            return;
          }
        } catch {
          return;
        }
      }

      const result = await processTransparentCutout(resolved);
      if (!cancelled && result) {
        setCutoutUrl(result);
      }
    };

    void maybeRunCutout();
    return () => {
      cancelled = true;
    };
  }, [media.isGif, media.isVideo, media.isWebp, media.mimeType, resolved]);

  return cutoutUrl;
}

