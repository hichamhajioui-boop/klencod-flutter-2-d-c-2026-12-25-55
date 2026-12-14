import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Filter,
  MapPin,
  Mic,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { POPULAR_SEARCH_SUGGESTIONS } from '../data/moroccanLawsSeed';
import {
  extractMoroccanCity,
  suggestCourtTypeFromText,
} from '../data/moroccanCourtsCatalog';
import { useApp } from '../context/AppContext';
import { searchLegalCorpus } from '../lib/searchUtils';
import type { CourtType, LawStatus } from '../types/legal';
import {
  CategoryIcon,
  LawStatusText,
  OfflineAvailabilityText,
} from '../components/LegalIcons';
import { VoiceSearchModal } from '../components/VoiceSearchModal';

interface SearchScreenProps {
  initialQuery?: string;
  initialSemanticQuery?: string;
  onOpenLaw: (lawId: string) => void;
  onOpenArticle: (articleId: string) => void;
  onOpenCategory: (categoryId: string) => void;
  onOpenGlossary?: () => void;
  onOpenCourts?: (opts?: { query?: string; type?: CourtType | 'all'; city?: string }) => void;
}

const HighlightText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) {
    return <>{text}</>;
  }
  const tokens = trimmed
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (tokens.length === 0) return <>{text}</>;

  const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="bg-[#C8A24A]/30 text-[#0B1E3D] dark:text-[#FFE08A] rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
};

