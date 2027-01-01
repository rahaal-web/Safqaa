import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Check,
  Eraser,
  MousePointerClick,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { GeoLatLng } from '../types/store';
import { DEFAULT_MAP_LOCATION } from './LocationMapPicker';

interface PlacePolygonDrawerModalProps {
  open: boolean;
  placeName: string;
  governorateName: string;
  initialPoints: GeoLatLng[];
  centerLat?: number;
  centerLng?: number;
  isAr: boolean;
  onClose: () => void;
  onSave: (points: GeoLatLng[]) => void;
}

type GooglePolygon = InstanceType<
  NonNullable<ReturnType<typeof useMapsLibrary<'maps'>>>['Polygon']
>;

const MAPS_LIBRARIES: string[] = ['places', 'geometry', 'marker'];

class MapModalErrorBoundary extends React.Component<
  { isAr: boolean; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { isAr: boolean; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'Map failed to initialize.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('PlacePolygonDrawerModal map error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">
              {this.props.isAr
                ? 'تعذر تحميل خريطة رسم الحدود.'
                : 'Unable to load the boundary drawing map.'}
            </p>
            <p className="opacity-80">{this.state.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PolygonCanvas: React.FC<{
  points: GeoLatLng[];
  setPoints: React.Dispatch<React.SetStateAction<GeoLatLng[]>>;
  deleteMode: boolean;
  initialPoints: GeoLatLng[];
  fallbackCenter: { lat: number; lng: number };
  isAr: boolean;
}> = ({ points, setPoints, deleteMode, initialPoints, fallbackCenter, isAr }) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const apiStatus = useApiLoadingStatus();

  const polygonRef = useRef<GooglePolygon | null>(null);
  const isSyncingFromReactRef = useRef(false);
  const lastChangeSourceRef = useRef<'react' | 'polygon'>('react');
  const deleteModeRef = useRef(deleteMode);
  deleteModeRef.current = deleteMode;

  const pointsRef = useRef(points);
  pointsRef.current = points;

  const setPointsRef = useRef(setPoints);
  setPointsRef.current = setPoints;

  const hasFittedInitialRef = useRef(false);

  const readPolygonPath = useCallback((poly: GooglePolygon): GeoLatLng[] => {
    const path = poly.getPath();
    if (!path) return [];
    const out: GeoLatLng[] = [];
    for (let i = 0; i < path.getLength(); i++) {
      const pt = path.getAt(i);
      if (!pt) continue;
      out.push({
        lat: Number(pt.lat().toFixed(6)),
        lng: Number(pt.lng().toFixed(6)),
      });
    }
    return out;
  }, []);

  // Fit initial viewport once when map becomes ready
  useEffect(() => {
    if (!map || !coreLib || hasFittedInitialRef.current) return;
    hasFittedInitialRef.current = true;
    const validInitial = initialPoints.filter(
      (pt) => Number.isFinite(pt?.lat) && Number.isFinite(pt?.lng)
    );
    if (validInitial.length >= 3) {
      const bounds = new coreLib.LatLngBounds();
      validInitial.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds, 48);
    } else if (validInitial.length > 0) {
      map.setCenter(validInitial[0]);
      map.setZoom(15);
    } else {
      map.setCenter(fallbackCenter);
      map.setZoom(14);
    }
  }, [coreLib, fallbackCenter, initialPoints, map]);

  // Create editable google.maps.Polygon and attach MVCArray path + vertex listeners
  useEffect(() => {
    if (!map || !mapsLib?.Polygon) return;

    const initialRing = pointsRef.current.filter(
      (pt) => Number.isFinite(pt?.lat) && Number.isFinite(pt?.lng)
    );

    // Always provide a 2D array (1 ring, even if empty) so polygon.getPath() is never undefined
    const polygon = new mapsLib.Polygon({
      map,
      paths: [initialRing],
      editable: true,
      clickable: true,
      strokeColor: '#121211',
      strokeOpacity: 0.9,
      strokeWeight: 2.5,
      fillColor: '#FEB401',
      fillOpacity: 0.25,
    });
    polygonRef.current = polygon;

    let path = polygon.getPath();
    if (!path) {
      polygon.setPaths([[]]);
      path = polygon.getPath();
    }
    if (!path) {
      polygon.setMap(null);
      polygonRef.current = null;
      return;
    }

    const handlePathMutation = () => {
      if (isSyncingFromReactRef.current) return;
      lastChangeSourceRef.current = 'polygon';
      setPointsRef.current(readPolygonPath(polygon));
    };

    const setAtListener = path.addListener('set_at', handlePathMutation);
    const insertAtListener = path.addListener('insert_at', handlePathMutation);
    const removeAtListener = path.addListener('remove_at', handlePathMutation);

    const removeVertexAt = (vertexIdx: number) => {
      const currentPath = polygon.getPath();
      if (!currentPath || vertexIdx < 0 || vertexIdx >= currentPath.getLength()) return;
      currentPath.removeAt(vertexIdx);
    };

    interface PolyMouseEventLike {
      vertex?: number;
      edge?: number;
      latLng?: { lat: () => number; lng: () => number } | null;
    }

    const rightClickListener = polygon.addListener('rightclick', (e: PolyMouseEventLike) => {
      if (typeof e.vertex === 'number') {
        removeVertexAt(e.vertex);
      }
    });

    const clickListener = polygon.addListener('click', (e: PolyMouseEventLike) => {
      if (deleteModeRef.current && typeof e.vertex === 'number') {
        removeVertexAt(e.vertex);
        return;
      }
      if (
        !deleteModeRef.current &&
        typeof e.vertex !== 'number' &&
        typeof e.edge !== 'number' &&
        e.latLng
      ) {
        const nextPt: GeoLatLng = {
          lat: Number(e.latLng.lat().toFixed(6)),
          lng: Number(e.latLng.lng().toFixed(6)),
        };
        lastChangeSourceRef.current = 'react';
        setPointsRef.current((prev) => [...prev, nextPt]);
      }
    });

    return () => {
      setAtListener.remove();
      insertAtListener.remove();
      removeAtListener.remove();
      rightClickListener.remove();
      clickListener.remove();
      polygon.setMap(null);
      polygonRef.current = null;
    };
  }, [map, mapsLib, readPolygonPath]);

  // Sync React-initiated updates (map clicks, undo, clear) to google.maps.Polygon path
  useEffect(() => {
    const polygon = polygonRef.current;
    if (!polygon || !coreLib?.LatLng) return;

    if (lastChangeSourceRef.current === 'polygon') {
      lastChangeSourceRef.current = 'react';
      return;
    }

    let path = polygon.getPath();
    if (!path) {
      polygon.setPaths([[]]);
      path = polygon.getPath();
    }
    if (!path) return;

    isSyncingFromReactRef.current = true;
    try {
      path.clear();
      points.forEach((pt) => {
        if (Number.isFinite(pt?.lat) && Number.isFinite(pt?.lng)) {
          path.push(new coreLib.LatLng(pt.lat, pt.lng));
        }
      });
    } finally {
      isSyncingFromReactRef.current = false;
    }
  }, [coreLib, points]);

  if (apiStatus === APILoadingStatus.FAILED || apiStatus === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {isAr
            ? 'تعذر الاتصال بخرائط Google. تأكد من صلاحية مفتاح API وإعدادات النطاق المسموح.'
            : 'Unable to load Google Maps. Please verify your API key and allowed referrer domains.'}
        </span>
      </div>
    );
  }

  const singlePoint =
    points.length === 1 && Number.isFinite(points[0]?.lat) && Number.isFinite(points[0]?.lng)
      ? points[0]
      : null;

  return (
    <div className="w-full h-[40dvh] min-h-[220px] max-h-[340px] sm:h-[420px] sm:max-h-[420px] rounded-2xl overflow-hidden border border-[var(--border-color)] bg-[var(--bg-elevated)]">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={fallbackCenter}
        defaultZoom={14}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={true}
        onClick={(e) => {
          if (deleteModeRef.current) return;
          const latLng = e.detail?.latLng;
          if (!latLng || !Number.isFinite(latLng.lat) || !Number.isFinite(latLng.lng)) return;
          lastChangeSourceRef.current = 'react';
          setPointsRef.current((prev) => [
            ...prev,
            {
              lat: Number(latLng.lat.toFixed(6)),
              lng: Number(latLng.lng.toFixed(6)),
            },
          ]);
        }}
      >
        {singlePoint && (
          <AdvancedMarker position={singlePoint}>
            <Pin background="#FEB401" glyphColor="#121211" borderColor="#121211" />
          </AdvancedMarker>
        )}
      </GoogleMap>
    </div>
  );
};

