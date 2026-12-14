import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Clock,
  FileText,
  Info,
  Landmark,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { QUICK_SITUATIONS, RIGHTS_IN_MINUTE } from '../data/moroccanLawsSeed';
import {
  COURT_TYPE_OPTIONS,
  suggestCourtTypeFromText,
} from '../data/moroccanCourtsCatalog';
import { useApp } from '../context/AppContext';
import type { CourtType, QuickSituationGuide } from '../types/legal';
import { CategoryIcon, LegalDisclaimer, UpdateImportanceText } from '../components/LegalIcons';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { VoiceSearchModal } from '../components/VoiceSearchModal';

interface HomeScreenProps {
  onSearchSubmit: (query: string, semanticQuery?: string) => void;
  onSelectSituation: (query: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenArticle: (articleId: string) => void;
  onOpenLaw: (lawId: string) => void;
  onOpenLibrary: () => void;
  onOpenAssistant: () => void;
  onOpenWhatChanged?: (lawId?: string, updateId?: string) => void;
  onOpenSources?: () => void;
  onOpenPrivacy?: () => void;
  onOpenAbout?: () => void;
  onOpenCourts?: (opts?: { query?: string; type?: CourtType | 'all' }) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onSearchSubmit,
  onSelectSituation,
  onSelectCategory,
  onOpenArticle,
  onOpenLaw,
  onOpenLibrary,
  onOpenAssistant,
  onOpenWhatChanged,
  onOpenSources,
  onOpenPrivacy,
  onOpenAbout,
  onOpenCourts,
}) => {
  const { categories, legalUpdates, laws, articles, triggerHaptic } = useApp();
  const [queryInput, setQueryInput] = useState('');
  const [showSituationsSheet, setShowSituationsSheet] = useState(false);
  const [activeSituation, setActiveSituation] = useState<QuickSituationGuide | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('tap');
    onSearchSubmit(queryInput.trim());
  };

  return (
    <div className="space-y-6 pb-4">
      {/* 1. Large Hero Search Box at Top */}
      <section className="rounded-3xl bg-[#0B1E3D] text-slate-100 p-5 sm:p-7 border border-[#C8A24A]/35 shadow-sm animate-card-in">
        <div className="space-y-3.5">
          <p className="font-ui text-sm font-semibold text-[#E6C767]">
            دليل القوانين المغربية المبسّط
          </p>
          <h1
            className="font-brand text-[28px] sm:text-[32px] font-bold leading-[1.4] text-slate-50"
            style={{ textWrap: 'balance' }}
          >
            افهم حقك، ببساطة
          </h1>

          <form onSubmit={handleFormSubmit} className="pt-1 space-y-2.5">
            <label htmlFor="home-search-input" className="sr-only">
              اكتب مشكلتك أو ابحث عن قانون
            </label>
            <div className="relative">
              <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                id="home-search-input"
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="اكتب مشكلتك أو ابحث عن قانون..."
                className="w-full min-h-[54px] rounded-2xl bg-white dark:bg-[#0D1A33] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 pr-11 pl-16 sm:pl-32 text-base font-medium font-ui border border-transparent dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
              />
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setVoiceOpen(true);
                }}
                aria-label="البحث الصوتي بالدارجة المغربية"
                title="البحث الصوتي بالدارجة"
                className="absolute left-1.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] sm:px-3 rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/20 hover:bg-[#0B1E3D]/20 text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center gap-1.5 text-sm font-bold font-ui transition-transform active:scale-95 cursor-pointer"
              >
                <Mic className="w-5 h-5 shrink-0" />
                <span className="hidden sm:inline">بالصوت</span>
              </button>
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[48px] px-7 rounded-2xl bg-[#C8A24A] hover:bg-[#D4AF37] text-[#071124] font-bold text-base font-ui transition-transform active:scale-[0.98] cursor-pointer"
            >
              ابحث الآن
            </button>
          </form>
        </div>
      </section>

      {/* 2. Categories: Horizontal Scrollable Cards */}
      <section className="space-y-3 animate-card-in">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100">
            تصنيفات القوانين
          </h2>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onOpenLibrary();
            }}
            className="min-h-[48px] px-2 inline-flex items-center gap-1 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline cursor-pointer"
          >
            <span>كل القوانين ({laws.length})</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {categories.map((cat) => {
            const lawCount = laws.filter((l) => l.category_id === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onSelectCategory(cat.id);
                }}
                className="snap-start shrink-0 w-[144px] sm:w-[168px] min-h-[118px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-right hover:border-[#C8A24A] active:scale-[0.97] transition-all flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#0B1E3D]/8 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0">
                    <CategoryIcon name={cat.icon} className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {lawCount}
                  </span>
                </div>
                <div className="space-y-0.5">
                  <h3 className="font-bold text-sm text-[#0B1E3D] dark:text-slate-100 truncate">
                    {cat.name_ar}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {lawCount === 1 ? 'قانون واحد' : `${lawCount} قوانين`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Rights in a Minute: Short Horizontal Scrollable Cards */}
      <section className="space-y-3 animate-card-in">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100">
            حقوقك في دقيقة
          </h2>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5 text-[#C8A24A]" />
            <span>اسحب للقراءة</span>
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {RIGHTS_IN_MINUTE.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenArticle(item.articleId);
              }}
              className="snap-start shrink-0 w-[272px] sm:w-[300px] min-h-[144px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-right hover:border-[#C8A24A] active:scale-[0.98] transition-all flex flex-col justify-between gap-2 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold font-ui text-[#9A7622] dark:text-[#E6C767]">
                  {item.categoryName}
                </span>
                <span className="tabular-nums">{item.readTime}</span>
              </div>
              <h3 className="font-heading font-bold text-base text-[#0B1E3D] dark:text-slate-100 leading-snug line-clamp-2">
                {item.title}
              </h3>
              <p className="text-[15px] sm:text-base text-slate-600 dark:text-slate-300 leading-[1.65] line-clamp-2">
                {item.summary}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Latest Legal Updates (Clean Simple List) */}
      <section className="space-y-3 animate-card-in">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100">
            آخر التحديثات القانونية
          </h2>
          {onOpenWhatChanged ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenWhatChanged();
              }}
              className="min-h-[44px] px-2 inline-flex items-center gap-1 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline cursor-pointer"
            >
              <span>ما تغيّر؟</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <BookOpen className="w-4 h-4 text-[#B89030] dark:text-[#E6C767]" />
          )}
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {legalUpdates.slice(0, 3).map((upd) => {
            const parentLaw = laws.find((l) => l.id === upd.law_id);
            return (
              <button
                key={upd.id}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  if (onOpenWhatChanged) {
                    onOpenWhatChanged(upd.law_id, upd.id);
                  } else {
                    onOpenLaw(upd.law_id);
                  }
                }}
                className="w-full min-h-[64px] p-4 text-right hover:bg-slate-50 dark:hover:bg-[#122242] active:scale-[0.99] transition-all flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="truncate">{parentLaw?.title_ar ?? 'تحديث تشريعي'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0">{upd.published_at}</span>
                    <span aria-hidden="true">·</span>
                    <UpdateImportanceText importance={upd.importance} />
                  </div>
                  <h3 className="font-bold text-sm text-[#0B1E3D] dark:text-slate-100 leading-snug line-clamp-1">
                    {upd.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                    {upd.change_summary}
                  </p>
                </div>
                <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Prominent Legal Assistant CTA + Quick Situations Entry */}
      <section className="rounded-3xl border border-[#C8A24A]/40 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0B1E3D] text-[#E6C767] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100">
              المساعد القانوني الذكي
            </h2>
            <p className="font-prose text-slate-600 dark:text-slate-300">
              اطرح سؤالك بالدارجة أو العربية أو الفرنسية واحصل على إجابة مبسطة مع المصادر الرسمية.
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onOpenAssistant();
            }}
            className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#0B1E3D] hover:bg-[#14305f] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-base font-ui inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>اسأل المساعد الذكي</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setShowSituationsSheet(true);
            }}
            className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-base font-semibold font-ui text-[#0B1E3D] dark:text-slate-200 inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#C8A24A]" />
            <span>مواقف يومية سريعة</span>
          </button>
        </div>
      </section>

      {/* 5b. Judicial Institutions Map Entry ("أين أقدّم شكواي؟") */}
      {onOpenCourts && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100">
                  أين أقدّم شكواي؟ — الجهات القضائية
                </h2>
                <p className="font-prose text-slate-600 dark:text-slate-300">
                  اعثر على أقرب محكمة أو مركز قضائي في مدينتك، مع العنوان، الهاتف، ورابط بوابة mahakim.ma.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {COURT_TYPE_OPTIONS.filter((opt) => opt.id !== 'all').map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenCourts({ type: opt.id });
                }}
                className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] hover:border-[#C8A24A] text-xs font-bold font-ui text-[#0B1E3D] dark:text-[#E6C767] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onOpenCourts();
            }}
            className="w-full sm:w-auto min-h-[48px] px-5 rounded-2xl bg-[#0B1E3D] hover:bg-[#14305f] text-white dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-sm font-ui inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
          >
            <MapPin className="w-4 h-4" />
            <span>افتح خريطة الجهات القضائية</span>
          </button>
        </section>
      )}

      {/* 6. Mobile PWA Install Strip & Public Trust Footer */}
      <section className="space-y-4 pt-1 animate-card-in">
        <div className="sm:hidden flex justify-center">
          <PWAInstallButton />
        </div>

        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {onOpenAbout && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenAbout();
                }}
                className="min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] hover:border-[#C8A24A] text-xs font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Info className="w-4 h-4 text-[#C8A24A]" />
                <span>من نحن</span>
              </button>
            )}
            {onOpenSources && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenSources();
                }}
                className="min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] hover:border-[#C8A24A] text-xs font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Landmark className="w-4 h-4 text-[#C8A24A]" />
                <span>مصادرنا الرسمية</span>
              </button>
            )}
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenPrivacy();
                }}
                className="min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] hover:border-[#C8A24A] text-xs font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#C8A24A]" />
                <span>سياسة الخصوصية</span>
              </button>
            )}
          </div>

          <LegalDisclaimer />
        </div>
      </section>

      {/* Quick Situations Selector Sheet */}
      {showSituationsSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="مواقف يومية سريعة"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl max-h-[85vh] overflow-y-auto space-y-4">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-extrabold text-[#0B1E3D] dark:text-slate-100">
                اختر موقفك اليومي
              </h3>
              <button
                type="button"
                onClick={() => setShowSituationsSheet(false)}
                aria-label="إغلاق"
                className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {QUICK_SITUATIONS.map((sit) => (
                <button
                  key={sit.id}
                  type="button"
                  onClick={() => {
                    setShowSituationsSheet(false);
                    setActiveSituation(sit);
                  }}
                  className="w-full min-h-[52px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] hover:border-[#C8A24A] px-4 py-3 text-right flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#0B1E3D] dark:text-slate-100">
                    {sit.label}
                  </span>
                  <ArrowLeft className="w-4 h-4 text-[#C8A24A] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Instant Step-by-Step Situation Playbook Sheet */}
      {activeSituation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
        >
          <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto space-y-5">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                  ماذا أفعل خطوة بخطوة؟
                </p>
                <h3 className="text-lg font-extrabold text-[#0B1E3D] dark:text-slate-100 mt-0.5">
                  {activeSituation.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSituation(null)}
                aria-label="إغلاق"
                className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                  <FileText className="w-4 h-4" />
                  <span>1. ماذا توثّق فوراً؟</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeSituation.whatToDocument}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                  <Timer className="w-4 h-4" />
                  <span>2. الآجال القانونية المهمة</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeSituation.deadlines}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                  <Building2 className="w-4 h-4" />
                  <span>3. إلى أي جهة تتوجه؟</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeSituation.authority}
                </p>
                {onOpenCourts && (
                  <button
                    type="button"
                    onClick={() => {
                      const suggested = suggestCourtTypeFromText(activeSituation.authority);
                      setActiveSituation(null);
                      onOpenCourts({ type: suggested });
                    }}
                    className="min-h-[40px] px-3 rounded-xl border border-[#C8A24A]/60 bg-white dark:bg-[#0D1A33] text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#C8A24A]" />
                    <span>ابحث عن أقرب محكمة على الخريطة</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                المواد القانونية ذات الصلة
              </p>
              <div className="space-y-2">
                {activeSituation.relatedArticleIds.map((artId) => {
                  const art = articles.find((a) => a.id === artId);
                  if (!art) return null;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => {
                        setActiveSituation(null);
                        onOpenArticle(art.id);
                      }}
                      className="w-full min-h-[52px] rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-right hover:border-[#C8A24A] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                          {art.article_number}
                        </span>
                        <p className="text-sm font-semibold text-[#0B1E3D] dark:text-slate-100 truncate">
                          {art.title}
                        </p>
                      </div>
                      <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const q = activeSituation.query;
                setActiveSituation(null);
                onSelectSituation(q);
              }}
              className="w-full min-h-[48px] rounded-2xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>اسأل المساعد الذكي عن حالتك</span>
            </button>

            <LegalDisclaimer />
          </div>
        </div>
      )}

      <VoiceSearchModal
        isOpen={voiceOpen}
        mode="search"
        onClose={() => setVoiceOpen(false)}
        onSearchConfirm={(spoken, semantic) => {
          setQueryInput(spoken);
          onSearchSubmit(spoken, semantic);
        }}
        onFallbackToTyping={() => {
          window.setTimeout(() => searchInputRef.current?.focus(), 60);
        }}
      />
    </div>
  );
};
