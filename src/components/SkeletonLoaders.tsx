import React from 'react';

export const LawCardSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-3 animate-pulse"
  >
    <div className="flex items-center justify-between">
      <div className="h-3.5 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-3.5 w-14 rounded-lg bg-slate-200 dark:bg-slate-800" />
    </div>
    <div className="space-y-2">
      <div className="h-5 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="h-3 w-1/2 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
    </div>
    <div className="space-y-1.5 pt-1">
      <div className="h-3.5 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
      <div className="h-3.5 w-5/6 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
    </div>
    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between">
      <div className="h-3.5 w-24 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
      <div className="h-3.5 w-20 rounded-lg bg-slate-200 dark:bg-slate-800" />
    </div>
  </div>
);

export const ScreenLoadingSkeleton: React.FC = () => (
  <div className="space-y-5 py-2" aria-label="جاري التحميل" role="status">
    <div className="h-7 w-48 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
    <div className="h-12 w-full rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 animate-pulse" />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <LawCardSkeleton />
      <LawCardSkeleton />
    </div>
  </div>
);
