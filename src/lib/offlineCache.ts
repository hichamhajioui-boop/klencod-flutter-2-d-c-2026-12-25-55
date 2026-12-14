import type {
  Article,
  Category,
  Law,
  LawArchiveVersion,
  LegalUpdate,
  NotificationPreferenceMode,
  ReadingPosition,
  SavedCourt,
} from '../types/legal';

const VISITED_LAWS_KEY = 'qanouni_visited_laws_v1';
const VISITED_ARTICLES_KEY = 'qanouni_visited_articles_v1';
const CORPUS_SNAPSHOT_KEY = 'qanouni_corpus_snapshot_v2';
const READING_POSITIONS_KEY = 'qanouni_reading_positions_v1';
const SEEN_UPDATES_KEY = 'qanouni_seen_updates_v1';
const GUEST_FOLLOWED_LAWS_KEY = 'qanouni_guest_followed_laws_v1';
const NOTIFIED_UPDATES_KEY = 'qanouni_notified_updates_v1';
const NOTIFICATION_PREF_KEY = 'qanouni_notification_pref_v1';
const LAST_PUSH_BATCH_KEY = 'qanouni_last_push_batch_v1';
const SAVED_COURTS_KEY = 'qanouni_saved_courts_v1';

export interface CorpusSnapshot {
  categories: Category[];
  laws: Law[];
  articles: Article[];
  updates: LegalUpdate[];
  versions: LawArchiveVersion[];
  cachedAt: string;
}

export interface OfflineStorageStats {
  lawsBytes: number;
  articlesBytes: number;
  corpusSnapshotBytes: number;
  downloadedContentBytes: number;
  totalAppOfflineBytes: number;
  lawsCount: number;
  articlesCount: number;
  perLawBytes: Record<string, number>;
  perLawArticleCounts: Record<string, number>;
}

export function getUtf8ByteLength(value: string): number {
  try {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(value).length;
    }
    return new Blob([value]).size;
  } catch {
    return value.length * 2;
  }
}

export function formatArabicBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 بايت';
  if (bytes < 1024) return `${bytes} بايت`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} ك.ب`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} م.ب`;
}

