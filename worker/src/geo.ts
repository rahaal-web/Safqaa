import { CountryDoc, GeoLatLng, ShippingAddressInput, WorkerHttpError } from './types.ts';

const CITY_ENTRY_PREFIX = '__city__::';

function splitPlaceTokens(raw: string): string[] {
  return raw
    .split(/[,،\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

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
        const villages = body
          .slice(sepIdx + 2)
          .split('|')
          .flatMap((v) => splitPlaceTokens(v));
        if (villages.length === 0) {
          if (city) places.push(city);
        } else if (city === 'البلاد') {
          places.push(...villages);
        } else {
          for (const v of villages) {
            places.push(`${city} - ${v}`.slice(0, 80));
          }
        }
      }
      continue;
    }

    places.push(...splitPlaceTokens(entry));
  }

  return Array.from(new Set(places.map((p) => p.slice(0, 80)).filter(Boolean)));
}

export function parseCityVillageZone(zone?: string | null): { city: string; village: string } {
  const clean = (zone || '').trim();
  if (!clean) return { city: '', village: '' };
  if (clean.includes(' - ')) {
    const idx = clean.indexOf(' - ');
    return { city: clean.slice(0, idx).trim(), village: clean.slice(idx + 3).trim() };
  }
  if (clean.includes(' · ')) {
    const idx = clean.indexOf(' · ');
    return { city: clean.slice(0, idx).trim(), village: clean.slice(idx + 3).trim() };
  }
  return { city: clean, village: clean };
}

export function resolveZonePolygon(
  gov: Pick<CountryDoc, 'zonePolygons'>,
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
    if (candidates.includes(key.trim().toLowerCase())) {
      const clean = sanitize(pts);
      if (clean.length >= 3) return clean;
    }
  }
  return [];
}

