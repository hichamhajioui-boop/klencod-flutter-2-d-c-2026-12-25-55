import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  ExternalLink,
  History,
  Loader2,
  MapPin,
  Mic,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { INSUFFICIENT_INFO_AR } from '../data/moroccanLawsSeed';
import { suggestCourtTypeFromText } from '../data/moroccanCourtsCatalog';
import { useApp } from '../context/AppContext';
import { retrieveRelevantArticlesForAssistant } from '../lib/searchUtils';
import { getSafeExternalUrl } from '../lib/urlUtils';
import type { AssistantStructuredResponse, CourtType } from '../types/legal';
import { LegalDisclaimer } from '../components/LegalIcons';
import { VoiceSearchModal } from '../components/VoiceSearchModal';

interface LocalTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  structured?: AssistantStructuredResponse;
}

interface AssistantScreenProps {
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onOpenArticle: (articleId: string) => void;
  onBack: () => void;
  onOpenCourts?: (opts?: { type?: CourtType | 'all' }) => void;
}

const STARTER_SUGGESTIONS: string[] = [
  'ما حقوقي عند الفصل؟',
  'ماذا أفعل عند حادث سير؟',
  'ما حقوقي في الضمان؟',
  'تأخر راتبي لأكثر من شهر',
  'لديّ مشكل مع الكراء والإفراغ',
];

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  pendingPrompt,
  onConsumePendingPrompt,
  onOpenArticle,
  onBack,
  onOpenCourts,
}) => {
  const {
    laws,
    articles,
    categories,
    user,
    conversations,
    messages,
    createConversation,
    saveAssistantMessage,
    triggerHaptic,
  } = useApp();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [localTurns, setLocalTurns] = useState<LocalTurn[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const displayedTurns: LocalTurn[] = activeConvId
    ? messages
        .filter((m) => m.conversation_id === activeConvId)
        .map((m) => {
          let parsed: AssistantStructuredResponse | undefined;
          if (m.role === 'assistant') {
            try {
              parsed = JSON.parse(m.content) as AssistantStructuredResponse;
            } catch {
              parsed = {
                has_sufficient_info: m.cited_article_ids.length > 0,
                simple_answer: m.content,
                practical_steps: [],
                cited_article_ids: m.cited_article_ids,
              };
            }
          }
          return {
            id: m.id,
            role: m.role,
            content: m.content,
            structured: parsed,
          };
        })
    : localTurns;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayedTurns.length, loading]);

  const askQuestion = async (rawQuestion: string, semanticHint?: string) => {
    const question = rawQuestion.trim();
    if (!question || loading) return;

    triggerHaptic('tap');
    setErrorMsg(null);
    setInput('');
    setLoading(true);

    let convId = activeConvId;

    try {
      if (user) {
        try {
          if (!convId) {
            convId = await createConversation(question.slice(0, 80));
            if (convId) setActiveConvId(convId);
          }
          if (convId) {
            await saveAssistantMessage(convId, 'user', question, []);
          } else {
            setLocalTurns((prev) => [
              ...prev,
              { id: `u_${Date.now()}`, role: 'user', content: question },
            ]);
          }
        } catch {
          convId = null;
          setLocalTurns((prev) => [
            ...prev,
            { id: `u_${Date.now()}`, role: 'user', content: question },
          ]);
        }
      } else {
        setLocalTurns((prev) => [
          ...prev,
          { id: `u_${Date.now()}`, role: 'user', content: question },
        ]);
      }

      let effectiveSemantic = semanticHint?.trim() || '';

      let retrieved = retrieveRelevantArticlesForAssistant(
        question,
        laws,
        articles,
        categories,
        6,
        effectiveSemantic || undefined
      );

      if (
        retrieved.articles.length === 0 &&
        !effectiveSemantic &&
        typeof navigator !== 'undefined' &&
        navigator.onLine !== false
      ) {
        try {
          const normRes = await fetch('/api/voice/normalize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: question, language: 'auto' }),
          });
          if (normRes.ok) {
            const normData = (await normRes.json()) as { normalized_legal_query?: string };
            if (normData.normalized_legal_query?.trim()) {
              effectiveSemantic = normData.normalized_legal_query.trim();
              retrieved = retrieveRelevantArticlesForAssistant(
                question,
                laws,
                articles,
                categories,
                6,
                effectiveSemantic
              );
            }
          }
        } catch {
          // ignore
        }
      }

      let structured: AssistantStructuredResponse;

      if (retrieved.articles.length === 0) {
        structured = {
          has_sufficient_info: false,
          simple_answer: INSUFFICIENT_INFO_AR,
          practical_steps: [],
          cited_article_ids: [],
        };
      } else {
        const groundedPayload = retrieved.articles.map((art) => {
          const parentLaw = laws.find((l) => l.id === art.law_id);
          return {
            id: art.id,
            law_id: art.law_id,
            law_title_ar: parentLaw?.title_ar ?? '',
            article_number: art.article_number,
            title: art.title,
            original_text: art.original_text,
            simple_explanation: art.simple_explanation,
            darija_explanation: art.darija_explanation,
            official_reference: art.official_reference,
            source_url: art.source_url,
          };
        });

        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question,
            articles: groundedPayload,
          }),
        });

        const data = (await res.json()) as AssistantStructuredResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'تعذر الاتصال بالمساعد الذكي');
        }

        structured = {
          has_sufficient_info: Boolean(data.has_sufficient_info),
          simple_answer: data.simple_answer || INSUFFICIENT_INFO_AR,
          practical_steps: Array.isArray(data.practical_steps) ? data.practical_steps : [],
          cited_article_ids: Array.isArray(data.cited_article_ids) ? data.cited_article_ids : [],
        };
      }

      if (user && convId) {
        try {
          await saveAssistantMessage(
            convId,
            'assistant',
            JSON.stringify(structured),
            structured.cited_article_ids
          );
        } catch {
          setLocalTurns((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: 'assistant',
              content: structured.simple_answer,
              structured,
            },
          ]);
        }
      } else {
        setLocalTurns((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: structured.simple_answer,
            structured,
          },
        ]);
      }
      triggerHaptic('success');
    } catch (err) {
      triggerHaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      const q = pendingPrompt;
      onConsumePendingPrompt();
      setActiveConvId(null);
      setLocalTurns([]);
      void askQuestion(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const startNewChat = () => {
    triggerHaptic('tap');
    setActiveConvId(null);
    setLocalTurns([]);
    setErrorMsg(null);
    setShowHistory(false);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-88px)] justify-between gap-4">
      <div className="space-y-4">
        {/* Top Mobile Chat Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onBack();
              }}
              aria-label="رجوع"
              className="min-h-[48px] min-w-[48px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-heading text-[20px] sm:text-[22px] font-extrabold text-[#0B1E3D] dark:text-slate-100 truncate">
                المساعد القانوني الذكي
              </h1>
              <p className="text-xs sm:text-sm font-ui text-slate-500 dark:text-slate-400 truncate">
                إجابات مبسطة وموثقة بمصادر رسمية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && conversations.length > 0 && (
              <button
                type="button"
                onClick={() => setShowHistory((p) => !p)}
                aria-label="محادثاتك السابقة"
                className="min-h-[48px] px-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1A33] text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <History className="w-4 h-4" />
                <span className="hidden sm:inline">السجل</span>
              </button>
            )}
            <button
              type="button"
              onClick={startNewChat}
              className="min-h-[48px] px-3.5 rounded-2xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>جديد</span>
            </button>
          </div>
        </div>

        {/* Saved Conversations Drawer */}
        {showHistory && user && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-4 space-y-2 animate-card-in">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">
              محادثاتك السابقة
            </h2>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveConvId(c.id);
                    setShowHistory(false);
                  }}
                  className={`w-full min-h-[48px] px-3.5 py-2 rounded-xl text-right text-xs font-semibold truncate cursor-pointer ${
                    activeConvId === c.id
                      ? 'bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124]'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {c.title || 'محادثة قانونية'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Empty State + Starter Suggestions */}
        {displayedTurns.length === 0 && !loading && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 sm:p-6 space-y-4 animate-card-in">
            <div className="flex items-center gap-2.5 text-[#0B1E3D] dark:text-[#E6C767]">
              <Sparkles className="w-5 h-5" />
              <h2 className="font-heading text-[20px] font-bold">اسأل بالعربية أو الدارجة أو الفرنسية</h2>
            </div>
            <p className="font-prose text-slate-600 dark:text-slate-300">
              يبحث النظام أولاً داخل القوانين المغربية الموثقة، ثم يعرض لك الإجابة المبسطة والخطوات العملية مع المصادر الرسمية.
            </p>
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                أسئلة مقترحة:
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTER_SUGGESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void askQuestion(q)}
                    className="min-h-[48px] px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] text-xs sm:text-sm font-semibold text-[#0B1E3D] dark:text-slate-200 hover:border-[#C8A24A] active:scale-[0.98] transition-all cursor-pointer text-right"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
            {onOpenCourts && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  onOpenCourts();
                }}
                className="w-full sm:w-auto min-h-[44px] px-4 rounded-2xl border border-[#C8A24A]/50 bg-[#C8A24A]/10 text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-[#C8A24A]" />
                <span>أين أقدّم شكواي؟ — خريطة الجهات القضائية</span>
              </button>
            )}
            <LegalDisclaimer />
          </div>
        )}

        {/* Scrollable Chat Thread */}
        <div className="space-y-4">
          {displayedTurns.map((turn) => {
            if (turn.role === 'user') {
              return (
                <div key={turn.id} className="flex justify-start animate-card-in">
                  <div className="max-w-[88%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-[#0B1E3D] text-slate-50 px-4 py-3 text-sm leading-relaxed">
                    {turn.content}
                  </div>
                </div>
              );
            }

            const s = turn.structured ?? {
              has_sufficient_info: false,
              simple_answer: turn.content,
              practical_steps: [],
              cited_article_ids: [],
            };

            const citedArticles = articles.filter((a) => s.cited_article_ids.includes(a.id));
            const hasGroundedAnswer = s.has_sufficient_info && citedArticles.length > 0;
            const displayAnswer = hasGroundedAnswer ? s.simple_answer : INSUFFICIENT_INFO_AR;
            const displaySteps = hasGroundedAnswer ? s.practical_steps : [];

            const officialSources = Array.from(
              new Map(
                citedArticles
                  .map((art) => {
                    const safeUrl = getSafeExternalUrl(art.source_url);
                    if (!safeUrl) return null;
                    const parentLaw = laws.find((l) => l.id === art.law_id);
                    return [
                      safeUrl,
                      {
                        label: `${parentLaw?.title_ar ?? art.official_reference}`,
                        url: safeUrl,
                      },
                    ] as const;
                  })
                  .filter((entry): entry is readonly [string, { label: string; url: string }] => Boolean(entry))
              ).values()
            );

            return (
              <div
                key={turn.id}
                className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 space-y-5 animate-card-in"
              >
                {/* Prominent warning on every legal answer */}
                <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/25 px-3 py-2 flex items-center gap-2 text-[11px] sm:text-xs font-bold text-amber-900 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>تنبيه: هذه معلومات قانونية عامة موثقة وليست استشارة قانونية فردية.</span>
                </div>

                {/* 1. Simple Answer */}
                <div className="space-y-1.5">
                  <h3 className="font-heading text-base font-bold text-[#9A7622] dark:text-[#E6C767]">
                    الإجابة المبسطة
                  </h3>
                  <p className="font-prose text-slate-900 dark:text-slate-200">
                    {displayAnswer}
                  </p>
                </div>

                {/* 2. Practical Steps */}
                {displaySteps.length > 0 && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="font-heading text-base font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                      خطوات عملية مقترحة
                    </h3>
                    <ol className="space-y-2">
                      {displaySteps.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 font-prose text-slate-700 dark:text-slate-200"
                        >
                          <span className="w-6 h-6 rounded-lg bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/20 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center text-xs font-bold shrink-0 mt-1 tabular-nums">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* 3. Source Cards Below Answer */}
                {(citedArticles.length > 0 || officialSources.length > 0) && (
                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                      بطاقات المصادر الرسمية
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {citedArticles.map((art) => {
                        const parentLaw = laws.find((l) => l.id === art.law_id);
                        return (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => onOpenArticle(art.id)}
                            className="min-h-[64px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-3.5 text-right hover:border-[#C8A24A] active:scale-[0.98] transition-all space-y-1 cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
                              <BookOpenCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>{art.article_number}</span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-[#0B1E3D] dark:text-slate-100 line-clamp-1">
                              {art.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {parentLaw?.title_ar}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {officialSources.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {officialSources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0B1E3D] dark:text-[#E6C767] hover:border-[#C8A24A]"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>{src.label}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {onOpenCourts && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      تريد معرفة المحكمة المختصة أو الأقرب إليك؟
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap');
                        const suggested = suggestCourtTypeFromText(
                          `${displayAnswer} ${displaySteps.join(' ')}`
                        );
                        onOpenCourts({ type: suggested });
                      }}
                      className="min-h-[44px] px-4 rounded-xl border border-[#C8A24A]/60 bg-[#C8A24A]/10 text-xs font-bold text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#C8A24A]/20"
                    >
                      <MapPin className="w-4 h-4 text-[#C8A24A]" />
                      <span>أين أقدّم شكواي؟ (خريطة المحاكم)</span>
                    </button>
                  </div>
                )}

                <LegalDisclaimer />
              </div>
            );
          })}

          {loading && (
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1A33] p-5 flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
              <Loader2 className="w-5 h-5 animate-spin text-[#C8A24A] shrink-0" />
              <span>جارٍ البحث في النصوص الرسمية وإعداد الإجابة...</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs sm:text-sm text-rose-700 dark:text-rose-300 animate-gentle-shake">
              {errorMsg}
            </div>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Fixed/Sticky Bottom Mobile Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askQuestion(input);
        }}
        className="sticky bottom-2 z-20 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0D1A33]/95 backdrop-blur-md p-2 shadow-xl pb-safe"
      >
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اكتب سؤالك بالدارجة أو العربية..."
            aria-label="سؤالك القانوني"
            className="flex-1 min-h-[48px] bg-transparent px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              triggerHaptic('tap');
              setVoiceOpen(true);
            }}
            aria-label="طرح السؤال بالصوت"
            title="تحدث بالدارجة المغربية"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] inline-flex items-center justify-center disabled:opacity-45 active:scale-95 transition-transform cursor-pointer shrink-0"
          >
            <Mic className="w-5 h-5" />
          </button>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="إرسال السؤال"
            className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-[#0B1E3D] text-slate-50 dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-45 active:scale-95 transition-transform cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">إرسال</span>
          </button>
        </div>
      </form>

      <VoiceSearchModal
        isOpen={voiceOpen}
        mode="assistant"
        onClose={() => setVoiceOpen(false)}
        onAssistantSubmit={(spoken, semantic) => {
          void askQuestion(spoken, semantic);
        }}
        onFallbackToTyping={() => {
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }}
      />
    </div>
  );
};
