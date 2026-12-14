import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Bell,
  BellRing,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileDiff,
  History,
  Landmark,
  ListTree,
  Moon,
  Search,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getReadingPosition, saveReadingPosition } from '../lib/offlineCache';
import { normalizeText } from '../lib/searchUtils';
import { getSafeExternalUrl } from '../lib/urlUtils';
import { LawStatusText, LegalDisclaimer, OfflineAvailabilityText } from '../components/LegalIcons';
import { GlossaryLinkedText } from '../components/GlossaryLinkedText';
import { GlossaryTermSheet } from '../components/GlossaryTermSheet';
import type { Article, FontScale, LegalGlossaryTerm, ReadingPosition } from '../types/legal';

interface LawDetailScreenProps {
  lawId: string;
  onBack: () => void;
  onOpenArticle: (articleId: string) => void;
  onOpenSources?: () => void;
  onOpenWhatChanged?: (lawId: string) => void;
  onOpenGlossary?: (termId?: string) => void;
}

const FONT_ORDER: FontScale[] = ['small', 'medium', 'large'];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const HighlightText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const trimmed = query.trim();
  if (!trimmed) return <>{text}</>;

  const tokens = trimmed
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const terms = tokens.length > 0 ? tokens : [trimmed];
  const pattern = new RegExp(`(${terms.map(escapeRegex).join('|')})`, 'gi');
  const parts = text.split(pattern);

  if (parts.length <= 1) return <>{text}</>;

  const normTerms = terms.map((t) => normalizeText(t));

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = normTerms.some((nt) => nt && normalizeText(part) === nt);
        return isMatch ? (
          <mark
            key={idx}
            className="bg-[#E6C767]/70 dark:bg-[#C8A24A]/45 text-[#0B1E3D] dark:text-slate-100 rounded px-1 py-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        );
      })}
    </>
  );
};

