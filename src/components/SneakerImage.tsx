import React, { useEffect, useState } from 'react';
import { useResolvedAssetUrl } from '../hooks/useResolvedAssetUrl';

interface SneakerImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  cutout?: boolean;
  style?: React.CSSProperties;
  loading?: 'lazy' | 'eager';
  noDim?: boolean;
  hideBadge?: boolean;
}

const VISUAL_PRESETS: Record<
  string,
  { bg: string; accent: string; badge: string; icon: React.ReactNode }
> = {
  'shoes/trail': {
    bg: 'from-[#DCFCE7] via-[#BBF7D0] to-[#22C55E]/30',
    accent: '#15803D',
    badge: 'TRAIL GRIP',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M12 58C16 44 26 34 38 30L50 22L60 32C68 38 78 40 84 46C86 50 84 58 78 60H18C12 60 10 60 12 58Z" fill="#14532D" />
        <path d="M14 60H80L76 66H16L14 60Z" fill="#22C55E" />
        <path d="M36 42L52 46" stroke="#BBF7D0" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  'shoes/leather': {
    bg: 'from-[#F5F5F4] via-[#E7E5E4] to-[#A8A29E]/30',
    accent: '#292524',
    badge: 'FULL GRAIN',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M12 58C16 45 26 36 38 34L48 26L58 35C66 40 76 42 82 48C84 52 82 58 76 60H18C12 60 10 59 12 58Z" fill="#44403C" />
        <path d="M14 60H80L78 65H16L14 60Z" fill="#FAFAF9" stroke="#78716C" strokeWidth="1.5" />
      </svg>
    ),
  },
  'shoes/basketball': {
    bg: 'from-[#FFF7DC] via-[#FDE68A] to-[#FEB401]/35',
    accent: '#121211',
    badge: 'COURT PRO',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M14 60C16 42 26 28 38 24L48 18L60 30C68 38 78 42 82 48C84 52 82 60 76 62H18C14 62 12 61 14 60Z" fill="#18181B" />
        <path d="M16 62H80L78 68H18L16 62Z" fill="#FEB401" />
        <path d="M34 32L52 44" stroke="#FEB401" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  'shoes/slides': {
    bg: 'from-[#E0F2FE] via-[#BAE6FD] to-[#38BDF8]/30',
    accent: '#0369A1',
    badge: 'RECOVERY FOAM',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="14" y="50" width="68" height="16" rx="8" fill="#0F172A" />
        <path d="M28 50C28 36 42 32 58 34C66 36 68 44 68 50H28Z" fill="#38BDF8" />
      </svg>
    ),
  },
  'supermarket/coffee': {
    bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#F59E0B]/30',
    accent: '#92400E',
    badge: 'ARABICA 500G',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="24" y="16" width="48" height="64" rx="10" fill="#78350F" />
        <rect x="28" y="20" width="40" height="56" rx="7" fill="#92400E" />
        <rect x="31" y="34" width="34" height="24" rx="5" fill="#FEF3C7" />
        <circle cx="48" cy="46" r="6" fill="#78350F" />
        <path d="M48 41C50.5 43.5 50.5 48.5 48 51" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M32 16L36 10H60L64 16" fill="#B45309" />
      </svg>
    ),
  },
  'supermarket/olive-oil': {
    bg: 'from-[#ECFCCB] via-[#D9F99D] to-[#84CC16]/30',
    accent: '#4D7C0F',
    badge: 'EXTRA VIRGIN 1L',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="42" y="12" width="12" height="10" rx="2" fill="#3F6212" />
        <path d="M41 22H55L62 36V78C62 81 59 84 56 84H40C37 84 34 81 34 78V36L41 22Z" fill="#65A30D" />
        <rect x="37" y="44" width="22" height="24" rx="4" fill="#FEFCE8" />
        <circle cx="48" cy="56" r="5" fill="#84CC16" />
      </svg>
    ),
  },
  'supermarket/dates': {
    bg: 'from-[#FFEDD5] via-[#FED7AA] to-[#FB923C]/30',
    accent: '#9A3412',
    badge: 'SIWA DATES 1KG',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="18" y="32" width="60" height="44" rx="10" fill="#B45309" />
        <rect x="22" y="24" width="52" height="14" rx="5" fill="#D97706" />
        <ellipse cx="38" cy="54" rx="9" ry="6" fill="#78350F" />
        <ellipse cx="52" cy="50" rx="9" ry="6" fill="#451A03" />
        <ellipse cx="58" cy="59" rx="9" ry="6" fill="#78350F" />
      </svg>
    ),
  },
  'supermarket/sparkling': {
    bg: 'from-[#CCFBF1] via-[#99F6E4] to-[#14B8A6]/30',
    accent: '#0F766E',
    badge: '6-PACK MIN.',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="24" y="24" width="22" height="54" rx="6" fill="#0D9488" />
        <rect x="50" y="20" width="22" height="58" rx="6" fill="#14B8A6" />
        <circle cx="35" cy="46" r="4" fill="#CCFBF1" />
        <circle cx="61" cy="42" r="4" fill="#CCFBF1" />
        <circle cx="57" cy="55" r="2.5" fill="#F0FDFA" />
      </svg>
    ),
  },
  'supermarket/honey': {
    bg: 'from-[#FEF9C3] via-[#FDE047] to-[#EAB308]/30',
    accent: '#854D0E',
    badge: 'RAW HONEY 500G',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="34" y="18" width="28" height="10" rx="3" fill="#713F12" />
        <rect x="26" y="28" width="44" height="52" rx="14" fill="#EAB308" />
        <rect x="33" y="44" width="30" height="20" rx="4" fill="#FEFCE8" />
        <circle cx="48" cy="54" r="5" fill="#CA8A04" />
      </svg>
    ),
  },
  'supermarket/rice': {
    bg: 'from-[#F0FDF4] via-[#DCFCE7] to-[#22C55E]/25',
    accent: '#166534',
    badge: 'BASMATI 5KG',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="24" y="18" width="48" height="62" rx="10" fill="#15803D" />
        <rect x="30" y="34" width="36" height="28" rx="6" fill="#F0FDF4" />
        <circle cx="48" cy="48" r="7" fill="#22C55E" />
      </svg>
    ),
  },
  'supermarket/tea': {
    bg: 'from-[#FEE2E2] via-[#FECACA] to-[#DC2626]/25',
    accent: '#991B1B',
    badge: '100 TEA BAGS',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="22" y="28" width="52" height="48" rx="8" fill="#B91C1C" />
        <rect x="30" y="38" width="36" height="26" rx="4" fill="#FEF2F2" />
        <circle cx="48" cy="51" r="6" fill="#16A34A" />
      </svg>
    ),
  },
  'supermarket/cheese': {
    bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#F59E0B]/25',
    accent: '#B45309',
    badge: 'CHEDDAR 500G',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M18 62L48 24L78 46V68H18V62Z" fill="#F59E0B" />
        <circle cx="42" cy="54" r="5" fill="#FEF3C7" />
        <circle cx="58" cy="58" r="4" fill="#FEF3C7" />
        <circle cx="52" cy="44" r="3" fill="#FEF3C7" />
      </svg>
    ),
  },
  'supermarket/pasta': {
    bg: 'from-[#FFF7ED] via-[#FED7AA] to-[#EA580C]/25',
    accent: '#9A3412',
    badge: 'DURUM 400G',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="28" y="16" width="40" height="64" rx="8" fill="#C2410C" />
        <rect x="34" y="28" width="28" height="36" rx="4" fill="#FFF7ED" />
        <path d="M40 32V60M48 32V60M56 32V60" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  'supermarket/nuts': {
    bg: 'from-[#F5F5F4] via-[#E7E5E4] to-[#A8A29E]/35',
    accent: '#57534E',
    badge: 'ROASTED 250G',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="24" y="22" width="48" height="56" rx="14" fill="#78350F" />
        <ellipse cx="42" cy="48" rx="7" ry="10" fill="#FDE68A" />
        <ellipse cx="55" cy="52" rx="7" ry="10" fill="#D97706" />
      </svg>
    ),
  },
  'clothing/hoodie': {
    bg: 'from-[#F4F4F5] via-[#E4E4E7] to-[#A1A1AA]/30',
    accent: '#18181B',
    badge: '440GSM COTTON',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M32 22C36 14 60 14 64 22L78 34L72 50L66 46V78H30V46L24 50L18 34L32 22Z" fill="#18181B" />
        <path d="M38 22C42 29 54 29 58 22" stroke="#FEB401" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="37" y="54" width="22" height="14" rx="4" fill="#27272A" />
      </svg>
    ),
  },
  'clothing/shirt': {
    bg: 'from-[#F5F5F4] via-[#E7E5E4] to-[#D6D3D1]',
    accent: '#44403C',
    badge: 'EGYPTIAN LINEN',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M34 20L48 28L62 20L76 34L70 50L64 46V78H32V46L26 50L20 34L34 20Z" fill="#FAFAF9" stroke="#78716C" strokeWidth="2" />
        <path d="M48 28V78" stroke="#D6D3D1" strokeWidth="2" />
        <circle cx="48" cy="40" r="2" fill="#78716C" />
        <circle cx="48" cy="52" r="2" fill="#78716C" />
      </svg>
    ),
  },
  'clothing/activewear': {
    bg: 'from-[#FFF7DC] via-[#FDE68A] to-[#FEB401]/35',
    accent: '#121211',
    badge: 'AEROKNIT',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M34 18H62L74 34L66 46L60 40V78H36V40L30 46L22 34L34 18Z" fill="#18181B" />
        <path d="M36 42H60" stroke="#FEB401" strokeWidth="3" />
        <path d="M40 24L48 32L56 24" stroke="#FEB401" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  'clothing/jacket': {
    bg: 'from-[#DBEAFE] via-[#BFDBFE] to-[#60A5FA]/30',
    accent: '#1D4ED8',
    badge: 'DENIM EDITION',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M32 22L48 28L64 22L78 36L70 54L64 48V78H32V48L26 54L18 36L32 22Z" fill="#1E40AF" />
        <path d="M48 28V78" stroke="#93C5FD" strokeWidth="2" />
        <rect x="36" y="42" width="9" height="9" rx="1.5" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.2" />
        <rect x="51" y="42" width="9" height="9" rx="1.5" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="1.2" />
      </svg>
    ),
  },
  'clothing/jeans': {
    bg: 'from-[#EFF6FF] via-[#DBEAFE] to-[#3B82F6]/25',
    accent: '#1E3A8A',
    badge: 'STRETCH DENIM',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M28 18H68L72 80H54L48 44L42 80H24L28 18Z" fill="#1E3A8A" />
        <path d="M28 28H68" stroke="#93C5FD" strokeWidth="2" />
      </svg>
    ),
  },
  'clothing/abaya': {
    bg: 'from-[#FCE7F3] via-[#FBCFE8] to-[#DB2777]/25',
    accent: '#831843',
    badge: 'CREPE SILK',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M38 18H58L74 78H22L38 18Z" fill="#500724" />
        <path d="M48 18V78" stroke="#F472B6" strokeWidth="2" />
      </svg>
    ),
  },
  'clothing/polo': {
    bg: 'from-[#ECFDF5] via-[#D1FAE5] to-[#10B981]/25',
    accent: '#065F46',
    badge: 'PIQUE COTTON',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M34 22L48 30L62 22L74 34L68 48L62 44V76H34V44L28 48L22 34L34 22Z" fill="#065F46" />
        <path d="M48 30V44" stroke="#A7F3D0" strokeWidth="2.5" />
      </svg>
    ),
  },
  'clothing/kids': {
    bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#F59E0B]/25',
    accent: '#B45309',
    badge: 'KIDS SET',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M34 20H62L72 34L66 44L60 40V60H36V40L30 44L24 34L34 20Z" fill="#F59E0B" />
        <rect x="34" y="62" width="28" height="18" rx="3" fill="#1E293B" />
      </svg>
    ),
  },
  'electronics/smartphone': {
    bg: 'from-[#DBEAFE] via-[#EFF6FF] to-[#3B82F6]/30',
    accent: '#1D4ED8',
    badge: '5G PRO OLED',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="30" y="12" width="36" height="72" rx="8" fill="#0F172A" />
        <rect x="33" y="16" width="30" height="64" rx="5" fill="#1D4ED8" />
        <circle cx="48" cy="21" r="2" fill="#0F172A" />
        <path d="M35 60C42 48 54 44 63 36V76C63 78.2 61.2 80 59 80H37C34.8 80 33 78.2 33 76V60H35Z" fill="#3B82F6" fillOpacity="0.6" />
      </svg>
    ),
  },
  'electronics/smartphone-slim': {
    bg: 'from-[#E0E7FF] via-[#C7D2FE] to-[#6366F1]/30',
    accent: '#3730A3',
    badge: 'AMOLED 120HZ',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="32" y="14" width="32" height="68" rx="7" fill="#1E293B" />
        <rect x="35" y="18" width="26" height="60" rx="5" fill="#4338CA" />
        <circle cx="48" cy="32" r="9" fill="#818CF8" fillOpacity="0.4" />
        <rect x="42" y="72" width="12" height="2" rx="1" fill="#C7D2FE" />
      </svg>
    ),
  },
  'electronics/earbuds': {
    bg: 'from-[#F1F5F9] via-[#E2E8F0] to-[#94A3B8]/30',
    accent: '#0F172A',
    badge: 'HYBRID ANC',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="24" y="26" width="48" height="46" rx="16" fill="#1E293B" />
        <path d="M24 44H72" stroke="#475569" strokeWidth="2" />
        <circle cx="48" cy="54" r="2.5" fill="#38BDF8" />
        <circle cx="38" cy="34" r="5" fill="#E2E8F0" />
        <circle cx="58" cy="34" r="5" fill="#E2E8F0" />
      </svg>
    ),
  },
  'electronics/smartwatch': {
    bg: 'from-[#E0F2FE] via-[#BAE6FD] to-[#0284C7]/30',
    accent: '#0369A1',
    badge: 'SAPPHIRE GPS',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="38" y="12" width="20" height="72" rx="6" fill="#334155" />
        <rect x="28" y="28" width="40" height="40" rx="12" fill="#0F172A" />
        <circle cx="48" cy="48" r="14" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.5" />
        <path d="M48 40V48L54 52" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  'electronics/laptop': {
    bg: 'from-[#F8FAFC] via-[#E2E8F0] to-[#64748B]/25',
    accent: '#0F172A',
    badge: 'ULTRA 14" M-SERIES',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="18" y="22" width="60" height="40" rx="5" fill="#0F172A" />
        <rect x="22" y="26" width="52" height="32" rx="3" fill="#38BDF8" fillOpacity="0.35" />
        <rect x="10" y="64" width="76" height="8" rx="4" fill="#475569" />
      </svg>
    ),
  },
  'electronics/tablet': {
    bg: 'from-[#F0F9FF] via-[#BAE6FD] to-[#0284C7]/25',
    accent: '#075985',
    badge: 'PRO PAD 11"',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="22" y="14" width="52" height="68" rx="7" fill="#0F172A" />
        <rect x="26" y="18" width="44" height="60" rx="4" fill="#0284C7" />
        <path d="M36 52L62 32" stroke="#BAE6FD" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  'electronics/powerbank': {
    bg: 'from-[#ECFDF5] via-[#A7F3D0] to-[#10B981]/25',
    accent: '#047857',
    badge: '20000MAH PD 65W',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="28" y="16" width="40" height="64" rx="10" fill="#1E293B" />
        <path d="M50 32L42 48H50L46 64L56 46H48L50 32Z" fill="#10B981" />
      </svg>
    ),
  },
  'electronics/speaker': {
    bg: 'from-[#FFF7DC] via-[#FDE68A] to-[#FEB401]/30',
    accent: '#121211',
    badge: '360 HI-FI SOUND',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="26" y="14" width="44" height="68" rx="14" fill="#18181B" />
        <circle cx="48" cy="36" r="9" fill="#3F3F46" />
        <circle cx="48" cy="60" r="13" fill="#FEB401" />
      </svg>
    ),
  },
  'home/espresso': {
    bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#D97706]/30',
    accent: '#B45309',
    badge: '20-BAR PRO',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="24" y="20" width="48" height="58" rx="8" fill="#27272A" />
        <rect x="28" y="24" width="40" height="14" rx="4" fill="#D97706" />
        <rect x="34" y="54" width="28" height="16" rx="4" fill="#F5F5F4" />
        <rect x="42" y="38" width="12" height="8" rx="2" fill="#71717A" />
      </svg>
    ),
  },
  'home/lamp': {
    bg: 'from-[#FFEDD5] via-[#FED7AA] to-[#F59E0B]/30',
    accent: '#B45309',
    badge: 'WARM LED',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M24 44C24 28 34 18 48 18C62 18 72 28 72 44H24Z" fill="#D97706" />
        <rect x="45" y="44" width="6" height="28" fill="#78350F" />
        <rect x="34" y="72" width="28" height="6" rx="3" fill="#451A03" />
      </svg>
    ),
  },
  'home/airfryer': {
    bg: 'from-[#F1F5F9] via-[#E2E8F0] to-[#475569]/25',
    accent: '#1E293B',
    badge: 'AIR FRYER 6.5L',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="26" y="16" width="44" height="64" rx="14" fill="#0F172A" />
        <rect x="32" y="46" width="32" height="24" rx="6" fill="#334155" />
        <circle cx="48" cy="30" r="6" fill="#38BDF8" />
      </svg>
    ),
  },
  'home/blender': {
    bg: 'from-[#ECFCCB] via-[#D9F99D] to-[#65A30D]/25',
    accent: '#3F6212',
    badge: '1200W PRO',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M32 20H64L58 56H38L32 20Z" fill="#84CC16" fillOpacity="0.45" stroke="#3F6212" strokeWidth="2.5" />
        <rect x="34" y="56" width="28" height="22" rx="6" fill="#27272A" />
      </svg>
    ),
  },
  'home/cookware': {
    bg: 'from-[#FEE2E2] via-[#FECACA] to-[#B91C1C]/20',
    accent: '#991B1B',
    badge: 'GRANITE 10-PC',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="22" y="40" width="52" height="30" rx="8" fill="#3F3F46" />
        <path d="M28 40C28 32 68 32 68 40H28Z" fill="#71717A" />
        <rect x="42" y="28" width="12" height="5" rx="2" fill="#18181B" />
      </svg>
    ),
  },
  'home/bedding': {
    bg: 'from-[#E0F2FE] via-[#BAE6FD] to-[#0284C7]/20',
    accent: '#0369A1',
    badge: 'EGYPTIAN COTTON',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="16" y="42" width="64" height="26" rx="6" fill="#0284C7" />
        <rect x="22" y="28" width="24" height="14" rx="5" fill="#F0F9FF" />
        <rect x="50" y="28" width="24" height="14" rx="5" fill="#F0F9FF" />
      </svg>
    ),
  },
  'beauty/perfume': {
    bg: 'from-[#FCE7F3] via-[#FBCFE8] to-[#F472B6]/30',
    accent: '#BE185D',
    badge: '100ML EDP',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="40" y="16" width="16" height="12" rx="3" fill="#18181B" />
        <rect x="28" y="30" width="40" height="48" rx="10" fill="#EC4899" fillOpacity="0.22" stroke="#BE185D" strokeWidth="2.5" />
        <rect x="36" y="44" width="24" height="20" rx="4" fill="#FFFFFF" />
      </svg>
    ),
  },
  'beauty/serum': {
    bg: 'from-[#FFF1F2] via-[#FFE4E6] to-[#FB7185]/30',
    accent: '#BE123C',
    badge: 'VITAMIN C 15%',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="44" y="14" width="8" height="14" rx="4" fill="#18181B" />
        <rect x="34" y="34" width="28" height="44" rx="8" fill="#FB7185" />
        <rect x="38" y="46" width="20" height="20" rx="3" fill="#FFF1F2" />
      </svg>
    ),
  },
  'beauty/hair': {
    bg: 'from-[#EDE9FE] via-[#DDD6FE] to-[#8B5CF6]/25',
    accent: '#5B21B6',
    badge: 'ARGAN REPAIR',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="42" y="14" width="12" height="10" rx="3" fill="#4C1D95" />
        <rect x="30" y="24" width="36" height="56" rx="12" fill="#7C3AED" />
        <rect x="36" y="40" width="24" height="22" rx="4" fill="#F5F3FF" />
      </svg>
    ),
  },
  'beauty/sunscreen': {
    bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#F59E0B]/30',
    accent: '#B45309',
    badge: 'SPF 50+ GEL',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <path d="M32 20H64L58 72H38L32 20Z" fill="#F59E0B" />
        <rect x="40" y="72" width="16" height="8" rx="3" fill="#FFFFFF" />
        <circle cx="48" cy="42" r="8" fill="#FEF3C7" />
      </svg>
    ),
  },
  'beauty/oud': {
    bg: 'from-[#FEF3C7] via-[#F59E0B]/30 to-[#78350F]/30',
    accent: '#78350F',
    badge: 'ROYAL OUD',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <polygon points="48,14 60,26 48,32 36,26" fill="#D97706" />
        <polygon points="28,36 68,36 74,78 22,78" fill="#451A03" />
        <rect x="36" y="48" width="24" height="18" rx="3" fill="#FDE68A" />
      </svg>
    ),
  },
  'accessories/watch': {
    bg: 'from-[#F4F4F5] via-[#E4E4E7] to-[#A1A1AA]/30',
    accent: '#18181B',
    badge: 'SAPPHIRE 40MM',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="39" y="12" width="18" height="72" rx="4" fill="#27272A" />
        <circle cx="48" cy="48" r="19" fill="#111114" stroke="#A1A1AA" strokeWidth="3" />
        <path d="M48 38V48L55 52" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    ),
  },
  'accessories/bag': {
    bg: 'from-[#F4F4F5] via-[#E4E4E7] to-[#FEB401]/25',
    accent: '#18181B',
    badge: 'CORDURA SLING',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="20" y="30" width="56" height="42" rx="12" fill="#18181B" />
        <path d="M24 44H72" stroke="#FEB401" strokeWidth="3" />
        <rect x="40" y="38" width="16" height="10" rx="3" fill="#3F3F46" />
      </svg>
    ),
  },
  'accessories/sunglasses': {
    bg: 'from-[#FEF3C7] via-[#FDE68A] to-[#D97706]/25',
    accent: '#92400E',
    badge: 'POLARIZED UV400',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="14" y="36" width="28" height="22" rx="8" fill="#18181B" />
        <rect x="54" y="36" width="28" height="22" rx="8" fill="#18181B" />
        <path d="M42 44H54" stroke="#18181B" strokeWidth="4" />
      </svg>
    ),
  },
  'accessories/wallet': {
    bg: 'from-[#FFEDD5] via-[#FED7AA] to-[#9A3412]/25',
    accent: '#7C2D12',
    badge: 'GENUINE LEATHER',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-20 h-20">
        <rect x="18" y="28" width="60" height="42" rx="10" fill="#7C2D12" />
        <rect x="52" y="42" width="28" height="14" rx="4" fill="#B45309" />
        <circle cx="62" cy="49" r="3" fill="#FEF3C7" />
      </svg>
    ),
  },
  'banner/supermarket': {
    bg: 'from-[#16A34A] via-[#15803D] to-[#064E3B]',
    accent: '#FFFFFF',
    badge: 'SAFQAH FRESH MARKET',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-24 h-24 opacity-90">
        <path d="M18 36H78L70 74H26L18 36Z" fill="white" fillOpacity="0.22" stroke="white" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M34 36L42 18M62 36L54 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  'banner/clothing': {
    bg: 'from-[#3F3F46] via-[#27272A] to-[#121211]',
    accent: '#FFFFFF',
    badge: 'SAFQAH EDITORIAL',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-24 h-24 opacity-90">
        <path d="M32 22L48 30L64 22L78 36L70 52L64 46V78H32V46L26 52L18 36L32 22Z" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="2.5" />
      </svg>
    ),
  },
  'banner/electronics': {
    bg: 'from-[#2563EB] via-[#1D4ED8] to-[#0F172A]',
    accent: '#FFFFFF',
    badge: 'SAFQAH TECH & MOBILES',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-24 h-24 opacity-90">
        <rect x="30" y="14" width="36" height="68" rx="8" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="2.5" />
        <circle cx="48" cy="70" r="3" fill="white" />
      </svg>
    ),
  },
  'banner/home': {
    bg: 'from-[#D97706] via-[#B45309] to-[#451A03]',
    accent: '#FFFFFF',
    badge: 'SAFQAH HOME STUDIO',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-24 h-24 opacity-90">
        <path d="M16 44L48 18L80 44V78H16V44Z" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    ),
  },
  'banner/beauty': {
    bg: 'from-[#EC4899] via-[#BE185D] to-[#500724]',
    accent: '#FFFFFF',
    badge: 'SAFQAH BEAUTY LAB',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-24 h-24 opacity-90">
        <rect x="30" y="30" width="36" height="48" rx="10" fill="white" fillOpacity="0.18" stroke="white" strokeWidth="2.5" />
        <rect x="40" y="16" width="16" height="12" rx="3" stroke="white" strokeWidth="2.5" />
      </svg>
    ),
  },
  'banner/accessories': {
    bg: 'from-[#27272A] via-[#18181B] to-[#09090B]',
    accent: '#FFFFFF',
    badge: 'SAFQAH GEAR',
    icon: (
      <svg viewBox="0 0 96 96" fill="none" className="w-24 h-24 opacity-90">
        <circle cx="48" cy="48" r="22" fill="white" fillOpacity="0.14" stroke="white" strokeWidth="2.5" />
        <path d="M48 36V48L56 54" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
};

export const SneakerImage: React.FC<SneakerImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  style,
  loading = 'lazy',
  noDim = false,
  hideBadge = false,
}) => {
  const isVirtualVisual = (src || '').startsWith('safqa-visual://');
  const resolvedSrc = useResolvedAssetUrl(isVirtualVisual ? '' : src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (isVirtualVisual) {
    const key = src.replace('safqa-visual://', '').trim();
    const preset = VISUAL_PRESETS[key] || VISUAL_PRESETS['accessories/watch'];
    const isBanner = key.startsWith('banner/');

    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${preset.bg} select-none overflow-hidden ${className}`}
        style={style}
        role="img"
        aria-label={alt}
      >
        <div className="relative z-10 flex flex-col items-center justify-center gap-1.5 p-3">
          {preset.icon}
          {!isBanner && !hideBadge && (
            <span
              className="px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider bg-white/80 backdrop-blur-xs"
              style={{ color: preset.accent }}
            >
              {preset.badge}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-muted)] p-4 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          viewBox="0 0 80 48"
          fill="none"
          className="w-16 h-10 text-[var(--text-muted)] opacity-55 mb-2"
          aria-hidden="true"
        >
          <path
            d="M8 34C10 25 18 18 28 16L38 10L47 18C54 22 63 23 71 26C74 27 75 31 73 34C71 37 64 38 56 38H14C9 38 7 36 8 34Z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M12 34H72" stroke="#FEB401" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        {!hideBadge && (
          <span className="text-xs font-medium text-[var(--text-muted)] text-center truncate max-w-full">
            {fallbackLabel || alt}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      style={style}
      loading={loading}
      decoding="async"
      data-no-dim={noDim ? 'true' : undefined}
    />
  );
};
