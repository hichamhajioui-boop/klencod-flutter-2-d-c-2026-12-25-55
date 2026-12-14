import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FileDiff,
  Landmark,
  LayoutGrid,
  Mic,
  RotateCcw,
  Scale,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { normalizeText } from '../lib/searchUtils';
import { getSafeExternalUrl } from '../lib/urlUtils';
import { CategoryIcon, LawStatusText, OfflineAvailabilityText } from '../components/LegalIcons';
import { LawCardSkeleton } from '../components/SkeletonLoaders';
import { VoiceSearchModal } from '../components/VoiceSearchModal';

interface LibraryScreenProps {
  selectedCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  onOpenLaw: (lawId: string) => void;
  onAskAssistant: (prompt?: string) => void;
  onOpenSources: () => void;
  onOpenWhatChanged?: (lawId?: string, updateId?: string) => void;
  onOpenGlossary?: () => void;
}

const PAGE_BATCH_SIZE = 6;

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  selectedCategoryId,
  onSelectCategory,
  onOpenLaw,
  onAskAssistant,
  onOpenSources,
  onOpenWhatChanged,
  onOpenGlossary,
}) => {
  const {
    categories,
    laws,
    articles,
    lawVersions,
    visitedLaws,
    visitedArticles,
    followedLaws,
    followedUpdates,
    unreadFollowedUpdatesCount,
    markFollowedUpdatesSeen,
    toggleFollowLaw,
    saveLawForOffline,
    saveImportantLawsOfflinePack,
    isOnline,
    corpusLoading,
    triggerHaptic,
  } = useApp();

  const [quickSearch, setQuickSearch] = useState('');
  const [offlineOnly, setOfflineOnly] = useState(!isOnline);
  const [showAllCategoriesSheet, setShowAllCategoriesSheet] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOnline) {
      setOfflineOnly(true);
    }
  }, [isOnline]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const { articlesByLawId, lawCountByCategoryId } = useMemo(() => {
    const aMap = new Map<string, typeof articles>();
    for (const art of articles) {
      const list = aMap.get(art.law_id) ?? [];
      list.push(art);
      aMap.set(art.law_id, list);
    }
    const cMap = new Map<string, number>();
    for (const law of laws) {
      cMap.set(law.category_id, (cMap.get(law.category_id) ?? 0) + 1);
    }
    return { articlesByLawId: aMap, lawCountByCategoryId: cMap };
  }, [articles, laws]);

  const followedLawSet = useMemo(
    () => new Set(followedLaws.map((f) => f.law_id)),
    [followedLaws]
  );

  const versionsLawSet = useMemo(
    () => new Set(lawVersions.map((v) => v.law_id)),
    [lawVersions]
  );

  const offlineReadyLawSet = useMemo(() => {
    const set = new Set<string>();
    for (const law of laws) {
      const lawArts = articlesByLawId.get(law.id) ?? [];
      const cached =
        lawArts.length === 0
          ? Boolean(visitedLaws[law.id])
          : Boolean(visitedLaws[law.id]) && lawArts.every((a) => Boolean(visitedArticles[a.id]));
      if (cached) set.add(law.id);
    }
    return set;
  }, [laws, articlesByLawId, visitedLaws, visitedArticles]);

  const filteredLaws = useMemo(() => {
    let pool =
      selectedCategoryId === 'all'
        ? laws
        : laws.filter((l) => l.category_id === selectedCategoryId);

    if (offlineOnly) {
      pool = pool.filter((l) => {
        if (visitedLaws[l.id]) return true;
        const lawArts = articlesByLawId.get(l.id) ?? [];
        return lawArts.some((a) => Boolean(visitedArticles[a.id]));
      });
    }

    const norm = normalizeText(quickSearch);
    if (!norm) return pool;

    return pool.filter((law) => {
      const cat = categoryById.get(law.category_id);
      const lawArticlesText = (articlesByLawId.get(law.id) ?? [])
        .map((a) => `${a.article_number} ${a.title} ${a.simple_explanation}`)
        .join(' ');
      const haystack = normalizeText(
        `${law.title_ar} ${law.title_fr} ${law.summary_ar} ${law.official_reference} ${cat?.name_ar ?? ''} ${lawArticlesText}`
      );
      return haystack.includes(norm);
    });
  }, [
    laws,
    categoryById,
    articlesByLawId,
    selectedCategoryId,
    offlineOnly,
    visitedLaws,
    visitedArticles,
    quickSearch,
  ]);

  useEffect(() => {
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [selectedCategoryId, quickSearch, offlineOnly]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || visibleCount >= filteredLaws.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredLaws.length, prev + PAGE_BATCH_SIZE));
        }
      },
      { rootMargin: '120px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, filteredLaws.length]);

  const visibleLaws = filteredLaws.slice(0, visibleCount);
  const hasMore = visibleCount < filteredLaws.length;
  const selectedCategory = categoryById.get(selectedCategoryId);
  const cachedLawsCount = offlineReadyLawSet.size;

  const handleResetFilters = () => {
    triggerHaptic('tap');
    setQuickSearch('');
    setOfflineOnly(false);
    onSelectCategory('all');
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Header + Sources & Offline Pack Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
            مكتبة القوانين المغربية
          </h1>
          <p className="font-prose text-slate-600 dark:text-slate-300">
            اقرأ القوانين والمدونات الرسمية كاملةً داخل التطبيق (<span className="tabular-nums">{categories.length}</span> تصنيفاً · <span className="tabular-nums">{laws.length}</span> نصاً قانونياً).
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onOpenGlossary && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenGlossary();
              }}
              className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-base font-bold font-ui text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>معاني القانون</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onOpenSources();
            }}
            className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-base font-bold font-ui text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
          >
            <Landmark className="w-4 h-4 shrink-0" />
            <span>مصادرنا</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              saveImportantLawsOfflinePack();
            }}
            className="min-h-[48px] px-4 rounded-2xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-base font-bold font-ui inline-flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>تحميل للقراءة دون إنترنت</span>
          </button>
        </div>
      </div>

      {/* Follower Update Alert Banner */}
      {unreadFollowedUpdatesCount > 0 && followedUpdates.length > 0 && (
        <div className="rounded-2xl border border-[#C8A24A]/50 bg-[#C8A24A]/10 dark:bg-[#C8A24A]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-card-in">
          <div className="flex items-start gap-2.5">
            <BellRing className="w-5 h-5 text-[#9A7622] dark:text-[#E6C767] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
                تحديث جديد لقوانين تتابعها ({unreadFollowedUpdatesCount})
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {followedUpdates[0].title} — نُشر في {followedUpdates[0].published_at}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                markFollowedUpdatesSeen([followedUpdates[0].id]);
                if (onOpenWhatChanged) {
                  onOpenWhatChanged(followedUpdates[0].law_id, followedUpdates[0].id);
                } else {
                  onOpenLaw(followedUpdates[0].law_id);
                }
              }}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold cursor-pointer"
            >
              ما تغيّر؟
            </button>
            <button
              type="button"
              onClick={() => markFollowedUpdatesSeen()}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              تمت القراءة
            </button>
          </div>
        </div>
      )}

      {/* Quick Search (Works 100% Offline Across Downloaded Laws) */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="search"
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            placeholder={
              !isOnline
                ? 'ابحث دون إنترنت داخل القوانين المحملة...'
                : 'ابحث باسم القانون، رقم الجريدة، أو موضوع المادة...'
            }
            aria-label="بحث سريع في القوانين"
            className="w-full min-h-[50px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] pr-11 pl-24 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C8A24A]"
          />
          <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {quickSearch && (
              <button
                type="button"
                onClick={() => setQuickSearch('')}
                aria-label="مسح البحث"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setVoiceOpen(true);
              }}
              aria-label="البحث الصوتي في القوانين"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Offline Filter & All-Categories Sheet Trigger */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setOfflineOnly((p) => !p);
            }}
            aria-pressed={offlineOnly}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              offlineOnly
                ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-[#071124]'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200'
            }`}
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span>المحفوظة دون إنترنت ({cachedLawsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setShowAllCategoriesSheet((p) => !p);
            }}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{showAllCategoriesSheet ? 'إخفاء قائمة التصنيفات' : `جميع التصنيفات (${categories.length})`}</span>
          </button>
        </div>
      </div>

      {/* Expandable Full 14-Category Grid */}
      {showAllCategoriesSheet && (
        <section
          aria-label="شبكة جميع التصنيفات القانونية"
          className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 animate-card-in"
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onSelectCategory('all');
              setShowAllCategoriesSheet(false);
            }}
            className={`min-h-[48px] px-3 rounded-xl text-xs font-bold text-right flex items-center justify-between cursor-pointer ${
              selectedCategoryId === 'all'
                ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                : 'bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
            }`}
          >
            <span>جميع القوانين</span>
            <span className="tabular-nums opacity-80">{laws.length}</span>
          </button>
          {categories.map((cat) => {
            const count = lawCountByCategoryId.get(cat.id) ?? 0;
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectCategory(cat.id);
                  setShowAllCategoriesSheet(false);
                }}
                className={`min-h-[48px] px-3 rounded-xl text-xs font-bold text-right flex items-center justify-between gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                    : 'bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="truncate">{cat.name_ar}</span>
                <span className="tabular-nums opacity-75 shrink-0">{count}</span>
              </button>
            );
          })}
        </section>
      )}

      {/* Horizontal Scrollable Category Filter Bar (All 14 Categories) */}
      <div
        role="tablist"
        aria-label="تصفية القوانين حسب المجال"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategoryId === 'all'}
          onClick={() => {
            triggerHaptic('tap');
            onSelectCategory('all');
          }}
          className={`min-h-[48px] px-4 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
            selectedCategoryId === 'all'
              ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
              : 'bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
          }`}
        >
          الكل ({laws.length})
        </button>
        {categories.map((cat) => {
          const isActive = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                triggerHaptic('tap');
                onSelectCategory(cat.id);
              }}
              className={`min-h-[48px] inline-flex items-center gap-1.5 px-4 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                  : 'bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <CategoryIcon name={cat.icon} className="w-4 h-4 shrink-0" />
              <span>{cat.name_ar}</span>
            </button>
          );
        })}
      </div>

      {/* Skeleton Loading State */}
      {corpusLoading && laws.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <LawCardSkeleton />
          <LawCardSkeleton />
          <LawCardSkeleton />
          <LawCardSkeleton />
        </div>
      ) : filteredLaws.length === 0 ? (
        /* Empty / No Results State */
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-6 sm:p-8 text-center space-y-4 animate-card-in">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center mx-auto">
            <Scale className="w-7 h-7" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
              لا توجد نتائج مطابقة
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {offlineOnly
                ? 'لا توجد قوانين محملة تطابق بحثك حالياً. يمكنك إلغاء تصفية «دون إنترنت» أو تحميل القوانين الأساسية.'
                : quickSearch
                ? `لم نعثر على قوانين تطابق «${quickSearch}»${selectedCategory ? ` داخل تصنيف ${selectedCategory.name_ar}` : ''}.`
                : `لا توجد نصوص مطابقة في تصنيف «${selectedCategory?.name_ar ?? ''}».`}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[48px] px-5 rounded-2xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-sm font-bold inline-flex items-center justify-center gap-2 active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>أعد المحاولة</span>
            </button>
            <button
              type="button"
              onClick={() => onAskAssistant()}
              className="min-h-[48px] px-5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 active:scale-[0.98] cursor-pointer"
            >
              اسأل المساعد القانوني
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleLaws.map((law, idx) => {
              const cat = categoryById.get(law.category_id);
              const lawArticles = articlesByLawId.get(law.id) ?? [];
              const isOfflineReady = offlineReadyLawSet.has(law.id);
              const isFollowed = followedLawSet.has(law.id);
              const hasChanges = versionsLawSet.has(law.id);
              return (
                <article
                  key={law.id}
                  style={{ animationDelay: `${Math.min(idx, 5) * 35}ms` }}
                  className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 flex flex-col justify-between gap-4 animate-card-in"
                >
                  <div className="space-y-3">
                    {/* Top Metadata Line (Unboxed clean text + Icon+Label Status) */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#9A7622] dark:text-[#E6C767]">
                          {cat?.name_ar ?? 'قانون مغربي'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{lawArticles.length} مواد</span>
                        {isOfflineReady && (
                          <>
                            <span aria-hidden="true">·</span>
                            <OfflineAvailabilityText available subject="law" />
                          </>
                        )}
                      </div>
                      <LawStatusText status={law.status} />
                    </div>

                    {/* Bilingual Titles */}
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
                        {law.title_ar}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium" dir="ltr">
                        {law.title_fr}
                      </p>
                    </div>

                    {/* Short Summary */}
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {law.summary_ar}
                    </p>

                    {/* Official Reference, Publication Date & Last Updated */}
                    <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <p className="font-semibold text-[#0B1E3D] dark:text-slate-200 leading-relaxed">
                        {law.official_reference}
                      </p>
                      <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>النشر: {law.publication_date}</span>
                        <span aria-hidden="true">·</span>
                        <span>آخر تحديث: {law.last_updated_at}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions: Read Full Law + Follow + Offline Download + Official Source */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          onOpenLaw(law.id);
                        }}
                        className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-sm font-bold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 shrink-0" />
                        <span>اقرأ القانون كاملًا</span>
                        <ArrowLeft className="w-4 h-4 shrink-0" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('success');
                          void toggleFollowLaw(law.id);
                        }}
                        aria-pressed={isFollowed}
                        aria-label={isFollowed ? 'إلغاء متابعة هذا القانون' : 'تابع هذا القانون'}
                        title={isFollowed ? 'متابَع' : 'تابع هذا القانون'}
                        className={`min-h-[48px] px-3 rounded-2xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all shrink-0 cursor-pointer ${
                          isFollowed
                            ? 'bg-[#0B1E3D] text-white border-[#0B1E3D] dark:bg-[#C8A24A] dark:text-[#071124] dark:border-[#C8A24A]'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071124] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {isFollowed ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                        <span className="hidden sm:inline">{isFollowed ? 'متابَع' : 'تابع'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('success');
                          saveLawForOffline(law, lawArticles);
                        }}
                        aria-label={
                          isOfflineReady ? 'محفوظ دون إنترنت' : 'تحميل القانون للقراءة دون إنترنت'
                        }
                        title={isOfflineReady ? 'محفوظ دون إنترنت' : 'تحميل دون إنترنت'}
                        className={`min-h-[48px] min-w-[48px] px-3 rounded-2xl border inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer ${
                          isOfflineReady
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071124] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {isOfflineReady ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      {(() => {
                        const safeLawUrl = getSafeExternalUrl(law.official_source_url);
                        return safeLawUrl ? (
                          <a
                            href={safeLawUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B1E3D] dark:hover:text-[#E6C767]"
                          >
                            <span>رابط المصدر الرسمي</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : <span />;
                      })()}

                      {hasChanges && onOpenWhatChanged && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap');
                            onOpenWhatChanged(law.id);
                          }}
                          className="min-h-[40px] inline-flex items-center gap-1 text-xs font-bold text-[#9A7622] dark:text-[#E6C767] hover:underline cursor-pointer"
                        >
                          <FileDiff className="w-3.5 h-3.5" />
                          <span>ما تغيّر؟</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Progressive Scroll Sentinel + Fallback Load More */}
          {hasMore && (
            <div ref={sentinelRef} className="pt-2 flex flex-col items-center gap-3">
              <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4">
                <LawCardSkeleton />
              </div>
              <button
                type="button"
                onClick={() =>
                  setVisibleCount((prev) => Math.min(filteredLaws.length, prev + PAGE_BATCH_SIZE))
                }
                className="min-h-[48px] px-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
              >
                عرض المزيد من القوانين ({filteredLaws.length - visibleCount})
              </button>
            </div>
          )}
        </div>
      )}

      <VoiceSearchModal
        isOpen={voiceOpen}
        mode="search"
        onClose={() => setVoiceOpen(false)}
        onSearchConfirm={(spoken) => setQuickSearch(spoken)}
        onFallbackToTyping={() => {
          window.setTimeout(() => searchInputRef.current?.focus(), 60);
        }}
      />
    </div>
  );
};
