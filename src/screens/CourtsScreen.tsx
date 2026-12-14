import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  Building2,
  Clock,
  ExternalLink,
  Landmark,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  COURTS_DISCLAIMER_AR,
  COURT_TYPE_LABELS,
  COURT_TYPE_OPTIONS,
  MAHAKIM_OFFICIAL_PORTAL_URL,
  MOROCCAN_CITIES,
  MOROCCO_BOUNDS,
  MOROCCO_DEFAULT_CENTER,
  UNAVAILABLE_INFO_AR,
  VERIFIED_MOROCCAN_COURTS_CATALOG,
  buildGoogleMapsCourtUrl,
  calculateDistanceKm,
  classifyCourtType,
  extractMoroccanCity,
  isWithinMoroccoBounds,
  normalizeCourtArabic,
} from '../data/moroccanCourtsCatalog';
import { useApp } from '../context/AppContext';
import { getSafeExternalUrl } from '../lib/urlUtils';
import type { CourtLocation, CourtRecord, CourtType } from '../types/legal';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

const TYPE_PIN_COLORS: Record<
  CourtType,
  { background: string; borderColor: string; glyphColor: string }
> = {
  primary: { background: '#0B1E3D', borderColor: '#C8A24A', glyphColor: '#E6C767' },
  appeal: { background: '#1D4ED8', borderColor: '#93C5FD', glyphColor: '#FFFFFF' },
  commercial: { background: '#047857', borderColor: '#6EE7B7', glyphColor: '#FFFFFF' },
  administrative: { background: '#7C3AED', borderColor: '#C4B5FD', glyphColor: '#FFFFFF' },
  judicial_center: { background: '#B45309', borderColor: '#FCD34D', glyphColor: '#FFFFFF' },
};

// Ephemeral in-memory cache per session only (never persisted to storage, compliant with GMP ToS).
const sessionPlacesQueryCache: Record<string, CourtRecord[]> = {};
let sessionDiscoveredPlaces: CourtRecord[] = [];

type SortMode = 'default' | 'distance' | 'name' | 'city';
type ViewMode = 'map' | 'list';

export interface CourtsScreenProps {
  initialQuery?: string;
  initialType?: CourtType | 'all';
  initialCity?: string;
  initialFocusCourtId?: string;
  onConsumeInitialParams?: () => void;
}

interface CourtMarkerItemProps {
  court: CourtRecord;
  isSelected: boolean;
  onSelect: (court: CourtRecord, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
}

const CourtAdvancedMarker: React.FC<CourtMarkerItemProps> = ({
  court,
  isSelected,
  onSelect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  if (!court.location) return null;

  const colors = TYPE_PIN_COLORS[court.type];

  return (
    <AdvancedMarker
      ref={markerRef}
      position={court.location}
      title={court.name}
      zIndex={isSelected ? 1000 : 1}
      onClick={() => onSelect(court, marker)}
    >
      <Pin
        background={isSelected ? '#C8A24A' : colors.background}
        borderColor={isSelected ? '#0B1E3D' : colors.borderColor}
        glyphColor={isSelected ? '#071124' : colors.glyphColor}
        scale={isSelected ? 1.25 : 1.0}
      />
    </AdvancedMarker>
  );
};

function isQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.toLowerCase().includes('quota')
  );
}

function isJudicialPlaceCandidate(name: string): boolean {
  const norm = normalizeCourtArabic(name);
  return (
    norm.includes('محكمه') ||
    norm.includes('قضاء') ||
    norm.includes('مركز') ||
    norm.includes('استئناف') ||
    norm.includes('النقض') ||
    norm.includes('tribunal') ||
    norm.includes('cour')
  );
}

function mapGooglePlaceToCourt(place: google.maps.places.Place): CourtRecord | null {
  const displayName = (place.displayName || '').trim();
  if (!displayName || !isJudicialPlaceCandidate(displayName)) {
    return null;
  }

  const latLng = place.location;
  const location: CourtLocation | undefined = latLng
    ? { lat: latLng.lat(), lng: latLng.lng() }
    : undefined;
  if (location && !isWithinMoroccoBounds(location)) {
    return null;
  }

  const formattedAddress = place.formattedAddress?.trim() || null;
  const city = extractMoroccanCity(`${displayName} ${formattedAddress ?? ''}`);
  const type = classifyCourtType(displayName);
  const phone =
    place.nationalPhoneNumber?.trim() || place.internationalPhoneNumber?.trim() || null;
  const hoursList = place.regularOpeningHours?.weekdayDescriptions;
  const workingHours =
    hoursList && hoursList.length > 0 ? hoursList.slice(0, 2).join(' · ') : null;

  return {
    id: `gp_${place.id}`,
    placeId: place.id,
    name: displayName,
    type,
    typeLabel: COURT_TYPE_LABELS[type],
    city,
    address: formattedAddress,
    phone,
    workingHours,
    location,
    googleMapsUrl: buildGoogleMapsCourtUrl(
      displayName,
      city,
      place.id,
      place.googleMapsURI ?? undefined
    ),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'google_places',
  };
}