export const LawDetailScreen: React.FC<LawDetailScreenProps> = ({
  lawId,
  onBack,
  onOpenArticle,
  onOpenSources,
  onOpenWhatChanged,
  onOpenGlossary,
}) => {
  const {
    laws,
    articles,
    categories,
    legalUpdates,
    lawVersions,
    followedLaws,
    savedArticles,
    visitedArticles,
    isOnline,
    articleFontSize,
    setArticleFontSize,
    isDark,
    toggleDark,
    toggleFollowLaw,
    toggleSaveArticle,
    recordLawVisit,
    saveLawForOffline,
    triggerHaptic,
    showToast,
  } = useApp();

  const [inLawSearch, setInLawSearch] = useState('');
  const [tocOpenMobile, setTocOpenMobile] = useState(false);
  const [showArchivePanel, setShowArchivePanel] = useState(false);
  const [expandedExplanations, setExpandedExplanations] = useState<Record<string, boolean>>({});
  const [copiedArticleId, setCopiedArticleId] = useState<string | null>(null);
  const [copiedWholeLaw, setCopiedWholeLaw] = useState(false);
  const [readingProgress, setReadingProgress] = useState(0);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [savedPosition, setSavedPosition] = useState<ReadingPosition | null>(() =>
    getReadingPosition(lawId)
  );
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [sheetTerm, setSheetTerm] = useState<LegalGlossaryTerm | null>(null);

  const articleRefs = useRef<Record<string, HTMLElement | null>>({});

  const law = laws.find((l) => l.id === lawId);
  const category = categories.find((c) => c.id === law?.category_id);
  const isFollowed = followedLaws.some((f) => f.law_id === lawId);

  const allLawArticles = useMemo(
    () => articles.filter((a) => a.law_id === lawId),
    [articles, lawId]
  );

  const lawArchives = useMemo(
    () => lawVersions.filter((v) => v.law_id === lawId),
    [lawVersions, lawId]
  );

  const lawRecentUpdates = useMemo(
    () => legalUpdates.filter((u) => u.law_id === lawId),
    [legalUpdates, lawId]
  );

  const isFullyCachedOffline =
    allLawArticles.length > 0 &&
    allLawArticles.every((a) => Boolean(visitedArticles[a.id]));

  useEffect(() => {
    setSavedPosition(getReadingPosition(lawId));
    setResumeDismissed(false);
    setInLawSearch('');
    setActiveMatchIdx(0);
    setShowArchivePanel(false);
    if (law) {
      recordLawVisit(law);
    }
  }, [lawId, law, recordLawVisit]);

  const filteredArticles = useMemo(() => {
    const norm = normalizeText(inLawSearch);
    if (!norm) return allLawArticles;
    const tokens = norm.split(/\s+/).filter(Boolean);
    return allLawArticles.filter((a) => {
      const hay = normalizeText(
        `${a.section_title ?? ''} ${a.article_number} ${a.title} ${a.original_text} ${a.simple_explanation} ${a.darija_explanation}`
      );
      return tokens.every((t) => hay.includes(t));
    });
  }, [allLawArticles, inLawSearch]);

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [inLawSearch]);

  // Group displayed articles by section_title for full-law reading + TOC
  const groupedSections = useMemo(() => {
    const map = new Map<string, Article[]>();
    for (const art of filteredArticles) {
      const key = art.section_title?.trim() || 'نصوص ومواد القانون';
      const list = map.get(key) ?? [];
      list.push(art);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([sectionTitle, sectionArticles], idx) => ({
      id: `sec_${idx}`,
      sectionTitle,
      articles: sectionArticles,
    }));
  }, [filteredArticles]);

  const tocSections = useMemo(() => {
    const map = new Map<string, Article[]>();
    for (const art of allLawArticles) {
      const key = art.section_title?.trim() || 'نصوص ومواد القانون';
      const list = map.get(key) ?? [];
      list.push(art);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([sectionTitle, sectionArticles], idx) => ({
      id: `sec_${idx}`,
      sectionTitle,
      articles: sectionArticles,
    }));
  }, [allLawArticles]);

  // Reading progress & reading position persistence
  useEffect(() => {
    if (!law) return;
    let saveTimer: number | null = null;

    const handleScroll = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(
        100,
        Math.max(0, doc.scrollHeight <= window.innerHeight + 40 ? 100 : Math.round((scrollTop / maxScroll) * 100))
      );
      setReadingProgress(pct);

      if (saveTimer) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        let currentArticle: Article | undefined;
        for (const art of allLawArticles) {
          const el = articleRefs.current[art.id];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= 220) {
            currentArticle = art;
          }
        }
        if (scrollTop > 120 || currentArticle) {
          saveReadingPosition({
            lawId: law.id,
            articleId: currentArticle?.id ?? allLawArticles[0]?.id,
            articleNumber: currentArticle?.article_number ?? allLawArticles[0]?.article_number,
            scrollY: Math.round(scrollTop),
            progressPct: pct,
            updatedAt: new Date().toISOString(),
          });
        }
      }, 350);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      if (saveTimer) window.clearTimeout(saveTimer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [law, allLawArticles]);

  const scrollToArticle = useCallback(
    (articleId: string) => {
      triggerHaptic('tap');
      setTocOpenMobile(false);
      const el = articleRefs.current[articleId];
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    },
    [triggerHaptic]
  );

  const scrollToSection = useCallback(
    (sectionId: string) => {
      triggerHaptic('tap');
      setTocOpenMobile(false);
      const el = document.getElementById(sectionId);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    },
    [triggerHaptic]
  );

  const handleJumpMatch = (delta: number) => {
    if (filteredArticles.length === 0) return;
    const nextIdx = (activeMatchIdx + delta + filteredArticles.length) % filteredArticles.length;
    setActiveMatchIdx(nextIdx);
    scrollToArticle(filteredArticles[nextIdx].id);
  };

  const fontIdx = FONT_ORDER.indexOf(articleFontSize);
  const canDecreaseFont = fontIdx > 0;
  const canIncreaseFont = fontIdx < FONT_ORDER.length - 1;

  const handleDecreaseFont = () => {
    if (!canDecreaseFont) return;
    triggerHaptic('tap');
    setArticleFontSize(FONT_ORDER[fontIdx - 1]);
  };

  const handleIncreaseFont = () => {
    if (!canIncreaseFont) return;
    triggerHaptic('tap');
    setArticleFontSize(FONT_ORDER[fontIdx + 1]);
  };

  const textBodyClass = 'font-legal';

  const handleCopyWholeLaw = async () => {
    if (!law) return;
    const content = [
      law.title_ar,
      law.title_fr,
      `المرجع الرسمي: ${law.official_reference} (${law.publication_date})`,
      '',
      ...allLawArticles.map(
        (a) => `${a.article_number} — ${a.title}\n${a.original_text}`
      ),
    ].join('\n\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopiedWholeLaw(true);
      showToast('تم نسخ نص القانون ومواده بنجاح', 'success');
      window.setTimeout(() => setCopiedWholeLaw(false), 2000);
    } catch {
      showToast('تعذر النسخ التلقائي', 'error');
    }
  };

  const handleShareWholeLaw = async () => {
    if (!law) return;
    triggerHaptic('tap');
    const text = `${law.title_ar}\n${law.summary_ar}\nالمرجع: ${law.official_reference}\nالمصدر: ${law.official_source_url}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${law.title_ar} | قانوني`,
          text,
          url: window.location.href,
        });
        return;
      } catch {
        // cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('تم نسخ بطاقة القانون للمشاركة', 'success');
    } catch {
      showToast('تعذرت المشاركة', 'error');
    }
  };

  const handleCopyArticle = async (art: Article) => {
    if (!law) return;
    const text = `${law.title_ar}\n${art.article_number}: ${art.title}\n\n${art.original_text}\n\nالشرح المبسط:\n${art.simple_explanation}\n\nالمرجع: ${art.official_reference}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedArticleId(art.id);
      showToast(`تم نسخ ${art.article_number}`, 'success');
      window.setTimeout(() => setCopiedArticleId((cur) => (cur === art.id ? null : cur)), 2000);
    } catch {
      showToast('تعذر النسخ', 'error');
    }
  };

  const handleShareArticle = async (art: Article) => {
    if (!law) return;
    triggerHaptic('tap');
    const text = `${art.article_number} (${law.title_ar}): ${art.title}\n${art.simple_explanation}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${art.article_number} | قانوني`,
          text,
          url: window.location.href,
        });
        return;
      } catch {
        // cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('تم نسخ ملخص المادة للمشاركة', 'success');
    } catch {
      showToast('تعذرت المشاركة', 'error');
    }
  };

  if (!law) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] inline-flex items-center gap-2 text-sm font-semibold text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>الرجوع للمكتبة</span>
        </button>
        <p className="text-sm text-slate-600 dark:text-slate-300">لم يتم العثور على هذا القانون.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-16">
      {/* Top Reader Navigation & Primary Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onBack();
          }}
          className="min-h-[48px] inline-flex items-center gap-2 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] active:scale-95 transition-transform cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>رجوع</span>
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              saveLawForOffline(law, allLawArticles);
            }}
            className={`min-h-[48px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold active:scale-95 transition-all cursor-pointer ${
              isFullyCachedOffline
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200'
            }`}
          >
            {isFullyCachedOffline ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            <span>{isFullyCachedOffline ? 'محفوظ دون إنترنت' : 'حفظ دون إنترنت'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('success');
              void toggleFollowLaw(law.id);
            }}
            aria-pressed={isFollowed}
            className={`min-h-[48px] inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold active:scale-95 transition-all cursor-pointer ${
              isFollowed
                ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200'
            }`}
          >
            {isFollowed ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            <span>{isFollowed ? 'متابَع' : 'تابع هذا القانون'}</span>
          </button>
        </div>
      </div>

      {/* Repealed / Amended Safety Warning Banner */}
      {law.status === 'repealed' && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 flex items-start gap-3 animate-card-in"
        >
          <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <p className="font-extrabold text-rose-900 dark:text-rose-200">
              تنبيه: هذا النص القانوني ملغى ولا يُعمل به حالياً
            </p>
            <p className="text-rose-800 dark:text-rose-300 leading-relaxed">
              يُعرض هذا النص للأرشفة والاطلاع التاريخي فقط. يرجى الرجوع إلى القانون الساري البديل في
              نفس التصنيف لتجنب الاعتماد على مقتضيات منسوخة.
            </p>
          </div>
        </div>
      )}

      {law.status === 'amended' && (
        <div className="rounded-2xl border border-amber-300/70 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <History className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#0B1E3D] dark:text-amber-200">
                نص قانوني معدّل ومحيّن ({law.last_updated_at})
              </p>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                خضع هذا القانون لتعديلات تشريعية. يمكنك الاطلاع على الصيغ السابقة وما تغيّر في
                قسم الأرشيف.
              </p>
            </div>
          </div>
          {(lawArchives.length > 0 || lawRecentUpdates.length > 0) && (
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {onOpenWhatChanged && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onOpenWhatChanged(law.id);
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-amber-700 text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDiff className="w-4 h-4" />
                  <span>ما تغيّر؟</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowArchivePanel((prev) => !prev)}
                className="min-h-[48px] px-3.5 rounded-xl border border-amber-300 dark:border-amber-700 text-xs font-bold text-[#0B1E3D] dark:text-amber-200 cursor-pointer"
              >
                {showArchivePanel ? 'إخفاء الملخص' : `الأرشيف (${lawArchives.length})`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Law Header Summary Card */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
            <span className="font-semibold text-[#9A7622] dark:text-[#E6C767]">
              {category?.name_ar}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">النشر: {law.publication_date}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">آخر تحديث: {law.last_updated_at}</span>
          </div>
          <LawStatusText status={law.status} />
        </div>

        <div>
          <h1 className="font-heading text-[21px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
            {law.title_ar}
          </h1>
          <p className="font-latin text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1" dir="ltr">
            {law.title_fr}
          </p>
        </div>

        <p className="font-prose text-slate-700 dark:text-slate-200">
          {law.summary_ar}
        </p>

        {/* Official Reference & Source Links */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <span className="text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
            المرجع الرسمي: {law.official_reference}
          </span>
          <div className="flex items-center gap-3 flex-wrap">
            {onOpenSources && (
              <button
                type="button"
                onClick={onOpenSources}
                className="min-h-[44px] inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B1E3D] dark:hover:text-[#E6C767] cursor-pointer"
              >
                <Landmark className="w-4 h-4" />
                <span>مصادرنا</span>
              </button>
            )}
            {(() => {
              const safeLawUrl = getSafeExternalUrl(law.official_source_url);
              return safeLawUrl ? (
                <a
                  href={safeLawUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center gap-1.5 font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline"
                >
                  <span>رابط المصدر الرسمي</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : null;
            })()}
          </div>
        </div>
      </section>

      {/* Resume Last Reading Position Banner */}
      {savedPosition && !resumeDismissed && savedPosition.progressPct > 3 && (
        <div className="rounded-2xl border border-[#0B1E3D]/20 dark:border-[#C8A24A]/40 bg-white dark:bg-[#0D1A33] p-4 flex items-center justify-between gap-3 flex-wrap animate-card-in">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <BookOpen className="w-5 h-5 text-[#C8A24A] shrink-0" />
            <div>
              <p className="font-bold text-[#0B1E3D] dark:text-slate-100">
                متابعة القراءة من آخر موضع ({savedPosition.progressPct}%)
              </p>
              {savedPosition.articleNumber && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  توقفت عند: {savedPosition.articleNumber}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setResumeDismissed(true);
                if (savedPosition.articleId && articleRefs.current[savedPosition.articleId]) {
                  scrollToArticle(savedPosition.articleId);
                } else {
                  window.scrollTo({ top: savedPosition.scrollY, behavior: 'smooth' });
                }
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold cursor-pointer"
            >
              متابعة القراءة
            </button>
            <button
              type="button"
              onClick={() => setResumeDismissed(true)}
              aria-label="إغلاق تنبيه المتابعة"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Archive & "What Changed" Comparison Panel */}
      {(lawArchives.length > 0 || lawRecentUpdates.length > 0) && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] overflow-hidden">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setShowArchivePanel((p) => !p);
            }}
            aria-expanded={showArchivePanel}
            className="w-full min-h-[56px] px-5 py-3 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-slate-50 dark:hover:bg-[#112242]"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
              <Archive className="w-4 h-4 text-[#C8A24A]" />
              <span>
                سجل التعديلات والأرشيف — ما الذي تغيّر؟ ({lawArchives.length + lawRecentUpdates.length})
              </span>
            </span>
            {showArchivePanel ? (
              <ChevronUp className="w-5 h-5 text-slate-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-slate-400" />
            )}
          </button>

          {showArchivePanel && (
            <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
              {onOpenWhatChanged && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenWhatChanged(law.id)}
                    className="min-h-[48px] px-4 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileDiff className="w-4 h-4" />
                    <span>فتح صفحة «ما تغيّر؟» للمقارنة الكاملة</span>
                  </button>
                </div>
              )}
              {lawArchives.map((ver) => (
                <div
                  key={ver.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                    <span className="font-extrabold text-[#9A7622] dark:text-[#E6C767]">
                      {ver.version_label}
                      {ver.article_number ? ` · ${ver.article_number}` : ''}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      تاريخ الأرشفة: {ver.archived_at}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#0B1E3D] dark:text-slate-100 leading-relaxed">
                    {ver.change_summary}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-3 space-y-1">
                      <p className="font-bold text-rose-800 dark:text-rose-300">
                        النص السابق (في الأرشيف)
                      </p>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {ver.previous_text}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-3 space-y-1">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        التعديل / الصيغة الجديدة
                      </p>
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                        {ver.new_text}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400">
                    <span>المرجع: {ver.official_reference}</span>
                    {(() => {
                      const safeVerUrl = getSafeExternalUrl(ver.source_url);
                      return safeVerUrl ? (
                        <a
                          href={safeVerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline"
                        >
                          <span>المصدر الرسمي</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : null;
                    })()}
                  </div>
                </div>
              ))}

              {lawRecentUpdates.map((upd) => (
                <div
                  key={upd.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B1E3D] dark:text-slate-100">
                      {upd.title}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {upd.published_at}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {upd.change_summary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Reader Controls Toolbar: Font Resize (A- / A+), Dark Mode, Copy, Share, Mobile TOC */}
      <section
        aria-label="أدوات القراءة والبحث داخل القانون"
        className="sticky top-[56px] sm:top-[64px] z-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0A162D]/95 backdrop-blur-md p-3 space-y-2.5 shadow-sm"
      >
        {/* Row 1: Search inside law */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={inLawSearch}
              onChange={(e) => setInLawSearch(e.target.value)}
              placeholder={
                !isOnline
                  ? 'البحث متاح دون إنترنت داخل مواد هذا القانون...'
                  : 'ابحث داخل نص هذا القانون ومواده...'
              }
              aria-label="ابحث داخل مواد هذا القانون"
              className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] pr-10 pl-9 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C8A24A]"
            />
            {inLawSearch && (
              <button
                type="button"
                onClick={() => setInLawSearch('')}
                aria-label="مسح البحث"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {inLawSearch.trim() && filteredArticles.length > 0 && (
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums px-1">
                {activeMatchIdx + 1}/{filteredArticles.length}
              </span>
              <button
                type="button"
                onClick={() => handleJumpMatch(-1)}
                aria-label="النتيجة السابقة"
                className="min-h-[44px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleJumpMatch(1)}
                aria-label="النتيجة التالية"
                className="min-h-[44px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Row 2: Reader Actions */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleDecreaseFont}
              disabled={!canDecreaseFont}
              aria-label="تصغير الخط"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              تصغير الخط A-
            </button>

            <button
              type="button"
              onClick={handleIncreaseFont}
              disabled={!canIncreaseFont}
              aria-label="تكبير الخط"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              تكبير الخط A+
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                toggleDark();
              }}
              aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#E6C767]" /> : <Moon className="w-4 h-4" />}
              <span>{isDark ? 'نهاري' : 'الوضع الليلي'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setTocOpenMobile(true);
              }}
              className="lg:hidden min-h-[44px] px-3 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ListTree className="w-4 h-4" />
              <span>الفهرس ({allLawArticles.length})</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyWholeLaw()}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedWholeLaw ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>نسخ</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareWholeLaw()}
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>مشاركة</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Reader: Sticky Sidebar TOC (Desktop) + Full Law Text (All Sections & Articles) */}
      <div className="lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-6 items-start">
        {/* Desktop Sticky TOC */}
        <aside
          aria-label="فهرس الفصول والأبواب والمواد"
          className="hidden lg:block sticky top-[196px] max-h-[calc(100vh-220px)] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0B1E3D] dark:text-[#E6C767]">
            <ListTree className="w-4 h-4 shrink-0" />
            <span>فهرس الفصول والمواد</span>
          </div>

          <nav className="space-y-3">
            {tocSections.map((sec) => (
              <div key={sec.id} className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  className="w-full text-right text-xs font-extrabold text-[#0B1E3D] dark:text-slate-200 hover:text-[#C8A24A] transition-colors cursor-pointer"
                >
                  {sec.sectionTitle}
                </button>
                <ul className="space-y-1 pr-2 border-r border-slate-200 dark:border-slate-700">
                  {sec.articles.map((art) => (
                    <li key={art.id}>
                      <button
                        type="button"
                        onClick={() => scrollToArticle(art.id)}
                        className="w-full text-right py-1 text-xs text-slate-600 dark:text-slate-300 hover:text-[#0B1E3D] dark:hover:text-[#E6C767] truncate cursor-pointer"
                      >
                        {art.article_number} · {art.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </aside>

        {/* Full In-App Law Reader Stream */}
        <div className="space-y-6">
          {filteredArticles.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-8 text-center space-y-3">
              <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
                لا توجد مواد مطابقة لعبارة «{inLawSearch}» داخل هذا القانون.
              </p>
              <button
                type="button"
                onClick={() => setInLawSearch('')}
                className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold cursor-pointer"
              >
                عرض جميع المواد
              </button>
            </div>
          ) : (
            groupedSections.map((section) => (
              <section key={section.id} id={section.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2 px-1">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E3D] dark:text-[#E6C767]">
                    {section.sectionTitle}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {section.articles.length} مواد
                  </span>
                </div>

                <div className="space-y-4">
                  {section.articles.map((art) => {
                    const isSaved = savedArticles.some((s) => s.article_id === art.id);
                    const isExplOpen = Boolean(expandedExplanations[art.id]);
                    const artArchives = lawArchives.filter((v) => v.article_id === art.id);
                    return (
                      <article
                        key={art.id}
                        ref={(el) => {
                          articleRefs.current[art.id] = el;
                        }}
                        className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4"
                      >
                        {/* Article Header & Official Meta */}
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap text-xs">
                              <span className="font-extrabold text-[#9A7622] dark:text-[#E6C767]">
                                <HighlightText text={art.article_number} query={inLawSearch} />
                              </span>
                              <span aria-hidden="true">·</span>
                              <LawStatusText status={law.status} />
                              <span aria-hidden="true">·</span>
                              <OfflineAvailabilityText available={Boolean(visitedArticles[art.id])} />
                            </div>
                            <h3 className="text-base sm:text-lg font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
                              <HighlightText text={art.title} query={inLawSearch} />
                            </h3>
                          </div>

                          <button
                            type="button"
                            onClick={() => void toggleSaveArticle(art.id)}
                            aria-pressed={isSaved}
                            aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ المادة'}
                            className={`min-h-[44px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                              isSaved
                                ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                                : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {isSaved ? (
                              <BookmarkCheck className="w-4 h-4" />
                            ) : (
                              <Bookmark className="w-4 h-4" />
                            )}
                            <span>{isSaved ? 'محفوظة' : 'حفظ المادة'}</span>
                          </button>
                        </div>

                        {/* Official Full Text */}
                        <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 sm:p-5 space-y-2">
                          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            النص القانوني الرسمي
                          </p>
                          <p className={`text-slate-900 dark:text-slate-200 ${textBodyClass}`}>
                            <GlossaryLinkedText
                              text={art.original_text}
                              highlightQuery={inLawSearch}
                              onSelectTerm={(term) => {
                                triggerHaptic('tap');
                                setSheetTerm(term);
                              }}
                            />
                          </p>
                        </div>

                        {/* Archive notice if article was modified */}
                        {artArchives.length > 0 && (
                          <div className="rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/25 p-3 text-xs space-y-1">
                            <p className="font-bold text-amber-800 dark:text-amber-300">
                              ملاحظة أرشيف: {artArchives[0].change_summary}
                            </p>
                            <button
                              type="button"
                              onClick={() => setShowArchivePanel(true)}
                              className="font-bold underline text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
                            >
                              مقارنة بالصيغة السابقة في الأرشيف
                            </button>
                          </div>
                        )}

                        {/* Official Reference Line */}
                        <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>
                            {art.official_reference} · نشر {art.publication_date}
                          </span>
                          {(() => {
                            const safeArtUrl = getSafeExternalUrl(art.source_url);
                            return safeArtUrl ? (
                              <a
                                href={safeArtUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline"
                              >
                                <span>المصدر الرسمي</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ) : null;
                          })()}
                        </div>

                        {/* Expandable Simplified + Darija Preview */}
                        {isExplOpen && (
                          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 text-sm animate-card-in">
                            <div className="space-y-1">
                              <p className="text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                                الشرح المبسط
                              </p>
                              <p className={`text-slate-700 dark:text-slate-200 ${textBodyClass}`}>
                                <GlossaryLinkedText
                                  text={art.simple_explanation}
                                  highlightQuery={inLawSearch}
                                  onSelectTerm={(term) => {
                                    triggerHaptic('tap');
                                    setSheetTerm(term);
                                  }}
                                />
                              </p>
                            </div>
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                              <p className="text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                                بالدارجة المغربية
                              </p>
                              <p className={`text-slate-700 dark:text-slate-200 ${textBodyClass}`}>
                                <HighlightText text={art.darija_explanation} query={inLawSearch} />
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Per-Article Actions */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedExplanations((prev) => ({
                                  ...prev,
                                  [art.id]: !prev[art.id],
                                }))
                              }
                              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
                            >
                              {isExplOpen ? 'إخفاء الشرح' : 'الشرح والدارجة'}
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleCopyArticle(art)}
                              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedArticleId === art.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>نسخ</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleShareArticle(art)}
                              className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              <span>مشاركة</span>
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenArticle(art.id)}
                            className="min-h-[44px] px-3.5 rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
                          >
                            فتح المادة + استمع بالدارجة
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </div>

      <LegalDisclaimer />

      {/* Mobile Bottom Sheet Table of Contents */}
      {tocOpenMobile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="فهرس الفصول والمواد"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end lg:hidden"
          onClick={() => setTocOpenMobile(false)}
        >
          <div
            className="w-full max-h-[80vh] rounded-t-3xl bg-white dark:bg-[#0D1A33] border-t border-slate-200 dark:border-slate-700 p-5 flex flex-col gap-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-base text-[#0B1E3D] dark:text-[#E6C767]">
                <ListTree className="w-5 h-5" />
                <span>فهرس الفصول والمواد</span>
              </div>
              <button
                type="button"
                onClick={() => setTocOpenMobile(false)}
                aria-label="إغلاق الفهرس"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 pb-4">
              {tocSections.map((sec) => (
                <div key={sec.id} className="space-y-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className="w-full text-right text-xs font-extrabold text-[#9A7622] dark:text-[#E6C767] cursor-pointer"
                  >
                    {sec.sectionTitle}
                  </button>
                  <div className="space-y-1.5">
                    {sec.articles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => scrollToArticle(art.id)}
                        className="w-full min-h-[48px] px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#071124] text-right text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">
                          {art.article_number} · {art.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom Reading Progress Bar */}
      <div
        role="progressbar"
        aria-label="تقدم قراءة القانون"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={readingProgress}
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0A162D]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-4 py-2 pb-safe"
      >
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTocOpenMobile(true)}
            className="lg:hidden min-h-[36px] px-2.5 rounded-lg bg-slate-100 dark:bg-[#0D1A33] text-[11px] font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ListTree className="w-3.5 h-3.5" />
            <span>الفهرس</span>
          </button>
          <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#C8A24A] transition-all duration-150"
              style={{ width: `${readingProgress}%` }}
            />
          </div>
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
            {readingProgress}%
          </span>
        </div>
      </div>
      <GlossaryTermSheet
        term={sheetTerm}
        onClose={() => setSheetTerm(null)}
        onOpenInGlossary={(termId) => onOpenGlossary?.(termId)}
        onOpenArticle={onOpenArticle}
      />
    </div>
  );
};
