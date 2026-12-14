import type { CourtLocation, CourtRecord, CourtType } from '../types/legal';

export const MAHAKIM_OFFICIAL_PORTAL_URL = 'https://www.mahakim.ma/';
export const UNAVAILABLE_INFO_AR = 'المعلومة غير متوفرة حاليًا';
export const COURTS_DISCLAIMER_AR =
  'هذه المعلومات إرشادية، وتأكد دائمًا من الجهة الرسمية قبل الذهاب.';

export const COURT_TYPE_LABELS: Record<CourtType, string> = {
  primary: 'محكمة ابتدائية',
  appeal: 'محكمة استئناف',
  commercial: 'محكمة تجارية',
  administrative: 'محكمة إدارية',
  judicial_center: 'مركز قضائي',
};

export const COURT_TYPE_OPTIONS: { id: CourtType | 'all'; label: string }[] = [
  { id: 'all', label: 'جميع المحاكم' },
  { id: 'primary', label: 'محكمة ابتدائية' },
  { id: 'appeal', label: 'محكمة استئناف' },
  { id: 'commercial', label: 'محكمة تجارية' },
  { id: 'administrative', label: 'محكمة إدارية' },
  { id: 'judicial_center', label: 'مركز قضائي' },
];

export const MOROCCO_DEFAULT_CENTER: CourtLocation = {
  lat: 31.7917,
  lng: -7.0926,
};

export const MOROCCO_BOUNDS = {
  north: 36.0,
  south: 20.7,
  east: -0.9,
  west: -17.2,
};

export const MOROCCAN_CITIES: string[] = [
  'الرباط',
  'الدار البيضاء',
  'سلا',
  'تمارة',
  'المحمدية',
  'مراكش',
  'فاس',
  'مكناس',
  'طنجة',
  'أكادير',
  'وجدة',
  'القنيطرة',
  'تطوان',
  'الجديدة',
  'تيفلت',
  'أزمور',
];

const CITY_MATCHERS: { city: string; terms: string[] }[] = [
  { city: 'الدار البيضاء', terms: ['الدار البيضاء', 'casablanca', 'casa'] },
  { city: 'الرباط', terms: ['الرباط', 'rabat'] },
  { city: 'سلا', terms: ['سلا', 'sale', 'salé'] },
  { city: 'تمارة', terms: ['تمارة', 'temara', 'témara'] },
  { city: 'المحمدية', terms: ['المحمدية', 'mohammedia'] },
  { city: 'مراكش', terms: ['مراكش', 'marrakech', 'marrakesh'] },
  { city: 'فاس', terms: ['فاس', 'fes', 'fès', 'fez'] },
  { city: 'مكناس', terms: ['مكناس', 'meknes', 'meknès'] },
  { city: 'طنجة', terms: ['طنجة', 'tanger', 'tangier'] },
  { city: 'أكادير', terms: ['أكادير', 'اكادير', 'agadir'] },
  { city: 'وجدة', terms: ['وجدة', 'oujda'] },
  { city: 'القنيطرة', terms: ['القنيطرة', 'kenitra', 'kénitra'] },
  { city: 'تطوان', terms: ['تطوان', 'tetouan', 'tétouan'] },
  { city: 'الجديدة', terms: ['الجديدة', 'el jadida', 'jadida'] },
  { city: 'تيفلت', terms: ['تيفلت', 'tiflet'] },
  { city: 'أزمور', terms: ['أزمور', 'ازمور', 'azemmour'] },
  { city: 'بني ملال', terms: ['بني ملال', 'beni mellal'] },
  { city: 'الناظور', terms: ['الناظور', 'nador'] },
  { city: 'آسفي', terms: ['اسفي', 'آسفي', 'safi'] },
  { city: 'خريبكة', terms: ['خريبكة', 'khouribga'] },
  { city: 'سطات', terms: ['سطات', 'settat'] },
  { city: 'تازة', terms: ['تازة', 'taza'] },
  { city: 'العيون', terms: ['العيون', 'laayoune'] },
  { city: 'الداخلة', terms: ['الداخلة', 'dakhla'] },
];

