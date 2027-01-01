import { CountrySetting, GeoLatLng } from '../types/store';

export interface CityWithVillages {
  city: string;
  villages: string[];
}

export const CITY_ENTRY_PREFIX = '__city__::';
export const DEFAULT_LOCAL_DIAL_CODE = '+20';
export const DEFAULT_CURRENCY_CODE = 'EGP';
export const DEFAULT_CURRENCY_SYMBOL = 'ج.م';

const LEGACY_FOREIGN_COUNTRY_IDS = new Set([
  'country-sa',
  'country-ae',
  'country-kw',
  'country-us',
]);

export function isLegacyForeignSeedDoc(country: Pick<CountrySetting, 'id'>): boolean {
  return LEGACY_FOREIGN_COUNTRY_IDS.has(country.id);
}

export function isLegacyCountrySeedDoc(
  country: Pick<CountrySetting, 'id' | 'nameEn'>
): boolean {
  if (LEGACY_FOREIGN_COUNTRY_IDS.has(country.id)) return true;
  if (country.id === 'country-eg' && country.nameEn.trim().toLowerCase() === 'egypt') {
    return true;
  }
  return false;
}

function splitPlaceTokens(raw: string): string[] {
  return raw
    .split(/[,،\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Decodes `CountrySetting.deliveryZones` into a flat, clean list of selectable towns/villages ("البلاد").
 * Supports flat place names, comma-separated entries (e.g. "كفر تصفا,تصفا,الزمرونية"),
 * and legacy `__city__::city::v1|v2` entries.
 */
export function parseGovernoratePlaces(deliveryZones?: string[]): string[] {
  if (!Array.isArray(deliveryZones) || deliveryZones.length === 0) return [];
  const places: string[] = [];

  for (const raw of deliveryZones) {
    const entry = (raw || '').trim();
    if (!entry) continue;

    if (entry.startsWith(CITY_ENTRY_PREFIX)) {
      const body = entry.slice(CITY_ENTRY_PREFIX.length);
      const sepIdx = body.indexOf('::');
      if (sepIdx === -1) {
        places.push(...splitPlaceTokens(body));
      } else {
        const city = body.slice(0, sepIdx).trim();
        const villagesRaw = body.slice(sepIdx + 2);
        const villages = villagesRaw
          .split('|')
          .flatMap((v) => splitPlaceTokens(v));
        if (villages.length === 0) {
          if (city) places.push(city);
        } else if (city === 'البلاد') {
          places.push(...villages);
        } else {
          for (const v of villages) {
            places.push(formatCityVillageZone(city, v));
          }
        }
      }
      continue;
    }

    places.push(...splitPlaceTokens(entry));
  }

  return Array.from(new Set(places.map((p) => p.slice(0, 80)).filter(Boolean)));
}

/**
 * Serializes flat list of places ("البلاد") into `deliveryZones` accepted by Firestore rules (<= 100 entries).
 */
export function serializeGovernoratePlaces(places: string[]): string[] {
  const clean = Array.from(
    new Set(
      (places || [])
        .flatMap((p) => splitPlaceTokens(p))
        .map((p) => p.replace(/::/g, ' ').replace(/\|/g, ' ').slice(0, 80).trim())
        .filter(Boolean)
    )
  );
  if (clean.length <= 100) {
    return clean;
  }
  const head = clean.slice(0, 99);
  const overflow = clean.slice(99).join('|');
  return [...head, `${CITY_ENTRY_PREFIX}البلاد::${overflow}`];
}

/**
 * Decodes `CountrySetting.deliveryZones` into a 2-level City -> Villages structure
 * inside a Governorate, keeping full backward compatibility with flat zone strings.
 */
export function parseGovernorateCities(deliveryZones?: string[]): CityWithVillages[] {
  if (!Array.isArray(deliveryZones) || deliveryZones.length === 0) return [];

  const result: CityWithVillages[] = [];
  const cityIndexMap = new Map<string, number>();

  const pushCityVillages = (cityName: string, villages: string[]) => {
    const cleanCity = cityName.trim();
    if (!cleanCity) return;
    const cleanVillages = Array.from(
      new Set(villages.flatMap((v) => splitPlaceTokens(v)).filter(Boolean))
    );
    const key = cleanCity.toLowerCase();
    const existingIdx = cityIndexMap.get(key);
    if (existingIdx !== undefined) {
      const merged = Array.from(
        new Set([...result[existingIdx].villages, ...cleanVillages])
      );
      result[existingIdx] = { city: result[existingIdx].city, villages: merged };
    } else {
      cityIndexMap.set(key, result.length);
      result.push({ city: cleanCity, villages: cleanVillages });
    }
  };

  for (const raw of deliveryZones) {
    const entry = (raw || '').trim();
    if (!entry) continue;

    if (entry.startsWith(CITY_ENTRY_PREFIX)) {
      const body = entry.slice(CITY_ENTRY_PREFIX.length);
      const sepIdx = body.indexOf('::');
      if (sepIdx === -1) {
        pushCityVillages(body, []);
      } else {
        const city = body.slice(0, sepIdx).trim();
        const villagesRaw = body.slice(sepIdx + 2);
        const villages = villagesRaw
          .split('|')
          .flatMap((v) => splitPlaceTokens(v));
        pushCityVillages(city, villages);
      }
      continue;
    }

    if (entry.includes(' - ')) {
      const idx = entry.indexOf(' - ');
      const city = entry.slice(0, idx).trim();
      const village = entry.slice(idx + 3).trim();
      pushCityVillages(city, village ? [village] : []);
      continue;
    }

    for (const part of splitPlaceTokens(entry)) {
      pushCityVillages(part, [part]);
    }
  }

  return result;
}

/**
 * Serializes Cities & Villages into `deliveryZones` string[] accepted by Firestore rules.
 */
export function serializeGovernorateCities(cities: CityWithVillages[]): string[] {
  return cities
    .slice(0, 100)
    .map((entry) => {
      const cleanCity = entry.city.replace(/::/g, ' ').replace(/\|/g, ' ').trim();
      if (!cleanCity) return '';
      const cleanVillages = Array.from(
        new Set(
          (entry.villages || [])
            .map((v) => v.replace(/::/g, ' ').replace(/\|/g, ' ').trim())
            .filter(Boolean)
        )
      );
      return `${CITY_ENTRY_PREFIX}${cleanCity}::${cleanVillages.join('|')}`;
    })
    .filter(Boolean);
}

/**
 * Formats `"City - Village"` clamped to <= 80 chars to satisfy Firestore `/users/{uid}` rules.
 */
export function formatCityVillageZone(city: string, village: string): string {
  const cleanCity = city.trim();
  const cleanVillage = village.trim();
  if (!cleanCity && !cleanVillage) return '';
  if (!cleanCity) return cleanVillage.slice(0, 80);
  if (!cleanVillage || cleanVillage === cleanCity) return cleanCity.slice(0, 80);
  const joined = `${cleanCity} - ${cleanVillage}`;
  if (joined.length <= 80) return joined;
  return cleanVillage.slice(0, 80);
}

export function parseCityVillageZone(zone?: string | null): {
  city: string;
  village: string;
} {
  const clean = (zone || '').trim();
  if (!clean) return { city: '', village: '' };
  if (clean.includes(' - ')) {
    const idx = clean.indexOf(' - ');
    return {
      city: clean.slice(0, idx).trim(),
      village: clean.slice(idx + 3).trim(),
    };
  }
  if (clean.includes(' · ')) {
    const idx = clean.indexOf(' · ');
    return {
      city: clean.slice(0, idx).trim(),
      village: clean.slice(idx + 3).trim(),
    };
  }
  return { city: clean, village: clean };
}

/**
 * Returns flattened selectable labels for a Governorate.
 */
export function getAllVillageZonesForGovernorate(
  gov: Pick<CountrySetting, 'deliveryZones'>
): string[] {
  return parseGovernoratePlaces(gov.deliveryZones);
}

/**
 * Checks whether a user's `selectedZone` belongs to any configured Place/Village in the Governorate.
 */
export function isZoneValidInGovernorate(
  gov: Pick<CountrySetting, 'deliveryZones'>,
  zone?: string | null
): boolean {
  const places = parseGovernoratePlaces(gov.deliveryZones);
  if (places.length === 0) return Boolean((zone || '').trim()) || true;
  const cleanZone = (zone || '').trim();
  if (!cleanZone) return false;

  if (places.includes(cleanZone)) return true;

  const parsed = parseCityVillageZone(cleanZone);
  return places.some(
    (p) =>
      p === cleanZone ||
      p === parsed.village ||
      p === parsed.city ||
      p.endsWith(` - ${cleanZone}`)
  );
}

/**
 * Generates a unique 2-5 char uppercase ASCII code accepted by Firestore rules
 * (`^[A-Z0-9]{2,5}$`) when Admin creates a new Governorate without typing an ISO code.
 */
export function generateGovernorateCode(
  nameEn: string,
  existingCodes: string[]
): string {
  const used = new Set(existingCodes.map((c) => c.trim().toUpperCase()));
  const ascii = nameEn
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);
  const candidates = [
    ascii.length >= 2 ? ascii : '',
    ...Array.from({ length: 99 }, (_, i) => `G${i + 1}`),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (candidate.length >= 2 && candidate.length <= 5 && !used.has(candidate)) {
      return candidate;
    }
  }
  return `G${Date.now().toString(36).toUpperCase().slice(-3)}`;
}

/**
 * Resolves a drawn delivery polygon (>= 3 valid vertices) for a given place ("البلد")
 * inside a Governorate, checking exact, trimmed, and case-insensitive matches.
 */
export function resolveZonePolygon(
  gov: Pick<CountrySetting, 'zonePolygons'>,
  placeName?: string | null
): GeoLatLng[] {
  const map = gov?.zonePolygons;
  if (!map || typeof map !== 'object') return [];
  const rawPlace = (placeName || '').trim();
  if (!rawPlace) return [];

  const sanitize = (pts: unknown): GeoLatLng[] => {
    if (!Array.isArray(pts)) return [];
    const clean = pts
      .map((pt) => ({
        lat: Number((pt as { lat?: unknown })?.lat),
        lng: Number((pt as { lng?: unknown })?.lng),
      }))
      .filter(
        (pt) =>
          Number.isFinite(pt.lat) &&
          Number.isFinite(pt.lng) &&
          pt.lat >= -90 &&
          pt.lat <= 90 &&
          pt.lng >= -180 &&
          pt.lng <= 180
      );
    return clean.length >= 3 ? clean : [];
  };

  if (map[rawPlace]) {
    const direct = sanitize(map[rawPlace]);
    if (direct.length >= 3) return direct;
  }

  const parsed = parseCityVillageZone(rawPlace);
  const candidates = [rawPlace, parsed.village, parsed.city]
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  for (const [key, pts] of Object.entries(map)) {
    const normalizedKey = key.trim().toLowerCase();
    if (candidates.includes(normalizedKey)) {
      const clean = sanitize(pts);
      if (clean.length >= 3) return clean;
    }
  }

  return [];
}

/**
 * Returns the arithmetic centroid of a polygon so the map can open centered on the drawn place.
 */
export function getPolygonCentroid(points: GeoLatLng[]): GeoLatLng | null {
  if (!Array.isArray(points) || points.length === 0) return null;
  let sumLat = 0;
  let sumLng = 0;
  let count = 0;
  for (const pt of points) {
    if (Number.isFinite(pt.lat) && Number.isFinite(pt.lng)) {
      sumLat += pt.lat;
      sumLng += pt.lng;
      count += 1;
    }
  }
  if (count === 0) return null;
  return {
    lat: Number((sumLat / count).toFixed(6)),
    lng: Number((sumLng / count).toFixed(6)),
  };
}

/**
 * Pure ray-casting point-in-polygon fallback when interactive Google Maps JS SDK is unavailable.
 */
export function isPointInPolygonRing(lat: number, lng: number, ring: GeoLatLng[]): boolean {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lat;
    const yi = ring[i].lng;
    const xj = ring[j].lat;
    const yj = ring[j].lng;
    const intersect =
      yi > lng !== yj > lng &&
      lat < ((xj - xi) * (lng - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface GpsCoverageMatch {
  inCoverage: boolean;
  govCode?: string;
  placeName?: string;
  matchType: 'polygon' | 'radius' | 'none';
}

/**
 * Checks whether (lat, lng) lies inside any active delivery area.
 * - If a governorate has drawn polygons, the point MUST lie inside one of them.
 * - Only if a governorate has NO drawn polygons at all does it fall back to deliveryRadiusKm.
 * - Returns `{ inCoverage: false, matchType: 'none' }` when outside all configured areas.
 */
export function matchGpsToAllowedAreas(
  lat: number,
  lng: number,
  countries: CountrySetting[]
): GpsCoverageMatch {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Array.isArray(countries) || countries.length === 0) {
    return { inCoverage: false, matchType: 'none' };
  }

  // First pass: check all drawn polygons across active governorates
  for (const gov of countries) {
    const places = parseGovernoratePlaces(gov.deliveryZones);
    for (const place of places) {
      const poly = resolveZonePolygon(gov, place);
      if (poly.length >= 3 && isPointInPolygonRing(lat, lng, poly)) {
        return {
          inCoverage: true,
          govCode: gov.code,
          placeName: place,
          matchType: 'polygon',
        };
      }
    }
    if (gov.zonePolygons) {
      for (const [key] of Object.entries(gov.zonePolygons)) {
        const poly = resolveZonePolygon(gov, key);
        if (poly.length >= 3 && isPointInPolygonRing(lat, lng, poly)) {
          return {
            inCoverage: true,
            govCode: gov.code,
            placeName: key,
            matchType: 'polygon',
          };
        }
      }
    }
  }

  // Second pass: only for governorates that have NO drawn polygons at all, check radius
  let bestRadiusGov: { code: string; dist: number } | null = null;
  for (const gov of countries) {
    const places = parseGovernoratePlaces(gov.deliveryZones);
    const hasAnyPolyFromPlaces = places.some((place) => resolveZonePolygon(gov, place).length >= 3);
    const hasAnyPolyFromMap = gov.zonePolygons
      ? Object.keys(gov.zonePolygons).some((key) => resolveZonePolygon(gov, key).length >= 3)
      : false;
    if (hasAnyPolyFromPlaces || hasAnyPolyFromMap) {
      continue;
    }

    if (!Number.isFinite(gov.centerLat) || !Number.isFinite(gov.centerLng)) continue;
    const radius =
      typeof gov.deliveryRadiusKm === 'number' && Number.isFinite(gov.deliveryRadiusKm)
        ? Math.max(0, gov.deliveryRadiusKm)
        : 500;
    const dist = haversineDistanceKm(lat, lng, gov.centerLat, gov.centerLng);
    if (dist <= radius && (!bestRadiusGov || dist < bestRadiusGov.dist)) {
      bestRadiusGov = { code: gov.code, dist };
    }
  }

  if (bestRadiusGov) {
    return {
      inCoverage: true,
      govCode: bestRadiusGov.code,
      placeName: undefined,
      matchType: 'radius',
    };
  }

  return { inCoverage: false, matchType: 'none' };
}


