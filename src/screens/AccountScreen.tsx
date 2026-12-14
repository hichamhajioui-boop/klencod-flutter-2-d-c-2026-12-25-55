import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bell,
  BellRing,
  BookOpen,
  Database,
  Info,
  Landmark,
  LogOut,
  MailCheck,
  MonitorSmartphone,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Type,
  UserCheck,
  X,
} from 'lucide-react';
import { SEED_ARTICLES, SEED_LAWS } from '../data/moroccanLawsSeed';
import { useApp } from '../context/AppContext';
import type {
  FontScale,
  LawStatus,
  NotificationPreferenceMode,
  ThemeMode,
  UpdateImportance,
} from '../types/legal';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface AccountScreenProps {
  onOpenSources?: () => void;
  onOpenGlossary?: () => void;
  onOpenPrivacy?: () => void;
  onOpenAbout?: () => void;
}

export const AccountScreen: React.FC<AccountScreenProps> = ({
  onOpenSources,
  onOpenGlossary,
  onOpenPrivacy,
  onOpenAbout,
}) => {
  const {
    user,
    authReady,
    isAdmin,
    laws,
    articles,
    signInEmail,
    signUpEmail,
    signInGoogle,
    logout,
    resendVerification,
    deleteAccountAndData,
    clearAllLocalData,
    seedFirestoreAsAdmin,
    publishLawUpdateAsAdmin,
    firestoreSynced,
    themeMode,
    setThemeMode,
    articleFontSize,
    setArticleFontSize,
    notificationPreference,
    setNotificationPreference,
    notificationPermission,
    enableDeviceNotifications,
    triggerHaptic,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Admin law update & archive state
  const [updLawId, setUpdLawId] = useState<string>(() => laws[0]?.id ?? '');
  const [updArticleId, setUpdArticleId] = useState<string>('');
  const [updStatus, setUpdStatus] = useState<LawStatus>('amended');
  const [updImportance, setUpdImportance] = useState<UpdateImportance>('major');
  const [updRef, setUpdRef] = useState('');
  const [updTitle, setUpdTitle] = useState('');
  const [updSummary, setUpdSummary] = useState('');
  const [updNewText, setUpdNewText] = useState('');
  const [publishingUpdate, setPublishingUpdate] = useState(false);

  // Account & data deletion confirmation state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [needsReauthPassword, setNeedsReauthPassword] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [confirmClearLocal, setConfirmClearLocal] = useState(false);

  const selectedLawArticles = useMemo(
    () => articles.filter((a) => a.law_id === updLawId),
    [articles, updLawId]
  );

  const handlePublishUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updLawId || !updTitle.trim() || !updSummary.trim()) return;
    setPublishingUpdate(true);
    try {
      await publishLawUpdateAsAdmin({
        lawId: updLawId,
        articleId: updArticleId || undefined,
        newStatus: updStatus,
        officialReference: updRef,
        updateTitle: updTitle,
        changeSummary: updSummary,
        newArticleText: updNewText || undefined,
        importance: updImportance,
      });
      setUpdTitle('');
      setUpdSummary('');
      setUpdNewText('');
      setUpdRef('');
    } finally {
      setPublishingUpdate(false);
    }
  };

  const mapAuthError = (err: unknown): string => {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
    if (
      code.includes('invalid-credential') ||
      code.includes('wrong-password') ||
      code.includes('user-not-found')
    ) {
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    }
    if (code.includes('email-already-in-use')) {
      return 'هذا البريد الإلكتروني مسجل مسبقاً.';
    }
    if (code.includes('weak-password')) {
      return 'كلمة المرور يجب أن تتكون من 6 أحرف على الأقل.';
    }
    if (code.includes('operation-not-allowed')) {
      return 'يرجى تفعيل تسجيل الدخول بالبريد الإلكتروني وكلمة المرور من لوحة تحكم Firebase Authentication.';
    }
    return 'تعذر إتمام تسجيل الدخول. تأكد من البيانات والمحاولة مرة أخرى.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInEmail(email, password);
      } else {
        await signUpEmail(name, email, password);
      }
      triggerHaptic('success');
    } catch (err) {
      triggerHaptic('error');
      setAuthError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInGoogle();
      triggerHaptic('success');
    } catch (err) {
      triggerHaptic('error');
      setAuthError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeleteAccount = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await deleteAccountAndData(needsReauthPassword ? reauthPassword : undefined);
      setShowDeleteModal(false);
      setNeedsReauthPassword(false);
      setReauthPassword('');
      triggerHaptic('success');
    } catch (err) {
      triggerHaptic('error');
      const msg = err instanceof Error ? err.message : '';
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
      if (msg === 'REAUTH_REQUIRED' || code.includes('requires-recent-login')) {
        setNeedsReauthPassword(true);
        setDeleteError('لأسباب أمنية، يرجى إدخال كلمة مرورك الحالية لتأكيد حذف الحساب نهائياً.');
      } else if (code.includes('wrong-password') || code.includes('invalid-credential')) {
        setDeleteError('كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مجدداً.');
      } else {
        setDeleteError('تعذر حذف الحساب حالياً. تأكد من اتصالك بالإنترنت وحاول مجدداً.');
      }
    } finally {
      setDeletingAccount(false);
    }
  };

  const themeOptions: { id: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { id: 'system', label: 'تلقائي', icon: <MonitorSmartphone className="w-4 h-4" /> },
    { id: 'light', label: 'نهاري', icon: <Sun className="w-4 h-4" /> },
    { id: 'dark', label: 'ليلي', icon: <Moon className="w-4 h-4" /> },
  ];

  const fontOptions: { id: FontScale; label: string; hint: string }[] = [
    { id: 'small', label: 'صغير', hint: '17px' },
    { id: 'medium', label: 'متوسط', hint: '18px' },
    { id: 'large', label: 'كبير', hint: '19px' },
  ];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-1">
          <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
            حسابي
          </h1>
          <p className="font-prose text-slate-600 dark:text-slate-300">
            إدارة حسابك، إعدادات المظهر الليلي، وحجم الخط المريح للقراءة.
          </p>
        </div>
        <PWAInstallButton compact />
      </div>

      {/* Account Card */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-5 animate-card-in">
        {!authReady ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">جاري التحقق من حالة الحساب...</p>
        ) : user ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-[#0B1E3D] text-[#E6C767] flex items-center justify-center shrink-0">
                  <UserCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100 truncate">
                    {user.displayName || 'مستخدم قانوني'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">
                    {user.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void logout()}
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>

            {!user.emailVerified && (
              <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-amber-800 dark:text-amber-300 leading-relaxed">
                  بريدك الإلكتروني غير مؤكد بعد. يرجى تأكيده عبر الرابط المرسل لبريدك.
                </span>
                <button
                  type="button"
                  onClick={() => void resendVerification()}
                  className="min-h-[48px] px-4 rounded-xl bg-amber-600 text-white font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <MailCheck className="w-4 h-4" />
                  <span>إعادة الإرسال</span>
                </button>
              </div>
            )}

            {isAdmin && !firestoreSynced && (
              <button
                type="button"
                onClick={() => void seedFirestoreAsAdmin()}
                className="min-h-[48px] px-4 rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>
                  مزامنة جميع القوانين ({SEED_LAWS.length} قانوناً / {SEED_ARTICLES.length} مادة) مع Firestore
                </span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4 max-w-md">
            <div className="flex gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#071124]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setAuthError(null);
                }}
                className={`flex-1 min-h-[48px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#0D1A33] text-[#0B1E3D] dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setAuthError(null);
                }}
                className={`flex-1 min-h-[48px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-[#0D1A33] text-[#0B1E3D] dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              {mode === 'signup' && (
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم الكامل"
                  required
                  className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-sm text-slate-900 dark:text-slate-100"
                />
              )}
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="البريد الإلكتروني"
                dir="ltr"
                required
                className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-sm text-slate-900 dark:text-slate-100 text-right"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور (6 أحرف فأكثر)"
                dir="ltr"
                minLength={6}
                required
                className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-sm text-slate-900 dark:text-slate-100 text-right"
              />

              {authError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed animate-gentle-shake">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-base font-ui disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'جاري المعالجة...'
                  : mode === 'login'
                  ? 'دخول بالبريد الإلكتروني'
                  : 'إنشاء حساب'}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => void handleGoogle()}
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                المتابعة بحساب Google
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Appearance Settings (System / Light / Dark) */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-3 animate-card-in">
        <div className="space-y-0.5">
          <h2 className="font-heading text-[20px] sm:text-[22px] font-bold text-[#0B1E3D] dark:text-slate-100">
            المظهر والوضع الليلي
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            احترم إعداد نظام الهاتف أو اختر الوضع المفضل لعينيك.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setThemeMode(opt.id);
              }}
              aria-pressed={themeMode === opt.id}
              className={`min-h-[48px] px-3 rounded-2xl text-base font-bold font-ui inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                themeMode === opt.id
                  ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Accessibility Font Scale Settings */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-3.5 animate-card-in">
        <div className="flex items-center gap-2">
          <Type className="w-5 h-5 text-[#C8A24A]" />
          <div>
            <h2 className="font-heading text-[20px] sm:text-[22px] font-bold text-[#0B1E3D] dark:text-slate-100">
              حجم النصوص القانونية
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              اختر حجم الخط المريح لقراءة المواد والشروحات (يُحفظ اختيارك تلقائياً).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {fontOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setArticleFontSize(opt.id);
              }}
              aria-pressed={articleFontSize === opt.id}
              className={`min-h-[52px] px-3 py-2 rounded-2xl text-base font-bold font-ui flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                articleFontSize === opt.id
                  ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
              }`}
            >
              <span>{opt.label}</span>
              <span className="text-[11px] font-medium opacity-75 tabular-nums" dir="ltr">
                {opt.hint}
              </span>
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50 dark:bg-[#071124] px-4 py-3">
          <p className="font-legal text-slate-800 dark:text-slate-200">
            معاينة النص القانوني: «تلتزم الأطراف باحترام مقتضيات العقد المبرم وفق قواعد حسن النية.»
          </p>
        </div>
      </section>

      {/* Restrained Law Update Notifications Settings */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-3.5 animate-card-in">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#C8A24A]" />
            <div>
              <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                تنبيهات تحديث القوانين
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                لا نرسل إشعارات كثيرة أو غير مهمة؛ يتم تجميع التعديلات الجوهرية للقوانين المتابَعة فقط.
              </p>
            </div>
          </div>

          {notificationPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => void enableDeviceNotifications()}
              disabled={notificationPermission === 'granted'}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                notificationPermission === 'granted'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-default'
                  : 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
              }`}
            >
              <Bell className="w-4 h-4" />
              <span>
                {notificationPermission === 'granted'
                  ? 'إشعارات الجهاز مفعّلة'
                  : 'تفعيل إشعارات الجهاز'}
              </span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              { id: 'major_only', label: 'التعديلات الجوهرية فقط (موصى به)' },
              { id: 'all_followed', label: 'كل تحديثات القوانين المتابَعة' },
              { id: 'in_app_only', label: 'داخل التطبيق فقط' },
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
              className={`min-h-[48px] px-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                notificationPreference === opt.id
                  ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Official Sources, About Us, Privacy Policy & Glossary Links */}
      {(onOpenSources || onOpenGlossary || onOpenPrivacy || onOpenAbout) && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-4 animate-card-in">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                الشفافية، المصادر، والخصوصية
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                تعرّف على منهجيتنا ومصادرنا الرسمية، سياسة الخصوصية، وقاموس المصطلحات بالدارجة.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {onOpenSources && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenSources();
                }}
                className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-between gap-2 hover:border-[#C8A24A] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Landmark className="w-4 h-4 shrink-0" />
                  <span>مصادرنا الرسمية</span>
                </span>
              </button>
            )}
            {onOpenAbout && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenAbout();
                }}
                className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-between gap-2 hover:border-[#C8A24A] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>من نحن</span>
                </span>
              </button>
            )}
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenPrivacy();
                }}
                className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-between gap-2 hover:border-[#C8A24A] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>سياسة الخصوصية</span>
                </span>
              </button>
            )}
            {onOpenGlossary && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenGlossary();
                }}
                className="min-h-[48px] px-4 rounded-2xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>قاموس «معاني القانون»</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Privacy & Data Deletion Section */}
      <section className="rounded-3xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#0D1A33] p-5 space-y-3.5 animate-card-in">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-rose-800 dark:text-rose-300">
              إدارة البيانات وحذف الحساب
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {user
                ? 'يمكنك حذف حسابك وجميع محفوظاتك ومحادثات المساعد والقوانين المتابَعة والبيانات المحلية نهائياً في أي وقت.'
                : 'يمكنك حذف جميع القوانين المحملة وتفضيلاتك المخزنة محلياً على هذا الجهاز بضغطة واحدة.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-wrap">
          {user && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setDeleteError(null);
                setNeedsReauthPassword(false);
                setReauthPassword('');
                setShowDeleteModal(true);
              }}
              className="min-h-[48px] px-5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>حذف الحساب والبيانات</span>
            </button>
          )}

          {!confirmClearLocal ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setConfirmClearLocal(true);
              }}
              className="min-h-[48px] px-5 rounded-2xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>حذف البيانات المحلية على هذا الجهاز</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('success');
                  clearAllLocalData();
                  setConfirmClearLocal(false);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                تأكيد مسح بيانات الجهاز
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearLocal(false)}
                className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Admin Law Update & Archive Publisher */}
      {isAdmin && (
        <section className="rounded-3xl border border-[#C8A24A]/50 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4 animate-card-in">
          <div className="flex items-center gap-2">
            <Archive className="w-5 h-5 text-[#C8A24A]" />
            <div>
              <h2 className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                نظام تحيين القوانين وأرشفة النسخ (الإدارة)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ينشئ تلقائياً نسخة مؤرشفة في سجل التعديلات ويرسل تنبيهاً للمستخدمين المتابعين.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handlePublishUpdate(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={updLawId}
                onChange={(e) => {
                  setUpdLawId(e.target.value);
                  setUpdArticleId('');
                }}
                aria-label="اختر القانون"
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              >
                {laws.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title_ar}
                  </option>
                ))}
              </select>

              <select
                value={updArticleId}
                onChange={(e) => setUpdArticleId(e.target.value)}
                aria-label="اختر المادة اختيارياً"
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">تحديث عام على مستوى القانون</option>
                {selectedLawArticles.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.article_number} · {a.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={updStatus}
                onChange={(e) => setUpdStatus(e.target.value as LawStatus)}
                aria-label="حالة النص الجديدة"
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="active">ساري</option>
                <option value="amended">معدّل</option>
                <option value="repealed">ملغى</option>
              </select>

              <select
                value={updImportance}
                onChange={(e) => setUpdImportance(e.target.value as UpdateImportance)}
                aria-label="أهمية التحديث"
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="major">تعديل جوهري (يرسل إشعاراً)</option>
                <option value="minor">تحديث شكلي (بدون إشعار مزعج)</option>
              </select>

              <input
                type="text"
                value={updRef}
                onChange={(e) => setUpdRef(e.target.value)}
                placeholder="مرجع الجريدة الرسمية (اختياري)"
                className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <input
              type="text"
              value={updTitle}
              onChange={(e) => setUpdTitle(e.target.value)}
              required
              placeholder="عنوان التحديث (مثال: تعديل المادة 41 من مدونة الشغل)"
              className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
            />

            <textarea
              value={updSummary}
              onChange={(e) => setUpdSummary(e.target.value)}
              required
              rows={2}
              placeholder="ملخص ما تغيّر..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-3.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
            />

            {updArticleId && (
              <textarea
                value={updNewText}
                onChange={(e) => setUpdNewText(e.target.value)}
                rows={3}
                placeholder="النص الجديد للمادة (تُحفظ الصيغة القديمة تلقائياً في الأرشيف)..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-3.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
              />
            )}

            <button
              type="submit"
              disabled={publishingUpdate}
              className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-xs sm:text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {publishingUpdate ? 'جاري النشر والأرشفة...' : 'نشر التحديث وأرشفة النسخة السابقة'}
            </button>
          </form>
        </section>
      )}

      {/* Delete Account & Data Confirmation Modal */}
      {showDeleteModal && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-400">
                <span className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </span>
                <h3
                  id="delete-account-modal-title"
                  className="text-base sm:text-lg font-extrabold text-[#0B1E3D] dark:text-white"
                >
                  تأكيد حذف الحساب والبيانات
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !deletingAccount && setShowDeleteModal(false)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              سيتم حذف حسابك نهائياً من النظام مع إزالة جميع المواد المحفوظة، ملاحظاتك، القوانين
              المتابَعة، سجل محادثات المساعد، وبياناتك المحلية. لا يمكن التراجع عن هذا الإجراء.
            </p>

            <form onSubmit={(e) => void handleConfirmDeleteAccount(e)} className="space-y-3">
              {needsReauthPassword && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="reauth-password-input"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    كلمة المرور الحالية للتأكيد الأمني
                  </label>
                  <input
                    id="reauth-password-input"
                    type="password"
                    value={reauthPassword}
                    onChange={(e) => setReauthPassword(e.target.value)}
                    placeholder="أدخل كلمة مرورك الحالية"
                    required
                    dir="ltr"
                    className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-sm text-slate-900 dark:text-slate-100 text-right"
                  />
                </div>
              )}

              {deleteError && (
                <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed font-semibold">
                  {deleteError}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={deletingAccount || (needsReauthPassword && !reauthPassword)}
                  className="flex-1 min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {deletingAccount ? 'جارٍ الحذف النهائي...' : 'نعم، احذف الحساب والبيانات'}
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setShowDeleteModal(false)}
                  className="min-h-[48px] px-5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
