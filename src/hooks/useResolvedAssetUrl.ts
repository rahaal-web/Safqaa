import { useEffect, useState } from 'react';
import { resolveStoreAssetUrl } from '../services/firestoreService';

export function useResolvedAssetUrl(rawUrl: string | undefined): string {
  const normalized = (rawUrl ?? '').trim();
  const [resolved, setResolved] = useState<string>(() =>
    normalized.startsWith('firestore-asset://') ? '' : normalized
  );

  useEffect(() => {
    let active = true;
    if (!normalized) {
      setResolved('');
      return;
    }
    if (!normalized.startsWith('firestore-asset://')) {
      setResolved(normalized);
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