function mergeCourtRecords(
  catalog: CourtRecord[],
  places: CourtRecord[]
): CourtRecord[] {
  const byKey: Record<string, CourtRecord> = {};
  const matchedCatalogIds: Record<string, boolean> = {};

  for (const cat of catalog) {
    byKey[cat.id] = { ...cat };
  }

  for (const gp of places) {
    const gpNormName = normalizeCourtArabic(gp.name);
    const gpCityNorm = normalizeCourtArabic(gp.city);

    let matchedCat: CourtRecord | undefined;
    for (const cat of catalog) {
      if (cat.placeId && gp.placeId && cat.placeId === gp.placeId) {
        matchedCat = cat;
        break;
      }
      const catNormName = normalizeCourtArabic(cat.name);
      const catCityNorm = normalizeCourtArabic(cat.city);
      const sameCity = catCityNorm === gpCityNorm || gpNormName.includes(catCityNorm);
      const sameType = cat.type === gp.type;
      if (
        sameCity &&
        sameType &&
        (gpNormName.includes(catNormName) ||
          catNormName.includes(gpNormName) ||
          (cat.type === 'appeal' && gpNormName.includes('استئناف')) ||
          (cat.type === 'commercial' && gpNormName.includes('تجاريه')) ||
          (cat.type === 'administrative' && gpNormName.includes('اداريه')))
      ) {
        if (!matchedCatalogIds[cat.id]) {
          matchedCat = cat;
          break;
        }
      }
    }

    if (matchedCat) {
      matchedCatalogIds[matchedCat.id] = true;
      byKey[matchedCat.id] = {
        ...matchedCat,
        placeId: gp.placeId ?? matchedCat.placeId,
        address: matchedCat.address ?? gp.address,
        phone: matchedCat.phone ?? gp.phone,
        workingHours: gp.workingHours ?? matchedCat.workingHours,
        location: gp.location ?? matchedCat.location,
        googleMapsUrl: gp.googleMapsUrl || matchedCat.googleMapsUrl,
        sourceOrigin: 'mahakim_and_places',
      };
    } else {
      byKey[gp.id] = gp;
    }
  }

  return Object.values(byKey);
}

interface CourtCardProps {
  court: CourtRecord;
  distanceKm: number | null;
  isSelected: boolean;
  isSaved: boolean;
  canLocateOnMap: boolean;
  onToggleSave: () => void;
  onShowOnMap: () => void;
}

