import React from 'react';
import {
  ArrowRight,
  BellRing,
  Database,
  HardDrive,
  Lock,
  MapPin,
  Mic,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { LAST_CORPUS_REVIEW_DATE } from '../data/moroccanLawsSeed';
import { useApp } from '../context/AppContext';
import { LegalDisclaimer } from '../components/LegalIcons';

interface PrivacyPolicyScreenProps {
  onBack: () => void;
  onOpenAccount?: () => void;
}

export const PrivacyPolicyScreen: React.FC<PrivacyPolicyScreenProps> = ({
  onBack,
  onOpenAccount,
}) => {
  const { triggerHaptic } = useApp();

  const sections = [
    {
      icon: <Database className="w-5 h-5" />,
      title: '1. التصفح بدون حساب والبيانات التي نجمعها',
      body: 'يمكنك تصفح جميع القوانين والمواد المغربية وقاموس «معاني القانون» والعمل دون إنترنت دون إنشاء حساب. عند اختيارك تسجيل الدخول عبر Firebase Authentication، نحتفظ فقط بمعرّف الحساب والبريد الإلكتروني والاسم (إن أدخلته)، إضافةً إلى المواد التي تحفظها والقوانين التي تتابعها ومحادثات المساعد لمزامنتها بين أجهزتك.',
    },
    {
      icon: <Mic className="w-5 h-5" />,
      title: '2. البحث الصوتي والميكروفون',
      body: 'لا يصل التطبيق إلى الميكروفون إلا بموافقتك الصريحة عند الضغط على زر البحث الصوتي بالدارجة. يُرسل المقطع الصوتي مؤقتاً عبر اتصال مشفّر لتحويله إلى نص، ويُحذف من ذاكرة الخادم فور إتمام التحويل دون أي تخزين أو أرشفة للتسجيلات الصوتية.',
    },
    {
      icon: <HardDrive className="w-5 h-5" />,
      title: '3. التخزين المحلي دون إنترنت',
      body: 'تُخزَّن القوانين التي تحمّلها للقراءة دون إنترنت، وموضع القراءة الأخير، وتفضيلات الوضع الليلي وحجم الخط محلياً داخل متصفحك أو جهازك فقط. يمكنك مراجعة المساحة المستخدمة وحذف أي قانون أو مسح كل المحتوى المحمّل في أي وقت.',
    },
    {
      icon: <BellRing className="w-5 h-5" />,
      title: '4. التنبيهات وإشعارات التحديث',
      body: 'نحترم هدوءك ولا نرسل إعلانات أو إشعارات متكررة غير مهمة. تقتصر التنبيهات على التعديلات الجوهرية في القوانين التي اخترت متابعتها، ويمكنك إيقاف إشعارات المتصفح أو حصرها داخل التطبيق في أي لحظة.',
    },
    {
      icon: <Lock className="w-5 h-5" />,
      title: '5. حماية البيانات وعدم مشاركتها',
      body: 'لا يبيع تطبيق «قانوني» بياناتك الشخصية ولا يشاركها مع شبكات إعلانية أو وسطاء بيانات. تقتصر معالجة الطلبات على تشغيل المزامنة السحابية والمصادقة وتفريغ الصوت وإعداد إجابات المساعد الموثقة.',
    },
    {
      icon: <MapPin className="w-5 h-5" />,
      title: '6. الموقع الجغرافي وخريطة المحاكم',
      body: 'لا يطلب التطبيق إذن الموقع الجغرافي إلا عند ضغطك الصريح على زر «أقرب محكمة إليّ» داخل قسم «الجهات القضائية». تُستخدم الإحداثيات مؤقتاً داخل جهازك لترتيب المحاكم الأقرب إليك فقط، ولا تُحفظ في أي قاعدة بيانات ولا تُشارك مع الآخرين.',
    },
    {
      icon: <Trash2 className="w-5 h-5" />,
      title: '7. حقك في حذف الحساب والبيانات',
      body: 'يمكنك في أي وقت حذف حسابك وجميع محفوظاتك ومحادثاتك وقوانينك المتابَعة نهائياً عبر زر «حذف الحساب والبيانات» داخل صفحة «حسابي»، كما يمكنك مسح البيانات المخزنة محلياً على جهازك حتى دون تسجيل دخول.',
    },
  ];

  return (
    <div className="space-y-6 pb-8">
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

        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          تحديث السياسة: {LAST_CORPUS_REVIEW_DATE}
        </span>
      </div>

      <header className="space-y-2 animate-card-in">
        <div className="flex items-center gap-2 text-xs font-bold font-ui text-[#9A7622] dark:text-[#E6C767]">
          <ShieldCheck className="w-4 h-4" />
          <span>الشفافية وحماية المعطيات</span>
        </div>
        <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          سياسة الخصوصية
        </h1>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          يلتزم تطبيق «قانوني» بحماية خصوصيتك ومعالجة بياناتك بالقدر اللازم فقط لتقديم خدمة
          قانونية مبسطة وموثوقة وآمنة.
        </p>
      </header>

      <div className="space-y-3.5">
        {sections.map((sec) => (
          <section
            key={sec.title}
            className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-2 animate-card-in"
          >
            <div className="flex items-center gap-2.5 text-[#0B1E3D] dark:text-[#E6C767]">
              <span className="w-9 h-9 rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 flex items-center justify-center shrink-0">
                {sec.icon}
              </span>
              <h2 className="font-heading text-[18px] sm:text-[20px] font-extrabold text-[#0B1E3D] dark:text-slate-100">
                {sec.title}
              </h2>
            </div>
            <p className="font-prose text-slate-600 dark:text-slate-300">
              {sec.body}
            </p>
          </section>
        ))}
      </div>

      {onOpenAccount && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-heading text-[18px] sm:text-[20px] font-bold text-[#0B1E3D] dark:text-slate-100">
              إدارة حسابك أو حذف بياناتك
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              انتقل إلى إعدادات الحساب للتحكم في بياناتك أو حذف الحساب نهائياً.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              onOpenAccount();
            }}
            className="min-h-[48px] px-5 rounded-2xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-base font-bold font-ui shrink-0 cursor-pointer"
          >
            الانتقال إلى حسابي
          </button>
        </div>
      )}

      <LegalDisclaimer />
    </div>
  );
};
