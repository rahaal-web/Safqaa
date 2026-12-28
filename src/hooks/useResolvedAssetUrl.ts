import { useEffect, useState } from 'react';
import { resolveStoreAssetUrl } from '../services/firestoreService';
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

export function useResolvedAssetUrl(rawUrl: string | undefined): string {
  const normalized = (rawUrl ?? '').trim();
  const [resolved, setResolved] = useState<string>(() =>
    normalized.startsWith('firestore-asset://') ? '' : normalizeRelativeBaseUrl(normalized)
  );

  useEffect(() => {
    let active = true;
    if (!normalized) {
      setResolved('');
      return;
    }
    if (!normalized.startsWith('firestore-asset://')) {
      setResolved(normalizeRelativeBaseUrl(normalized));
      return;
    }
    void resolveStoreAssetUrl(normalized).then((url) => {
      if (active) setResolved(url);
    });
    return () => {
      active = false;
    };
  }, [normalized]);

  return resolved;
}
