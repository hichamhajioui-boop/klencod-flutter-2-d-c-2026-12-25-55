import React from 'react';
import {
  ArrowRight,
  Archive,
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  Landmark,
  ShieldCheck,
} from 'lucide-react';
import { LAST_CORPUS_REVIEW_DATE } from '../data/moroccanLawsSeed';
import { useApp } from '../context/AppContext';
import { getSafeExternalUrl } from '../lib/urlUtils';
import { LegalDisclaimer } from '../components/LegalIcons';

interface SourcesScreenProps {
  onBack: () => void;
}

const OFFICIAL_SOURCES = [
  {
    name: 'الأمانة العامة للحكومة — مديرية المطبعة الرسمية',
    description:
      'المصدر الرسمي الأول لنشر الجريدة الرسمية للمملكة المغربية، النصوص التشريعية والتنظيمية، المدونات الرسمية، والظهائر الشريفة.',
    url: 'https://www.sgg.gov.ma/AR/%D8%A7%D9%84%D8%AC%D8%B1%D9%8A%D8%AF%D8%A9%D8%A7%D9%84%D8%B1%D8%B3%D9%85%D9%8A%D8%A9.aspx',
    domain: 'sgg.gov.ma',
  },
  {
    name: 'بوابة العدالة — وزارة العدل المغربية',
    description:
      'مرجع النصوص القانونية الموطدة والمحيّنة (مدونة الأسرة، القانون الجنائي، المسطرة المدنية والجنائية، الالتزامات والعقود).',
    url: 'https://adala.justice.gov.ma/',
    domain: 'adala.justice.gov.ma',
  },
  {
    name: 'المديرية العامة للضرائب — وزارة الاقتصاد والمالية',
    description:
      'المرجع الرسمي للمدونة العامة للضرائب (CGI) وتحيينات قوانين المالية السنوية المتعلقة بالضريبة على الدخل والشركات والقيمة المضافة.',
    url: 'https://www.tax.gov.ma/wps/portal/DGI/Documentation-fiscale/Code-general-des-impots',
    domain: 'tax.gov.ma',
  },
  {
    name: 'بوابة محاكم — وزارة العدل المغربية',
    description:
      'البوابة الرسمية للخريطة القضائية للمملكة المغربية ودليل المحاكم الابتدائية والاستئنافية والتجارية والإدارية ومراكز القاضي المقيم.',
    url: 'https://www.mahakim.ma/',
    domain: 'mahakim.ma',
  },
];

export const SourcesScreen: React.FC<SourcesScreenProps> = ({ onBack }) => {
  const { triggerHaptic, laws, articles } = useApp();

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onBack();
          }}
          className="min-h-[48px] inline-flex items-center gap-2 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] active:scale-95 transition-transform cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>رجوع</span>
        </button>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          آخر مراجعة: {LAST_CORPUS_REVIEW_DATE}
        </span>
      </div>

      <header className="space-y-2 animate-card-in">
        <h1 className="font-heading text-[22px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          مصادرنا ومنهجية التوثيق
        </h1>
        <p className="font-prose text-slate-600 dark:text-slate-300">
          يعتمد تطبيق «قانوني» حصرياً على النصوص الرسمية المنشورة في الجريدة الرسمية للمملكة
          المغربية والنصوص الموطدة الصادرة عن المؤسسات العمومية المختصة، دون نسخ أي نصوص من مواقع
          غير رسمية.
        </p>
      </header>

      {/* Editorial Principles */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4">
        <h2 className="font-heading text-[20px] sm:text-[22px] font-bold text-[#0B1E3D] dark:text-slate-100">
          التزامات الموثوقية والتحديث (<span className="tabular-nums">{laws.length}</span> قانوناً · <span className="tabular-nums">{articles.length}</span> مادة)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#0B1E3D] dark:text-[#E6C767]">
              <BookOpenCheck className="w-4 h-4 shrink-0" />
              <span>الإسناد الرسمي الدائم</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              لا يُعرض أي فصل أو مادة قانونية دون ذكر رقم عدد الجريدة الرسمية، تاريخ النشر، والرابط
              المباشر للمصدر الرسمي.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#0B1E3D] dark:text-[#E6C767]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>وضوح حالة السريان</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              يُميَّز كل قانون بوضوح بين «ساري» و«معدّل» و«ملغى» حتى لا يختلط النص القديم بالنص
              المعمول به حالياً.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#0B1E3D] dark:text-[#E6C767]">
              <Archive className="w-4 h-4 shrink-0" />
              <span>أرشفة النسخ السابقة</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              عند تعديل أي نص، تُحفظ الصيغة القديمة في الأرشيف مع إبراز ما تغيّر وتنبيه المستخدمين
              المتابعين للقانون.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-[#0B1E3D] dark:text-[#E6C767]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>الفصل بين النص والشرح</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              يُعرض النص القانوني الرسمي كما هو في قسمه الخاص، مستقلاً عن الشرح المبسط والشرح بالدارجة
              المغربية لتسهيل الفهم فقط.
            </p>
          </div>
        </div>
      </section>

      {/* Official Sources List */}
      <section className="space-y-3">
        <h2 className="font-heading text-[20px] sm:text-[22px] font-bold text-[#0B1E3D] dark:text-slate-100">
          المؤسسات والمصادر الرسمية المعتمدة
        </h2>
        <div className="space-y-3">
          {OFFICIAL_SOURCES.map((src) => (
            <div
              key={src.domain}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0">
                    <Landmark className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-heading text-base sm:text-lg font-bold text-[#0B1E3D] dark:text-slate-100">
                      {src.name}
                    </h3>
                    <span className="font-latin text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                      {src.domain}
                    </span>
                  </div>
                </div>
              </div>
              <p className="font-prose text-slate-600 dark:text-slate-300">
                {src.description}
              </p>
              {(() => {
                const safeUrl = getSafeExternalUrl(src.url);
                return safeUrl ? (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[48px] inline-flex items-center gap-2 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:border-[#C8A24A]"
                  >
                    <span>زيارة البوابة الرسمية</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                ) : null;
              })()}
            </div>
          ))}
        </div>
      </section>

      <LegalDisclaimer />
    </div>
  );
};
