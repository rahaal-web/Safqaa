import { useEffect, useState } from 'react';
import { resolveStoreAssetMedia } from '../services/firestoreService';
import { rewriteConvertedAssetUrl } from '../utils/convertedImages';

function normalizeRelativeBaseUrl(url: string): string {
  const mapped = rewriteConvertedAssetUrl(url);
  if (mapped.startsWith('/src/assets/') || mapped.startsWith('/assets/')) {
    const base = import.meta.env.BASE_URL || '/';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    return `${cleanBase}${mapped.slice(1)}`;
  }
  return mapped;
}

function inferMimeFromUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:')) {
    const match = /^data:([^;,]+)/.exec(trimmed);
    return match ? match[1] : '';
  }
  const cleanPath = trimmed.split('#')[0].split('?')[0];
  if (cleanPath.endsWith('.mp4') || cleanPath.endsWith('.m4v')) return 'video/mp4';
  if (cleanPath.endsWith('.webm')) return 'video/webm';
  if (cleanPath.endsWith('.gif')) return 'image/gif';
  if (cleanPath.endsWith('.webp')) return 'image/webp';
  if (cleanPath.endsWith('.apng')) return 'image/apng';
  if (cleanPath.endsWith('.png')) return 'image/png';
  if (cleanPath.endsWith('.jpg') || cleanPath.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

export interface ResolvedAssetMedia {
  url: string;
  mimeType: string;
  isVideo: boolean;
  isGif: boolean;
  isWebp: boolean;
}

export function useResolvedAssetMedia(rawUrl: string | undefined): ResolvedAssetMedia {
  const normalized = (rawUrl ?? '').trim();
  const [state, setState] = useState<{ url: string; mimeType: string }>(() => {
    if (!normalized || normalized.startsWith('firestore-asset://')) {
      return { url: '', mimeType: '' };
    }
    return {
      url: normalizeRelativeBaseUrl(normalized),
      mimeType: inferMimeFromUrl(normalized),
    };
  });

  useEffect(() => {
    let active = true;
    if (!normalized) {
      setState({ url: '', mimeType: '' });
      return;
    }
    if (!normalized.startsWith('firestore-asset://')) {
      setState({
        url: normalizeRelativeBaseUrl(normalized),
        mimeType: inferMimeFromUrl(normalized),
      });
      return;
    }
    void resolveStoreAssetMedia(normalized).then((res) => {
      if (active) {
        setState({
          url: res.url,
          mimeType: res.mimeType || inferMimeFromUrl(res.url),
        });
      }
    });
    return () => {
      active = false;
    };
  }, [normalized]);

  const lowerMime = (state.mimeType || '').toLowerCase();
  const lowerUrl = (normalized || '').toLowerCase();
  const cleanPath = lowerUrl.split('#')[0].split('?')[0];

  const isVideo =
    lowerMime.startsWith('video/') ||
    cleanPath.endsWith('.mp4') ||
    cleanPath.endsWith('.m4v') ||
    cleanPath.endsWith('.webm');
  const isGif = lowerMime === 'image/gif' || cleanPath.endsWith('.gif');
  const isWebp = lowerMime === 'image/webp' || cleanPath.endsWith('.webp');

  return {
    url: state.url,
    mimeType: state.mimeType,
    isVideo,
    isGif,
    isWebp,
  };
}

export function useResolvedAssetUrl(rawUrl: string | undefined): string {
  return useResolvedAssetMedia(rawUrl).url;
}