export const PlacePolygonDrawerModal: React.FC<PlacePolygonDrawerModalProps> = ({
  open,
  placeName,
  governorateName,
  initialPoints,
  centerLat,
  centerLng,
  isAr,
  onClose,
  onSave,
}) => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();
  const [points, setPoints] = useState<GeoLatLng[]>(initialPoints);
  const [deleteMode, setDeleteMode] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setPoints(initialPoints);
      setDeleteMode(false);
      setValidationError(null);
    }
    wasOpenRef.current = open;
  }, [initialPoints, open]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const handleSetPoints = useCallback(
    (updater: React.SetStateAction<GeoLatLng[]>) => {
      setValidationError(null);
      setPoints(updater);
    },
    []
  );

  const fallbackCenter = useMemo(() => {
    const validLat =
      typeof centerLat === 'number' && Number.isFinite(centerLat) && centerLat !== 0
        ? centerLat
        : DEFAULT_MAP_LOCATION.lat;
    const validLng =
      typeof centerLng === 'number' && Number.isFinite(centerLng) && centerLng !== 0
        ? centerLng
        : DEFAULT_MAP_LOCATION.lng;
    return { lat: validLat, lng: validLng };
  }, [centerLat, centerLng]);

  if (!open) return null;

  const handleSave = () => {
    if (points.length === 1 || points.length === 2) {
      setValidationError(
        isAr
          ? 'يجب وضع ٣ نقاط على الأقل لتكوين شكل حدود مقفول، أو مسح الشكل لاستخدام النطاق الدائري.'
          : 'Draw at least 3 points to close the boundary polygon, or clear all points.'
      );
      return;
    }
    setValidationError(null);
    onSave(points);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-xs flex items-center justify-center px-2.5 sm:px-5 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-[calc(0.625rem+env(safe-area-inset-bottom))] sm:pt-[calc(1.25rem+env(safe-area-inset-top))] sm:pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'رسم حدود البلد' : 'Draw Place Boundary'}
    >
      <div className="w-full max-w-4xl max-h-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-color)] flex items-center justify-between gap-3 bg-[var(--bg-elevated)] shrink-0">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base sm:text-lg text-[var(--text-primary)] truncate">
              {isAr
                ? `رسم حدود التوصيل: ${placeName || 'البلد'}`
                : `Draw Delivery Boundary: ${placeName || 'Place'}`}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {governorateName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-full bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 sm:p-5 space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDeleteMode((v) => !v)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  deleteMode
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border-[var(--border-color)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <MousePointerClick className="w-3.5 h-3.5" />
                <span>
                  {deleteMode
                    ? isAr
                      ? 'وضع حذف النقاط مفعّل (اضغط على أي نقطة لحذفها)'
                      : 'Delete Vertex Mode ON (Click vertex)'
                    : isAr
                    ? 'حذف نقطة بالضغط'
                    : 'Delete Vertex'}
                </span>
              </button>

              <button
                type="button"
                disabled={points.length === 0}
                onClick={() => {
                  setValidationError(null);
                  setPoints((prev) => prev.slice(0, -1));
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-color)] hover:bg-[var(--bg-hover)] disabled:opacity-45 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'حذف آخر نقطة' : 'Undo Last Point'}</span>
              </button>

              <button
                type="button"
                disabled={points.length === 0}
                onClick={() => {
                  setValidationError(null);
                  setPoints([]);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/25 hover:bg-red-500/20 disabled:opacity-45 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{isAr ? 'مسح الشكل كله' : 'Clear Shape'}</span>
              </button>
            </div>

            <span className="px-3 py-1.5 rounded-xl bg-[var(--brand-primary-soft)] text-[var(--text-primary)] text-xs font-bold tabular-nums">
              {isAr ? `عدد النقاط: ${points.length}` : `Points: ${points.length}`}
            </span>
          </div>

          <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] px-3.5 py-2.5 rounded-xl border border-[var(--border-color)]">
            {isAr
              ? 'اضغط على الخريطة نقطة تلو الأخرى لرسم الحدود المقفولة. يمكنك سحب أي نقطة لتعديل مكانها، أو الضغط بالزر الأيمن على أي نقطة (أو تفعيل «حذف نقطة بالضغط») لحذفها.'
              : 'Click point-by-point on the map to draw a closed boundary. Drag any vertex to reshape, or right-click a vertex (or toggle Delete Vertex) to remove a point.'}
          </p>

          {validationError && (
            <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-3.5 py-2 rounded-xl">
              {validationError}
            </p>
          )}

          {apiKey ? (
            <MapModalErrorBoundary isAr={isAr}>
              <APIProvider
                apiKey={apiKey}
                libraries={MAPS_LIBRARIES}
                language={isAr ? 'ar' : 'en'}
                region="EG"
              >
                <PolygonCanvas
                  points={points}
                  setPoints={handleSetPoints}
                  deleteMode={deleteMode}
                  initialPoints={initialPoints}
                  fallbackCenter={fallbackCenter}
                  isAr={isAr}
                />
              </APIProvider>
            </MapModalErrorBoundary>
          ) : (
            <div className="p-6 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 text-xs text-amber-800 dark:text-amber-300">
              {isAr
                ? 'مفتاح خرائط Google غير متوفر في هذه البيئة لرسم الحدود.'
                : 'Google Maps API key is not configured in this environment.'}
            </div>
          )}
        </div>

        {/* Pinned Footer Actions */}
        <div className="shrink-0 border-t border-[var(--border-color)] bg-[var(--bg-card)] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {points.length >= 3
                ? isAr
                  ? 'الشكل مكتمل وجاهز للحفظ.'
                  : 'Polygon ready to save.'
                : points.length === 0
                ? isAr
                  ? 'لا توجد حدود مرسومة — لن يُقبل التسجيل في هذا المكان حتى ترسم حدوده.'
                  : 'No boundary drawn — registration will not be accepted here until a polygon is drawn.'
                : isAr
                ? 'أضف المزيد من النقاط لإكمال 3 نقاط على الأقل.'
                : 'Add at least 3 points to complete the polygon.'}
            </span>
          </span>

          <div className="flex items-center gap-2.5 ms-auto w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-5 py-2.5 rounded-full bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-xs font-bold border border-[var(--border-color)] cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 sm:flex-none px-6 py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isAr ? 'حفظ حدود البلد' : 'Save Boundary'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