export function isPointInPolygonRing(lat: number, lng: number, ring: GeoLatLng[]): boolean {
  if (!Array.isArray(ring) || ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lat;
    const yi = ring[i].lng;
    const xj = ring[j].lat;
    const yj = ring[j].lng;
    const intersect =
      yi > lng !== yj > lng && lat < ((xj - xi) * (lng - yi)) / (yj - yi || 1e-12) + xi;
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
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getAllValidPolygonsForCountry(gov: CountryDoc): GeoLatLng[][] {
  if (!gov.zonePolygons || typeof gov.zonePolygons !== 'object') return [];
  const polys: GeoLatLng[][] = [];
  for (const key of Object.keys(gov.zonePolygons)) {
    const p = resolveZonePolygon(gov, key);
    if (p.length >= 3) polys.push(p);
  }
  return polys;
}

function normalizeName(val?: string | null): string {
  return (val || '').trim().toLowerCase();
}

export function isZoneValidInGovernorate(gov: CountryDoc, zone?: string | null): boolean {
  const places = parseGovernoratePlaces(gov.deliveryZones);
  if (places.length === 0) return true;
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
 * Determines the shipping country strictly from the delivery address and verifies
 * that the coordinates (lat, lng) match the resolved country & delivery zone coverage.
 */
export function resolveAndValidateShippingCountry(
  shippingAddress: ShippingAddressInput,
  countries: CountryDoc[],
  hintedCountryDocId?: string
): CountryDoc {
  const lat = Number(shippingAddress.lat);
  const lng = Number(shippingAddress.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new WorkerHttpError(
      400,
      'invalid_coordinates',
      'Valid delivery GPS coordinates (lat/lng) are required.',
      'يجب تحديد موقع التوصيل الصحيح على الخريطة.'
    );
  }
  if (lat === 0 && lng === 0) {
    throw new WorkerHttpError(
      400,
      'invalid_coordinates',
      'Delivery coordinates cannot be (0, 0).',
      'إحداثيات موقع التوصيل غير صالحة.'
    );
  }

  const addrCode = (shippingAddress.countryCode || '').trim().toUpperCase();
  const addrCountryName = normalizeName(shippingAddress.country);

  // Determine country primarily from the shipping address itself (never blindly trust hintedCountryDocId).
  let resolved: CountryDoc | undefined;
  if (addrCode) {
    resolved = countries.find((c) => c.code.trim().toUpperCase() === addrCode);
  }
  if (!resolved && addrCountryName) {
    resolved = countries.find(
      (c) => normalizeName(c.nameAr) === addrCountryName || normalizeName(c.nameEn) === addrCountryName
    );
  }
  if (!resolved) {
    // Fallback: match strictly by GPS polygon across active countries
    resolved = countries.find((c) =>
      getAllValidPolygonsForCountry(c).some((ring) => isPointInPolygonRing(lat, lng, ring))
    );
  }

  if (!resolved) {
    throw new WorkerHttpError(
      400,
      'country_not_supported',
      'Delivery country/governorate in shipping address is not supported.',
      'المحافظة أو الدولة المحددة في عنوان التوصيل غير مدعومة حالياً.'
    );
  }

  // If client passed a hinted countryDocId, make sure it matches the resolved address country.
  if (hintedCountryDocId && hintedCountryDocId !== resolved.id) {
    throw new WorkerHttpError(
      400,
      'country_mismatch',
      'Shipping country does not match the delivery address.',
      'محافظة الشحن المختارة لا تطابق عنوان التوصيل.'
    );
  }

  if (!resolved.active || !resolved.allowOrders) {
    throw new WorkerHttpError(
      400,
      'country_orders_disabled',
      `Orders are currently paused for ${resolved.nameEn}.`,
      `استقبال الطلبات متوقف حالياً في ${resolved.nameAr}.`
    );
  }

  // Cross-check if the address specifies a zone/city configured in the governorate
  const city = (shippingAddress.city || '').trim();
  if (!isZoneValidInGovernorate(resolved, city)) {
    throw new WorkerHttpError(
      400,
      'zone_not_supported',
      'Selected city/zone is outside the supported areas for this governorate.',
      'المدينة أو القرية غير مدرجة ضمن مناطق التوصيل في هذه المحافظة.'
    );
  }

  // Ensure coordinates aren't strictly inside a DIFFERENT country's drawn polygon
  const matchingOtherCountry = countries.find(
    (c) =>
      c.id !== resolved!.id &&
      getAllValidPolygonsForCountry(c).some((ring) => isPointInPolygonRing(lat, lng, ring))
  );

  const cityPolygon = resolveZonePolygon(resolved, city);
  const allCountryPolygons = getAllValidPolygonsForCountry(resolved);

  if (cityPolygon.length >= 3) {
    if (!isPointInPolygonRing(lat, lng, cityPolygon)) {
      throw new WorkerHttpError(
        400,
        'coords_outside_zone_polygon',
        'Delivery pin is outside the selected delivery zone boundary.',
        'الموقع المحدد على الخريطة خارج نطاق التوصيل لهذه المنطقة.'
      );
    }
    return resolved;
  }

  if (allCountryPolygons.length > 0) {
    const insideCountryPoly = allCountryPolygons.some((ring) => isPointInPolygonRing(lat, lng, ring));
    if (!insideCountryPoly) {
      throw new WorkerHttpError(
        400,
        'coords_outside_country_polygons',
        'Delivery pin is outside the supported delivery polygons for this governorate.',
        'الموقع المحدد على الخريطة خارج نطاق التوصيل المسموح لهذه المحافظة.'
      );
    }
    return resolved;
  }

  if (matchingOtherCountry) {
    throw new WorkerHttpError(
      400,
      'coords_country_mismatch',
      `Delivery coordinates belong to ${matchingOtherCountry.nameEn}, not ${resolved.nameEn}.`,
      `الموقع على الخريطة يقع في ${matchingOtherCountry.nameAr} وليس ${resolved.nameAr}.`
    );
  }

  // Radius check when no polygons are drawn for this governorate
  if (
    Number.isFinite(resolved.deliveryRadiusKm) &&
    resolved.deliveryRadiusKm > 0 &&
    Number.isFinite(resolved.centerLat) &&
    Number.isFinite(resolved.centerLng)
  ) {
    const distKm = haversineDistanceKm(lat, lng, resolved.centerLat, resolved.centerLng);
    if (distKm > resolved.deliveryRadiusKm) {
      throw new WorkerHttpError(
        400,
        'coords_outside_radius',
        `Delivery pin is ${distKm.toFixed(1)} km away, outside the ${resolved.deliveryRadiusKm} km delivery radius.`,
        `الموقع يبعد ${distKm.toFixed(1)} كم وهو خارج نطاق التوصيل (${resolved.deliveryRadiusKm} كم).`
      );
    }
  }

  return resolved;
}