export function saveCorpusSnapshot(snapshot: CorpusSnapshot): void {
  try {
    localStorage.setItem(CORPUS_SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCorpusSnapshot(): CorpusSnapshot | null {
  try {
    const raw = localStorage.getItem(CORPUS_SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CorpusSnapshot;
  } catch {
    return null;
  }
}

export function markLawVisitedOffline(law: Law): void {
  try {
    const existing = getVisitedLawsOffline();
    const updated = { ...existing, [law.id]: law };
    localStorage.setItem(VISITED_LAWS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function markArticleVisitedOffline(article: Article): void {
  try {
    const existing = getVisitedArticlesOffline();
    const updated = { ...existing, [article.id]: article };
    localStorage.setItem(VISITED_ARTICLES_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function saveLawBundleOffline(law: Law, lawArticles: Article[]): {
  laws: Record<string, Law>;
  articles: Record<string, Article>;
} {
  const existingLaws = getVisitedLawsOffline();
  const updatedLaws = { ...existingLaws, [law.id]: law };
  const existingArticles = getVisitedArticlesOffline();
  const updatedArticles = { ...existingArticles };
  for (const art of lawArticles) {
    updatedArticles[art.id] = art;
  }
  try {
    localStorage.setItem(VISITED_LAWS_KEY, JSON.stringify(updatedLaws));
    localStorage.setItem(VISITED_ARTICLES_KEY, JSON.stringify(updatedArticles));
  } catch {
    // ignore
  }
  return { laws: updatedLaws, articles: updatedArticles };
}

export function saveLawsPackOffline(
  lawsList: Law[],
  allArticles: Article[]
): {
  laws: Record<string, Law>;
  articles: Record<string, Article>;
} {
  const existingLaws = getVisitedLawsOffline();
  const updatedLaws = { ...existingLaws };
  const lawIdSet = new Set<string>();
  for (const l of lawsList) {
    updatedLaws[l.id] = l;
    lawIdSet.add(l.id);
  }
  const existingArticles = getVisitedArticlesOffline();
  const updatedArticles = { ...existingArticles };
  for (const art of allArticles) {
    if (lawIdSet.has(art.law_id)) {
      updatedArticles[art.id] = art;
    }
  }
  try {
    localStorage.setItem(VISITED_LAWS_KEY, JSON.stringify(updatedLaws));
    localStorage.setItem(VISITED_ARTICLES_KEY, JSON.stringify(updatedArticles));
  } catch {
    // ignore
  }
  return { laws: updatedLaws, articles: updatedArticles };
}

export function removeLawFromOfflineCache(lawId: string): {
  laws: Record<string, Law>;
  articles: Record<string, Article>;
} {
  const existingLaws = getVisitedLawsOffline();
  const updatedLaws: Record<string, Law> = {};
  for (const [id, law] of Object.entries(existingLaws)) {
    if (id !== lawId) updatedLaws[id] = law;
  }

  const existingArticles = getVisitedArticlesOffline();
  const updatedArticles: Record<string, Article> = {};
  for (const [id, art] of Object.entries(existingArticles)) {
    if (art.law_id !== lawId) updatedArticles[id] = art;
  }

  try {
    localStorage.setItem(VISITED_LAWS_KEY, JSON.stringify(updatedLaws));
    localStorage.setItem(VISITED_ARTICLES_KEY, JSON.stringify(updatedArticles));
  } catch {
    // ignore
  }
  return { laws: updatedLaws, articles: updatedArticles };
}

export function clearVisitedOfflineCache(): void {
  try {
    localStorage.removeItem(VISITED_LAWS_KEY);
    localStorage.removeItem(VISITED_ARTICLES_KEY);
  } catch {
    // ignore
  }
}

export function getVisitedLawsOffline(): Record<string, Law> {
  try {
    const raw = localStorage.getItem(VISITED_LAWS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Law>) : {};
  } catch {
    return {};
  }
}

export function getVisitedArticlesOffline(): Record<string, Article> {
  try {
    const raw = localStorage.getItem(VISITED_ARTICLES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Article>) : {};
  } catch {
    return {};
  }
}

export function computeOfflineStorageStats(): OfflineStorageStats {
  try {
    const rawLaws = localStorage.getItem(VISITED_LAWS_KEY) ?? '';
    const rawArticles = localStorage.getItem(VISITED_ARTICLES_KEY) ?? '';
    const rawSnapshot = localStorage.getItem(CORPUS_SNAPSHOT_KEY) ?? '';
    const rawPositions = localStorage.getItem(READING_POSITIONS_KEY) ?? '';

    const lawsBytes = rawLaws ? getUtf8ByteLength(rawLaws) : 0;
    const articlesBytes = rawArticles ? getUtf8ByteLength(rawArticles) : 0;
    const corpusSnapshotBytes = rawSnapshot ? getUtf8ByteLength(rawSnapshot) : 0;
    const positionsBytes = rawPositions ? getUtf8ByteLength(rawPositions) : 0;

    const lawsMap = rawLaws ? (JSON.parse(rawLaws) as Record<string, Law>) : {};
    const articlesMap = rawArticles ? (JSON.parse(rawArticles) as Record<string, Article>) : {};

    const perLawBytes: Record<string, number> = {};
    const perLawArticleCounts: Record<string, number> = {};

    for (const [lawId, law] of Object.entries(lawsMap)) {
      perLawBytes[lawId] = getUtf8ByteLength(JSON.stringify(law));
      perLawArticleCounts[lawId] = 0;
    }

    for (const art of Object.values(articlesMap)) {
      perLawBytes[art.law_id] = (perLawBytes[art.law_id] ?? 0) + getUtf8ByteLength(JSON.stringify(art));
      perLawArticleCounts[art.law_id] = (perLawArticleCounts[art.law_id] ?? 0) + 1;
    }

    return {
      lawsBytes,
      articlesBytes,
      corpusSnapshotBytes,
      downloadedContentBytes: lawsBytes + articlesBytes,
      totalAppOfflineBytes: lawsBytes + articlesBytes + corpusSnapshotBytes + positionsBytes,
      lawsCount: Object.keys(lawsMap).length,
      articlesCount: Object.keys(articlesMap).length,
      perLawBytes,
      perLawArticleCounts,
    };
  } catch {
    return {
      lawsBytes: 0,
      articlesBytes: 0,
      corpusSnapshotBytes: 0,
      downloadedContentBytes: 0,
      totalAppOfflineBytes: 0,
      lawsCount: 0,
      articlesCount: 0,
      perLawBytes: {},
      perLawArticleCounts: {},
    };
  }
}

export function saveReadingPosition(position: ReadingPosition): void {
  try {
    const raw = localStorage.getItem(READING_POSITIONS_KEY);
    const map: Record<string, ReadingPosition> = raw ? JSON.parse(raw) : {};
    map[position.lawId] = position;
    localStorage.setItem(READING_POSITIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getReadingPosition(lawId: string): ReadingPosition | null {
  try {
    const raw = localStorage.getItem(READING_POSITIONS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ReadingPosition>;
    return map[lawId] ?? null;
  } catch {
    return null;
  }
}

export function getSeenUpdateIds(userId: string): string[] {
  try {
    const raw = localStorage.getItem(`${SEEN_UPDATES_KEY}_${userId}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function markUpdatesSeen(userId: string, updateIds: string[]): string[] {
  try {
    const existing = new Set(getSeenUpdateIds(userId));
    for (const id of updateIds) existing.add(id);
    const merged = Array.from(existing);
    localStorage.setItem(`${SEEN_UPDATES_KEY}_${userId}`, JSON.stringify(merged));
    return merged;
  } catch {
    return updateIds;
  }
}

export function getGuestFollowedLawIds(): string[] {
  try {
    const raw = localStorage.getItem(GUEST_FOLLOWED_LAWS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function setGuestFollowedLawIds(lawIds: string[]): void {
  try {
    localStorage.setItem(GUEST_FOLLOWED_LAWS_KEY, JSON.stringify(Array.from(new Set(lawIds))));
  } catch {
    // ignore
  }
}

export function getNotificationPreference(scopeKey: string): NotificationPreferenceMode {
  try {
    const raw = localStorage.getItem(`${NOTIFICATION_PREF_KEY}_${scopeKey}`);
    if (raw === 'major_only' || raw === 'all_followed' || raw === 'in_app_only') {
      return raw;
    }
    return 'major_only';
  } catch {
    return 'major_only';
  }
}

export function setNotificationPreferenceStorage(
  scopeKey: string,
  mode: NotificationPreferenceMode
): void {
  try {
    localStorage.setItem(`${NOTIFICATION_PREF_KEY}_${scopeKey}`, mode);
  } catch {
    // ignore
  }
}

export function getNotifiedUpdateIds(scopeKey: string): string[] {
  try {
    const raw = localStorage.getItem(`${NOTIFIED_UPDATES_KEY}_${scopeKey}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function markUpdatesNotified(scopeKey: string, updateIds: string[]): string[] {
  try {
    const existing = new Set(getNotifiedUpdateIds(scopeKey));
    for (const id of updateIds) existing.add(id);
    const merged = Array.from(existing);
    localStorage.setItem(`${NOTIFIED_UPDATES_KEY}_${scopeKey}`, JSON.stringify(merged));
    return merged;
  } catch {
    return updateIds;
  }
}

export function getLastPushBatchTimestamp(scopeKey: string): number {
  try {
    const raw = localStorage.getItem(`${LAST_PUSH_BATCH_KEY}_${scopeKey}`);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

export function setLastPushBatchTimestamp(scopeKey: string, timestampMs: number): void {
  try {
    localStorage.setItem(`${LAST_PUSH_BATCH_KEY}_${scopeKey}`, String(timestampMs));
  } catch {
    // ignore
  }
}

export function getSavedCourtsStorage(scopeKey: string): SavedCourt[] {
  try {
    const raw = localStorage.getItem(`${SAVED_COURTS_KEY}_${scopeKey}`);
    return raw ? (JSON.parse(raw) as SavedCourt[]) : [];
  } catch {
    return [];
  }
}

export function setSavedCourtsStorage(scopeKey: string, courts: SavedCourt[]): void {
  try {
    localStorage.setItem(`${SAVED_COURTS_KEY}_${scopeKey}`, JSON.stringify(courts));
  } catch {
    // ignore
  }
}

export function clearAllUserLocalData(scopeKey: string): void {
  try {
    localStorage.removeItem(VISITED_LAWS_KEY);
    localStorage.removeItem(VISITED_ARTICLES_KEY);
    localStorage.removeItem(READING_POSITIONS_KEY);
    localStorage.removeItem(GUEST_FOLLOWED_LAWS_KEY);
    localStorage.removeItem(`${SEEN_UPDATES_KEY}_${scopeKey}`);
    localStorage.removeItem(`${NOTIFIED_UPDATES_KEY}_${scopeKey}`);
    localStorage.removeItem(`${NOTIFICATION_PREF_KEY}_${scopeKey}`);
    localStorage.removeItem(`${LAST_PUSH_BATCH_KEY}_${scopeKey}`);
    localStorage.removeItem(`${SAVED_COURTS_KEY}_${scopeKey}`);
  } catch {
    // ignore
  }
}
