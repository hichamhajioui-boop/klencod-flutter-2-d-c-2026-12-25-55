import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  BookmarkCheck,
  CheckCheck,
  Download,
  ExternalLink,
  FileDiff,
  FolderOpen,
  HardDrive,
  Landmark,
  MapPin,
  Navigation,
  NotebookPen,
  Trash2,
  User,
} from 'lucide-react';
import { SAVED_FOLDERS } from '../data/moroccanLawsSeed';
import {
  MAHAKIM_OFFICIAL_PORTAL_URL,
  buildGoogleMapsCourtUrl,
} from '../data/moroccanCourtsCatalog';
import { useApp } from '../context/AppContext';
import { OfflineAvailabilityText, UpdateImportanceText } from '../components/LegalIcons';
import { formatArabicBytes } from '../lib/offlineCache';
import { getSafeExternalUrl } from '../lib/urlUtils';
import type { CourtType, NotificationPreferenceMode } from '../types/legal';

interface SavedScreenProps {
  onOpenArticle: (articleId: string) => void;
  onOpenLaw: (lawId: string) => void;
  onOpenAccount: () => void;
  onOpenWhatChanged: (lawId?: string, updateId?: string) => void;
  onOpenCourts?: (opts?: {
    focusCourtId?: string;
    type?: CourtType | 'all';
    city?: string;
  }) => void;
}

