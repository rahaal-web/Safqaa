import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../context/StoreContext';

const MAX_ROTATING_PRODUCTS = 8;
const ROTATION_INTERVAL_MS = 3000;

function toTimestampMs(value: unknown): number {
  if (value == null) return 0;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : 0;
  }

  if (typeof value === 'object') {
    const ts = value as {
      toMillis?: () => number;
      seconds?: number;
      _seconds?: number;
      nanoseconds?: number;
      _nanoseconds?: number;
    };

    if (typeof ts.toMillis === 'function') {
      const millis = ts.toMillis();
      return Number.isFinite(millis) ? millis : 0;
    }

    const seconds =
      typeof ts.seconds === 'number'
        ? ts.seconds
        : typeof ts._seconds === 'number'
          ? ts._seconds
          : undefined;

    if (seconds !== undefined && Number.isFinite(seconds)) {
      const nanos =
        typeof ts.nanoseconds === 'number'
          ? ts.nanoseconds
          : typeof ts._nanoseconds === 'number'
            ? ts._nanoseconds
            : 0;
      return seconds * 1000 + Math.floor(nanos / 1_000_000);
    }
  }

  return 0;
}

export function useSearchPlaceholder(): string {
  const { allProducts, isRtl, t } = useStore();

  const productNames = useMemo(() => {
    return allProducts
      .filter((product) => product.status !== 'draft' && Boolean(product.name?.trim()))
      .slice()
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt))
      .slice(0, MAX_ROTATING_PRODUCTS)
      .map((product) => product.name.trim());
  }, [allProducts]);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (productNames.length <= 1) {
      setActiveIndex(0);
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % productNames.length);
    }, ROTATION_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [productNames.length]);

  if (productNames.length === 0) {
    return t.home.searchPlaceholder;
  }

  const currentName = productNames[activeIndex % productNames.length];
  return isRtl ? `ابحث عن ${currentName}...` : `Search for ${currentName}...`;
}
