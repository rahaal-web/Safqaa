import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CountrySetting, GeoLatLng } from '../types/store';
import {
  getAllVillageZonesForGovernorate,
  getPolygonCentroid,
  isPointInPolygonRing,
  resolveZonePolygon,
} from '../utils/locations';

// Default starting coordinates and zoom level for LocationMapPicker
export const DEFAULT_MAP_LOCATION = {
  lat: 30.549018185300532,
  lng: 31.265684040216364,
  zoom: 15,
};

export interface PickedLocationData {
  street: string;
  building: string;
  apartment: string;
  landmark: string;
  city: string;
  postalCode: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  withinZone: boolean;
}

interface LocationMapPickerProps {
  country: CountrySetting;
  initialLat?: number;
  initialLng?: number;
  initialStreet?: string;
  initialCity?: string;
  initialBuilding?: string;
  initialApartment?: string;
  initialLandmark?: string;
  initialPostalCode?: string;
  onChange: (data: PickedLocationData) => void;
  onGpsCaptured?: (coords: { lat: number; lng: number }) => void;
  onUserInteract?: () => void;
  quotaExceeded?: boolean;
  hideAddressFields?: boolean;
  hideZoneChips?: boolean;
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

interface PlaceAddressComponent {
  types?: string[];
  longText?: string | null;
  shortText?: string | null;
}

interface PlaceInstanceLike {
  displayName?: string | null;
  formattedAddress?: string | null;
  addressComponents?: PlaceAddressComponent[];
  location?: { lat: () => number; lng: () => number } | null;
  fetchFields: (options: { fields: string[] }) => Promise<unknown>;
}

interface AutocompleteSuggestionLike {
  placePrediction?: {
    placeId?: string;
    text?: { text?: string };
    toPlace: () => PlaceInstanceLike;
  };
}

function parseAddressComponents(
  components: PlaceAddressComponent[] | undefined,
  formattedAddress?: string
): { street: string; city: string; postalCode: string; countryCode: string } {
  let streetNumber = '';
  let route = '';
  let sublocality = '';
  let locality = '';
  let adminArea = '';
  let postalCode = '';
  let countryCode = '';

  for (const comp of components || []) {
    const types = comp.types || [];
    if (types.includes('street_number')) streetNumber = comp.longText || '';
    if (types.includes('route')) route = comp.longText || '';
    if (types.includes('sublocality') || types.includes('sublocality_level_1')) {
      sublocality = comp.longText || '';
    }
    if (types.includes('locality')) locality = comp.longText || '';
    if (types.includes('administrative_area_level_1')) adminArea = comp.longText || '';
    if (types.includes('postal_code')) postalCode = comp.longText || '';
    if (types.includes('country')) countryCode = comp.shortText || '';
  }

  const streetParts = [streetNumber, route, sublocality].filter(Boolean);
  const street =
    streetParts.join(' ').trim() ||
    (formattedAddress ? formattedAddress.split(',')[0]?.trim() || '' : '');
  const city = locality || adminArea || sublocality || '';
  return { street, city, postalCode, countryCode };
}

function checkAndDispatchQuotaError(err: unknown): boolean {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  if (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceeded') ||
    text.includes('OverQuota') ||
    text.includes('429')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

type GooglePolygon = InstanceType<
  NonNullable<ReturnType<typeof useMapsLibrary<'maps'>>>['Polygon']
>;

const MapContent: React.FC<{
  country: CountrySetting;
  activePlace: string;
  activePolygonPoints: GeoLatLng[];
  lat: number;
  lng: number;
  onPolygonCheckChange: (inside: boolean | null) => void;
  onPinUpdate: (
    nextLat: number,
    nextLng: number,
    parsed?: { street?: string; city?: string; postalCode?: string }
  ) => void;
}> = ({
  country,
  activePlace,
  activePolygonPoints,
  lat,
  lng,
  onPolygonCheckChange,
  onPinUpdate,
}) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const placesLib = useMapsLibrary('places');
  const mapsLib = useMapsLibrary('maps');
  const geometryLib = useMapsLibrary('geometry');
  const { lang, t, isRtl } = useStore();

  const [queryText, setQueryText] = useState('');
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestionLike[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const sessionTokenRef = useRef<unknown>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const onPinUpdateRef = useRef(onPinUpdate);
  onPinUpdateRef.current = onPinUpdate;
  const onPolygonCheckChangeRef = useRef(onPolygonCheckChange);
  onPolygonCheckChangeRef.current = onPolygonCheckChange;

  const polygonRef = useRef<GooglePolygon | null>(null);
  const lastFittedPolyKeyRef = useRef<string>('');
  const suppressPanCoordsRef = useRef<string | null>(null);

  // Render translucent boundary polygon for the selected place
  useEffect(() => {
    if (!map || !mapsLib) return;
    if (activePolygonPoints.length < 3) {
      if (polygonRef.current) {
        polygonRef.current.setMap(null);
        polygonRef.current = null;
      }
      return;
    }

    const polygon = new mapsLib.Polygon({
      map,
      paths: activePolygonPoints,
      strokeColor: '#121211',
      strokeOpacity: 0.78,
      strokeWeight: 2.25,
      fillColor: '#FEB401',
      fillOpacity: 0.16,
      clickable: false,
      editable: false,
    });
    polygonRef.current = polygon;

    return () => {
      polygon.setMap(null);
      if (polygonRef.current === polygon) {
        polygonRef.current = null;
      }
    };
  }, [activePolygonPoints, map, mapsLib]);

  // Fit viewport onto the selected place's boundary polygon when opened or place changes
  useEffect(() => {
    if (!map || !coreLib || activePolygonPoints.length < 3) return;
    const fitKey = `${country.code}:${activePlace}:${activePolygonPoints.length}:${activePolygonPoints[0]?.lat}:${activePolygonPoints[0]?.lng}`;
    if (lastFittedPolyKeyRef.current === fitKey) return;
    lastFittedPolyKeyRef.current = fitKey;
    suppressPanCoordsRef.current = `${lat},${lng}`;

    const bounds = new coreLib.LatLngBounds();
    activePolygonPoints.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, 36);
  }, [activePlace, activePolygonPoints, coreLib, country.code, lat, lng, map]);

  // Evaluate pin containment with google.maps.geometry.poly.containsLocation
  useEffect(() => {
    if (activePolygonPoints.length < 3) {
      onPolygonCheckChangeRef.current(null);
      return;
    }
    if (!geometryLib?.poly?.containsLocation || !mapsLib?.Polygon || !coreLib?.LatLng) {
      return;
    }
    const checkPolygon =
      polygonRef.current ?? new mapsLib.Polygon({ paths: activePolygonPoints });
    const inside = geometryLib.poly.containsLocation(
      new coreLib.LatLng(lat, lng),
      checkPolygon
    );
    onPolygonCheckChangeRef.current(inside);
  }, [activePolygonPoints, coreLib, geometryLib, lat, lng, mapsLib]);

  // Pan camera smoothly when external coordinates (GPS / click / drag) update
  useEffect(() => {
    if (!map) return;
    const coordKey = `${lat},${lng}`;
    if (suppressPanCoordsRef.current === coordKey) {
      suppressPanCoordsRef.current = null;
      return;
    }
    map.panTo({ lat, lng });
  }, [lat, lng, map]);

  // Debounced Places (New) Autocomplete with session token & error latch
  useEffect(() => {
    const trimmed = queryText.trim();
    if (!placesLib || trimmed.length < 2) {
      setSuggestions([]);
      setSearchError(null);
      return;
    }

    const requestKey = `${country.code}:${lang}:${trimmed}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        setSearching(true);
        setSearchError(null);
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['eg'],
          language: lang,
        });
        if (cancelled) return;
        setSuggestions(res.suggestions || []);
        setShowDropdown(true);
      } catch (err) {
        if (cancelled) return;
        checkAndDispatchQuotaError(err);
        setSuggestions([]);
        setSearchError(
          err instanceof Error ? err.message : 'Unable to fetch address suggestions.'
        );
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [country.code, lang, placesLib, queryText]);

  const handleSelectSuggestion = async (
    suggestion: AutocompleteSuggestionLike
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'addressComponents', 'location'],
      });
      sessionTokenRef.current = null;
      setShowDropdown(false);
      const label =
        suggestion.placePrediction.text?.text ||
        place.formattedAddress ||
        place.displayName ||
        '';
      setQueryText(label);

      const loc = place.location;
      if (loc) {
        const parsed = parseAddressComponents(
          place.addressComponents,
          place.formattedAddress || undefined
        );
        onPinUpdateRef.current(loc.lat(), loc.lng(), {
          street: parsed.street || place.displayName || label,
          city: parsed.city || getAllVillageZonesForGovernorate(country)[0] || '',
          postalCode: parsed.postalCode,
        });
      }
    } catch (err) {
      checkAndDispatchQuotaError(err);
      setSearchError(err instanceof Error ? err.message : 'Failed to load place details.');
    }
  };

  const resolveNearbyDetails = useCallback(
    async (nextLat: number, nextLng: number) => {
      if (!placesLib) {
        onPinUpdateRef.current(nextLat, nextLng);
        return;
      }
      try {
        const { Place } = placesLib;
        const { places } = await Place.searchNearby({
          fields: ['displayName', 'formattedAddress', 'addressComponents'],
          locationRestriction: {
            center: { lat: nextLat, lng: nextLng },
            radius: 180,
          },
          maxResultCount: 1,
          language: lang,
        });
        const top = places?.[0];
        if (top) {
          const parsed = parseAddressComponents(
            top.addressComponents,
            top.formattedAddress || undefined
          );
          onPinUpdateRef.current(nextLat, nextLng, {
            street: parsed.street || top.displayName || '',
            city: parsed.city,
            postalCode: parsed.postalCode,
          });
          return;
        }
      } catch (err) {
        checkAndDispatchQuotaError(err);
        // Silent coordinate fallback if no nearby place result
      }
      onPinUpdateRef.current(nextLat, nextLng);
    },
    [lang, placesLib]
  );

  return (
    <div className="space-y-2.5">
      {/* Places Autocomplete Search Input */}
      <div className="relative">
        <Search
          className={`w-4 h-4 text-[var(--text-muted)] absolute top-1/2 -translate-y-1/2 pointer-events-none ${
            isRtl ? 'right-3.5' : 'left-3.5'
          }`}
        />
        <input
          type="text"
          value={queryText}
          onChange={(e) => {
            setQueryText(e.target.value);
            if (!e.target.value.trim()) setSuggestions([]);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setShowDropdown(true);
          }}
          placeholder={t.map.searchPlaceholder}
          className={`w-full py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-strong)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)] ${
            isRtl ? 'pr-10 pl-8' : 'pl-10 pr-8'
          }`}
        />
        {searching && (
          <Loader2
            className={`w-4 h-4 animate-spin text-[var(--brand-primary)] absolute top-1/2 -translate-y-1/2 ${
              isRtl ? 'left-3' : 'right-3'
            }`}
          />
        )}

        {showDropdown && suggestions.length > 0 && (
          <div className="absolute z-30 inset-x-0 mt-1.5 bg-[var(--bg-card)] rounded-2xl border border-[var(--border-strong)] shadow-xl max-h-56 overflow-y-auto divide-y divide-[var(--border-color)]">
            {suggestions.map((s, idx) => (
              <button
                key={s.placePrediction?.placeId || idx}
                type="button"
                onClick={() => void handleSelectSuggestion(s)}
                className="w-full px-4 py-2.5 text-start text-xs sm:text-sm hover:bg-[var(--bg-hover)] flex items-start gap-2.5 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                <span className="text-[var(--text-primary)]">
                  {s.placePrediction?.text?.text || 'Suggested location'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {searchError && (
        <p className="text-[11px] text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-500/15 px-3 py-1.5 rounded-xl">
          {searchError}
        </p>
      )}

      {/* Interactive 2D Google Map with Draggable AdvancedMarker */}
      <div className="w-full h-[280px] sm:h-[330px] rounded-2xl overflow-hidden border border-[var(--border-color)] relative bg-[var(--bg-elevated)]">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat, lng }}
          defaultZoom={DEFAULT_MAP_LOCATION.zoom}
          gestureHandling="greedy"
          disableDefaultUI={false}
          streetViewControl={false}
          mapTypeControl={false}
          onClick={(e) => {
            const clicked = e.detail?.latLng;
            if (clicked) {
              void resolveNearbyDetails(clicked.lat, clicked.lng);
            }
          }}
        >
          <AdvancedMarker
            position={{ lat, lng }}
            draggable
            onDragEnd={(e) => {
              const pos = e.latLng;
              if (pos) {
                void resolveNearbyDetails(pos.lat(), pos.lng());
              }
            }}
          >
            <Pin background="#FEB401" glyphColor="#121211" borderColor="#121211" />
          </AdvancedMarker>
        </GoogleMap>
      </div>
    </div>
  );
};

export const LocationMapPicker: React.FC<LocationMapPickerProps> = ({
  country,
  initialLat,
  initialLng,
  initialStreet = '',
  initialCity = '',
  initialBuilding = '',
  initialApartment = '',
  initialLandmark = '',
  initialPostalCode = '',
  onChange,
  onGpsCaptured,
  onUserInteract,
  quotaExceeded = false,
  hideAddressFields = false,
  hideZoneChips = false,
}) => {
  const { lang, t, isRtl } = useStore();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const villageZones = useMemo(
    () => getAllVillageZonesForGovernorate(country),
    [country]
  );

  const initialPlace = initialCity || villageZones[0] || '';
  const initialPlacePoly = useMemo(
    () => resolveZonePolygon(country, initialPlace),
    // Only used for initial coordinate calculation on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const initialCentroid =
    initialLat === undefined && initialLng === undefined && initialPlacePoly.length >= 3
      ? getPolygonCentroid(initialPlacePoly)
      : null;

  const [lat, setLat] = useState<number>(
    initialLat ?? initialCentroid?.lat ?? DEFAULT_MAP_LOCATION.lat
  );
  const [lng, setLng] = useState<number>(
    initialLng ?? initialCentroid?.lng ?? DEFAULT_MAP_LOCATION.lng
  );
  const [street, setStreet] = useState(initialStreet);
  const [building, setBuilding] = useState(initialBuilding);
  const [apartment, setApartment] = useState(initialApartment);
  const [landmark, setLandmark] = useState(initialLandmark);
  const [city, setCity] = useState(initialPlace);
  const [selectedBoundaryPlace, setSelectedBoundaryPlace] = useState(initialPlace);
  const [postalCode, setPostalCode] = useState(initialPostalCode);

  const [polygonInside, setPolygonInside] = useState<boolean | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsConsentOpen, setGpsConsentOpen] = useState(false);

  // Keep selected place synced if parent passes a new initialCity
  const prevInitialCityRef = useRef(initialCity);
  useEffect(() => {
    if (initialCity && initialCity !== prevInitialCityRef.current) {
      prevInitialCityRef.current = initialCity;
      setCity(initialCity);
      setSelectedBoundaryPlace(initialCity);
      const nextPoly = resolveZonePolygon(country, initialCity);
      const centroid = nextPoly.length >= 3 ? getPolygonCentroid(nextPoly) : null;
      if (centroid) {
        setLat(centroid.lat);
        setLng(centroid.lng);
      }
    }
  }, [country, initialCity]);

  // Recenter when selected governorate changes
  const prevCountryCodeRef = useRef(country.code);
  useEffect(() => {
    if (prevCountryCodeRef.current !== country.code) {
      prevCountryCodeRef.current = country.code;
      const defaultPlace = villageZones[0] || '';
      setCity(defaultPlace);
      setSelectedBoundaryPlace(defaultPlace);
      const poly = resolveZonePolygon(country, defaultPlace);
      const centroid = poly.length >= 3 ? getPolygonCentroid(poly) : null;
      setLat(centroid?.lat ?? country.centerLat);
      setLng(centroid?.lng ?? country.centerLng);
    }
  }, [country, villageZones]);

  const activePlaceKey = selectedBoundaryPlace || city;
  const activePolygonPoints = useMemo(
    () => resolveZonePolygon(country, activePlaceKey),
    [activePlaceKey, country]
  );
  const hasPolygonBoundary = activePolygonPoints.length >= 3;

  useEffect(() => {
    if (!hasPolygonBoundary) {
      setPolygonInside(null);
    }
  }, [hasPolygonBoundary]);

  const canRenderInteractiveMap = Boolean(apiKey && !quotaExceeded);

  const withinZone = useMemo(() => {
    if (hasPolygonBoundary) {
      if (canRenderInteractiveMap && polygonInside !== null) {
        return polygonInside;
      }
      return isPointInPolygonRing(lat, lng, activePolygonPoints);
    }
    const dist = haversineDistanceKm(lat, lng, country.centerLat, country.centerLng);
    const radius =
      typeof country.deliveryRadiusKm === 'number' && Number.isFinite(country.deliveryRadiusKm)
        ? Math.max(0, country.deliveryRadiusKm)
        : 500;
    return dist <= radius;
  }, [
    activePolygonPoints,
    canRenderInteractiveMap,
    country.centerLat,
    country.centerLng,
    country.deliveryRadiusKm,
    hasPolygonBoundary,
    lat,
    lng,
    polygonInside,
  ]);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    onChangeRef.current({
      street,
      building,
      apartment,
      landmark,
      city,
      postalCode,
      country: isRtl ? country.nameAr : country.nameEn,
      countryCode: country.code,
      lat,
      lng,
      withinZone,
    });
  }, [
    apartment,
    building,
    city,
    country.code,
    country.nameAr,
    country.nameEn,
    isRtl,
    landmark,
    lat,
    lng,
    postalCode,
    street,
    withinZone,
  ]);

  const onUserInteractRef = useRef(onUserInteract);
  onUserInteractRef.current = onUserInteract;

  const handleSelectPlaceZone = useCallback(
    (zone: string) => {
      onUserInteractRef.current?.();
      setCity(zone);
      setSelectedBoundaryPlace(zone);
      const nextPoly = resolveZonePolygon(country, zone);
      const centroid = nextPoly.length >= 3 ? getPolygonCentroid(nextPoly) : null;
      if (centroid) {
        setLat(centroid.lat);
        setLng(centroid.lng);
      }
    },
    [country]
  );

  const handlePinUpdate = useCallback(
    (
      nextLat: number,
      nextLng: number,
      parsed?: { street?: string; city?: string; postalCode?: string }
    ) => {
      onUserInteractRef.current?.();
      setLat(Number(nextLat.toFixed(6)));
      setLng(Number(nextLng.toFixed(6)));
      if (parsed?.street) setStreet(parsed.street);
      if (parsed?.city && !city.trim()) setCity(parsed.city);
      if (parsed?.postalCode) setPostalCode(parsed.postalCode);
    },
    [city]
  );

  const requestGpsLocation = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError(
        isRtl
          ? 'المتصفح لا يدعم خدمة تحديد الموقع GPS.'
          : 'Browser geolocation is not supported on this device.'
      );
      return;
    }
    setLocatingGps(true);
    setGpsConsentOpen(false);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        onUserInteractRef.current?.();
        setLat(nextLat);
        setLng(nextLng);
        onGpsCaptured?.({ lat: nextLat, lng: nextLng });
        setLocatingGps(false);
      },
      (err) => {
        setLocatingGps(false);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? isRtl
              ? 'تم رفض إذن الموقع. يمكنك تحريك الدبوس على الخريطة أو إدخال العنوان يدوياً.'
              : 'Location permission denied. You can click the map or enter your address manually.'
            : isRtl
            ? 'تعذر التقاط إحداثيات GPS حالياً.'
            : 'Unable to retrieve GPS coordinates right now.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action Strip: GPS Button + Delivery Coverage Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setGpsConsentOpen((v) => !v)}
          disabled={locatingGps}
          className="px-4 py-2 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          {locatingGps ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Crosshair className="w-3.5 h-3.5" />
          )}
          <span>{locatingGps ? t.map.locating : t.map.useGps}</span>
        </button>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${
            withinZone
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25'
              : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/25'
          }`}
        >
          {withinZone ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5" />
          )}
          <span>
            {withinZone
              ? t.map.inZone
              : hasPolygonBoundary && activePlaceKey
              ? isRtl
                ? `خارج نطاق التوصيل لـ ${activePlaceKey}`
                : `Outside delivery area for ${activePlaceKey}`
              : t.map.outZone}
          </span>
        </span>
      </div>

      {/* Explicit Out-of-Boundary Warning Notice */}
      {!withinZone && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 dark:bg-red-500/15 dark:border-red-500/30 text-xs font-semibold text-red-700 dark:text-red-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {hasPolygonBoundary && activePlaceKey
              ? isRtl
                ? `المكان المحدد خارج نطاق التوصيل للبلد (${activePlaceKey})، ولا يمكن المتابعة قبل تحديد موقع داخل الحدود المرسومة.`
                : `This location is outside the delivery boundary for ${activePlaceKey}. Pin a location inside the shaded boundary to continue.`
              : t.map.outZone}
          </span>
        </div>
      )}

      {/* Explicit GPS Permission Consent Banner */}
      {gpsConsentOpen && (
        <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
            <span>{t.map.gpsConsent}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={requestGpsLocation}
              className="px-4 py-1.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-bold cursor-pointer"
            >
              {isRtl ? 'السماح والتحديد' : 'Allow & Pin'}
            </button>
            <button
              type="button"
              onClick={() => setGpsConsentOpen(false)}
              className="px-3 py-1.5 rounded-full bg-[var(--bg-card)] text-[var(--text-secondary)] border border-[var(--border-color)] text-xs font-semibold cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {gpsError && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 dark:text-red-300 dark:bg-red-500/15 dark:border-red-500/25 rounded-xl px-3.5 py-2">
          {gpsError}
        </p>
      )}

      {/* Google Map SDK vs Graceful Manual Fallback */}
      {canRenderInteractiveMap ? (
        <APIProvider
          apiKey={apiKey!}
          libraries={['places', 'geometry']}
          language={lang}
          region="EG"
        >
          <MapContent
            country={country}
            activePlace={activePlaceKey}
            activePolygonPoints={activePolygonPoints}
            lat={lat}
            lng={lng}
            onPolygonCheckChange={setPolygonInside}
            onPinUpdate={handlePinUpdate}
          />
        </APIProvider>
      ) : (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 space-y-1">
          <p className="font-semibold">{t.map.fallbackNotice}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span>{t.map.dragHint}</span>
        <span className="font-mono tabular-nums">
          {t.map.coordinates}: {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
      </div>

      {/* Cities & Villages Quick Select Chips */}
      {!hideZoneChips && villageZones.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {villageZones.map((zone) => (
            <button
              key={zone}
              type="button"
              onClick={() => handleSelectPlaceZone(zone)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activePlaceKey.toLowerCase() === zone.toLowerCase()
                  ? 'bg-[var(--btn-ink-bg)] text-[var(--btn-ink-text)]'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {zone}
            </button>
          ))}
        </div>
      )}

      {/* Detailed Address Fields */}
      {!hideAddressFields && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            placeholder={t.checkout.street}
            className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
          <input
            type="text"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder={t.checkout.building}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
          <input
            type="text"
            value={apartment}
            onChange={(e) => setApartment(e.target.value)}
            placeholder={t.checkout.apartment}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={t.checkout.city}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
          <input
            type="text"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            placeholder={t.checkout.landmark}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
          <input
            type="text"
            value={postalCode}
            onChange={(e) => setPostalCode(e.target.value)}
            placeholder={t.checkout.postalCode}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
          />
          <input
            type="text"
            readOnly
            value={isRtl ? country.nameAr : country.nameEn}
            className="px-4 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] text-[var(--text-secondary)] opacity-80 text-sm font-medium"
          />
        </div>
      )}
    </div>
  );
};

