import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { GLOSSARY_CATEGORIES, LEGAL_GLOSSARY_ITEMS } from '../data/legalGlossary';
import { useApp } from '../context/AppContext';
import { normalizeText } from '../lib/searchUtils';
import type { LegalGlossaryTerm } from '../types/legal';

interface GlossaryScreenProps {
  initialTermId?: string;
  onBack: () => void;
  onOpenArticle: (articleId: string) => void;
}

export const GlossaryScreen: React.FC<GlossaryScreenProps> = ({
  initialTermId,
  onBack,
  onOpenArticle,
}) => {
  const { articles, triggerHaptic, showToast } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [focusedTermId, setFocusedTermId] = useState<string | undefined>(initialTermId);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const termRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    setFocusedTermId(initialTermId);
    if (initialTermId) {
      setSelectedCategory('all');
      setSearchQuery('');
      window.setTimeout(() => {
        const el = termRefs.current[initialTermId];
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY - 84;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
      }, 120);
    }
  }, [initialTermId]);

  const filteredTerms = useMemo(() => {
    let pool =
      selectedCategory === 'all'
        ? LEGAL_GLOSSARY_ITEMS
        : LEGAL_GLOSSARY_ITEMS.filter((item) => item.categoryId === selectedCategory);

    const norm = normalizeText(searchQuery);
    if (!norm) return pool;

    const tokens = norm.split(/\s+/).filter(Boolean);
    return pool.filter((item) => {
      const hay = normalizeText(
        `${item.term} ${(item.aliases ?? []).join(' ')} ${item.french_term ?? ''} ${item.categoryLabel} ${item.darija_explanation} ${item.simple_explanation} ${item.example_darija ?? ''}`
      );
      return tokens.every((t) => hay.includes(t));
    });
  }, [selectedCategory, searchQuery]);

  const handleCopyTerm = async (item: LegalGlossaryTerm) => {
    const text = `${item.term}${item.french_term ? ` (${item.french_term})` : ''}\n\nبالدارجة المغربية:\n${item.darija_explanation}\n\nالشرح المبسط:\n${item.simple_explanation}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      triggerHaptic('success');
      showToast(`تم نسخ شرح «${item.term}»`, 'success');
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
    } catch {
      showToast('تعذر النسخ التلقائي', 'error');
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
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

        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          {LEGAL_GLOSSARY_ITEMS.length} مصطلحاً قانونياً
        </span>
      </div>

      {/* Page Header */}
      <header className="space-y-1.5 animate-card-in">
        <div className="flex items-center gap-2 text-xs font-bold font-ui text-[#9A7622] dark:text-[#E6C767]">
          <BookOpen className="w-4 h-4" />
          <span>القاموس القانوني المبسط</span>
        </div>
        <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          معاني القانون
        </h1>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          شرح المصطلحات القانونية المغربية بلغة بسيطة وبالدارجة، من «الوجيبة الكرائية» إلى «قضاء المستعجلات».
        </p>
      </header>

      {/* Search Bar */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setFocusedTermId(undefined);
            }}
            placeholder="ابحث عن مصطلح: الشقاق، الفوريان، التسبيق، مفوض قضائي، Référé..."
            aria-label="ابحث في قاموس معاني القانون"
            className="w-full min-h-[52px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] pr-11 pl-11 text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#C8A24A]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث في القاموس"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="تصنيفات المصطلحات القانونية"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-3.5 px-3.5 sm:mx-0 sm:px-0"
        >
          {GLOSSARY_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  triggerHaptic('tap');
                  setSelectedCategory(cat.id);
                  setFocusedTermId(undefined);
                }}
                className={`min-h-[44px] px-4 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                  isActive
                    ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                    : 'bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
        <span>
          النتائج المعروضة: <strong className="text-[#0B1E3D] dark:text-slate-200">{filteredTerms.length}</strong>
        </span>
        {focusedTermId && (
          <button
            type="button"
            onClick={() => setFocusedTermId(undefined)}
            className="font-bold text-[#9A7622] dark:text-[#E6C767] hover:underline cursor-pointer"
          >
            إزالة تمييز المصطلح
          </button>
        )}
      </div>

      {/* Glossary List */}
      {filteredTerms.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-6 sm:p-8 text-center space-y-4">
          <p className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
            لم نعثر على مصطلح يطابق «{searchQuery}»
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            جرّب البحث بكلمة أخرى بالعربية أو بالدارجة (مثل: الكونسطا، التسبيق، البروصي، النفقة).
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('all');
            }}
            className="min-h-[48px] px-5 rounded-2xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>عرض جميع المصطلحات</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTerms.map((item) => {
            const isFocused = focusedTermId === item.id;
            const relatedArticles = (item.relatedArticleIds ?? [])
              .map((artId) => articles.find((a) => a.id === artId))
              .filter((a): a is NonNullable<typeof a> => Boolean(a));

            return (
              <article
                key={item.id}
                ref={(el) => {
                  termRefs.current[item.id] = el;
                }}
                className={`rounded-3xl border bg-white dark:bg-[#0D1A33] p-5 flex flex-col justify-between gap-4 transition-all animate-card-in ${
                  isFocused
                    ? 'border-[#C8A24A] ring-2 ring-[#C8A24A]/35'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  {/* Unboxed Category + French Equivalent Metadata */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#9A7622] dark:text-[#E6C767]">
                        {item.categoryLabel}
                      </span>
                      {item.french_term && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr">{item.french_term}</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCopyTerm(item)}
                      aria-label={`نسخ شرح ${item.term}`}
                      className="min-h-[40px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 hover:border-[#C8A24A] cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === item.id ? 'نُسخ' : 'نسخ'}</span>
                    </button>
                  </div>

                  {/* Term Heading */}
                  <h2 className="font-heading text-[20px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
                    {item.term}
                  </h2>

                  {/* Darija Explanation */}
                  <div className="rounded-2xl bg-[#C8A24A]/10 dark:bg-[#C8A24A]/15 p-3.5 space-y-1">
                    <p className="text-xs font-extrabold font-ui text-[#9A7622] dark:text-[#E6C767]">
                      بالدارجة المغربية
                    </p>
                    <p className="font-prose text-[#0B1E3D] dark:text-slate-100 font-medium">
                      {item.darija_explanation}
                    </p>
                  </div>

                  {/* Simple Arabic Explanation */}
                  <div className="space-y-1">
                    <p className="text-xs font-bold font-ui text-slate-500 dark:text-slate-400">
                      المعنى المبسط
                    </p>
                    <p className="font-prose text-slate-700 dark:text-slate-300">
                      {item.simple_explanation}
                    </p>
                  </div>

                  {item.example_darija && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-2.5">
                      <strong className="text-slate-700 dark:text-slate-200">مثال: </strong>
                      {item.example_darija}
                    </p>
                  )}
                </div>

                {/* Related Articles */}
                {relatedArticles.length > 0 && (
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      مواد قانونية يظهر فيها المصطلح:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {relatedArticles.map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('tap');
                            onOpenArticle(art.id);
                          }}
                          className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#071124] border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:border-[#C8A24A] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className="truncate max-w-[200px]">
                            {art.article_number} · {art.title}
                          </span>
                          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
