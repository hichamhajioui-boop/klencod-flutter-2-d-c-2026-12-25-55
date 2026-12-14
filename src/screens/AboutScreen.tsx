import React from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Landmark,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { LAST_CORPUS_REVIEW_DATE } from '../data/moroccanLawsSeed';
import { useApp } from '../context/AppContext';
import { LegalDisclaimer } from '../components/LegalIcons';

interface AboutScreenProps {
  onBack: () => void;
  onOpenSources: () => void;
  onOpenPrivacy: () => void;
}

export const AboutScreen: React.FC<AboutScreenProps> = ({
  onBack,
  onOpenSources,
  onOpenPrivacy,
}) => {
  const { triggerHaptic, laws, articles, categories } = useApp();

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
          آخر مراجعة: {LAST_CORPUS_REVIEW_DATE}
        </span>
      </div>

      <header className="rounded-3xl bg-[#0B1E3D] text-slate-100 p-6 space-y-3 border border-[#C8A24A]/35 animate-card-in">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-[#C8A24A] text-[#071124] flex items-center justify-center shrink-0">
            <Scale className="w-6 h-6" />
          </span>
          <div>
            <p className="text-xs font-bold font-ui text-[#E6C767]">مبادرة معرفية مغربية</p>
            <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-white">
              من نحن — تطبيق «قانوني»
            </h1>
          </div>
        </div>
        <p className="font-prose text-slate-200">
          «قانوني» منصة رقمية مغربية تهدف إلى تقريب النصوص القانونية الرسمية من المواطن بلغة
          واضحة ومبسطة وبالدارجة المغربية، مع الحفاظ التام على النص الرسمي وإسناده الدائم إلى
          الجريدة الرسمية.
        </p>
        <div className="flex flex-wrap gap-3 pt-1 text-xs text-[#E6C767] font-semibold tabular-nums">
          <span>{categories.length} تصنيفاً قانونياً</span>
          <span aria-hidden="true">·</span>
          <span>{laws.length} قانوناً ومدونةً</span>
          <span aria-hidden="true">·</span>
          <span>{articles.length} مادة موثقة</span>
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 animate-card-in">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#0B1E3D] dark:text-[#E6C767]">
            <BookOpenCheck className="w-5 h-5 shrink-0" />
            <h2 className="font-heading text-[18px] sm:text-[20px] font-extrabold">نصوص رسمية دون اجتهاد مرسل</h2>
          </div>
          <p className="font-prose text-slate-600 dark:text-slate-300">
            تُعرض كل مادة برقمها الرسمي وتاريخ نشرها وحالتها (ساري، معدّل، ملغى) ورابط مصدرها
            الحكومي، ولا يقدم المساعد الذكي أي إجابة إلا استناداً إلى المواد الموثقة الظاهرة أمامك.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#0B1E3D] dark:text-[#E6C767]">
            <Volume2 className="w-5 h-5 shrink-0" />
            <h2 className="font-heading text-[18px] sm:text-[20px] font-extrabold">فهم بالدارجة وقراءة دون إنترنت</h2>
          </div>
          <p className="font-prose text-slate-600 dark:text-slate-300">
            يدعم التطبيق البحث الصوتي بالدارجة، والاستماع لشرح المواد صوتياً، وقاموس «معاني
            القانون»، وتحميل القوانين المهمة للرجوع إليها في أي وقت دون اتصال بالإنترنت.
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 p-5 space-y-2 animate-card-in">
        <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300 font-extrabold">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <h2 className="font-heading text-[18px] sm:text-[20px] font-extrabold">إخلاء المسؤولية والصفة المستقلة</h2>
        </div>
        <p className="font-prose text-amber-950/90 dark:text-amber-100/90">
          تطبيق «قانوني» أداة توعية وبحث قانوني عامة ولا يمثل أي مؤسسة حكومية ولا يُعد مكتب
          محاماة أو جهة استشارة قانونية. الشروحات المبسطة وإجابات المساعد الذكي تهدف للتوجيه
          العام فقط، ولا تغني عن استشارة محامٍ مسجّل بإحدى هيئات المحامين بالمغرب عند مباشرة
          المساطر القضائية أو النزاعات الفردية.
        </p>
      </section>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onOpenSources();
          }}
          className="flex-1 min-h-[50px] px-5 rounded-2xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] text-base font-bold font-ui inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Landmark className="w-4 h-4" />
          <span>مصادرنا ومنهجية التوثيق</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onOpenPrivacy();
          }}
          className="flex-1 min-h-[50px] px-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-base font-bold font-ui text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>سياسة الخصوصية</span>
        </button>
      </div>

      <LegalDisclaimer />
    </div>
  );
};