export function normalizeCourtArabic(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyCourtType(name: string): CourtType {
  const n = normalizeCourtArabic(name);
  if (
    n.includes('تجاريه') ||
    n.includes('تجاري') ||
    n.includes('commerce') ||
    n.includes('commercial')
  ) {
    return 'commercial';
  }
  if (
    n.includes('اداريه') ||
    n.includes('اداري') ||
    n.includes('administratif') ||
    n.includes('administrative')
  ) {
    return 'administrative';
  }
  if (n.includes('استئناف') || n.includes('appel')) {
    return 'appeal';
  }
  if (
    n.includes('مركز') ||
    n.includes('قاضي مقيم') ||
    n.includes('القاضي المقيم') ||
    n.includes('centre')
  ) {
    return 'judicial_center';
  }
  return 'primary';
}

export function extractMoroccanCity(text: string): string {
  const norm = normalizeCourtArabic(text);
  for (const entry of CITY_MATCHERS) {
    if (entry.terms.some((t) => norm.includes(normalizeCourtArabic(t)))) {
      return entry.city;
    }
  }
  return 'المغرب';
}

export function isWithinMoroccoBounds(loc?: CourtLocation): boolean {
  if (!loc) return false;
  return (
    loc.lat >= MOROCCO_BOUNDS.south &&
    loc.lat <= MOROCCO_BOUNDS.north &&
    loc.lng >= MOROCCO_BOUNDS.west &&
    loc.lng <= MOROCCO_BOUNDS.east
  );
}

export function calculateDistanceKm(a: CourtLocation, b: CourtLocation): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function buildGoogleMapsCourtUrl(
  name: string,
  city: string,
  placeId?: string,
  googleMapsUri?: string
): string {
  if (googleMapsUri && /^https:\/\//i.test(googleMapsUri)) {
    return googleMapsUri;
  }
  const query = encodeURIComponent(`${name} ${city !== 'المغرب' ? city : ''} المغرب`.trim());
  if (placeId) {
    return `https://www.google.com/maps/search/?api=1&query=${query}&query_place_id=${encodeURIComponent(
      placeId
    )}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function suggestCourtTypeFromText(text: string): CourtType | 'all' {
  const n = normalizeCourtArabic(text);
  if (
    n.includes('شركه') ||
    n.includes('شركات') ||
    n.includes('تجاره') ||
    n.includes('تجاري') ||
    n.includes('شيك') ||
    n.includes('فاتوره') ||
    n.includes('تاجر') ||
    n.includes('سجل تجاري') ||
    n.includes('تجاريه')
  ) {
    return 'commercial';
  }
  if (
    n.includes('اداري') ||
    n.includes('اداره') ||
    n.includes('ضريبه') ||
    n.includes('ضرائب') ||
    n.includes('موظف عمومي') ||
    n.includes('الغاء قرار') ||
    n.includes('اداريه')
  ) {
    return 'administrative';
  }
  if (n.includes('استئناف') || n.includes('طعن')) {
    return 'appeal';
  }
  if (n.includes('مركز قضائي') || n.includes('قاضي مقيم')) {
    return 'judicial_center';
  }
  if (
    n.includes('شغل') ||
    n.includes('كراء') ||
    n.includes('اسره') ||
    n.includes('نفقه') ||
    n.includes('طلاق') ||
    n.includes('حادث') ||
    n.includes('مستهلك') ||
    n.includes('شكايه') ||
    n.includes('ابتدائيه')
  ) {
    return 'primary';
  }
  return 'all';
}

/**
 * Verified official directory of Moroccan courts sourced strictly from official
 * Moroccan Ministry of Justice / mahakim.ma references.
 * Coordinates are never fabricated here; map pins are resolved dynamically via
 * Google Maps Platform Places API (New). Unverified contact/hour fields remain null
 * so the UI displays "المعلومة غير متوفرة حاليًا".
 */
export const VERIFIED_MOROCCAN_COURTS_CATALOG: CourtRecord[] = [
  {
    id: 'tpi_rabat',
    name: 'المحكمة الابتدائية بالرباط',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'الرباط',
    address: 'قصر العدالة، حي الرياض، الرباط',
    phone: '0537738903',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بالرباط', 'الرباط'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ca_rabat',
    name: 'محكمة الاستئناف بالرباط',
    type: 'appeal',
    typeLabel: COURT_TYPE_LABELS.appeal,
    city: 'الرباط',
    address: 'شارع الإمام مالك، حي الرياض، الرباط',
    phone: '0537564202',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('محكمة الاستئناف بالرباط', 'الرباط'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_rabat',
    name: 'المحكمة الإدارية بالرباط',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'الرباط',
    address: 'شارع محمد الخامس / شارع مدغشقر، الرباط',
    phone: '0537762591',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بالرباط', 'الرباط'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_sale',
    name: 'المحكمة الابتدائية بسلا',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'سلا',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بسلا', 'سلا'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_temara',
    name: 'المحكمة الابتدائية بتمارة',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'تمارة',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بتمارة', 'تمارة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_casa_civil',
    name: 'المحكمة الابتدائية المدنية بالدار البيضاء',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'الدار البيضاء',
    address: null,
    phone: '0522495802',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية المدنية بالدار البيضاء', 'الدار البيضاء'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_casa_penal',
    name: 'المحكمة الابتدائية الزجرية بالدار البيضاء',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'الدار البيضاء',
    address: null,
    phone: '0522663848',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية الزجرية بالدار البيضاء', 'الدار البيضاء'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_casa_social',
    name: 'المحكمة الابتدائية الاجتماعية بالدار البيضاء',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'الدار البيضاء',
    address: null,
    phone: '0522938575',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية الاجتماعية بالدار البيضاء', 'الدار البيضاء'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ca_casa',
    name: 'محكمة الاستئناف بالدار البيضاء',
    type: 'appeal',
    typeLabel: COURT_TYPE_LABELS.appeal,
    city: 'الدار البيضاء',
    address: 'ساحة حب الملوك (بوشنتوف)، الدار البيضاء',
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('محكمة الاستئناف بالدار البيضاء', 'الدار البيضاء'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_casa',
    name: 'المحكمة التجارية بالدار البيضاء',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'الدار البيضاء',
    address: 'ابن امسيك، سيدي عثمان، 20670 الدار البيضاء',
    phone: '0522379886',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بالدار البيضاء', 'الدار البيضاء'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_mohammedia',
    name: 'المحكمة الابتدائية بالمحمدية',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'المحمدية',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بالمحمدية', 'المحمدية'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_marrakech',
    name: 'المحكمة الابتدائية بمراكش',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'مراكش',
    address: null,
    phone: '0524387204',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بمراكش', 'مراكش'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ca_marrakech',
    name: 'محكمة الاستئناف بمراكش',
    type: 'appeal',
    typeLabel: COURT_TYPE_LABELS.appeal,
    city: 'مراكش',
    address: 'شارع محمد الألفيدي، مراكش',
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('محكمة الاستئناف بمراكش', 'مراكش'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_marrakech',
    name: 'المحكمة التجارية بمراكش',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'مراكش',
    address: null,
    phone: '0524436947',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بمراكش', 'مراكش'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_marrakech',
    name: 'المحكمة الإدارية بمراكش',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'مراكش',
    address: null,
    phone: '0524387007',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بمراكش', 'مراكش'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_fes',
    name: 'المحكمة الابتدائية بفاس',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'فاس',
    address: null,
    phone: '0535641413',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بفاس', 'فاس'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ca_fes',
    name: 'محكمة الاستئناف بفاس',
    type: 'appeal',
    typeLabel: COURT_TYPE_LABELS.appeal,
    city: 'فاس',
    address: 'شارع علال بن عبد الله، فاس',
    phone: '0535623895',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('محكمة الاستئناف بفاس', 'فاس'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_fes',
    name: 'المحكمة التجارية بفاس',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'فاس',
    address: 'شارع أبي العلاء المعري، المدينة الجديدة، فاس',
    phone: '0535733308',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بفاس', 'فاس'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_fes',
    name: 'المحكمة الإدارية بفاس',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'فاس',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بفاس', 'فاس'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_meknes',
    name: 'المحكمة التجارية بمكناس',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'مكناس',
    address: null,
    phone: '0535521346',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بمكناس', 'مكناس'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_meknes',
    name: 'المحكمة الإدارية بمكناس',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'مكناس',
    address: null,
    phone: '0535525756',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بمكناس', 'مكناس'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_tanger',
    name: 'المحكمة الابتدائية بطنجة',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'طنجة',
    address: null,
    phone: '0539946536',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بطنجة', 'طنجة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ca_tanger',
    name: 'محكمة الاستئناف بطنجة',
    type: 'appeal',
    typeLabel: COURT_TYPE_LABELS.appeal,
    city: 'طنجة',
    address: 'ساحة موحا أوحمو الزياني، طنجة',
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('محكمة الاستئناف بطنجة', 'طنجة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_tanger',
    name: 'المحكمة التجارية بطنجة',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'طنجة',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بطنجة', 'طنجة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_tanger',
    name: 'المحكمة الإدارية بطنجة',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'طنجة',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بطنجة', 'طنجة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tpi_agadir',
    name: 'المحكمة الابتدائية بأكادير',
    type: 'primary',
    typeLabel: COURT_TYPE_LABELS.primary,
    city: 'أكادير',
    address: null,
    phone: '0528826588',
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الابتدائية بأكادير', 'أكادير'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ca_agadir',
    name: 'محكمة الاستئناف بأكادير',
    type: 'appeal',
    typeLabel: COURT_TYPE_LABELS.appeal,
    city: 'أكادير',
    address: 'شارع الجيش الملكي، حي الروضة، أكادير',
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('محكمة الاستئناف بأكادير', 'أكادير'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_agadir',
    name: 'المحكمة التجارية بأكادير',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'أكادير',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بأكادير', 'أكادير'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_agadir',
    name: 'المحكمة الإدارية بأكادير',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'أكادير',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بأكادير', 'أكادير'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'tc_oujda',
    name: 'المحكمة التجارية بوجدة',
    type: 'commercial',
    typeLabel: COURT_TYPE_LABELS.commercial,
    city: 'وجدة',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة التجارية بوجدة', 'وجدة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'ta_oujda',
    name: 'المحكمة الإدارية بوجدة',
    type: 'administrative',
    typeLabel: COURT_TYPE_LABELS.administrative,
    city: 'وجدة',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('المحكمة الإدارية بوجدة', 'وجدة'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'jc_tiflet',
    name: 'مركز القاضي المقيم بتيفلت',
    type: 'judicial_center',
    typeLabel: COURT_TYPE_LABELS.judicial_center,
    city: 'تيفلت',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('مركز القاضي المقيم بتيفلت', 'تيفلت'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
  {
    id: 'jc_azemmour',
    name: 'مركز القاضي المقيم بأزمور',
    type: 'judicial_center',
    typeLabel: COURT_TYPE_LABELS.judicial_center,
    city: 'أزمور',
    address: null,
    phone: null,
    workingHours: null,
    googleMapsUrl: buildGoogleMapsCourtUrl('مركز القاضي المقيم بأزمور', 'أزمور'),
    officialSourceUrl: MAHAKIM_OFFICIAL_PORTAL_URL,
    sourceOrigin: 'mahakim_catalog',
  },
];
