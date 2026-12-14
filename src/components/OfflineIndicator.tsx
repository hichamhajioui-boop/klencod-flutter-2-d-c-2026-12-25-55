import React from 'react';
import { HardDrive, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatArabicBytes } from '../lib/offlineCache';

interface OfflineIndicatorProps {
  onManageOffline?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ onManageOffline }) => {
  const { isOnline, offlineStorageStats } = useApp();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="bg-amber-700 text-white px-3.5 py-2 text-xs font-medium flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-center"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff className="w-3.5 h-3.5 shrink-0" />
        <span>
          أنت تتصفح بدون إنترنت — القراءة والبحث متاحان للمحتوى المحمّل (
          {offlineStorageStats.lawsCount} قوانين ·{' '}
          {formatArabicBytes(offlineStorageStats.downloadedContentBytes)})
        </span>
      </span>
      {onManageOffline && (
        <button
          type="button"
          onClick={onManageOffline}
          className="min-h-[32px] px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>إدارة التخزين</span>
        </button>
      )}
    </div>
  );
};
