import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  Landmark,
  Loader2,
  Share2,
  Square,
  Type,
  Volume2,
} from 'lucide-react';
import { SAVED_FOLDERS } from '../data/moroccanLawsSeed';
import { useApp } from '../context/AppContext';
import { GlossaryLinkedText, findMatchingGlossaryTerms } from '../components/GlossaryLinkedText';
import { GlossaryTermSheet } from '../components/GlossaryTermSheet';
import { LawStatusText, LegalDisclaimer, OfflineAvailabilityText } from '../components/LegalIcons';
import { getSafeExternalUrl } from '../lib/urlUtils';
import type { LegalGlossaryTerm } from '../types/legal';

interface ArticleDetailScreenProps {
  articleId: string;
  onBack: () => void;
  onOpenLaw: (lawId: string) => void;
  onOpenArticle?: (articleId: string) => void;
  onOpenSources?: () => void;
  onOpenGlossary?: (termId?: string) => void;
}

type ArticleTab = 'text' | 'simple' | 'darija' | 'source';

// In-memory cache of generated Darija audio URLs per article ID during session
const darijaAudioCache = new Map<string, string>();

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export const ArticleDetailScreen: React.FC<ArticleDetailScreenProps> = ({
  articleId,
  onBack,
  onOpenLaw,
  onOpenArticle,
  onOpenSources,
  onOpenGlossary,
}) => {
  const {
    articles,
    laws,
    lawVersions,
    savedArticles,
    toggleSaveArticle,
    updateSavedArticleMeta,
    recordArticleVisit,
    visitedArticles,
    isOnline,
    saveLawForOffline,
    articleFontSize,
    toggleArticleFontSize,
    triggerHaptic,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ArticleTab>('text');
  const [copied, setCopied] = useState(false);
  const [justSavedPop, setJustSavedPop] = useState(false);
  const [activeTerm, setActiveTerm] = useState<string | null>(null);
  const [sheetTerm, setSheetTerm] = useState<LegalGlossaryTerm | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [folderInput, setFolderInput] = useState('عام');
  const [readingProgress, setReadingProgress] = useState(0);

  // Audio playback state for "استمع بالدارجة"
  const [audioLoading, setAudioLoading] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const article = articles.find((a) => a.id === articleId);
  const parentLaw = laws.find((l) => l.id === article?.law_id);
  const savedRecord = savedArticles.find((s) => s.article_id === articleId);
  const isSaved = Boolean(savedRecord);
  const effectiveStatus = parentLaw?.status ?? 'active';

  const articleArchives = useMemo(() => {
    if (!article) return [];
    return lawVersions.filter(
      (v) => v.article_id === article.id || (v.law_id === article.law_id && !v.article_id)
    );
  }, [lawVersions, article]);

  const stopAnyPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsPlayingAudio(false);
  };

  useEffect(() => {
    setActiveTab('text');
    setActiveTerm(null);
    stopAnyPlayback();
    if (article) {
      recordArticleVisit(article);
    }
    return () => {
      stopAnyPlayback();
    };
  }, [article, recordArticleVisit]);

  useEffect(() => {
    if (savedRecord) {
      setFolderInput(savedRecord.folder || 'عام');
      setNoteInput(savedRecord.note || '');
    } else {
      setFolderInput('عام');
      setNoteInput('');
    }
  }, [savedRecord]);

  // Track reading scroll progress cleanly
  useEffect(() => {
    const updateProgress = () => {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(100, Math.max(0, Math.round((scrollTop / maxScroll) * 100)));
      setReadingProgress(doc.scrollHeight <= window.innerHeight + 40 ? 100 : pct);
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [articleId, activeTab]);

  const siblingArticles = useMemo(() => {
    if (!article) return [];
    return articles.filter((a) => a.law_id === article.law_id);
  }, [articles, article]);

  const currentIndex = siblingArticles.findIndex((a) => a.id === articleId);
  const prevArticle = currentIndex > 0 ? siblingArticles[currentIndex - 1] : null;
  const nextArticle =
    currentIndex >= 0 && currentIndex < siblingArticles.length - 1
      ? siblingArticles[currentIndex + 1]
      : null;

  const matchedGlossaryTerms = useMemo(() => {
    if (!article) return [];
    const combined = `${article.title} ${article.original_text} ${article.simple_explanation}`;
    return findMatchingGlossaryTerms(combined);
  }, [article]);

  if (!article) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] inline-flex items-center gap-2 text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
          <span>رجوع</span>
        </button>
        <p className="text-sm text-slate-600 dark:text-slate-300">لم يتم العثور على هذه المادة.</p>
      </div>
    );
  }

  const safeSourceUrl = getSafeExternalUrl(article.source_url);

  const textBodyClass = 'font-legal';

  const fontLabel =
    articleFontSize === 'large'
      ? 'كبير'
      : articleFontSize === 'small'
      ? 'صغير'
      : 'متوسط';

  const handleSaveClick = async () => {
    setJustSavedPop(true);
    window.setTimeout(() => setJustSavedPop(false), 300);
    await toggleSaveArticle(article.id, folderInput);
  };

  const handleCopy = async () => {
    const text = `${parentLaw?.title_ar ?? ''}\n${article.article_number}: ${article.title}\n\nالنص الأصلي:\n${article.original_text}\n\nالشرح المبسط:\n${article.simple_explanation}\n\nالمرجع: ${article.official_reference}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast('تم نسخ نص المادة والمرجع', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('تعذر النسخ التلقائي', 'error');
    }
  };

  const handleShare = async () => {
    triggerHaptic('tap');
    const shareText = `${article.article_number} - ${article.title} (${parentLaw?.title_ar ?? 'قانوني'})\n${article.simple_explanation}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${article.article_number} | قانوني`,
          text: shareText,
          url: window.location.href,
        });
        return;
      } catch {
        // cancelled
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      showToast('تم نسخ ملخص المادة للمشاركة', 'success');
    } catch {
      showToast('تعذرت المشاركة', 'error');
    }
  };

  const speakWithBrowserFallback = (spokenText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('تعذر تشغيل الصوت على هذا الجهاز حالياً.', 'error');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.lang = 'ar-MA';
      utter.rate = 0.95;
      utter.onend = () => setIsPlayingAudio(false);
      utter.onerror = () => {
        setIsPlayingAudio(false);
        showToast('تعذر تشغيل القراءة الصوتية.', 'error');
      };
      setIsPlayingAudio(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setIsPlayingAudio(false);
      showToast('تعذر تشغيل الصوت حالياً.', 'error');
    }
  };

  const playUrl = (url: string) => {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setIsPlayingAudio(false);
    audio.onerror = () => {
      setIsPlayingAudio(false);
      showToast('تعذر تشغيل الملف الصوتي.', 'error');
    };
    setIsPlayingAudio(true);
    void audio.play().catch(() => {
      setIsPlayingAudio(false);
      speakWithBrowserFallback(article.darija_explanation);
    });
  };

  const handleListenDarija = async () => {
    triggerHaptic('tap');
    if (isPlayingAudio) {
      stopAnyPlayback();
      return;
    }

    const cachedUrl = darijaAudioCache.get(article.id);
    if (cachedUrl) {
      playUrl(cachedUrl);
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      speakWithBrowserFallback(article.darija_explanation);
      return;
    }

    setAudioLoading(true);
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 25_000);
      const res = await fetch('/api/tts/darija', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          title: `${article.article_number} - ${article.title}`,
          text: article.darija_explanation,
        }),
      });
      window.clearTimeout(timer);

      if (!res.ok) {
        throw new Error('Server TTS unavailable');
      }

      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        throw new Error('Empty audio payload');
      }

      const blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
      darijaAudioCache.set(article.id, blobUrl);
      playUrl(blobUrl);
    } catch {
      // Seamless fallback to Web Speech API so the button always works cleanly
      speakWithBrowserFallback(article.darija_explanation);
    } finally {
      setAudioLoading(false);
    }
  };

  const tabs: { id: ArticleTab; label: string }[] = [
    { id: 'text', label: 'النص' },
    { id: 'simple', label: 'الشرح المبسط' },
    { id: 'darija', label: 'الدارجة' },
    { id: 'source', label: 'المصدر الرسمي' },
  ];

  return (
    <div className="space-y-5 pb-12">
      {/* Clear Top Navigation Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onBack();
          }}
          className="min-h-[48px] inline-flex items-center gap-2 px-3 rounded-2xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] active:scale-95 transition-transform cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
          <span>رجوع</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            toggleArticleFontSize();
          }}
          aria-label={`تغيير حجم الخط (الحالي: ${fontLabel})`}
          className="min-h-[48px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform cursor-pointer"
        >
          <Type className="w-4 h-4 text-[#C8A24A]" />
          <span>حجم الخط: {fontLabel}</span>
        </button>
      </div>

      {/* Article Header */}
      <header className="space-y-2 animate-card-in">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-extrabold text-[#9A7622] dark:text-[#E6C767]">
              {article.article_number}
            </p>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <LawStatusText status={effectiveStatus} />
          </div>
          {parentLaw && (
            <button
              type="button"
              onClick={() => onOpenLaw(parentLaw.id)}
              className="min-h-[36px] text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0B1E3D] dark:hover:text-[#E6C767] truncate max-w-full cursor-pointer"
            >
              {parentLaw.title_ar}
            </button>
          )}
        </div>
        {article.section_title && (
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {article.section_title}
          </p>
        )}
        <h1 className="font-heading text-[21px] sm:text-[24px] font-extrabold text-[#0B1E3D] dark:text-slate-100 leading-snug">
          {article.title}
        </h1>
        <div className="flex items-center flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{article.official_reference}</span>
          <span aria-hidden="true">·</span>
          <span>تاريخ النشر: {article.publication_date}</span>
          <span aria-hidden="true">·</span>
          <OfflineAvailabilityText available={Boolean(visitedArticles[article.id])} />
          {safeSourceUrl && (
            <>
              <span aria-hidden="true">·</span>
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline"
              >
                <span>المصدر الرسمي</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </>
          )}
        </div>

        {effectiveStatus === 'repealed' && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex items-start gap-2.5 text-xs"
          >
            <AlertTriangle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
            <p className="text-rose-900 dark:text-rose-200 leading-relaxed font-semibold">
              تنبيه: هذه المادة منتمية لنص ملغى ولا يُعمل بها حالياً؛ تُعرض للأرشيف والمقارنة فقط.
            </p>
          </div>
        )}
      </header>

      {/* Quick Actions Row (>= 48px Touch Targets) */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => void handleSaveClick()}
          aria-pressed={isSaved}
          className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 rounded-2xl text-base font-bold font-ui transition-all active:scale-95 cursor-pointer ${
            justSavedPop ? 'animate-gentle-pop' : ''
          } ${
            isSaved
              ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
              : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-slate-800 dark:text-slate-200'
          }`}
        >
          {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          <span>{isSaved ? 'محفوظة' : 'حفظ'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-base font-bold font-ui text-slate-800 dark:text-slate-200 active:scale-95 transition-transform cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleShare()}
          className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-base font-bold font-ui text-slate-800 dark:text-slate-200 active:scale-95 transition-transform cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
          <span>مشاركة</span>
        </button>
      </div>

      {/* Prominent "استمع بالدارجة" Audio Button */}
      <div className="space-y-1.5">
        <button
          type="button"
          disabled={audioLoading}
          onClick={() => void handleListenDarija()}
          className={`w-full min-h-[54px] px-5 rounded-2xl font-bold text-base font-ui inline-flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] cursor-pointer ${
            isPlayingAudio
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : 'bg-[#C8A24A] hover:bg-[#D4AF37] text-[#071124]'
          } disabled:opacity-75`}
        >
          {audioLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>جارٍ تجهيز الصوت بالدارجة...</span>
            </>
          ) : isPlayingAudio ? (
            <>
              <Square className="w-4 h-4 fill-current" />
              <span>إيقاف الاستماع بالدارجة</span>
            </>
          ) : (
            <>
              <Volume2 className="w-5 h-5" />
              <span>استمع بالدارجة</span>
            </>
          )}
        </button>
        {!isOnline && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
            أنت بدون إنترنت — يتم استخدام قراءة صوت الجهاز تلقائياً عند التشغيل.
          </p>
        )}
      </div>

      {/* Clear 4 Segmented Tabs */}
      <div
        role="tablist"
        aria-label="أقسام المادة القانونية"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                triggerHaptic('tap');
                setActiveTab(tab.id);
              }}
              className={`flex-1 min-h-[48px] px-3 rounded-xl text-sm sm:text-base font-bold font-ui whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-[#172A4D] text-[#0B1E3D] dark:text-[#E6C767] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1E3D] dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panel */}
      <div key={activeTab} className="animate-card-in">
        {activeTab === 'text' && (
          <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-heading text-[20px] font-bold text-[#0B1E3D] dark:text-slate-100">
                النص الأصلي للمادة
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                اضغط على أي مصطلح مسطّر لشرحه بالدارجة
              </span>
            </div>
            <p className={`text-slate-900 dark:text-slate-200 ${textBodyClass}`}>
              <GlossaryLinkedText
                text={article.original_text}
                onSelectTerm={(term) => {
                  triggerHaptic('tap');
                  setSheetTerm(term);
                }}
              />
            </p>

            {/* Interactive Legal Glossary */}
            {matchedGlossaryTerms.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                    <BookOpen className="w-4 h-4" />
                    <span>مصطلحات قانونية مفتاحية (اضغط للشرح):</span>
                  </div>
                  {onOpenGlossary && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap');
                        onOpenGlossary(matchedGlossaryTerms[0]?.id);
                      }}
                      className="min-h-[36px] text-xs font-bold text-[#9A7622] dark:text-[#E6C767] hover:underline cursor-pointer"
                    >
                      قاموس «معاني القانون»
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {matchedGlossaryTerms.map((item) => {
                    const isSelected = activeTerm === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTerm(isSelected ? null : item.id)}
                        className={`min-h-[44px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                            : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {item.term}
                      </button>
                    );
                  })}
                </div>
                {activeTerm && (() => {
                  const selected = matchedGlossaryTerms.find((t) => t.id === activeTerm);
                  if (!selected) return null;
                  return (
                    <div className="rounded-2xl bg-slate-50 dark:bg-[#071124] p-4 space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      <p className="font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                        {selected.term}
                        {selected.french_term ? (
                          <span className="font-normal text-xs text-slate-500 dark:text-slate-400 mr-2">
                            ({selected.french_term})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-[#0B1E3D] dark:text-slate-100 font-medium">
                        <strong className="text-[#9A7622] dark:text-[#E6C767]">بالدارجة: </strong>
                        {selected.darija_explanation}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                        <strong className="text-slate-700 dark:text-slate-200">المعنى المبسط: </strong>
                        {selected.simple_explanation}
                      </p>
                      {onOpenGlossary && (
                        <button
                          type="button"
                          onClick={() => onOpenGlossary(selected.id)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] hover:underline cursor-pointer"
                        >
                          <span>فتح التعريف الكامل في «معاني القانون»</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </section>
        )}

        {activeTab === 'simple' && (
          <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-3">
            <h2 className="font-heading text-[20px] font-bold text-[#9A7622] dark:text-[#E6C767]">
              الشرح المبسط بالعربية الفصحى
            </h2>
            <p className={`text-slate-800 dark:text-slate-200 ${textBodyClass}`}>
              <GlossaryLinkedText
                text={article.simple_explanation}
                onSelectTerm={(term) => {
                  triggerHaptic('tap');
                  setSheetTerm(term);
                }}
              />
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
              تنبيه: هذا شرح مبسّط للتوعية العامة ولا يغني عن النص الرسمي أعلاه أو استشارة محامٍ.
            </p>
          </section>
        )}

        {activeTab === 'darija' && (
          <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4">
            <h2 className="font-heading text-[20px] font-bold text-[#9A7622] dark:text-[#E6C767]">
              الشرح بالدارجة المغربية
            </h2>
            <p className={`text-slate-900 dark:text-slate-200 ${textBodyClass}`}>
              {article.darija_explanation}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
              تنبيه: هذا شرح بالدارجة للتقريب والفهم العام، والمرجع الملزم هو النص الرسمي المنشور في الجريدة الرسمية.
            </p>
          </section>
        )}

        {activeTab === 'source' && (
          <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  المرجع في الجريدة الرسمية
                </h2>
                <LawStatusText status={effectiveStatus} />
              </div>
              <p className="text-base font-bold text-[#0B1E3D] dark:text-slate-100">
                {article.official_reference}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                تاريخ النشر الرسمي: {article.publication_date}
                {parentLaw ? ` · آخر تحديث: ${parentLaw.last_updated_at}` : ''}
              </p>
            </div>

            {articleArchives.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B1E3D] dark:text-[#E6C767]">
                  <Archive className="w-4 h-4" />
                  <span>الأرشيف والتعديلات ({articleArchives.length})</span>
                </div>
                {articleArchives.map((ver) => (
                  <div key={ver.id} className="space-y-2 text-xs border-t border-slate-200/70 dark:border-slate-800 pt-2.5 first:border-t-0 first:pt-0">
                    <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-[#9A7622] dark:text-[#E6C767]">{ver.version_label}</span>
                      <span className="tabular-nums">{ver.archived_at}</span>
                    </div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
                      {ver.change_summary}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/25 p-2.5">
                        <p className="font-bold text-rose-800 dark:text-rose-300 mb-1">النص السابق</p>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{ver.previous_text}</p>
                      </div>
                      <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 p-2.5">
                        <p className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">التعديل الحالي</p>
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{ver.new_text}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 flex-wrap">
              {safeSourceUrl && (
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[50px] inline-flex items-center justify-center gap-2 px-5 rounded-2xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-sm font-bold hover:opacity-95"
                >
                  <span>فتح المصدر الرسمي في الجريدة الرسمية</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              {parentLaw && !siblingArticles.every((a) => Boolean(visitedArticles[a.id])) && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('success');
                    saveLawForOffline(parentLaw, siblingArticles);
                  }}
                  className="min-h-[50px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>حفظ كامل القانون دون إنترنت</span>
                </button>
              )}
              {onOpenSources && (
                <button
                  type="button"
                  onClick={onOpenSources}
                  className="min-h-[50px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Landmark className="w-4 h-4" />
                  <span>مصادرنا</span>
                </button>
              )}
            </div>

            {isSaved && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                    تنظيم المادة وملاحظتك الشخصية
                  </span>
                  <select
                    value={folderInput}
                    onChange={(e) => setFolderInput(e.target.value)}
                    aria-label="تصنيف الحفظ"
                    className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3 text-xs font-medium text-slate-900 dark:text-slate-100"
                  >
                    {SAVED_FOLDERS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    maxLength={1000}
                    placeholder="أضف ملاحظة قصيرة..."
                    className="flex-1 min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => void updateSavedArticleMeta(article.id, folderInput, noteInput)}
                    className="min-h-[48px] px-5 rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold shrink-0 cursor-pointer"
                  >
                    حفظ الملاحظة
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Previous / Next Article Navigation */}
      {onOpenArticle && (prevArticle || nextArticle) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {prevArticle ? (
            <button
              type="button"
              onClick={() => onOpenArticle(prevArticle.id)}
              className="min-h-[56px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-right hover:border-[#C8A24A] transition-colors flex items-center gap-3 cursor-pointer"
            >
              <ArrowRight className="w-5 h-5 text-[#C8A24A] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">المادة السابقة</p>
                <p className="text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-slate-100 truncate">
                  {prevArticle.article_number} · {prevArticle.title}
                </p>
              </div>
            </button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {nextArticle && (
            <button
              type="button"
              onClick={() => onOpenArticle(nextArticle.id)}
              className="min-h-[56px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 text-left hover:border-[#C8A24A] transition-colors flex items-center justify-end gap-3 cursor-pointer"
            >
              <div className="min-w-0 text-right">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">المادة التالية</p>
                <p className="text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-slate-100 truncate">
                  {nextArticle.article_number} · {nextArticle.title}
                </p>
              </div>
              <ArrowLeft className="w-5 h-5 text-[#C8A24A] shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* Mandatory Disclaimer */}
      <LegalDisclaimer />

      {/* Bottom Reading Progress Bar */}
      <div
        role="progressbar"
        aria-label="تقدم قراءة المادة"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={readingProgress}
        className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0A162D]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-4 py-2 pb-safe"
      >
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#C8A24A] transition-all duration-150"
              style={{ width: `${readingProgress}%` }}
            />
          </div>
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
            {readingProgress}%
          </span>
        </div>
      </div>
      <GlossaryTermSheet
        term={sheetTerm}
        onClose={() => setSheetTerm(null)}
        onOpenInGlossary={(termId) => onOpenGlossary?.(termId)}
        onOpenArticle={onOpenArticle}
      />
    </div>
  );
};