export const SavedScreen: React.FC<SavedScreenProps> = ({
  onOpenArticle,
  onOpenLaw,
  onOpenAccount,
  onOpenWhatChanged,
  onOpenCourts,
}) => {
  const {
    user,
    articles,
    laws,
    savedArticles,
    savedCourts,
    followedLaws,
    followedUpdates,
    unreadFollowedUpdatesCount,
    markFollowedUpdatesSeen,
    notificationPreference,
    setNotificationPreference,
    notificationPermission,
    enableDeviceNotifications,
    visitedLaws,
    visitedArticles,
    offlineStorageStats,
    toggleSaveArticle,
    toggleSaveCourt,
    updateSavedArticleMeta,
    toggleFollowLaw,
    saveImportantLawsOfflinePack,
    removeLawOffline,
    clearOfflineCache,
    triggerHaptic,
  } = useApp();

  const [selectedFolder, setSelectedFolder] = useState<string>('الكل');
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [editFolder, setEditFolder] = useState('عام');
  const [editNote, setEditNote] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [deviceEstimate, setDeviceEstimate] = useState<{ usage: number; quota: number } | null>(
    null
  );

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return;
    let cancelled = false;
    void navigator.storage
      .estimate()
      .then((est) => {
        if (!cancelled && typeof est.usage === 'number' && typeof est.quota === 'number') {
          setDeviceEstimate({ usage: est.usage, quota: est.quota });
        }
      })
      .catch(() => {
        // ignore unsupported browser estimate errors
      });
    return () => {
      cancelled = true;
    };
  }, [offlineStorageStats]);

  const filteredSavedArticles = useMemo(() => {
    if (selectedFolder === 'الكل') return savedArticles;
    return savedArticles.filter((s) => (s.folder || 'عام') === selectedFolder);
  }, [savedArticles, selectedFolder]);

  const offlineLawList = Object.values(visitedLaws);
  const offlineArticleList = Object.values(visitedArticles);
  const standaloneOfflineArticles = offlineArticleList.filter((a) => !visitedLaws[a.law_id]);

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-1">
        <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          المحفوظات
        </h1>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          المواد القانونية التي حفظتها، القوانين المتابَعة وتنبيهاتها، والنسخ المتاحة دون إنترنت.
        </p>
      </div>

      {/* Followed Law Update Alerts */}
      {followedUpdates.length > 0 && (
        <section className="rounded-3xl border border-[#C8A24A]/50 bg-[#C8A24A]/10 dark:bg-[#C8A24A]/15 p-5 space-y-3 animate-card-in">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-heading text-[20px] font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center gap-2">
              <BellRing className="w-5 h-5 text-[#9A7622] dark:text-[#E6C767]" />
              <span>
                تنبيهات القوانين المتابَعة
                {unreadFollowedUpdatesCount > 0 ? ` (${unreadFollowedUpdatesCount} جديد)` : ''}
              </span>
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenWhatChanged();
                }}
                className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FileDiff className="w-4 h-4" />
                <span>صفحة «ما تغيّر؟»</span>
              </button>
              {unreadFollowedUpdatesCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    markFollowedUpdatesSeen();
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>تعليم الكل كمقروء</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {followedUpdates.slice(0, 5).map((upd) => {
              const parent = laws.find((l) => l.id === upd.law_id);
              return (
                <div
                  key={upd.id}
                  className="rounded-2xl bg-white dark:bg-[#0D1A33] border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="font-bold text-[#9A7622] dark:text-[#E6C767]">
                        {parent?.title_ar ?? 'قانون متابَع'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{upd.published_at}</span>
                      <span aria-hidden="true">·</span>
                      <UpdateImportanceText importance={upd.importance} />
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
                      {upd.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {upd.change_summary}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('tap');
                      markFollowedUpdatesSeen([upd.id]);
                      onOpenWhatChanged(upd.law_id, upd.id);
                    }}
                    className="min-h-[48px] px-4 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <FileDiff className="w-4 h-4" />
                    <span>ما تغيّر؟</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Articles with Folder Organization & Notes */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-[20px] font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center gap-2">
            <BookmarkCheck className="w-5 h-5 text-[#C8A24A]" />
            <span>المواد المحفوظة (<span className="tabular-nums">{savedArticles.length}</span>)</span>
          </h2>
        </div>

        {user && savedArticles.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {['الكل', ...SAVED_FOLDERS].map((folder) => (
              <button
                key={folder}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setSelectedFolder(folder);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedFolder === folder
                    ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                    : 'bg-slate-100 dark:bg-[#071124] text-slate-700 dark:text-slate-300'
                }`}
              >
                {folder}
              </button>
            ))}
          </div>
        )}

        {!user ? (
          <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-3">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              سجّل الدخول في حسابك لمزامنة المواد المحفوظة وملاحظاتك الشخصية عبر جميع أجهزتك.
            </p>
            <button
              type="button"
              onClick={onOpenAccount}
              className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <User className="w-4 h-4" />
              <span>الانتقال إلى حسابي</span>
            </button>
          </div>
        ) : filteredSavedArticles.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد مواد محفوظة في هذا التصنيف. اضغط «حفظ» داخل أي مادة لإضافتها هنا.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredSavedArticles.map((saved) => {
              const art = articles.find((a) => a.id === saved.article_id);
              if (!art) return null;
              const isEditing = editingArticleId === art.id;
              return (
                <div
                  key={saved.id}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(art.id)}
                      className="text-right flex-1 min-w-0 min-h-[48px] cursor-pointer"
                    >
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-[#9A7622] dark:text-[#E6C767]">
                          {art.article_number}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <FolderOpen className="w-3.5 h-3.5" />
                          {saved.folder || 'عام'}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100 truncate mt-0.5">
                        {art.title}
                      </p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingArticleId(null);
                          } else {
                            setEditingArticleId(art.id);
                            setEditFolder(saved.folder || 'عام');
                            setEditNote(saved.note || '');
                          }
                        }}
                        aria-label="تعديل الملاحظة والملف"
                        className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-500 hover:text-[#0B1E3D] dark:hover:text-[#E6C767] cursor-pointer"
                      >
                        <NotebookPen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSaveArticle(art.id)}
                        aria-label="إزالة من المحفوظات"
                        className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {saved.note && !isEditing && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0D1A33] rounded-xl px-3.5 py-2.5 border border-slate-200/70 dark:border-slate-800">
                      {saved.note}
                    </p>
                  )}

                  {isEditing && (
                    <div className="space-y-2.5 pt-1">
                      <select
                        value={editFolder}
                        onChange={(e) => setEditFolder(e.target.value)}
                        aria-label="المجلد"
                        className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] px-3 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {SAVED_FOLDERS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        maxLength={1000}
                        placeholder="أضف ملاحظة شخصية..."
                        className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] px-3.5 text-sm text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingArticleId(null)}
                          className="min-h-[48px] px-4 rounded-xl text-xs font-semibold text-slate-500 cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void updateSavedArticleMeta(art.id, editFolder, editNote);
                            setEditingArticleId(null);
                          }}
                          className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold cursor-pointer"
                        >
                          حفظ
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Judicial Courts */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="font-heading text-[20px] font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center gap-2">
            <Landmark className="w-5 h-5 text-[#C8A24A]" />
            <span>
              الجهات القضائية المحفوظة (
              <span className="tabular-nums">{savedCourts.length}</span>)
            </span>
          </h2>
          {onOpenCourts && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenCourts();
              }}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C8A24A]"
            >
              <MapPin className="w-4 h-4" />
              <span>خريطة الجهات القضائية</span>
            </button>
          )}
        </div>

        {savedCourts.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            لم تحفظ أي محكمة أو مركز قضائي بعد. افتح «الجهات القضائية» واضغط «احفظ» على أي محكمة
            للرجوع إليها بسرعة.
          </p>
        ) : (
          <div className="space-y-3">
            {savedCourts.map((sc) => {
              const mapsUrl = getSafeExternalUrl(
                buildGoogleMapsCourtUrl(sc.name, sc.city, sc.placeId)
              );
              const sourceUrl =
                getSafeExternalUrl(sc.officialSourceUrl) ?? MAHAKIM_OFFICIAL_PORTAL_URL;
              return (
                <div
                  key={sc.id}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                        {sc.typeLabel} · {sc.city}
                      </p>
                      <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100">
                        {sc.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toggleSaveCourt({
                          id: sc.id,
                          placeId: sc.placeId,
                          name: sc.name,
                          type: sc.type,
                          typeLabel: sc.typeLabel,
                          city: sc.city,
                          officialSourceUrl: sourceUrl,
                        })
                      }
                      aria-label={`إزالة ${sc.name} من المحفوظات`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {onOpenCourts && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          onOpenCourts({
                            focusCourtId: sc.id,
                            type: sc.type,
                            city: sc.city,
                          });
                        }}
                        className="min-h-[40px] px-3 rounded-xl border border-[#C8A24A]/50 bg-[#C8A24A]/10 text-[#9A7622] dark:text-[#E6C767] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>عرض في الخريطة</span>
                      </button>
                    )}
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>افتح في Google Maps</span>
                      </a>
                    )}
                    <a
                      href={sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-[#0B1E3D] dark:text-[#E6C767] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>المصدر الرسمي</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Followed Laws & Restrained Notification Preferences */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#C8A24A]" />
            <span>القوانين المتابَعة ({followedLaws.length})</span>
          </h2>
          {notificationPermission !== 'unsupported' && notificationPermission !== 'granted' && (
            <button
              type="button"
              onClick={() => void enableDeviceNotifications()}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>تفعيل إشعارات الجهاز</span>
            </button>
          )}
        </div>

        {/* Restrained Notification Mode Selector */}
        <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-3.5 space-y-2.5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            تنظيم التنبيهات (لتفادي الإشعارات الكثيرة أو غير المهمة):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { id: 'major_only', label: 'التعديلات الجوهرية فقط (موصى به)' },
                { id: 'all_followed', label: 'كل تحديثات القوانين المتابَعة' },
                { id: 'in_app_only', label: 'داخل التطبيق فقط (بدون إشعارات)' },
              ] as { id: NotificationPreferenceMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setNotificationPreference(opt.id);
                }}
                aria-pressed={notificationPreference === opt.id}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold text-center cursor-pointer transition-colors ${
                  notificationPreference === opt.id
                    ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                    : 'bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {!user && followedLaws.length > 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            محفوظة على هذا الجهاز. سجّل الدخول في «حسابي» لمزامنة القوانين المتابَعة عبر أجهزتك.
          </p>
        )}

        {followedLaws.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا تتابع أي قانون حالياً. اضغط «تابع هذا القانون» داخل أي قانون لتصلك التعديلات المهمة.
          </p>
        ) : (
          <div className="space-y-2.5">
            {followedLaws.map((fl) => {
              const law = laws.find((l) => l.id === fl.law_id);
              if (!law) return null;
              return (
                <div
                  key={fl.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenLaw(law.id)}
                    className="text-right flex-1 min-w-0 min-h-[48px] flex flex-col justify-center cursor-pointer"
                  >
                    <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100 truncate">
                      {law.title_ar}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      آخر تحديث: {law.last_updated_at}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenWhatChanged(law.id)}
                    aria-label={`ما تغيّر في ${law.title_ar}`}
                    className="min-h-[48px] px-3 rounded-xl text-xs font-bold text-[#9A7622] dark:text-[#E6C767] hover:bg-white dark:hover:bg-[#0D1A33] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <FileDiff className="w-4 h-4" />
                    <span className="hidden sm:inline">ما تغيّر؟</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleFollowLaw(law.id)}
                    aria-label="إلغاء المتابعة"
                    className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Offline Storage Management */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100 inline-flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-[#C8A24A]" />
              <span>إدارة التخزين دون إنترنت</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {offlineStorageStats.lawsCount} قوانين · {offlineStorageStats.articlesCount} مادة ·{' '}
              المحتوى المحمّل: {formatArabicBytes(offlineStorageStats.downloadedContentBytes)}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('success');
                setConfirmClearAll(false);
                saveImportantLawsOfflinePack();
              }}
              className="min-h-[48px] px-4 rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>تحميل القوانين السارية والمهمة</span>
            </button>
          </div>
        </div>

        {/* Storage Usage Summary Strip */}
        <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div className="space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400">مساحة المحتوى المحمّل</p>
              <p className="text-sm font-extrabold text-[#0B1E3D] dark:text-[#E6C767] tabular-nums">
                {formatArabicBytes(offlineStorageStats.downloadedContentBytes)}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="text-slate-500 dark:text-slate-400">إجمالي بيانات التطبيق المحلية</p>
              <p className="text-sm font-extrabold text-[#0B1E3D] dark:text-slate-100 tabular-nums">
                {formatArabicBytes(offlineStorageStats.totalAppOfflineBytes)}
              </p>
            </div>
            {deviceEstimate && (
              <div className="space-y-0.5 col-span-2 sm:col-span-1">
                <p className="text-slate-500 dark:text-slate-400">تخزين المتصفح المتاح</p>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                  {formatArabicBytes(deviceEstimate.usage)} / {formatArabicBytes(deviceEstimate.quota)}
                </p>
              </div>
            )}
          </div>

          {(offlineLawList.length > 0 || offlineArticleList.length > 0) && (
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                يمكنك حذف قانون محدد أو تفريغ كل المحتوى المحمّل من الجهاز.
              </span>
              {!confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    setConfirmClearAll(true);
                  }}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف كل المحتوى المحمّل</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('success');
                      clearOfflineCache();
                      setConfirmClearAll(false);
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    تأكيد حذف الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {offlineLawList.length === 0 && offlineArticleList.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            أي قانون أو مادة تتصفحها أو تحمّلها تُخزّن محلياً على جهازك لتتمكن من قراءتها والبحث فيها حتى دون اتصال بالإنترنت.
          </p>
        ) : (
          <div className="space-y-4">
            {offlineLawList.length > 0 && (
              <div className="space-y-2.5">
                {offlineLawList.map((law) => {
                  const cachedCount = offlineStorageStats.perLawArticleCounts[law.id] ?? 0;
                  const lawSize = offlineStorageStats.perLawBytes[law.id] ?? 0;
                  return (
                    <div
                      key={law.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenLaw(law.id)}
                        className="text-right flex-1 min-w-0 min-h-[48px] flex flex-col justify-center cursor-pointer"
                      >
                        <p className="text-sm font-bold text-[#0B1E3D] dark:text-slate-100 truncate">
                          {law.title_ar}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          <span>{cachedCount} مادة</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatArabicBytes(lawSize)}</span>
                          <span aria-hidden="true">·</span>
                          <OfflineAvailabilityText available subject="law" />
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('tap');
                          removeLawOffline(law.id);
                        }}
                        aria-label={`حذف ${law.title_ar} من الجهاز`}
                        className="min-h-[48px] px-3 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span className="hidden sm:inline">حذف من الجهاز</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {standaloneOfflineArticles.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  مواد فردية متاحة دون إنترنت ({standaloneOfflineArticles.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {standaloneOfflineArticles.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => onOpenArticle(art.id)}
                      className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-right text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>
                        {art.article_number} · {art.title}
                      </span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <OfflineAvailabilityText available />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