const CourtCard: React.FC<CourtCardProps> = ({
  court,
  distanceKm,
  isSelected,
  isSaved,
  canLocateOnMap,
  onToggleSave,
  onShowOnMap,
}) => {
  const safeMapsUrl = getSafeExternalUrl(court.googleMapsUrl);
  const safeSourceUrl = getSafeExternalUrl(court.officialSourceUrl);
  const sanitizedTel = court.phone ? court.phone.replace(/[^\d+]/g, '') : '';

  return (
    <article
      className={`rounded-3xl border bg-white dark:bg-[#0D1A33] p-4 sm:p-5 space-y-3.5 transition-all ${
        isSelected
          ? 'border-[#C8A24A] ring-2 ring-[#C8A24A]/30 shadow-md'
          : 'border-slate-200 dark:border-slate-800 hover:border-[#C8A24A]/60'
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="inline-flex items-center gap-1 font-bold font-ui text-[#9A7622] dark:text-[#E6C767]">
              <Landmark className="w-3.5 h-3.5 shrink-0" />
              <span>{court.typeLabel}</span>
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {court.city}
            </span>
            {distanceKm !== null && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {distanceKm < 1
                    ? `أقل من 1 كلم`
                    : `تبعد ${distanceKm.toFixed(1)} كلم`}
                </span>
              </>
            )}
          </div>
          <h3 className="font-heading text-base sm:text-lg font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
            {court.name}
          </h3>
        </div>

        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={isSaved}
          aria-label={isSaved ? 'إزالة من المحفوظات' : 'احفظ الجهة القضائية'}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold font-ui inline-flex items-center gap-1.5 shrink-0 transition-all active:scale-95 cursor-pointer ${
            isSaved
              ? 'bg-[#C8A24A] border-[#C8A24A] text-[#071124]'
              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-[#0B1E3D] dark:text-[#E6C767] hover:border-[#C8A24A]'
          }`}
        >
          {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          <span>{isSaved ? 'محفوظة' : 'احفظ'}</span>
        </button>
      </div>

      {/* Court Details with Explicit Unavailable Fallback */}
      <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-[#071124] p-3.5 text-xs sm:text-sm">
        <div className="flex items-start gap-2">
          <MapPin className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold text-slate-600 dark:text-slate-400">العنوان: </span>
            <span
              className={
                court.address
                  ? 'text-slate-800 dark:text-slate-200'
                  : 'text-slate-500 dark:text-slate-400 italic'
              }
            >
              {court.address ?? UNAVAILABLE_INFO_AR}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Phone className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold text-slate-600 dark:text-slate-400">الهاتف: </span>
            {court.phone ? (
              <span
                dir="ltr"
                className="font-latin font-semibold text-slate-900 dark:text-slate-100 tabular-nums"
              >
                {court.phone}
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400 italic">
                {UNAVAILABLE_INFO_AR}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Clock className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <span className="font-bold text-slate-600 dark:text-slate-400">ساعات العمل: </span>
            <span
              className={
                court.workingHours
                  ? 'text-slate-800 dark:text-slate-200'
                  : 'text-slate-500 dark:text-slate-400 italic'
              }
            >
              {court.workingHours ?? UNAVAILABLE_INFO_AR}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
        {safeMapsUrl && (
          <a
            href={safeMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 sm:col-span-1 sm:flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0B1E3D] hover:bg-[#14305f] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold font-ui inline-flex items-center justify-center gap-1.5 transition-transform active:scale-95"
          >
            <Navigation className="w-4 h-4 shrink-0" />
            <span>افتح في Google Maps</span>
          </a>
        )}

        {sanitizedTel ? (
          <a
            href={`tel:${sanitizedTel}`}
            className="min-h-[44px] px-3.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold font-ui inline-flex items-center justify-center gap-1.5 transition-transform active:scale-95"
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>اتصل</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            title={UNAVAILABLE_INFO_AR}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/50 text-slate-400 dark:text-slate-500 text-xs font-bold font-ui inline-flex items-center justify-center gap-1.5 cursor-not-allowed"
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>اتصل (غير متوفر)</span>
          </button>
        )}

        {safeSourceUrl && (
          <a
            href={safeSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071124] text-[#0B1E3D] dark:text-[#E6C767] hover:border-[#C8A24A] text-xs font-bold font-ui inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>المصدر الرسمي</span>
          </a>
        )}

        {canLocateOnMap && (
          <button
            type="button"
            onClick={onShowOnMap}
            className="col-span-2 sm:col-span-1 min-h-[44px] px-3.5 rounded-xl border border-[#C8A24A]/50 bg-[#C8A24A]/10 text-[#9A7622] dark:text-[#E6C767] text-xs font-bold font-ui inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#C8A24A]/20"
          >
            <MapIcon className="w-4 h-4 shrink-0" />
            <span>{court.location ? 'ركّز على الخريطة' : 'حدد على الخريطة'}</span>
          </button>
        )}
      </div>
    </article>
  );
};

interface CourtsWorkspaceProps extends CourtsScreenProps {
  mapsEnabled: boolean;
}

const CourtsWorkspace: React.FC<CourtsWorkspaceProps> = ({
  initialQuery = '',
  initialType = 'all',
  initialCity = 'all',
  initialFocusCourtId,
  onConsumeInitialParams,
  mapsEnabled,
}) => {
  const {
    isDark,
    isOnline,
    triggerHaptic,
    toggleSaveCourt,
    isCourtSaved,
    showToast,
  } = useApp();

  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const apiStatus = useApiLoadingStatus();

  const [searchText, setSearchText] = useState(initialQuery);
  const [selectedType, setSelectedType] = useState<CourtType | 'all'>(initialType);
  const [selectedCity, setSelectedCity] = useState<string>(initialCity);
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [viewMode, setViewMode] = useState<ViewMode>(mapsEnabled ? 'map' : 'list');
  const [showFilters, setShowFilters] = useState(false);

  const [discoveredPlaces, setDiscoveredPlaces] = useState<CourtRecord[]>(
    () => sessionDiscoveredPlaces
  );
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);

  // Ephemeral location state only — never persisted to localStorage or Firestore, never exposed to others.
  const [userLocation, setUserLocation] = useState<CourtLocation | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [selectedCourtId, setSelectedCourtId] = useState<string | null>(
    initialFocusCourtId ?? null
  );
  const [selectedMarker, setSelectedMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);
  const [infoWindowOpen, setInfoWindowOpen] = useState(false);

  const initialBootstrapDoneRef = useRef(false);

  useEffect(() => {
    setInfoWindowOpen(false);
    setSelectedMarker(null);
  }, [isDark]);

  useEffect(() => {
    if (
      initialQuery ||
      (initialType && initialType !== 'all') ||
      (initialCity && initialCity !== 'all') ||
      initialFocusCourtId
    ) {
      if (initialQuery) setSearchText(initialQuery);
      if (initialType) setSelectedType(initialType);
      if (initialCity) setSelectedCity(initialCity);
      if (initialFocusCourtId) setSelectedCourtId(initialFocusCourtId);
      onConsumeInitialParams?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery, initialType, initialCity, initialFocusCourtId]);

  const mapFailed =
    !mapsEnabled ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  const mergeIntoSessionPlaces = useCallback((incoming: CourtRecord[]) => {
    if (incoming.length === 0) return;
    const nextMap: Record<string, CourtRecord> = {};
    for (const existing of sessionDiscoveredPlaces) {
      nextMap[existing.id] = existing;
    }
    for (const item of incoming) {
      nextMap[item.id] = item;
    }
    sessionDiscoveredPlaces = Object.values(nextMap);
    setDiscoveredPlaces(sessionDiscoveredPlaces);
  }, []);

  const runLivePlacesSearch = useCallback(
    async (
      queryText: string,
      biasLocation?: CourtLocation | null
    ): Promise<CourtRecord[]> => {
      if (!placesLib || !isOnline || mapFailed) return [];

      const cacheKey = `${normalizeCourtArabic(queryText)}::${
        biasLocation
          ? `${biasLocation.lat.toFixed(2)},${biasLocation.lng.toFixed(2)}`
          : 'ma'
      }`;
      if (sessionPlacesQueryCache[cacheKey]) {
        mergeIntoSessionPlaces(sessionPlacesQueryCache[cacheKey]);
        return sessionPlacesQueryCache[cacheKey];
      }

      setPlacesLoading(true);
      setPlacesError(null);
      try {
        const request: google.maps.places.SearchByTextRequest = {
          textQuery: queryText,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'nationalPhoneNumber',
            'internationalPhoneNumber',
            'regularOpeningHours',
            'googleMapsURI',
          ],
          language: 'ar',
          region: 'ma',
          maxResultCount: 20,
          internalUsageAttributionIds: ATTRIBUTION_IDS,
          ...(biasLocation
            ? { locationBias: { center: biasLocation, radius: 50000 } }
            : { locationBias: MOROCCO_BOUNDS }),
        };

        const response = await placesLib.Place.searchByText(request);
        const rawPlaces = response?.places ?? [];
        const mapped = rawPlaces
          .map(mapGooglePlaceToCourt)
          .filter((item): item is CourtRecord => Boolean(item));

        sessionPlacesQueryCache[cacheKey] = mapped;
        mergeIntoSessionPlaces(mapped);
        return mapped;
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setPlacesError(
            'تم بلوغ حد الاستعلامات المتاح للخريطة حالياً. يمكنك تصفح قائمة المحاكم الرسمية أو فتح الموقع مباشرة في Google Maps.'
          );
        } else {
          setPlacesError(
            'تعذر تحديث نتائج الخريطة مباشرة الآن. يتم عرض الدليل الرسمي المتاح للمحاكم.'
          );
        }
        return [];
      } finally {
        setPlacesLoading(false);
      }
    },
    [placesLib, isOnline, mapFailed, mergeIntoSessionPlaces]
  );

  // Initial lightweight Places load once per session when SDK is ready
  useEffect(() => {
    if (!placesLib || !isOnline || mapFailed || initialBootstrapDoneRef.current) return;
    initialBootstrapDoneRef.current = true;
    void runLivePlacesSearch('محكمة المغرب');
  }, [placesLib, isOnline, mapFailed, runLivePlacesSearch]);

  const allCourts = useMemo(
    () => mergeCourtRecords(VERIFIED_MOROCCAN_COURTS_CATALOG, discoveredPlaces),
    [discoveredPlaces]
  );

  const cityOptions = useMemo(() => {
    const citySet: Record<string, boolean> = {};
    for (const c of MOROCCAN_CITIES) citySet[c] = true;
    for (const court of allCourts) {
      if (court.city && court.city !== 'المغرب') {
        citySet[court.city] = true;
      }
    }
    return Object.keys(citySet).sort((a, b) => a.localeCompare(b, 'ar'));
  }, [allCourts]);

  const courtDistances = useMemo(() => {
    const distances: Record<string, number> = {};
    if (!userLocation) return distances;
    for (const court of allCourts) {
      if (court.location) {
        distances[court.id] = calculateDistanceKm(userLocation, court.location);
      }
    }
    return distances;
  }, [allCourts, userLocation]);

  const filteredCourts = useMemo(() => {
    const normQ = normalizeCourtArabic(searchText);
    const list = allCourts.filter((court) => {
      if (selectedType !== 'all' && court.type !== selectedType) return false;
      if (selectedCity !== 'all' && court.city !== selectedCity) return false;
      if (normQ) {
        const hay = normalizeCourtArabic(
          `${court.name} ${court.city} ${court.typeLabel} ${court.address ?? ''}`
        );
        const tokens = normQ.split(' ').filter((t) => t.length >= 2);
        const matches = tokens.length > 0 ? tokens.every((t) => hay.includes(t)) : hay.includes(normQ);
        if (!matches) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortMode === 'distance' && userLocation) {
      sorted.sort((a, b) => {
        const distA = courtDistances[a.id];
        const distB = courtDistances[b.id];
        if (distA !== undefined && distB !== undefined) return distA - distB;
        if (distA !== undefined) return -1;
        if (distB !== undefined) return 1;
        return a.name.localeCompare(b.name, 'ar');
      });
    } else if (sortMode === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    } else if (sortMode === 'city') {
      sorted.sort(
        (a, b) => a.city.localeCompare(b.city, 'ar') || a.name.localeCompare(b.name, 'ar')
      );
    } else {
      sorted.sort((a, b) => {
        const aHasLoc = a.location ? 0 : 1;
        const bHasLoc = b.location ? 0 : 1;
        if (aHasLoc !== bHasLoc) return aHasLoc - bHasLoc;
        return a.city.localeCompare(b.city, 'ar');
      });
    }

    return sorted;
  }, [allCourts, searchText, selectedType, selectedCity, sortMode, userLocation, courtDistances]);

  const mappableCourts = useMemo(
    () => filteredCourts.filter((c) => Boolean(c.location)),
    [filteredCourts]
  );

  const selectedCourt = useMemo(
    () => filteredCourts.find((c) => c.id === selectedCourtId) ?? mappableCourts[0] ?? null,
    [filteredCourts, mappableCourts, selectedCourtId]
  );

  // Fit map bounds cleanly when user filters a specific city or finds nearest courts
  useEffect(() => {
    if (!map || viewMode !== 'map' || mappableCourts.length === 0) return;
    if (selectedCourtId) {
      const target = mappableCourts.find((c) => c.id === selectedCourtId);
      if (target?.location) {
        map.panTo(target.location);
        if ((map.getZoom() ?? 6) < 12) {
          map.setZoom(13);
        }
        return;
      }
    }
    if (selectedCity !== 'all' || searchText.trim() || userLocation) {
      if (mappableCourts.length === 1 && mappableCourts[0].location) {
        map.panTo(mappableCourts[0].location);
        map.setZoom(14);
      } else if (typeof google !== 'undefined' && google.maps?.LatLngBounds) {
        const bounds = new google.maps.LatLngBounds();
        for (const c of mappableCourts.slice(0, 12)) {
          if (c.location) bounds.extend(c.location);
        }
        map.fitBounds(bounds, 48);
      }
    }
  }, [map, viewMode, mappableCourts, selectedCity, selectedCourtId, searchText, userLocation]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('tap');
    const q = searchText.trim();
    const parts = [
      selectedType !== 'all' ? COURT_TYPE_LABELS[selectedType] : 'محكمة',
      q || (selectedCity !== 'all' ? selectedCity : ''),
      'المغرب',
    ]
      .filter(Boolean)
      .join(' ');
    const found = await runLivePlacesSearch(parts, userLocation);
    if (found[0]?.id) {
      setSelectedCourtId(found[0].id);
    }
  };

  const handleTypeSelect = async (nextType: CourtType | 'all') => {
    triggerHaptic('tap');
    setSelectedType(nextType);
    if (nextType !== 'all' && placesLib && isOnline && !mapFailed) {
      const cityTerm = selectedCity !== 'all' ? selectedCity : 'المغرب';
      const queryStr = `${COURT_TYPE_LABELS[nextType]} ${cityTerm}`;
      await runLivePlacesSearch(queryStr, userLocation);
    }
  };

  const handleCitySelect = async (nextCity: string) => {
    triggerHaptic('tap');
    setSelectedCity(nextCity);
    if (nextCity !== 'all' && placesLib && isOnline && !mapFailed) {
      const typeLabel = selectedType !== 'all' ? COURT_TYPE_LABELS[selectedType] : 'محكمة';
      await runLivePlacesSearch(`${typeLabel} ${nextCity} المغرب`, userLocation);
    }
  };

  const handleNearestCourtClick = () => {
    triggerHaptic('tap');
    setLocationError(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('متصفحك لا يدعم تحديد الموقع الجغرافي. يمكنك البحث باسم مدينتك بدلاً من ذلك.');
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const current: CourtLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(current);
        setSortMode('distance');
        setLocatingUser(false);

        const typeLabel = selectedType !== 'all' ? COURT_TYPE_LABELS[selectedType] : 'محكمة';
        const results = await runLivePlacesSearch(`${typeLabel} المغرب`, current);
        if (results.length > 0 && results[0].location) {
          const sortedNearby = [...results]
            .filter((r) => Boolean(r.location))
            .sort(
              (a, b) =>
                calculateDistanceKm(current, a.location!) -
                calculateDistanceKm(current, b.location!)
            );
          if (sortedNearby[0]) {
            setSelectedCourtId(sortedNearby[0].id);
          }
        }
        showToast('تم ترتيب الجهات القضائية حسب الأقرب إليك', 'success');
      },
      (err) => {
        setLocatingUser(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError(
            'لم تمنح إذن الوصول للموقع. يمكنك اختيار مدينتك أو البحث باسم المدينة للعثور على المحكمة.'
          );
        } else if (err.code === err.TIMEOUT) {
          setLocationError('انتهت مهلة تحديد الموقع. حاول مجدداً أو ابحث باسم المدينة.');
        } else {
          setLocationError('تعذر تحديد موقعك حالياً. يمكنك البحث باسم المدينة يدوياً.');
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  const handleLocateCourtOnMap = async (court: CourtRecord) => {
    triggerHaptic('tap');
    setSelectedCourtId(court.id);
    setViewMode('map');

    if (court.location) {
      map?.panTo(court.location);
      map?.setZoom(15);
      setInfoWindowOpen(true);
      return;
    }

    if (!placesLib || !isOnline || mapFailed) {
      showToast('الخريطة المباشرة غير متاحة الآن؛ يمكنك استخدام زر «افتح في Google Maps».');
      return;
    }

    const found = await runLivePlacesSearch(`${court.name} ${court.city} المغرب`, null);
    const match = found[0];
    if (match?.location && map) {
      map.panTo(match.location);
      map.setZoom(15);
    } else {
      showToast('لم يتم العثور على إحداثيات دقيقة هنا؛ يمكنك فتحها مباشرة في Google Maps.');
    }
  };

  const handleResetFilters = () => {
    triggerHaptic('tap');
    setSearchText('');
    setSelectedType('all');
    setSelectedCity('all');
    setSortMode(userLocation ? 'distance' : 'default');
    setSelectedCourtId(null);
    setInfoWindowOpen(false);
    if (map) {
      map.setCenter(MOROCCO_DEFAULT_CENTER);
      map.setZoom(6);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Screen Header */}
      <header className="space-y-1.5 animate-card-in">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
            الجهات القضائية — أين أقدّم شكواي؟
          </h1>
          <span className="text-xs font-bold font-ui text-[#9A7622] dark:text-[#E6C767] tabular-nums">
            {filteredCourts.length} جهة قضائية
          </span>
        </div>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          ابحث عن المحاكم الابتدائية والاستئنافية والتجارية والإدارية والمراكز القضائية في المغرب
          وتواصل معها أو افتح موقعها.
        </p>
      </header>

      {/* Mandatory Advisory Notice */}
      <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/25 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 leading-relaxed">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
        <p>{COURTS_DISCLAIMER_AR}</p>
      </div>

      {/* Search + Nearest + View Toggle Card */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 sm:p-5 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="ابحث باسم المدينة، اسم المحكمة، أو النوع..."
              aria-label="ابحث باسم المدينة أو المحكمة"
              className="w-full min-h-[48px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] pr-11 pl-10 text-base font-ui text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C8A24A]"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="مسح البحث"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex gap-2 shrink-0">
            <button
              type="submit"
              className="flex-1 sm:flex-initial min-h-[48px] px-5 rounded-2xl bg-[#0B1E3D] hover:bg-[#14305f] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-sm font-bold font-ui cursor-pointer transition-transform active:scale-95"
            >
              بحث
            </button>

            <button
              type="button"
              onClick={handleNearestCourtClick}
              disabled={locatingUser}
              className={`flex-1 sm:flex-initial min-h-[48px] px-4 rounded-2xl border text-sm font-bold font-ui inline-flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer disabled:opacity-60 ${
                userLocation
                  ? 'bg-emerald-700 border-emerald-700 text-white'
                  : 'border-[#C8A24A]/60 bg-[#C8A24A]/12 text-[#0B1E3D] dark:text-[#E6C767] hover:bg-[#C8A24A]/20'
              }`}
            >
              {locatingUser ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <LocateFixed className="w-4 h-4 shrink-0" />
              )}
              <span>أقرب محكمة إليّ</span>
            </button>
          </div>
        </form>

        {/* Court Type Horizontal Chips */}
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
          role="group"
          aria-label="تصنيف نوع المحكمة"
        >
          {COURT_TYPE_OPTIONS.map((opt) => {
            const active = selectedType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleTypeSelect(opt.id)}
                aria-pressed={active}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs sm:text-sm font-bold font-ui whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                    : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200 hover:border-[#C8A24A]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* View Toggle + Filters Row */}
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
          {/* Map vs List Segmented Switch */}
          <div
            role="tablist"
            aria-label="وضع العرض"
            className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'map'}
              onClick={() => {
                triggerHaptic('tap');
                setViewMode('map');
              }}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold font-ui inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              <span>الخريطة</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => {
                triggerHaptic('tap');
                setViewMode('list');
              }}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold font-ui inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <List className="w-4 h-4" />
              <span>القائمة ({filteredCourts.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setShowFilters((prev) => !prev);
            }}
            aria-expanded={showFilters}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold font-ui inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              showFilters || selectedCity !== 'all' || sortMode !== 'default'
                ? 'border-[#C8A24A] bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767]'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>المدينة والترتيب</span>
          </button>
        </div>

        {/* City & Sort Filters Drawer */}
        {showFilters && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="courts-city-filter"
                  className="block text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  تصفية حسب المدينة
                </label>
                <select
                  id="courts-city-filter"
                  value={selectedCity}
                  onChange={(e) => void handleCitySelect(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] px-3 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="all">جميع المدن</option>
                  {cityOptions.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="courts-sort-mode"
                  className="block text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  ترتيب النتائج حسب
                </label>
                <select
                  id="courts-sort-mode"
                  value={sortMode}
                  onChange={(e) => {
                    const next = e.target.value as SortMode;
                    if (next === 'distance' && !userLocation) {
                      handleNearestCourtClick();
                    } else {
                      setSortMode(next);
                    }
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] px-3 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="default">الافتراضي</option>
                  <option value="distance">الأقرب إليّ (المسافة)</option>
                  <option value="name">حسب الاسم</option>
                  <option value="city">حسب المدينة</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[40px] px-3 text-xs font-bold text-[#9A7622] dark:text-[#E6C767] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط الفلاتر</span>
              </button>
            </div>
          </div>
        )}

        {/* Privacy-Respecting Ephemeral Geolocation Active Strip */}
        {userLocation && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/25 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
            <span>
              يتم ترتيب المحاكم حسب المسافة التقريبية من موقعك الحالي فقط، دون حفظ موقعك أو مشاركته.
            </span>
            <button
              type="button"
              onClick={() => {
                setUserLocation(null);
                if (sortMode === 'distance') setSortMode('default');
              }}
              className="shrink-0 font-bold underline cursor-pointer"
            >
              إلغاء الموقع
            </button>
          </div>
        )}

        {/* Geolocation Permission / Network Errors */}
        {locationError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-800 dark:text-rose-200"
          >
            <span>{locationError}</span>
            <button
              type="button"
              onClick={() => setLocationError(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {placesError && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200"
          >
            {placesError}
          </div>
        )}
      </section>

      {/* Interactive Map Section */}
      {viewMode === 'map' && (
        <section className="space-y-4">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] overflow-hidden shadow-sm">
            {mapFailed || !isOnline ? (
              <div className="p-6 text-center space-y-3">
                <ShieldAlert className="w-8 h-8 mx-auto text-[#C8A24A]" />
                <h2 className="font-heading text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                  {!isOnline
                    ? 'الخريطة التفاعلية تحتاج إلى اتصال بالإنترنت'
                    : 'تعذر تحميل الخريطة التفاعلية حالياً'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                  يمكنك تصفح قائمة الجهات القضائية أدناه أو الضغط على «افتح في Google Maps» أو
                  «المصدر الرسمي» للوصول المباشر.
                </p>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold cursor-pointer"
                >
                  عرض القائمة الكاملة
                </button>
              </div>
            ) : (
              <div className="relative w-full h-[360px] sm:h-[440px]">
                {placesLoading && (
                  <div className="absolute top-3 right-3 z-10 rounded-xl bg-white/95 dark:bg-[#0D1A33]/95 border border-slate-200 dark:border-slate-700 px-3 py-2 shadow-md flex items-center gap-2 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جارٍ جلب بيانات المحاكم...</span>
                  </div>
                )}

                <GoogleMap
                  key={isDark ? 'ma-courts-dark' : 'ma-courts-light'}
                  colorScheme={isDark ? 'DARK' : 'LIGHT'}
                  mapId="DEMO_MAP_ID"
                  defaultCenter={MOROCCO_DEFAULT_CENTER}
                  defaultZoom={6}
                  gestureHandling="greedy"
                  mapTypeControl={false}
                  streetViewControl={false}
                  fullscreenControl={true}
                  internalUsageAttributionIds={ATTRIBUTION_IDS}
                  style={{ width: '100%', height: '100%' }}
                >
                  {mappableCourts.map((court) => (
                    <CourtAdvancedMarker
                      key={court.id}
                      court={court}
                      isSelected={selectedCourt?.id === court.id}
                      onSelect={(clicked, marker) => {
                        triggerHaptic('tap');
                        setSelectedCourtId(clicked.id);
                        setSelectedMarker(marker);
                        setInfoWindowOpen(Boolean(marker));
                      }}
                    />
                  ))}

                  {infoWindowOpen && selectedMarker && selectedCourt && (
                    <InfoWindow
                      anchor={selectedMarker}
                      maxWidth={270}
                      onCloseClick={() => setInfoWindowOpen(false)}
                    >
                      <div dir="rtl" className="text-right space-y-1.5 p-1 text-slate-900">
                        <p className="text-[11px] font-bold text-[#9A7622]">
                          {selectedCourt.typeLabel} · {selectedCourt.city}
                        </p>
                        <p className="text-sm font-extrabold text-[#0B1E3D] leading-snug">
                          {selectedCourt.name}
                        </p>
                        <p className="text-xs text-slate-600">
                          {selectedCourt.address ?? UNAVAILABLE_INFO_AR}
                        </p>
                        <div className="pt-1 flex items-center gap-2">
                          <a
                            href={getSafeExternalUrl(selectedCourt.googleMapsUrl) ?? '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#0B1E3D] underline"
                          >
                            افتح في Google Maps
                          </a>
                          <span aria-hidden="true">·</span>
                          <a
                            href={MAHAKIM_OFFICIAL_PORTAL_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#9A7622] underline"
                          >
                            mahakim.ma
                          </a>
                        </div>
                      </div>
                    </InfoWindow>
                  )}
                </GoogleMap>
              </div>
            )}

            {/* Map Legend */}
            {!mapFailed && isOnline && (
              <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0B1E3D] border border-[#C8A24A]" />
                    ابتدائية
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" />
                    استئناف
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#047857]" />
                    تجارية
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED]" />
                    إدارية
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" />
                    مركز قضائي
                  </span>
                </div>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  {mappableCourts.length} نقطة على الخريطة
                </span>
              </div>
            )}
          </div>

          {/* Selected Court Spotlight Card below Map */}
          {selectedCourt && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                الجهة القضائية المحددة
              </p>
              <CourtCard
                court={selectedCourt}
                distanceKm={courtDistances[selectedCourt.id] ?? null}
                isSelected={true}
                isSaved={isCourtSaved(selectedCourt.id)}
                canLocateOnMap={!mapFailed && isOnline}
                onToggleSave={() => toggleSaveCourt(selectedCourt)}
                onShowOnMap={() => void handleLocateCourtOnMap(selectedCourt)}
              />
            </div>
          )}
        </section>
      )}

      {/* Matching Courts List (Always shown in List view, and also shown concisely under Map for mobile scrolling) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-[18px] sm:text-[20px] font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#C8A24A]" />
            <span>
              {viewMode === 'map'
                ? `جميع الجهات المطابقة (${filteredCourts.length})`
                : `قائمة الجهات القضائية (${filteredCourts.length})`}
            </span>
          </h2>
        </div>

        {placesLoading && filteredCourts.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-8 text-center space-y-3">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#C8A24A]" />
            <p className="text-sm text-slate-600 dark:text-slate-300">
              جارٍ البحث عن الجهات القضائية المغربية...
            </p>
          </div>
        ) : filteredCourts.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-6 sm:p-8 text-center space-y-4">
            <p className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
              لا توجد محاكم مطابقة لبحثك الحالي
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              تأكد من اسم المدينة أو غيّر نوع المحكمة أو أعد ضبط الفلاتر لعرض جميع الجهات المتوفرة.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>عرض جميع المحاكم</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredCourts.map((court) => (
              <CourtCard
                key={court.id}
                court={court}
                distanceKm={courtDistances[court.id] ?? null}
                isSelected={selectedCourt?.id === court.id}
                isSaved={isCourtSaved(court.id)}
                canLocateOnMap={!mapFailed && isOnline}
                onToggleSave={() => toggleSaveCourt(court)}
                onShowOnMap={() => void handleLocateCourtOnMap(court)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Official Portal & Disclaimer Footer */}
      <footer className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
              البوابة الرسمية لمحاكم المملكة المغربية
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              للتحقق الرسمي من الاختصاص الترابي، مواعيد الجلسات، أو تتبع الشكايات والملفات.
            </p>
          </div>
          <a
            href={MAHAKIM_OFFICIAL_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 rounded-xl border border-[#C8A24A] text-xs font-bold font-ui text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center gap-1.5 shrink-0 hover:bg-[#C8A24A]/10"
          >
            <ExternalLink className="w-4 h-4" />
            <span>فتح بوابة mahakim.ma</span>
          </a>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{COURTS_DISCLAIMER_AR}</p>
      </footer>
    </div>
  );
};

export const CourtsScreen: React.FC<CourtsScreenProps> = (props) => {
  if (!MAPS_API_KEY) {
    return <CourtsWorkspace {...props} mapsEnabled={false} />;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['places', 'marker']}
      language="ar"
      region="MA"
    >
      <CourtsWorkspace {...props} mapsEnabled={true} />
    </APIProvider>
  );
};