export const SearchScreen: React.FC<SearchScreenProps> = ({
  initialQuery = '',
  initialSemanticQuery = '',
  onOpenLaw,
  onOpenArticle,
  onOpenCategory,
  onOpenGlossary,
  onOpenCourts,
}) => {
  const {
    categories,
    laws,
    articles,
    visitedLaws,
    visitedArticles,
    isOnline,
    saveImportantLawsOfflinePack,
    triggerHaptic,
  } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [semanticQuery, setSemanticQuery] = useState(initialSemanticQuery);
  const [categoryId, setCategoryId] = useState<string>('all');
  const [status, setStatus] = useState<LawStatus | 'all'>('all');
  const [yearFrom, setYearFrom] = useState<string>('all');
  const [offlineOnly, setOfflineOnly] = useState<boolean>(!isOnline);
  const [showFilters, setShowFilters] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
    setSemanticQuery(initialSemanticQuery);
  }, [initialQuery, initialSemanticQuery]);

  useEffect(() => {
    if (!isOnline) {
      setOfflineOnly(true);
    }
  }, [isOnline]);

  const highlightQuery = semanticQuery && semanticQuery !== query ? `${query} ${semanticQuery}` : query;

  const { activeCategories, activeLaws, activeArticles } = useMemo(() => {
    if (!offlineOnly) {
      return {
        activeCategories: categories,
        activeLaws: laws,
        activeArticles: articles,
      };
    }
    const cachedArticles = articles.filter((a) => Boolean(visitedArticles[a.id]));
    const cachedLawIdsFromArticles = new Set(cachedArticles.map((a) => a.law_id));
    const cachedLaws = laws.filter(
      (l) => Boolean(visitedLaws[l.id]) || cachedLawIdsFromArticles.has(l.id)
    );
    const cachedCatIds = new Set(cachedLaws.map((l) => l.category_id));
    const cachedCategories = categories.filter((c) => cachedCatIds.has(c.id));
    return {
      activeCategories: cachedCategories,
      activeLaws: cachedLaws,
      activeArticles: cachedArticles,
    };
  }, [offlineOnly, categories, laws, articles, visitedLaws, visitedArticles]);

  const lawById = useMemo(() => new Map(laws.map((l) => [l.id, l])), [laws]);

  const results = useMemo(
    () =>
      searchLegalCorpus(query, activeCategories, activeLaws, activeArticles, {
        categoryId,
        status,
        yearFrom,
        semanticQuery,
      }),
    [query, semanticQuery, activeCategories, activeLaws, activeArticles, categoryId, status, yearFrom]
  );

  const hasQuery = query.trim().length > 0;
  const totalResults =
    results.laws.length + results.articles.length + results.categories.length;

  const resetFilters = () => {
    triggerHaptic('tap');
    setCategoryId('all');
    setStatus('all');
    setYearFrom('all');
    if (isOnline) {
      setOfflineOnly(false);
    }
  };

  return (
    <div className="space-y-6 pb-6">
      <div className="space-y-1.5">
        <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          البحث في القوانين
        </h1>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          ابحث بالعربية أو الدارجة أو الفرنسية في عناوين القوانين، نصوص المواد، والشروحات المبسطة.
        </p>
      </div>

      {/* Search Bar & Filter Toggle */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSemanticQuery('');
              }}
              placeholder="مثال: الفصل التعسفي، الكراء، البيرمي، الشيك..."
              aria-label="البحث في القوانين والمواد"
              className="w-full min-h-[52px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] pr-11 pl-24 text-base font-ui text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C8A24A]"
            />
            <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    setQuery('');
                    setSemanticQuery('');
                  }}
                  aria-label="مسح البحث"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 active:scale-95 transition-transform cursor-pointer"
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
                aria-label="البحث الصوتي بالدارجة المغربية"
                title="بحث صوتي بالدارجة"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] hover:bg-[#0B1E3D]/20 dark:hover:bg-[#C8A24A]/25 active:scale-95 transition-all cursor-pointer"
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setShowFilters((p) => !p);
            }}
            aria-expanded={showFilters}
            className={`min-h-[52px] px-4 rounded-2xl border inline-flex items-center gap-2 text-base font-semibold font-ui shrink-0 active:scale-95 transition-all cursor-pointer ${
              showFilters || categoryId !== 'all' || status !== 'all' || yearFrom !== 'all'
                ? 'bg-[#0B1E3D] text-white border-[#0B1E3D] dark:bg-[#C8A24A] dark:text-[#071124] dark:border-[#C8A24A]'
                : 'bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>تصفية</span>
          </button>
        </div>

        {/* Offline Search Scope Toggle + Glossary Shortcut */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (!isOnline && offlineOnly) return;
                triggerHaptic('tap');
                setOfflineOnly((prev) => !prev);
              }}
              aria-pressed={offlineOnly}
              className={`min-h-[48px] px-4 rounded-2xl border inline-flex items-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                offlineOnly
                  ? 'bg-[#0B1E3D] text-white border-[#0B1E3D] dark:bg-[#C8A24A] dark:text-[#071124] dark:border-[#C8A24A]'
                  : 'bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>المحمّل دون إنترنت ({activeLaws.length} قوانين · {activeArticles.length} مادة)</span>
            </button>

            {onOpenGlossary && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenGlossary();
                }}
                className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>معاني القانون (القاموس)</span>
              </button>
            )}

            {onOpenCourts && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  const combined = `${query} ${semanticQuery}`.trim();
                  const detectedCity = extractMoroccanCity(combined);
                  const detectedType = suggestCourtTypeFromText(combined);
                  onOpenCourts({
                    type: detectedType,
                    city: detectedCity !== 'المغرب' ? detectedCity : 'all',
                  });
                }}
                className="min-h-[48px] px-4 rounded-2xl border border-[#C8A24A]/50 bg-[#C8A24A]/10 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-2 cursor-pointer"
              >
                <MapPin className="w-4 h-4 shrink-0 text-[#C8A24A]" />
                <span>أين أقدّم شكواي؟ (خريطة المحاكم)</span>
              </button>
            )}
          </div>
          {offlineOnly && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {!isOnline
                ? 'أنت بدون إنترنت — يتم البحث حصراً في المحتوى المحمّل على جهازك.'
                : 'يتم البحث حالياً داخل القوانين والمواد المحمّلة على جهازك.'}
            </span>
          )}
        </div>

        {semanticQuery && semanticQuery !== query && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <Sparkles className="w-4 h-4 text-[#C8A24A] shrink-0" />
              <span>
                الاستعلام القانوني المستخلص: <strong className="text-[#0B1E3D] dark:text-slate-100">{semanticQuery}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setVoiceOpen(true);
              }}
              className="min-h-[44px] inline-flex items-center gap-1 font-semibold text-[#9A7622] dark:text-[#E6C767] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>أعد التسجيل</span>
            </button>
          </div>
        )}

        {showFilters && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1E3D] dark:text-slate-100">
                <Filter className="w-3.5 h-3.5" />
                <span>فلاتر البحث</span>
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="min-h-[40px] px-2 text-xs font-semibold text-[#9A7622] dark:text-[#E6C767] hover:underline cursor-pointer"
              >
                إعادة ضبط
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  المجال القانوني
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="all">جميع المجالات</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  حالة النص
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LawStatus | 'all')}
                  className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="all">كل الحالات</option>
                  <option value="active">ساري</option>
                  <option value="amended">معدّل</option>
                  <option value="repealed">ملغى</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                  تاريخ التحديث
                </label>
                <select
                  value={yearFrom}
                  onChange={(e) => setYearFrom(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="all">جميع السنوات</option>
                  <option value="2025">2025 فأحدث</option>
                  <option value="2024">2024 فأحدث</option>
                  <option value="2023">2023 فأحدث</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {offlineOnly && activeLaws.length === 0 && activeArticles.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-6 sm:p-8 text-center space-y-4">
          <WifiOff className="w-8 h-8 mx-auto text-[#C8A24A]" />
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
              لا يوجد محتوى محمّل دون إنترنت على هذا الجهاز حالياً
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
              عند توفر الاتصال يمكنك تحميل القوانين السارية والمواد الأساسية لتبقى القراءة والبحث متاحين في أي وقت دون إنترنت.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            {isOnline && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('success');
                    saveImportantLawsOfflinePack();
                  }}
                  className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل القوانين الأساسية</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    setOfflineOnly(false);
                  }}
                  className="min-h-[48px] px-5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  عرض جميع القوانين
                </button>
              </>
            )}
          </div>
        </div>
      ) : hasQuery && totalResults === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-6 sm:p-8 text-center space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
              لا توجد نتائج مطابقة لـ «{query}»
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              جرّب البحث بكلمات أبسط أو اختر من اقتراحات البحث الشائعة أدناه:
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {POPULAR_SEARCH_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setQuery(suggestion);
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-semibold text-[#0B1E3D] dark:text-[#E6C767] hover:border-[#C8A24A] active:scale-95 transition-all cursor-pointer"
              >
                {suggestion}
              </button>
            ))}
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setQuery('');
                setSemanticQuery('');
                resetFilters();
              }}
              className="min-h-[48px] px-6 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-2 active:scale-95 transition-transform cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>أعد المحاولة</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {results.categories.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400">
                التصنيفات ({results.categories.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {results.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onOpenCategory(cat.id)}
                    className="min-h-[64px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-right hover:border-[#C8A24A] active:scale-[0.99] transition-all flex items-center gap-3 cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#0B1E3D]/8 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0">
                      <CategoryIcon name={cat.icon} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100 truncate">
                        <HighlightText text={cat.name_ar} query={highlightQuery} />
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                        <HighlightText text={cat.name_fr} query={highlightQuery} />
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.laws.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400">
                القوانين ({results.laws.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {results.laws.map((law) => (
                  <button
                    key={law.id}
                    type="button"
                    onClick={() => onOpenLaw(law.id)}
                    className="min-h-[88px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-right hover:border-[#0B1E3D] dark:hover:border-[#C8A24A] active:scale-[0.99] transition-all space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          تحديث: {law.last_updated_at}
                        </span>
                        {Boolean(visitedLaws[law.id]) && (
                          <>
                            <span aria-hidden="true" className="text-slate-400">·</span>
                            <OfflineAvailabilityText available subject="law" />
                          </>
                        )}
                      </div>
                      <LawStatusText status={law.status} />
                    </div>
                    <h3 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                      <HighlightText text={law.title_ar} query={highlightQuery} />
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      <HighlightText text={law.summary_ar} query={highlightQuery} />
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.articles.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400">
                المواد القانونية ({results.articles.length})
              </h2>
              <div className="space-y-3">
                {results.articles.map((art) => {
                  const parentLaw = lawById.get(art.law_id);
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => onOpenArticle(art.id)}
                      className="w-full min-h-[88px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-right hover:border-[#0B1E3D] dark:hover:border-[#C8A24A] active:scale-[0.99] transition-all space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-[#9A7622] dark:text-[#E6C767]">
                          {art.article_number}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{parentLaw?.title_ar}</span>
                        {Boolean(visitedArticles[art.id]) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <OfflineAvailabilityText available />
                          </>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                        <HighlightText text={art.title} query={highlightQuery} />
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        <HighlightText text={art.simple_explanation} query={highlightQuery} />
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      <VoiceSearchModal
        isOpen={voiceOpen}
        mode="search"
        onClose={() => setVoiceOpen(false)}
        onSearchConfirm={(spoken, semantic) => {
          setQuery(spoken);
          setSemanticQuery(semantic ?? '');
        }}
        onFallbackToTyping={() => {
          window.setTimeout(() => searchInputRef.current?.focus(), 60);
        }}
      />
    </div>
  );
};
