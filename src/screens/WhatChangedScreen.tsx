import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  BookOpen,
  Columns2,
  ExternalLink,
  FileDiff,
  Filter,
  History,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeWordDiff } from '../lib/textDiff';
import { getSafeExternalUrl } from '../lib/urlUtils';
import {
  LawStatusText,
  LegalDisclaimer,
  UpdateImportanceText,
} from '../components/LegalIcons';
import type { Law, LawArchiveVersion, LegalUpdate, UpdateImportance } from '../types/legal';

interface WhatChangedScreenProps {
  initialLawId?: string;
  initialUpdateId?: string;
  onBack: () => void;
  onOpenLaw: (lawId: string) => void;
  onOpenArticle: (articleId: string) => void;
}

interface UnifiedChangeEntry {
  id: string;
  lawId: string;
  law?: Law;
  articleId?: string;
  articleNumber?: string;
  title: string;
  changeSummary: string;
  versionLabel: string;
  previousText: string;
  newText: string;
  officialReference: string;
  date: string;
  sourceUrl: string;
  importance: UpdateImportance;
  updateId?: string;
}

type DiffViewMode = 'inline' | 'split';

export const WhatChangedScreen: React.FC<WhatChangedScreenProps> = ({
  initialLawId,
  initialUpdateId,
  onBack,
  onOpenLaw,
  onOpenArticle,
}) => {
  const {
    laws,
    lawVersions,
    legalUpdates,
    followedLaws,
    toggleFollowLaw,
    markFollowedUpdatesSeen,
    triggerHaptic,
  } = useApp();

  const [selectedLawId, setSelectedLawId] = useState<string>(initialLawId ?? 'all');
  const [followedOnly, setFollowedOnly] = useState<boolean>(false);
  const [majorOnly, setMajorOnly] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<DiffViewMode>('inline');

  useEffect(() => {
    setSelectedLawId(initialLawId ?? 'all');
  }, [initialLawId]);

  const followedLawSet = useMemo(
    () => new Set(followedLaws.map((f) => f.law_id)),
    [followedLaws]
  );

  // Merge lawVersions and legalUpdates cleanly so every update or archive version renders a clear comparison
  const unifiedEntries = useMemo<UnifiedChangeEntry[]>(() => {
    const entries: UnifiedChangeEntry[] = [];
    const matchedVersionIds = new Set<string>();

    const findBestVersionForUpdate = (upd: LegalUpdate): LawArchiveVersion | undefined => {
      const sameLaw = lawVersions.filter((v) => v.law_id === upd.law_id && !matchedVersionIds.has(v.id));
      if (sameLaw.length === 0) return undefined;
      const exactDate = sameLaw.find((v) => v.archived_at === upd.published_at);
      return exactDate ?? sameLaw[0];
    };

    for (const upd of legalUpdates) {
      const law = laws.find((l) => l.id === upd.law_id);
      const matchedVer = findBestVersionForUpdate(upd);
      if (matchedVer) {
        matchedVersionIds.add(matchedVer.id);
      }
      entries.push({
        id: upd.id,
        updateId: upd.id,
        lawId: upd.law_id,
        law,
        articleId: matchedVer?.article_id,
        articleNumber: matchedVer?.article_number,
        title: upd.title,
        changeSummary: upd.change_summary,
        versionLabel: matchedVer?.version_label ?? 'تحديث تشريعي مسجّل',
        previousText:
          matchedVer?.previous_text ??
          'الصيغة السابقة المعتمدة قبل صدور هذا التحيين في الجريدة الرسمية.',
        newText: matchedVer?.new_text ?? upd.change_summary,
        officialReference: matchedVer?.official_reference ?? law?.official_reference ?? 'الجريدة الرسمية',
        date: upd.published_at,
        sourceUrl: upd.source_url || matchedVer?.source_url || law?.official_source_url || '',
        importance: upd.importance ?? 'major',
      });
    }

    for (const ver of lawVersions) {
      if (matchedVersionIds.has(ver.id)) continue;
      const law = laws.find((l) => l.id === ver.law_id);
      entries.push({
        id: ver.id,
        lawId: ver.law_id,
        law,
        articleId: ver.article_id,
        articleNumber: ver.article_number,
        title: ver.article_number
          ? `${ver.version_label} · ${ver.article_number}`
          : ver.version_label,
        changeSummary: ver.change_summary,
        versionLabel: ver.version_label,
        previousText: ver.previous_text,
        newText: ver.new_text,
        officialReference: ver.official_reference,
        date: ver.archived_at,
        sourceUrl: ver.source_url,
        importance: 'major',
      });
    }

    return entries.sort((a, b) => {
      if (initialUpdateId) {
        if (a.updateId === initialUpdateId) return -1;
        if (b.updateId === initialUpdateId) return 1;
      }
      return b.date.localeCompare(a.date);
    });
  }, [legalUpdates, lawVersions, laws, initialUpdateId]);

  const filteredEntries = useMemo(() => {
    return unifiedEntries.filter((entry) => {
      if (selectedLawId !== 'all' && entry.lawId !== selectedLawId) return false;
      if (followedOnly && !followedLawSet.has(entry.lawId)) return false;
      if (majorOnly && entry.importance !== 'major') return false;
      return true;
    });
  }, [unifiedEntries, selectedLawId, followedOnly, majorOnly, followedLawSet]);

  // Mark viewed followed updates as seen cleanly
  useEffect(() => {
    const visibleFollowedUpdateIds = filteredEntries
      .filter((e) => e.updateId && followedLawSet.has(e.lawId))
      .map((e) => e.updateId as string);
    if (visibleFollowedUpdateIds.length > 0) {
      markFollowedUpdatesSeen(visibleFollowedUpdateIds);
    }
  }, [filteredEntries, followedLawSet, markFollowedUpdatesSeen]);

  const scopedLaw = selectedLawId !== 'all' ? laws.find((l) => l.id === selectedLawId) : undefined;

  return (
    <div className="space-y-5 pb-12">
      {/* Top Bar */}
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

        {/* Inline Diff vs Split View Toggle */}
        <div
          role="group"
          aria-label="طريقة عرض الفروقات"
          className="inline-flex items-center gap-1 p-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33]"
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setViewMode('inline');
            }}
            aria-pressed={viewMode === 'inline'}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'inline'
                ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileDiff className="w-3.5 h-3.5" />
            <span>الفروقات مدمجة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setViewMode('split');
            }}
            aria-pressed={viewMode === 'split'}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'split'
                ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>نسختان متقابلتان</span>
          </button>
        </div>
      </div>

      {/* Screen Header */}
      <header className="space-y-1.5 animate-card-in">
        <div className="flex items-center gap-2 text-xs font-bold font-ui text-[#9A7622] dark:text-[#E6C767]">
          <History className="w-4 h-4" />
          <span>مقارنة الصيغ الرسمية والأرشيف التشريعي</span>
        </div>
        <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          {scopedLaw ? `ما تغيّر في ${scopedLaw.title_ar}؟` : 'ما تغيّر؟'}
        </h1>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          قارن بين النسخة القديمة والنسخة الجديدة لأي قانون أو مادة، مع إبراز الكلمات المضافة والمحذوفة ومرجع الجريدة الرسمية.
        </p>
      </header>

      {/* Filter Bar */}
      <section
        aria-label="تصفية سجل التغييرات"
        className="flex items-center gap-2 flex-wrap"
      >
        {selectedLawId !== 'all' && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setSelectedLawId('all');
            }}
            className="min-h-[48px] px-4 rounded-2xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Filter className="w-4 h-4" />
            <span>عرض جميع القوانين</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            setFollowedOnly((p) => !p);
          }}
          aria-pressed={followedOnly}
          className={`min-h-[48px] px-4 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            followedOnly
              ? 'bg-[#0B1E3D] text-white border-[#0B1E3D] dark:bg-[#C8A24A] dark:text-[#071124] dark:border-[#C8A24A]'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200'
          }`}
        >
          <BellRing className="w-4 h-4" />
          <span>القوانين المتابَعة فقط ({followedLaws.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            setMajorOnly((p) => !p);
          }}
          aria-pressed={majorOnly}
          className={`min-h-[48px] px-4 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            majorOnly
              ? 'bg-[#0B1E3D] text-white border-[#0B1E3D] dark:bg-[#C8A24A] dark:text-[#071124] dark:border-[#C8A24A]'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-slate-700 dark:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>التعديلات الجوهرية فقط</span>
        </button>
      </section>

      {/* Diff Cards List */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-6 sm:p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
            لا توجد تعديلات مطابقة للتصفية الحالية.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedLawId('all');
              setFollowedOnly(false);
              setMajorOnly(false);
            }}
            className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold cursor-pointer"
          >
            عرض جميع التحديثات
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEntries.map((entry) => {
            const diff = computeWordDiff(entry.previousText, entry.newText);
            const isFollowed = followedLawSet.has(entry.lawId);
            const isHighlightedTarget = Boolean(initialUpdateId && entry.updateId === initialUpdateId);

            return (
              <article
                key={entry.id}
                className={`rounded-3xl border bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4 animate-card-in ${
                  isHighlightedTarget
                    ? 'border-[#C8A24A] ring-1 ring-[#C8A24A]/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {/* Top Metadata Row */}
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="font-bold text-[#9A7622] dark:text-[#E6C767]">
                        {entry.law?.title_ar ?? 'نص قانوني مغربي'}
                      </span>
                      {entry.articleNumber && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#0B1E3D] dark:text-slate-200">
                            {entry.articleNumber}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{entry.date}</span>
                    </div>

                    <h2 className="text-base sm:text-lg font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
                      {entry.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    <UpdateImportanceText importance={entry.importance} />
                    {entry.law && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <LawStatusText status={entry.law.status} />
                      </>
                    )}
                  </div>
                </div>

                {/* Change Summary */}
                <p className="font-prose text-slate-700 dark:text-slate-200">
                  {entry.changeSummary}
                </p>

                {/* Diff Legend & Stats */}
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 pt-1">
                  <span>{entry.versionLabel}</span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span className="text-rose-700 dark:text-rose-400 font-semibold">
                      محذوف ({diff.removedWords})
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      مضاف ({diff.addedWords})
                    </span>
                  </div>
                </div>

                {/* Diff Rendering */}
                {viewMode === 'inline' ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 sm:p-5 font-legal text-slate-900 dark:text-slate-100">
                    {diff.segments.map((seg, idx) => {
                      if (seg.kind === 'removed') {
                        return (
                          <del
                            key={idx}
                            className="bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 line-through rounded px-1 py-0.5 mx-0.5"
                          >
                            {seg.text}
                          </del>
                        );
                      }
                      if (seg.kind === 'added') {
                        return (
                          <ins
                            key={idx}
                            className="no-underline bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold rounded px-1 py-0.5 mx-0.5"
                          >
                            {seg.text}
                          </ins>
                        );
                      }
                      return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-4 space-y-1.5">
                      <p className="text-xs font-extrabold font-ui text-rose-800 dark:text-rose-300">
                        النسخة القديمة
                      </p>
                      <p className="font-legal text-slate-800 dark:text-slate-200">
                        {entry.previousText}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 space-y-1.5">
                      <p className="text-xs font-extrabold font-ui text-emerald-800 dark:text-emerald-300">
                        النسخة الجديدة
                      </p>
                      <p className="font-legal text-slate-800 dark:text-slate-100 font-medium">
                        {entry.newText}
                      </p>
                    </div>
                  </div>
                )}

                {/* Official Reference & Action Buttons */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {entry.officialReference}
                  </span>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('success');
                        void toggleFollowLaw(entry.lawId);
                      }}
                      className={`min-h-[48px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        isFollowed
                          ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                          : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isFollowed ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                      <span>{isFollowed ? 'متابَع' : 'تابع هذا القانون'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap');
                        onOpenLaw(entry.lawId);
                      }}
                      className="min-h-[48px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>قراءة القانون</span>
                    </button>

                    {entry.articleId && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          onOpenArticle(entry.articleId!);
                        }}
                        className="min-h-[48px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        فتح المادة
                      </button>
                    )}

                    {(() => {
                      const safeEntryUrl = getSafeExternalUrl(entry.sourceUrl);
                      return safeEntryUrl ? (
                        <a
                          href={safeEntryUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-3 inline-flex items-center gap-1 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline"
                        >
                          <span>المصدر الرسمي</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : null;
                    })()}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <LegalDisclaimer />
    </div>
  );
};