export const StaticOrderMapPreview: React.FC<{
  lat: number;
  lng: number;
  city?: string;
  quotaExceeded?: boolean;
  heightClassName?: string;
}> = ({ lat, lng, city, quotaExceeded = false, heightClassName = 'h-36 sm:h-40' }) => {
  const { lang, isRtl } = useStore();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const canRender = Boolean(
    apiKey && !quotaExceeded && Number.isFinite(lat) && Number.isFinite(lng)
  );

  if (!canRender) {
    return (
      <div
        className={`w-full ${heightClassName} rounded-2xl border border-[var(--border-color)] bg-[var(--bg-elevated)] flex flex-col items-center justify-center gap-1.5 text-center px-3`}
      >
        <div className="w-8 h-8 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shadow-xs">
          <MapPin className="w-4 h-4" />
        </div>
        <p className="text-xs font-semibold text-[var(--text-primary)]">
          {city || (isRtl ? 'الموقع المحدد' : 'Pinned Location')}
        </p>
        <p className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums" dir="ltr">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`w-full ${heightClassName} rounded-2xl overflow-hidden border border-[var(--border-color)] relative bg-[var(--bg-elevated)] pointer-events-none select-none`}
    >
      <APIProvider apiKey={apiKey!} language={lang} region="EG">
        <GoogleMap
          key={`${lat.toFixed(5)}-${lng.toFixed(5)}`}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={{ lat, lng }}
          defaultZoom={15}
          gestureHandling="none"
          disableDefaultUI
          keyboardShortcuts={false}
          clickableIcons={false}
        >
          <AdvancedMarker position={{ lat, lng }}>
            <Pin background="#FEB401" glyphColor="#121211" borderColor="#121211" />
          </AdvancedMarker>
        </GoogleMap>
      </APIProvider>
      <div
        className="absolute bottom-2 inset-x-2 flex items-center justify-between pointer-events-none"
        dir="ltr"
      >
        <span className="px-2 py-0.5 rounded-lg bg-[var(--bg-card)]/90 backdrop-blur-xs border border-[var(--border-color)] text-[10px] font-mono font-semibold text-[var(--text-primary)] tabular-nums shadow-xs">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </span>
      </div>
    </div>
  );
};

