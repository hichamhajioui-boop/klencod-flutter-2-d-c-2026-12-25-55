import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  SEED_ARTICLES,
  SEED_CATEGORIES,
  SEED_LAWS,
  SEED_LAW_VERSIONS,
  SEED_LEGAL_UPDATES,
} from '../data/moroccanLawsSeed';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  clearAllUserLocalData,
  clearVisitedOfflineCache,
  computeOfflineStorageStats,
  getGuestFollowedLawIds,
  getLastPushBatchTimestamp,
  getNotificationPreference,
  getNotifiedUpdateIds,
  getSavedCourtsStorage,
  getSeenUpdateIds,
  getVisitedArticlesOffline,
  getVisitedLawsOffline,
  loadCorpusSnapshot,
  markArticleVisitedOffline,
  markLawVisitedOffline,
  markUpdatesNotified,
  markUpdatesSeen,
  removeLawFromOfflineCache,
  saveCorpusSnapshot,
  saveLawBundleOffline,
  saveLawsPackOffline,
  setGuestFollowedLawIds,
  setLastPushBatchTimestamp,
  setNotificationPreferenceStorage,
  setSavedCourtsStorage,
  type OfflineStorageStats,
} from '../lib/offlineCache';
import {
  dispatchLawUpdateNotification,
  getNotificationPermissionState,
  requestNotificationPermission,
  type BrowserNotificationPermission,
} from '../lib/notifications';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type {
  Article,
  AssistantConversation,
  AssistantMessage,
  Category,
  CourtRecord,
  FollowedLaw,
  FontScale,
  Law,
  LawArchiveVersion,
  LawStatus,
  LegalUpdate,
  NotificationPreferenceMode,
  SavedArticle,
  SavedCourt,
  ThemeMode,
  UpdateImportance,
} from '../types/legal';

export type ToastVariant = 'info' | 'success' | 'error';

interface AdminLawUpdateInput {
  lawId: string;
  articleId?: string;
  newStatus: LawStatus;
  officialReference: string;
  updateTitle: string;
  changeSummary: string;
  newArticleText?: string;
  importance?: UpdateImportance;
}

