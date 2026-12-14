import React from 'react';
import {
  BookText,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  FileBadge,
  FileEdit,
  FileWarning,
  Gavel,
  HardDriveDownload,
  Info,
  Landmark,
  Receipt,
  Scale,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { LEGAL_DISCLAIMER_AR } from '../data/moroccanLawsSeed';
import type { LawStatus, UpdateImportance } from '../types/legal';

export const CategoryIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'w-5 h-5',
}) => {
  switch (name) {
    case 'ScrollText':
      return <ScrollText className={className} />;
    case 'BookText':
      return <BookText className={className} />;
    case 'Gavel':
      return <Gavel className={className} />;
    case 'Briefcase':
      return <Briefcase className={className} />;
    case 'Users':
      return <Users className={className} />;
    case 'ShieldAlert':
      return <ShieldAlert className={className} />;
    case 'FileWarning':
      return <FileWarning className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    case 'Car':
      return <Car className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'FileBadge':
      return <FileBadge className={className} />;
    case 'Landmark':
      return <Landmark className={className} />;
    case 'Receipt':
      return <Receipt className={className} />;
    default:
      return <Scale className={className} />;
  }
};

export const LawStatusText: React.FC<{ status: LawStatus }> = ({ status }) => {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>ساري</span>
      </span>
    );
  }
  if (status === 'amended') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
        <FileEdit className="w-3.5 h-3.5 shrink-0" />
        <span>معدّل</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      <span>ملغى</span>
    </span>
  );
};

export const OfflineAvailabilityText: React.FC<{
  available: boolean;
  subject?: 'article' | 'law';
}> = ({ available, subject = 'article' }) => {
  if (!available) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
      <HardDriveDownload className="w-3.5 h-3.5 shrink-0" />
      <span>{subject === 'law' ? 'محفوظ دون إنترنت' : 'متاحة دون إنترنت'}</span>
    </span>
  );
};

export const UpdateImportanceText: React.FC<{
  importance?: UpdateImportance;
}> = ({ importance = 'major' }) => {
  if (importance === 'minor') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>تحديث شكلي</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A7622] dark:text-[#E6C767]">
      <Sparkles className="w-3.5 h-3.5 shrink-0" />
      <span>تعديل جوهري</span>
    </span>
  );
};

export const LegalDisclaimer: React.FC<{ className?: string }> = ({ className = '' }) => {
  return (
    <div
      className={`rounded-2xl border border-[#C8A24A]/35 bg-[#C8A24A]/8 dark:bg-[#C8A24A]/10 px-4 py-3 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed ${className}`}
    >
      <Info className="w-4 h-4 text-[#9A7622] dark:text-[#E6C767] shrink-0 mt-0.5" />
      <p className="font-medium">{LEGAL_DISCLAIMER_AR}</p>
    </div>
  );
};
