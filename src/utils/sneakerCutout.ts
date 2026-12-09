import { Product } from '../types/store';

export interface ProductThemePalette {
  bg: string;
  bgGradient: string;
  accent: string;
  ring: string;
}

const CARD_PALETTES: ProductThemePalette[] = [
  {
    bg: '#FEB401',
    bgGradient: 'linear-gradient(155deg, #FFC633 0%, #E5A100 100%)',
    accent: '#D99400',
    ring: 'rgba(254, 180, 1, 0.35)',
  },
  {
    bg: '#F59E0B',
    bgGradient: 'linear-gradient(155deg, #FBBF24 0%, #EA8C00 100%)',
    accent: '#D97706',
    ring: 'rgba(245, 158, 11, 0.30)',
  },
  {
    bg: '#1E6BFF',
    bgGradient: 'linear-gradient(155deg, #3B82F6 0%, #1654E8 100%)',
    accent: '#1E6BFF',
    ring: 'rgba(30, 107, 255, 0.30)',
  },
  {
    bg: '#0D9488',
    bgGradient: 'linear-gradient(155deg, #14B8A6 0%, #0F766E 100%)',
    accent: '#0D9488',
    ring: 'rgba(13, 148, 136, 0.30)',
  },
  {
    bg: '#7C3AED',
    bgGradient: 'linear-gradient(155deg, #8B5CF6 0%, #6D28D9 100%)',
    accent: '#7C3AED',
    ring: 'rgba(124, 58, 237, 0.30)',
  },
  {
    bg: '#18181B',
    bgGradient: 'linear-gradient(155deg, #27272A 0%, #09090B 100%)',
    accent: '#18181B',
    ring: 'rgba(24, 24, 27, 0.28)',
  },
];

export function getProductCardTheme(
  product: Product,
  indexHint = 0,
  colorOverrideHex?: string
): ProductThemePalette {
  if (colorOverrideHex) {
    const hex = colorOverrideHex.toLowerCase();
    if (hex === '#feb401' || hex === '#df1b33' || hex === '#e01624') return CARD_PALETTES[0];
    if (hex === '#eab308' || hex === '#f59e0b' || hex === '#d97706') return CARD_PALETTES[1];
    if (hex === '#2563eb' || hex === '#1e6bff') return CARD_PALETTES[2];
    if (hex === '#16a34a' || hex === '#0d9488') return CARD_PALETTES[3];
    if (hex === '#7c3aed' || hex === '#6d28d9') return CARD_PALETTES[4];
    if (hex !== '#e5e7eb' && hex !== '#ffffff' && hex !== '#f5f5f7') {
      return {
        bg: colorOverrideHex,
        bgGradient: `linear-gradient(155deg, ${colorOverrideHex} 0%, ${colorOverrideHex}dd 100%)`,
        accent: colorOverrideHex,
        ring: `${colorOverrideHex}4d`,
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