interface AppContextValue {
  categories: Category[];
  laws: Law[];
  articles: Article[];
  legalUpdates: LegalUpdate[];
  lawVersions: LawArchiveVersion[];
  corpusLoading: boolean;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  savedArticles: SavedArticle[];
  savedCourts: SavedCourt[];
  toggleSaveCourt: (court: Pick<CourtRecord, 'id' | 'placeId' | 'name' | 'type' | 'typeLabel' | 'city' | 'officialSourceUrl'>) => void;
  isCourtSaved: (courtId: string) => boolean;
  followedLaws: FollowedLaw[];
  followedUpdates: LegalUpdate[];
  unreadFollowedUpdatesCount: number;
  seenUpdateIds: string[];
  markFollowedUpdatesSeen: (updateIds?: string[]) => void;
  notificationPreference: NotificationPreferenceMode;
  setNotificationPreference: (mode: NotificationPreferenceMode) => void;
  notificationPermission: BrowserNotificationPermission;
  enableDeviceNotifications: () => Promise<boolean>;
  conversations: AssistantConversation[];
  messages: AssistantMessage[];
  visitedLaws: Record<string, Law>;
  visitedArticles: Record<string, Article>;
  isOnline: boolean;
  offlineStorageStats: OfflineStorageStats;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
  toggleDark: () => void;
  articleFontSize: FontScale;
  setArticleFontSize: (scale: FontScale) => void;
  toggleArticleFontSize: () => void;
  triggerHaptic: (kind?: 'tap' | 'success' | 'error') => void;
  recordLawVisit: (law: Law) => void;
  recordArticleVisit: (article: Article) => void;
  saveLawForOffline: (law: Law, lawArticles: Article[]) => void;
  saveImportantLawsOfflinePack: () => void;
  removeLawOffline: (lawId: string) => void;
  clearOfflineCache: () => void;
  toggleSaveArticle: (articleId: string, folder?: string) => Promise<void>;
  updateSavedArticleMeta: (articleId: string, folder: string, note: string) => Promise<void>;
  toggleFollowLaw: (lawId: string) => Promise<void>;
  createConversation: (title: string) => Promise<string | null>;
  saveAssistantMessage: (
    conversationId: string,
    role: 'user' | 'assistant',
    content: string,
    citedArticleIds: string[]
  ) => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (name: string, email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resendVerification: () => Promise<void>;
  deleteAccountAndData: (passwordForReauth?: string) => Promise<void>;
  clearAllLocalData: () => void;
  seedFirestoreAsAdmin: () => Promise<void>;
  publishLawUpdateAsAdmin: (input: AdminLawUpdateInput) => Promise<void>;
  firestoreSynced: boolean;
  toastMessage: string | null;
  toastVariant: ToastVariant;
  showToast: (msg: string, variant?: ToastVariant) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_MODE_KEY = 'qanouni_theme_mode_v2';
const FONT_SIZE_KEY = 'qanouni_article_font_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [laws, setLaws] = useState<Law[]>(SEED_LAWS);
  const [articles, setArticles] = useState<Article[]>(SEED_ARTICLES);
  const [legalUpdates, setLegalUpdates] = useState<LegalUpdate[]>(SEED_LEGAL_UPDATES);
  const [lawVersions, setLawVersions] = useState<LawArchiveVersion[]>(SEED_LAW_VERSIONS);
  const [corpusLoading, setCorpusLoading] = useState(true);
  const [firestoreSynced, setFirestoreSynced] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [savedArticles, setSavedArticles] = useState<SavedArticle[]>([]);
  const [savedCourts, setSavedCourts] = useState<SavedCourt[]>(() =>
    getSavedCourtsStorage('guest')
  );
  const [firestoreFollowedLaws, setFirestoreFollowedLaws] = useState<FollowedLaw[]>([]);
  const [guestFollowedLawIds, setGuestFollowedLawIdsState] = useState<string[]>(() =>
    getGuestFollowedLawIds()
  );
  const [seenUpdateIds, setSeenUpdateIds] = useState<string[]>(() => getSeenUpdateIds('guest'));
  const [notifiedUpdateIds, setNotifiedUpdateIds] = useState<string[]>(() =>
    getNotifiedUpdateIds('guest')
  );
  const [notificationPreference, setNotificationPreferenceState] =
    useState<NotificationPreferenceMode>(() => getNotificationPreference('guest'));
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermissionState());
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);

  const isOnline = useOnlineStatus();
  const [visitedLaws, setVisitedLaws] = useState<Record<string, Law>>(() => getVisitedLawsOffline());
  const [visitedArticles, setVisitedArticles] = useState<Record<string, Article>>(() =>
    getVisitedArticlesOffline()
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');

  const triggerHaptic = useCallback((kind: 'tap' | 'success' | 'error' = 'tap') => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (kind === 'success') {
          navigator.vibrate([16, 30, 18]);
        } else if (kind === 'error') {
          navigator.vibrate([28, 35, 28]);
        } else {
          navigator.vibrate(10);
        }
      }
    } catch {
      // ignore on unsupported devices
    }
  }, []);

  const showToast = useCallback(
    (msg: string, variant: ToastVariant = 'info') => {
      setToastVariant(variant);
      setToastMessage(msg);
      if (variant === 'success') triggerHaptic('success');
      if (variant === 'error') triggerHaptic('error');
    },
    [triggerHaptic]
  );

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_MODE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
      const legacy = localStorage.getItem('qanouni_theme_v1');
      if (legacy === 'dark' || legacy === 'light') return legacy;
      return 'system';
    } catch {
      return 'system';
    }
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    try {
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemPrefersDark);

  const [articleFontSize, setArticleFontSizeState] = useState<FontScale>(() => {
    try {
      const saved = localStorage.getItem(FONT_SIZE_KEY);
      if (saved === 'small') return 'small';
      if (saved === 'large' || saved === 'xlarge') return 'large';
      return 'medium';
    } catch {
      return 'medium';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.dataset.fontScale = articleFontSize;
  }, [articleFontSize]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const toggleDark = useCallback(() => {
    setThemeMode(isDark ? 'light' : 'dark');
  }, [isDark, setThemeMode]);

  const setArticleFontSize = useCallback((scale: FontScale) => {
    setArticleFontSizeState(scale);
    document.documentElement.dataset.fontScale = scale;
    try {
      localStorage.setItem(FONT_SIZE_KEY, scale);
    } catch {
      // ignore
    }
  }, []);

  const toggleArticleFontSize = useCallback(() => {
    setArticleFontSizeState((prev) => {
      const next: FontScale = prev === 'small' ? 'medium' : prev === 'medium' ? 'large' : 'small';
      document.documentElement.dataset.fontScale = next;
      try {
        localStorage.setItem(FONT_SIZE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const isAdmin = useMemo(() => {
    return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
  }, [user]);

  const scopeKey = user ? user.uid : 'guest';

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      const nextScope = currentUser ? currentUser.uid : 'guest';
      setSeenUpdateIds(getSeenUpdateIds(nextScope));
      setNotifiedUpdateIds(getNotifiedUpdateIds(nextScope));
      setNotificationPreferenceState(getNotificationPreference(nextScope));
      setSavedCourts(getSavedCourtsStorage(nextScope));
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const followedLaws = useMemo<FollowedLaw[]>(() => {
    if (user) return firestoreFollowedLaws;
    return guestFollowedLawIds.map((lawId) => ({
      id: `guest_${lawId}`,
      user_id: 'guest',
      law_id: lawId,
      created_at: '2025-01-01T00:00:00.000Z',
    }));
  }, [user, firestoreFollowedLaws, guestFollowedLawIds]);

  // Load public legal corpus from Firestore; merge with curated expanded seed if Firestore has fewer entries
  useEffect(() => {
    let cancelled = false;

    async function loadCorpus() {
      const cached = loadCorpusSnapshot();
      if (
        cached &&
        cached.laws.length >= SEED_LAWS.length &&
        cached.categories.length >= SEED_CATEGORIES.length &&
        !cancelled
      ) {
        setCategories(cached.categories);
        setLaws(cached.laws);
        setArticles(cached.articles);
        setLegalUpdates(cached.updates);
        if (Array.isArray(cached.versions) && cached.versions.length > 0) {
          setLawVersions(cached.versions);
        }
      }

      try {
        const [catSnap, lawSnap, artSnap, updSnap, verSnap] = await Promise.all([
          getDocs(collection(db, 'categories')),
          getDocs(collection(db, 'laws')),
          getDocs(collection(db, 'articles')),
          getDocs(collection(db, 'legal_updates')),
          getDocs(collection(db, 'law_versions')),
        ]);

        if (cancelled) return;

        if (!catSnap.empty && !lawSnap.empty && !artSnap.empty) {
          const loadedCats = catSnap.docs.map((d) => d.data() as Category);
          const loadedLaws = lawSnap.docs.map((d) => d.data() as Law);
          const loadedArts = artSnap.docs.map((d) => d.data() as Article);
          const loadedUpds = updSnap.empty
            ? SEED_LEGAL_UPDATES
            : updSnap.docs.map((d) => d.data() as LegalUpdate);
          const loadedVers = verSnap.empty
            ? SEED_LAW_VERSIONS
            : verSnap.docs.map((d) => d.data() as LawArchiveVersion);

          const isUpToDate =
            loadedCats.length >= SEED_CATEGORIES.length &&
            loadedLaws.length >= SEED_LAWS.length &&
            loadedArts.length >= SEED_ARTICLES.length &&
            loadedVers.length >= SEED_LAW_VERSIONS.length;

          if (isUpToDate) {
            setCategories(loadedCats);
            setLaws(loadedLaws);
            setArticles(loadedArts);
            setLegalUpdates(loadedUpds);
            setLawVersions(loadedVers);
            setFirestoreSynced(true);
            saveCorpusSnapshot({
              categories: loadedCats,
              laws: loadedLaws,
              articles: loadedArts,
              updates: loadedUpds,
              versions: loadedVers,
              cachedAt: new Date().toISOString(),
            });
          } else {
            // Keep expanded seed active until admin syncs new laws to Firestore
            setFirestoreSynced(false);
            saveCorpusSnapshot({
              categories: SEED_CATEGORIES,
              laws: SEED_LAWS,
              articles: SEED_ARTICLES,
              updates: SEED_LEGAL_UPDATES,
              versions: SEED_LAW_VERSIONS,
              cachedAt: new Date().toISOString(),
            });
          }
        } else {
          setFirestoreSynced(false);
          saveCorpusSnapshot({
            categories: SEED_CATEGORIES,
            laws: SEED_LAWS,
            articles: SEED_ARTICLES,
            updates: SEED_LEGAL_UPDATES,
            versions: SEED_LAW_VERSIONS,
            cachedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.warn('Using local offline legal corpus:', err);
      } finally {
        if (!cancelled) setCorpusLoading(false);
      }
    }

    void loadCorpus();
    return () => {
      cancelled = true;
    };
  }, []);

  const seedFirestoreAsAdmin = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const writes: Array<{ path: [string, string]; data: unknown }> = [
        ...SEED_CATEGORIES.map((c) => ({ path: ['categories', c.id] as [string, string], data: c })),
        ...SEED_LAWS.map((l) => ({ path: ['laws', l.id] as [string, string], data: l })),
        ...SEED_ARTICLES.map((a) => ({ path: ['articles', a.id] as [string, string], data: a })),
        ...SEED_LEGAL_UPDATES.map((u) => ({ path: ['legal_updates', u.id] as [string, string], data: u })),
        ...SEED_LAW_VERSIONS.map((v) => ({ path: ['law_versions', v.id] as [string, string], data: v })),
      ];

      for (let i = 0; i < writes.length; i += 400) {
        const chunk = writes.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.set(doc(db, item.path[0], item.path[1]), item.data);
        }
        await batch.commit();
      }

      setCategories(SEED_CATEGORIES);
      setLaws(SEED_LAWS);
      setArticles(SEED_ARTICLES);
      setLegalUpdates(SEED_LEGAL_UPDATES);
      setLawVersions(SEED_LAW_VERSIONS);
      setFirestoreSynced(true);
      saveCorpusSnapshot({
        categories: SEED_CATEGORIES,
        laws: SEED_LAWS,
        articles: SEED_ARTICLES,
        updates: SEED_LEGAL_UPDATES,
        versions: SEED_LAW_VERSIONS,
        cachedAt: new Date().toISOString(),
      });
      showToast('تمت مزامنة جميع القوانين والأرشيف مع Firestore بنجاح', 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'categories/laws/articles');
    }
  }, [isAdmin, showToast]);

  const publishLawUpdateAsAdmin = useCallback(
    async (input: AdminLawUpdateInput) => {
      if (!isAdmin) return;
      const targetLaw = laws.find((l) => l.id === input.lawId);
      if (!targetLaw) return;

      const today = new Date().toISOString().slice(0, 10);
      const targetArticle = input.articleId
        ? articles.find((a) => a.id === input.articleId)
        : undefined;

      const versionId = `ver_${input.lawId}_${Date.now()}`;
      const updateId = `upd_${input.lawId}_${Date.now()}`;

      const archiveDoc: LawArchiveVersion = {
        id: versionId,
        law_id: targetLaw.id,
        ...(targetArticle ? { article_id: targetArticle.id, article_number: targetArticle.article_number } : {}),
        version_label: `أرشيف ما قبل تحديث ${today}`,
        change_summary: input.changeSummary.trim(),
        previous_text: targetArticle ? targetArticle.original_text : targetLaw.summary_ar,
        new_text: input.newArticleText?.trim() || input.changeSummary.trim(),
        official_reference: input.officialReference.trim() || targetLaw.official_reference,
        archived_at: today,
        source_url: targetLaw.official_source_url,
      };

      const updateDocEntry: LegalUpdate = {
        id: updateId,
        law_id: targetLaw.id,
        title: input.updateTitle.trim(),
        change_summary: input.changeSummary.trim(),
        published_at: today,
        source_url: targetLaw.official_source_url,
        importance: input.importance ?? 'major',
      };

      const updatedLaw: Law = {
        ...targetLaw,
        status: input.newStatus,
        last_updated_at: today,
        official_reference: input.officialReference.trim() || targetLaw.official_reference,
      };

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'law_versions', archiveDoc.id), archiveDoc);
        batch.set(doc(db, 'legal_updates', updateDocEntry.id), updateDocEntry);
        batch.set(doc(db, 'laws', updatedLaw.id), updatedLaw);

        let updatedArticlesList = articles;
        if (targetArticle && input.newArticleText?.trim()) {
          const updatedArticle: Article = {
            ...targetArticle,
            original_text: input.newArticleText.trim(),
            official_reference: input.officialReference.trim() || targetArticle.official_reference,
          };
          batch.set(doc(db, 'articles', updatedArticle.id), updatedArticle);
          updatedArticlesList = articles.map((a) =>
            a.id === updatedArticle.id ? updatedArticle : a
          );
          setArticles(updatedArticlesList);
        }

        await batch.commit();

        const nextLaws = laws.map((l) => (l.id === updatedLaw.id ? updatedLaw : l));
        const nextUpdates = [updateDocEntry, ...legalUpdates];
        const nextVersions = [archiveDoc, ...lawVersions];
        setLaws(nextLaws);
        setLegalUpdates(nextUpdates);
        setLawVersions(nextVersions);
        saveCorpusSnapshot({
          categories,
          laws: nextLaws,
          articles: updatedArticlesList,
          updates: nextUpdates,
          versions: nextVersions,
          cachedAt: new Date().toISOString(),
        });
        showToast('تم حفظ النسخة السابقة في الأرشيف ونشر التحديث للمتابعين', 'success');
      } catch (error) {
        showToast('تعذر نشر التحديث في قاعدة البيانات', 'error');
        handleFirestoreError(error, OperationType.WRITE, `laws/${targetLaw.id}`);
      }
    },
    [isAdmin, laws, articles, categories, legalUpdates, lawVersions, showToast]
  );

  useEffect(() => {
    if (isAdmin && !corpusLoading && !firestoreSynced) {
      void seedFirestoreAsAdmin();
    }
  }, [isAdmin, corpusLoading, firestoreSynced, seedFirestoreAsAdmin]);

  useEffect(() => {
    const unsubUpdates = onSnapshot(
      collection(db, 'legal_updates'),
      (snap) => {
        if (snap.empty) return;
        const remote = snap.docs.map((d) => d.data() as LegalUpdate);
        if (remote.length >= SEED_LEGAL_UPDATES.length) {
          setLegalUpdates(remote);
        } else {
          const remoteIds = new Set(remote.map((r) => r.id));
          setLegalUpdates([
            ...remote,
            ...SEED_LEGAL_UPDATES.filter((s) => !remoteIds.has(s.id)),
          ]);
        }
      },
      () => {
        // Offline or network transient; rely on cached/seed updates
      }
    );

    const unsubVersions = onSnapshot(
      collection(db, 'law_versions'),
      (snap) => {
        if (snap.empty) return;
        const remote = snap.docs.map((d) => d.data() as LawArchiveVersion);
        if (remote.length >= SEED_LAW_VERSIONS.length) {
          setLawVersions(remote);
        } else {
          const remoteIds = new Set(remote.map((r) => r.id));
          setLawVersions([
            ...remote,
            ...SEED_LAW_VERSIONS.filter((s) => !remoteIds.has(s.id)),
          ]);
        }
      },
      () => {
        // Offline or network transient
      }
    );

    return () => {
      unsubUpdates();
      unsubVersions();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setSavedArticles([]);
      setFirestoreFollowedLaws([]);
      setConversations([]);
      setMessages([]);
      return;
    }

    const qSaved = query(collection(db, 'saved_articles'), where('user_id', '==', user.uid));
    const unsubSaved = onSnapshot(
      qSaved,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            user_id: String(data.user_id),
            article_id: String(data.article_id),
            folder: typeof data.folder === 'string' ? data.folder : 'عام',
            note: typeof data.note === 'string' ? data.note : '',
            created_at: data.created_at?.toDate ? data.created_at.toDate().toISOString() : new Date().toISOString(),
          } satisfies SavedArticle;
        });
        setSavedArticles(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'saved_articles');
      }
    );

    const qFollowed = query(collection(db, 'followed_laws'), where('user_id', '==', user.uid));
    const unsubFollowed = onSnapshot(
      qFollowed,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            user_id: String(data.user_id),
            law_id: String(data.law_id),
            created_at: data.created_at?.toDate ? data.created_at.toDate().toISOString() : new Date().toISOString(),
          } satisfies FollowedLaw;
        });
        setFirestoreFollowedLaws(list);

        // Migrate any guest-followed laws cleanly into Firestore on sign-in
        const pendingGuestIds = getGuestFollowedLawIds();
        if (pendingGuestIds.length > 0) {
          const existingSet = new Set(list.map((f) => f.law_id));
          const toSync = pendingGuestIds.filter((lid) => !existingSet.has(lid));
          if (toSync.length > 0) {
            const batch = writeBatch(db);
            for (const lawId of toSync) {
              const docId = `${user.uid}_${lawId}`;
              batch.set(doc(db, 'followed_laws', docId), {
                id: docId,
                user_id: user.uid,
                law_id: lawId,
                created_at: serverTimestamp(),
              });
            }
            void batch.commit().then(() => {
              setGuestFollowedLawIds([]);
              setGuestFollowedLawIdsState([]);
            }).catch(() => {
              // ignore transient sync errors
            });
          } else {
            setGuestFollowedLawIds([]);
            setGuestFollowedLawIdsState([]);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'followed_laws');
      }
    );

    const qConvs = query(collection(db, 'assistant_conversations'), where('user_id', '==', user.uid));
    const unsubConvs = onSnapshot(
      qConvs,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            user_id: String(data.user_id),
            title: data.title ? String(data.title) : undefined,
            created_at: data.created_at?.toDate ? data.created_at.toDate().toISOString() : new Date().toISOString(),
          } satisfies AssistantConversation;
        });
        list.sort((a, b) => b.created_at.localeCompare(a.created_at));
        setConversations(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'assistant_conversations');
      }
    );

    const qMsgs = query(collection(db, 'assistant_messages'), where('user_id', '==', user.uid));
    const unsubMsgs = onSnapshot(
      qMsgs,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            conversation_id: String(data.conversation_id),
            user_id: String(data.user_id),
            role: data.role === 'assistant' ? 'assistant' : 'user',
            content: String(data.content),
            cited_article_ids: Array.isArray(data.cited_article_ids) ? data.cited_article_ids.map(String) : [],
            created_at: data.created_at?.toDate ? data.created_at.toDate().toISOString() : new Date().toISOString(),
          } satisfies AssistantMessage;
        });
        list.sort((a, b) => a.created_at.localeCompare(b.created_at));
        setMessages(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'assistant_messages');
      }
    );

    return () => {
      unsubSaved();
      unsubFollowed();
      unsubConvs();
      unsubMsgs();
    };
  }, [authReady, user]);

  const recordLawVisit = useCallback((law: Law) => {
    markLawVisitedOffline(law);
    setVisitedLaws((prev) => ({ ...prev, [law.id]: law }));
  }, []);

  const recordArticleVisit = useCallback((article: Article) => {
    markArticleVisitedOffline(article);
    setVisitedArticles((prev) => ({ ...prev, [article.id]: article }));
  }, []);

  const saveLawForOffline = useCallback(
    (law: Law, lawArticles: Article[]) => {
      const next = saveLawBundleOffline(law, lawArticles);
      setVisitedLaws(next.laws);
      setVisitedArticles(next.articles);
      showToast(`تم حفظ «${law.title_ar}» ومواده للقراءة دون إنترنت`, 'success');
    },
    [showToast]
  );

  const saveImportantLawsOfflinePack = useCallback(() => {
    const importantLaws = laws.filter((l) => l.status !== 'repealed');
    const next = saveLawsPackOffline(importantLaws, articles);
    setVisitedLaws(next.laws);
    setVisitedArticles(next.articles);
    showToast(`تم تحميل ${importantLaws.length} قانوناً سارياً للقراءة دون إنترنت`, 'success');
  }, [laws, articles, showToast]);

  const toggleSaveCourt = useCallback(
    (
      court: Pick<
        CourtRecord,
        'id' | 'placeId' | 'name' | 'type' | 'typeLabel' | 'city' | 'officialSourceUrl'
      >
    ) => {
      setSavedCourts((prev) => {
        const exists = prev.some(
          (item) => item.id === court.id || (court.placeId && item.placeId === court.placeId)
        );
        let next: SavedCourt[];
        if (exists) {
          next = prev.filter(
            (item) => !(item.id === court.id || (court.placeId && item.placeId === court.placeId))
          );
          showToast('تمت إزالة الجهة القضائية من المحفوظات');
        } else {
          const entry: SavedCourt = {
            id: court.id,
            placeId: court.placeId,
            name: court.name,
            type: court.type,
            typeLabel: court.typeLabel,
            city: court.city,
            officialSourceUrl: court.officialSourceUrl,
            created_at: new Date().toISOString(),
          };
          next = [entry, ...prev];
          showToast('تم حفظ الجهة القضائية في المحفوظات', 'success');
        }
        setSavedCourtsStorage(scopeKey, next);
        return next;
      });
    },
    [scopeKey, showToast]
  );

  const isCourtSaved = useCallback(
    (courtId: string) => savedCourts.some((item) => item.id === courtId || item.placeId === courtId),
    [savedCourts]
  );

  const followedUpdates = useMemo(() => {
    const followedSet = new Set(followedLaws.map((f) => f.law_id));
    return legalUpdates
      .filter((u) => followedSet.has(u.law_id))
      .sort((a, b) => b.published_at.localeCompare(a.published_at));
  }, [followedLaws, legalUpdates]);

  const notifiableFollowedUpdates = useMemo(() => {
    if (notificationPreference === 'major_only') {
      return followedUpdates.filter((u) => (u.importance ?? 'major') === 'major');
    }
    return followedUpdates;
  }, [followedUpdates, notificationPreference]);

  const unreadFollowedUpdatesCount = useMemo(() => {
    const seenSet = new Set(seenUpdateIds);
    return notifiableFollowedUpdates.filter((u) => !seenSet.has(u.id)).length;
  }, [notifiableFollowedUpdates, seenUpdateIds]);

  const markFollowedUpdatesSeen = useCallback(
    (updateIds?: string[]) => {
      const ids = updateIds ?? followedUpdates.map((u) => u.id);
      if (ids.length === 0) return;
      const mergedSeen = markUpdatesSeen(scopeKey, ids);
      const mergedNotified = markUpdatesNotified(scopeKey, ids);
      setSeenUpdateIds(mergedSeen);
      setNotifiedUpdateIds(mergedNotified);
    },
    [scopeKey, followedUpdates]
  );

  const setNotificationPreference = useCallback(
    (mode: NotificationPreferenceMode) => {
      setNotificationPreferenceState(mode);
      setNotificationPreferenceStorage(scopeKey, mode);
      const label =
        mode === 'major_only'
          ? 'التعديلات الجوهرية فقط (موصى به)'
          : mode === 'all_followed'
          ? 'جميع تحديثات القوانين المتابَعة'
          : 'تنبيهات داخل التطبيق فقط';
      showToast(`تم ضبط التنبيهات: ${label}`, 'success');
    },
    [scopeKey, showToast]
  );

  const enableDeviceNotifications = useCallback(async (): Promise<boolean> => {
    const perm = await requestNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      showToast('تم تفعيل إشعارات التحديثات المهمة بنجاح', 'success');
      return true;
    }
    if (perm === 'unsupported') {
      showToast('إشعارات المتصفح غير مدعومة هنا؛ ستصلك التنبيهات داخل التطبيق.', 'info');
      return false;
    }
    showToast('لم يتم منح إذن الإشعارات من المتصفح؛ ستصلك التنبيهات داخل التطبيق.', 'info');
    return false;
  }, [showToast]);

  // Restrained, deduplicated & bundled browser notification dispatch for followed law updates
  useEffect(() => {
    if (followedUpdates.length === 0) return;

    const seenSet = new Set(seenUpdateIds);
    const notifiedSet = new Set(notifiedUpdateIds);
    const unnotified = followedUpdates.filter(
      (u) => !seenSet.has(u.id) && !notifiedSet.has(u.id)
    );
    if (unnotified.length === 0) return;

    const eligible =
      notificationPreference === 'major_only'
        ? unnotified.filter((u) => (u.importance ?? 'major') === 'major')
        : unnotified;

    // Always mark all current unnotified IDs as processed so minor updates or re-renders never spam later
    const nextNotified = markUpdatesNotified(
      scopeKey,
      unnotified.map((u) => u.id)
    );
    setNotifiedUpdateIds(nextNotified);

    if (eligible.length === 0 || notificationPreference === 'in_app_only') {
      return;
    }

    if (notificationPermission !== 'granted') {
      return;
    }

    const now = Date.now();
    const lastBatch = getLastPushBatchTimestamp(scopeKey);
    // Restrained anti-spam cooldown: bundle updates and wait at least 60s between push bursts
    if (now - lastBatch < 60_000) {
      return;
    }

    const first = eligible[0];
    const targetLaw = laws.find((l) => l.id === first.law_id);
    const title =
      eligible.length === 1
        ? `تحديث جديد: ${targetLaw?.title_ar ?? 'قانون متابَع'}`
        : `${eligible.length} تحديثات جديدة في القوانين المتابَعة`;
    const body =
      eligible.length === 1
        ? `${first.title} — افتح «ما تغيّر؟» لمقارنة النسخة القديمة والجديدة.`
        : `أحدثها: ${first.title}. افتح صفحة «ما تغيّر؟» للاطلاع على الفروقات.`;

    setLastPushBatchTimestamp(scopeKey, now);
    void dispatchLawUpdateNotification({
      title,
      body,
      tag: `qanouni_update_${first.id}`,
    });
  }, [
    followedUpdates,
    seenUpdateIds,
    notifiedUpdateIds,
    notificationPreference,
    notificationPermission,
    scopeKey,
    laws,
  ]);

  const removeLawOffline = useCallback(
    (lawId: string) => {
      const target = visitedLaws[lawId];
      const next = removeLawFromOfflineCache(lawId);
      setVisitedLaws(next.laws);
      setVisitedArticles(next.articles);
      showToast(
        target ? `تم حذف «${target.title_ar}» من التخزين دون إنترنت` : 'تم حذف القانون من الجهاز'
      );
    },
    [visitedLaws, showToast]
  );

  const clearOfflineCache = useCallback(() => {
    clearVisitedOfflineCache();
    setVisitedLaws({});
    setVisitedArticles({});
    showToast('تم مسح جميع المحتويات المحمّلة دون إنترنت');
  }, [showToast]);

  const offlineStorageStats = useMemo(
    () => computeOfflineStorageStats(),
    [visitedLaws, visitedArticles]
  );

  const toggleSaveArticle = useCallback(
    async (articleId: string, folder = 'عام') => {
      if (!user) {
        showToast('يرجى تسجيل الدخول في «حسابي» لحفظ المواد', 'error');
        return;
      }
      const docId = `${user.uid}_${articleId}`;
      const exists = savedArticles.some((s) => s.article_id === articleId);
      const path = `saved_articles/${docId}`;
      try {
        if (exists) {
          await deleteDoc(doc(db, 'saved_articles', docId));
          showToast('تمت إزالة المادة من المحفوظات');
        } else {
          await setDoc(doc(db, 'saved_articles', docId), {
            id: docId,
            user_id: user.uid,
            article_id: articleId,
            folder: folder.slice(0, 60) || 'عام',
            note: '',
            created_at: serverTimestamp(),
          });
          showToast('تم حفظ المادة في المحفوظات', 'success');
        }
      } catch (error) {
        showToast('تعذر تحديث المحفوظات حالياً', 'error');
        handleFirestoreError(error, exists ? OperationType.DELETE : OperationType.CREATE, path);
      }
    },
    [user, savedArticles, showToast]
  );

  const updateSavedArticleMeta = useCallback(
    async (articleId: string, folder: string, note: string) => {
      if (!user) return;
      const docId = `${user.uid}_${articleId}`;
      const path = `saved_articles/${docId}`;
      try {
        await updateDoc(doc(db, 'saved_articles', docId), {
          folder: folder.trim().slice(0, 60) || 'عام',
          note: note.trim().slice(0, 1000),
        });
        showToast('تم حفظ التصنيف والملاحظة الشخصية');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, showToast]
  );

  const toggleFollowLaw = useCallback(
    async (lawId: string) => {
      const exists = followedLaws.some((f) => f.law_id === lawId);
      const existingLawUpdateIds = legalUpdates
        .filter((u) => u.law_id === lawId)
        .map((u) => u.id);

      // Avoid spamming historical notifications when first following a law
      if (!exists && existingLawUpdateIds.length > 0) {
        const mergedNotified = markUpdatesNotified(scopeKey, existingLawUpdateIds);
        setNotifiedUpdateIds(mergedNotified);
      }

      if (!user) {
        const nextIds = exists
          ? guestFollowedLawIds.filter((id) => id !== lawId)
          : Array.from(new Set([...guestFollowedLawIds, lawId]));
        setGuestFollowedLawIds(nextIds);
        setGuestFollowedLawIdsState(nextIds);
        showToast(
          exists ? 'تم إلغاء متابعة هذا القانون' : 'تمت متابعة هذا القانون — ستصلك التنبيهات المهمة عند تحديثه',
          exists ? 'info' : 'success'
        );
        return;
      }

      const docId = `${user.uid}_${lawId}`;
      const path = `followed_laws/${docId}`;
      try {
        if (exists) {
          await deleteDoc(doc(db, 'followed_laws', docId));
          showToast('تم إلغاء متابعة هذا القانون');
        } else {
          await setDoc(doc(db, 'followed_laws', docId), {
            id: docId,
            user_id: user.uid,
            law_id: lawId,
            created_at: serverTimestamp(),
          });
          showToast('تمت متابعة هذا القانون — ستصلك التنبيهات المهمة عند تحديثه', 'success');
        }
      } catch (error) {
        handleFirestoreError(error, exists ? OperationType.DELETE : OperationType.CREATE, path);
      }
    },
    [user, followedLaws, guestFollowedLawIds, legalUpdates, scopeKey, showToast]
  );

  const createConversation = useCallback(
    async (title: string): Promise<string | null> => {
      if (!user) return null;
      const convId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const cleanTitle = title.trim().slice(0, 180) || 'محادثة قانونية';
      try {
        await setDoc(doc(db, 'assistant_conversations', convId), {
          id: convId,
          user_id: user.uid,
          title: cleanTitle,
          created_at: serverTimestamp(),
        });
        return convId;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `assistant_conversations/${convId}`);
      }
    },
    [user]
  );

  const saveAssistantMessage = useCallback(
    async (
      conversationId: string,
      role: 'user' | 'assistant',
      content: string,
      citedArticleIds: string[]
    ) => {
      if (!user) return;
      const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'assistant_messages', msgId), {
          id: msgId,
          conversation_id: conversationId,
          user_id: user.uid,
          role,
          content: content.slice(0, 14500),
          cited_article_ids: citedArticleIds.slice(0, 15),
          created_at: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `assistant_messages/${msgId}`);
      }
    },
    [user]
  );

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUpEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // non-blocking
    }
  }, []);

  const signInGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('تم تسجيل الخروج بنجاح');
  }, [showToast]);

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    showToast('تم إرسال رابط التحقق إلى بريدك الإلكتروني');
  }, [showToast]);

  const clearAllLocalData = useCallback(() => {
    clearAllUserLocalData(scopeKey);
    clearAllUserLocalData('guest');
    setVisitedLaws({});
    setVisitedArticles({});
    setGuestFollowedLawIdsState([]);
    setSeenUpdateIds([]);
    setNotifiedUpdateIds([]);
    setSavedCourts([]);
    setNotificationPreferenceState('major_only');
    showToast('تم حذف جميع البيانات المحلية المحفوظة على هذا الجهاز', 'success');
  }, [scopeKey, showToast]);

  const deleteAccountAndData = useCallback(
    async (passwordForReauth?: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        throw new Error('NO_USER');
      }
      const uid = currentUser.uid;
      const isGoogleUser = currentUser.providerData.some((p) => p.providerId === 'google.com');
      const hasPasswordProvider = currentUser.providerData.some((p) => p.providerId === 'password');

      // Reauthenticate before deleting Firestore documents if session is older than 4 minutes
      const lastSignInMs = currentUser.metadata?.lastSignInTime
        ? new Date(currentUser.metadata.lastSignInTime).getTime()
        : 0;
      const isStaleSession = !lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000;

      if (passwordForReauth && currentUser.email) {
        const cred = EmailAuthProvider.credential(currentUser.email, passwordForReauth);
        await reauthenticateWithCredential(currentUser, cred);
      } else if (isStaleSession) {
        if (isGoogleUser) {
          await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
        } else if (hasPasswordProvider) {
          throw new Error('REAUTH_REQUIRED');
        }
      }

      const deleteCollectionByUid = async (colName: string) => {
        try {
          const snap = await getDocs(query(collection(db, colName), where('user_id', '==', uid)));
          if (snap.empty) return;
          for (let i = 0; i < snap.docs.length; i += 400) {
            const chunk = snap.docs.slice(i, i + 400);
            const batch = writeBatch(db);
            for (const d of chunk) {
              batch.delete(d.ref);
            }
            await batch.commit();
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, colName);
        }
      };

      // Delete assistant messages first, then conversations, saved articles, and followed laws
      await deleteCollectionByUid('assistant_messages');
      await deleteCollectionByUid('assistant_conversations');
      await deleteCollectionByUid('saved_articles');
      await deleteCollectionByUid('followed_laws');

      try {
        await deleteUser(currentUser);
      } catch (err) {
        const code =
          err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
        if (code.includes('requires-recent-login')) {
          const isGoogleUser = currentUser.providerData.some((p) => p.providerId === 'google.com');
          if (isGoogleUser) {
            await reauthenticateWithPopup(currentUser, new GoogleAuthProvider());
            await deleteUser(currentUser);
          } else {
            throw new Error('REAUTH_REQUIRED');
          }
        } else {
          throw err;
        }
      }

      clearAllUserLocalData(uid);
      clearAllUserLocalData('guest');
      setSavedArticles([]);
      setFirestoreFollowedLaws([]);
      setGuestFollowedLawIdsState([]);
      setConversations([]);
      setMessages([]);
      setVisitedLaws({});
      setVisitedArticles({});
      setSeenUpdateIds([]);
      setNotifiedUpdateIds([]);
      setSavedCourts([]);
      setNotificationPreferenceState('major_only');
      showToast('تم حذف حسابك وجميع بياناتك نهائياً', 'success');
    },
    [showToast]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      categories,
      laws,
      articles,
      legalUpdates,
      lawVersions,
      corpusLoading,
      user,
      authReady,
      isAdmin,
      savedArticles,
      savedCourts,
      toggleSaveCourt,
      isCourtSaved,
      followedLaws,
      followedUpdates,
      unreadFollowedUpdatesCount,
      seenUpdateIds,
      markFollowedUpdatesSeen,
      notificationPreference,
      setNotificationPreference,
      notificationPermission,
      enableDeviceNotifications,
      conversations,
      messages,
      visitedLaws,
      visitedArticles,
      isOnline,
      offlineStorageStats,
      themeMode,
      setThemeMode,
      isDark,
      toggleDark,
      articleFontSize,
      setArticleFontSize,
      toggleArticleFontSize,
      triggerHaptic,
      recordLawVisit,
      recordArticleVisit,
      saveLawForOffline,
      saveImportantLawsOfflinePack,
      removeLawOffline,
      clearOfflineCache,
      toggleSaveArticle,
      updateSavedArticleMeta,
      toggleFollowLaw,
      createConversation,
      saveAssistantMessage,
      signInEmail,
      signUpEmail,
      signInGoogle,
      logout,
      resendVerification,
      deleteAccountAndData,
      clearAllLocalData,
      seedFirestoreAsAdmin,
      publishLawUpdateAsAdmin,
      firestoreSynced,
      toastMessage,
      toastVariant,
      showToast,
    }),
    [
      categories,
      laws,
      articles,
      legalUpdates,
      lawVersions,
      corpusLoading,
      user,
      authReady,
      isAdmin,
      savedArticles,
      savedCourts,
      toggleSaveCourt,
      isCourtSaved,
      followedLaws,
      followedUpdates,
      unreadFollowedUpdatesCount,
      seenUpdateIds,
      markFollowedUpdatesSeen,
      notificationPreference,
      setNotificationPreference,
      notificationPermission,
      enableDeviceNotifications,
      conversations,
      messages,
      visitedLaws,
      visitedArticles,
      isOnline,
      offlineStorageStats,
      themeMode,
      setThemeMode,
      isDark,
      toggleDark,
      articleFontSize,
      setArticleFontSize,
      toggleArticleFontSize,
      triggerHaptic,
      recordLawVisit,
      recordArticleVisit,
      saveLawForOffline,
      saveImportantLawsOfflinePack,
      removeLawOffline,
      clearOfflineCache,
      toggleSaveArticle,
      updateSavedArticleMeta,
      toggleFollowLaw,
      createConversation,
      saveAssistantMessage,
      signInEmail,
      signUpEmail,
      signInGoogle,
      logout,
      resendVerification,
      deleteAccountAndData,
      clearAllLocalData,
      seedFirestoreAsAdmin,
      publishLawUpdateAsAdmin,
      firestoreSynced,
      toastMessage,
      toastVariant,
      showToast,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
