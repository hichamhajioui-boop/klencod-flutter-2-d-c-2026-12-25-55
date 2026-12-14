import React from 'react';
import { ArrowLeft, BookOpen, X } from 'lucide-react';
import type { LegalGlossaryTerm } from '../types/legal';

interface GlossaryTermSheetProps {
  term: LegalGlossaryTerm | null;
  onClose: () => void;
  onOpenInGlossary: (termId: string) => void;
  onOpenArticle?: (articleId: string) => void;
}

export const GlossaryTermSheet: React.FC<GlossaryTermSheetProps> = ({
  term,
  onClose,
  onOpenInGlossary,
  onOpenArticle,
}) => {
  if (!term) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تعريف مصطلح: ${term.term}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto space-y-4"
      >
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold font-ui text-[#9A7622] dark:text-[#E6C767]">
                {term.categoryLabel}
              </span>
              {term.french_term && (
                <>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="font-latin truncate">
                    {term.french_term}
                  </span>
                </>
              )}
            </div>
            <h3 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
              {term.term}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق تعريف المصطلح"
            className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Darija Explanation */}
        <div className="rounded-2xl bg-[#C8A24A]/10 dark:bg-[#C8A24A]/15 border border-[#C8A24A]/30 p-4 space-y-1.5">
          <p className="text-xs font-extrabold font-ui text-[#9A7622] dark:text-[#E6C767]">
            المعنى بالدارجة المغربية
          </p>
          <p className="font-prose text-[#0B1E3D] dark:text-slate-100 font-medium">
            {term.darija_explanation}
          </p>
        </div>

        {/* Simple MSA Explanation */}
        <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1.5">
          <p className="text-xs font-bold font-ui text-slate-500 dark:text-slate-400">
            الشرح القانوني المبسط
          </p>
          <p className="font-prose text-slate-700 dark:text-slate-200">
            {term.simple_explanation}
          </p>
        </div>

        {term.example_darija && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
            <p className="text-xs font-bold font-ui text-[#0B1E3D] dark:text-[#E6C767]">مثال تطبيقي</p>
            <p className="font-prose text-slate-600 dark:text-slate-300">
              {term.example_darija}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInGlossary(term.id);
            }}
            className="flex-1 min-h-[48px] px-4 rounded-2xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-base font-bold font-ui inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>فتح في «معاني القانون»</span>
            <ArrowLeft className="w-4 h-4" />
          </button>

          {onOpenArticle && term.relatedArticleIds && term.relatedArticleIds[0] && (
            <button
              type="button"
              onClick={() => {
                const artId = term.relatedArticleIds![0];
                onClose();
                onOpenArticle(artId);
              }}
              className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-base font-bold font-ui text-[#0B1E3D] dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>المادة المرتبطة</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
