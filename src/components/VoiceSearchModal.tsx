import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  MAX_RECORDING_SECONDS,
  useVoiceRecorder,
  type VoiceLanguage,
  type VoiceRecorderStatus,
} from '../hooks/useVoiceRecorder';

interface VoiceSearchModalProps {
  isOpen: boolean;
  mode: 'search' | 'assistant';
  onClose: () => void;
  onSearchConfirm?: (spokenQuery: string, semanticQuery?: string) => void;
  onAssistantSubmit?: (spokenQuestion: string, semanticQuery?: string) => void;
  onFallbackToTyping?: () => void;
}

const LANGUAGE_OPTIONS: { id: VoiceLanguage; label: string }[] = [
  { id: 'darija', label: 'الدارجة (ar-MA)' },
  { id: 'ar', label: 'العربية' },
  { id: 'fr', label: 'الفرنسية' },
  { id: 'auto', label: 'تلقائي' },
];

function getStatusBadgeLabel(status: VoiceRecorderStatus): string {
  switch (status) {
    case 'idle':
    case 'privacy_prompt':
      return 'جاهز للتسجيل';
    case 'requesting_permission':
      return 'طلب إذن الميكروفون';
    case 'recording':
      return 'جارٍ الاستماع';
    case 'transcribing':
      return 'جارٍ التحويل';
    case 'transcribed':
      return 'تم التحويل';
    case 'permission_denied':
      return 'لا يوجد إذن ميكروفون';
    case 'empty':
    case 'unclear':
    case 'timeout':
    case 'network_error':
    case 'unsupported':
    case 'error':
    default:
      return 'خطأ';
  }
}

function formatSeconds(secs: number): string {
  const s = Math.max(0, Math.min(99, secs));
  return `00:${s < 10 ? `0${s}` : `${s}`}`;
}

export const VoiceSearchModal: React.FC<VoiceSearchModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSearchConfirm,
  onAssistantSubmit,
  onFallbackToTyping,
}) => {
  const {
    status,
    language,
    setLanguage,
    elapsedSeconds,
    maxSeconds,
    hitMaxDuration,
    transcript,
    setTranscript,
    normalizedQuery,
    errorMessage,
    startRecording,
    acceptPrivacyAndStart,
    stopRecording,
    cancelRecording,
    reset,
  } = useVoiceRecorder();

  const [originalTranscript, setOriginalTranscript] = useState('');
  const [submittingSearch, setSubmittingSearch] = useState(false);

  // Auto-start capture flow when modal opens
  useEffect(() => {
    if (isOpen) {
      setOriginalTranscript('');
      setSubmittingSearch(false);
      startRecording();
    } else {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Capture initial transcript and handle immediate Assistant submission
  useEffect(() => {
    if (status === 'transcribed' && transcript.trim()) {
      setOriginalTranscript(transcript.trim());
      if (mode === 'assistant' && onAssistantSubmit) {
        const spoken = transcript.trim();
        const semantic = normalizedQuery.trim() || spoken;
        reset();
        onClose();
        onAssistantSubmit(spoken, semantic);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (!isOpen) return null;

  const handleClose = () => {
    cancelRecording();
    onClose();
  };

  const handleManualFallback = () => {
    cancelRecording();
    onClose();
    onFallbackToTyping?.();
  };

  const handleSearchExecute = async () => {
    const edited = transcript.trim();
    if (!edited || submittingSearch) return;

    let finalSemantic = normalizedQuery.trim();
    // If user edited the transcribed text before clicking Search, refresh Darija normalization quickly
    if (edited !== originalTranscript) {
      setSubmittingSearch(true);
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 5000);
        const res = await fetch('/api/voice/normalize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ text: edited, language }),
        });
        window.clearTimeout(timer);
        if (res.ok) {
          const data = (await res.json()) as { normalized_legal_query?: string };
          if (data.normalized_legal_query?.trim()) {
            finalSemantic = data.normalized_legal_query.trim();
          } else {
            finalSemantic = edited;
          }
        } else {
          finalSemantic = edited;
        }
      } catch {
        finalSemantic = edited;
      } finally {
        setSubmittingSearch(false);
      }
    }

    onSearchConfirm?.(edited, finalSemantic || edited);
    reset();
    onClose();
  };

  const progressPercent = Math.min(100, Math.round((elapsedSeconds / maxSeconds) * 100));
  const isErrorLike =
    status === 'permission_denied' ||
    status === 'empty' ||
    status === 'unclear' ||
    status === 'timeout' ||
    status === 'network_error' ||
    status === 'unsupported' ||
    status === 'error';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1A33] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#9A7622] dark:text-[#E6C767]">
              {getStatusBadgeLabel(status)}
            </p>
            <h2
              id="voice-modal-title"
              className="text-lg font-extrabold text-[#0B1E3D] dark:text-white"
            >
              {mode === 'assistant'
                ? 'اسأل المساعد الذكي بصوتك'
                : 'البحث الصوتي بالدارجة المغربية'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق البحث الصوتي"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Language Selector */}
        {status !== 'recording' && status !== 'transcribing' && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              لغة التحدث:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    language === opt.id
                      ? 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124]'
                      : 'bg-slate-100 dark:bg-[#071124] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-[#C8A24A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 1. First-use Privacy Notice */}
        {status === 'privacy_prompt' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] p-4 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-bold text-[#0B1E3D] dark:text-white">
                  سياسة الخصوصية الصوتية
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  يُستخدم الميكروفون فقط لتحويل سؤالك إلى نص عبر خادم آمن. لا يتم تخزين تسجيلك الصوتي بشكل دائم ويُحذف من الذاكرة فور إتمام التحويل.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={acceptPrivacyAndStart}
                className="flex-1 min-h-[46px] rounded-xl bg-[#0B1E3D] hover:bg-[#132f5e] text-white dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                <span>موافق، ابدأ التسجيل</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* 2. Requesting Permission */}
        {status === 'requesting_permission' && (
          <div className="py-8 flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <p className="text-sm font-bold text-[#0B1E3D] dark:text-white">
              يرجى السماح باستخدام الميكروفون...
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[40px] px-4 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        )}

        {/* 3. Recording Active */}
        {status === 'recording' && (
          <div className="py-4 flex flex-col items-center text-center space-y-5">
            {/* Animated Recording Indicator */}
            <div className="relative flex items-center justify-center w-28 h-28">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-rose-500/20 animate-ping"
              />
              <span
                aria-hidden="true"
                className="absolute inset-2 rounded-full bg-rose-500/25 animate-pulse"
              />
              <div className="relative w-20 h-20 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg">
                <Mic className="w-9 h-9" />
              </div>
            </div>

            {/* Waveform Bars */}
            <div className="flex items-center justify-center gap-1.5 h-6" aria-hidden="true">
              <span className="w-1 h-3 rounded-full bg-[#C8A24A] animate-pulse" />
              <span className="w-1 h-5 rounded-full bg-[#0B1E3D] dark:bg-[#E6C767] animate-bounce" />
              <span className="w-1 h-6 rounded-full bg-rose-500 animate-pulse" />
              <span className="w-1 h-4 rounded-full bg-[#0B1E3D] dark:bg-[#E6C767] animate-bounce" />
              <span className="w-1 h-3 rounded-full bg-[#C8A24A] animate-pulse" />
            </div>

            <div className="space-y-1.5 w-full">
              <p className="text-2xl font-extrabold text-[#0B1E3D] dark:text-white tabular-nums">
                {formatSeconds(elapsedSeconds)} / {formatSeconds(MAX_RECORDING_SECONDS)}
              </p>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#C8A24A] transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 pt-1">
                تحدث بوضوح وبجوار الميكروفون
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                المدة القصوى للتسجيل هي {MAX_RECORDING_SECONDS} ثانية
              </p>
            </div>

            <div className="flex items-center gap-3 w-full pt-1">
              <button
                type="button"
                onClick={stopRecording}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#0B1E3D] hover:bg-[#14305f] text-white dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>إيقاف التسجيل</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[48px] px-5 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* 4. Transcribing */}
        {status === 'transcribing' && (
          <div className="py-8 flex flex-col items-center text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-[#0B1E3D]/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] flex items-center justify-center">
              <Loader2 className="w-8 h-8 animate-spin" />
            </div>
            <p className="text-base font-bold text-[#0B1E3D] dark:text-white">
              جارٍ التحويل...
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hitMaxDuration
                ? 'تم بلوغ الحد الأقصى (30 ثانية). نقوم الآن بتحويل صوتك وفهم استفسارك...'
                : 'نقوم بتحويل الكلام إلى نص ومطابقته مع المصطلحات القانونية المغربية.'}
            </p>
          </div>
        )}

        {/* 5. Transcribed Preview (Search Mode) */}
        {status === 'transcribed' && mode === 'search' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تم التحويل بنجاح — يمكنك تعديل النص قبل البحث</span>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="voice-transcript-edit"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                النص المحوّل:
              </label>
              <textarea
                id="voice-transcript-edit"
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] p-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#C8A24A]"
              />
            </div>

            {normalizedQuery && normalizedQuery !== transcript.trim() && (
              <div className="rounded-xl bg-slate-50 dark:bg-[#071124] border border-slate-200 dark:border-slate-800 p-3 flex items-start gap-2 text-xs">
                <Sparkles className="w-4 h-4 text-[#C8A24A] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold text-[#0B1E3D] dark:text-[#E6C767]">
                    المعنى القانوني المستخلص:
                  </span>
                  <p className="text-slate-600 dark:text-slate-300">{normalizedQuery}</p>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={!transcript.trim() || submittingSearch}
                onClick={() => void handleSearchExecute()}
                className="flex-1 min-h-[48px] rounded-2xl bg-[#C8A24A] hover:bg-[#D4AF37] text-[#071124] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                {submittingSearch ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>ابحث</span>
              </button>
              <button
                type="button"
                onClick={startRecording}
                className="min-h-[48px] px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-[#0B1E3D] dark:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:border-[#C8A24A]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>أعد التسجيل</span>
              </button>
            </div>
          </div>
        )}

        {/* 6. Error / Permission Denied / Empty / Unclear / Timeout / Network / Unsupported */}
        {isErrorLike && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/35 p-4 flex items-start gap-3">
              {status === 'permission_denied' ? (
                <MicOff className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
                  {getStatusBadgeLabel(status)}
                </p>
                <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                  {errorMessage}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {status !== 'unsupported' && (
                <button
                  type="button"
                  onClick={startRecording}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة المحاولة</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleManualFallback}
                className="flex-1 min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Keyboard className="w-4 h-4" />
                <span>الكتابة يدوياً</span>
              </button>
            </div>
          </div>
        )}

        {/* Ready fallback state */}
        {status === 'idle' && (
          <div className="py-4 flex flex-col items-center text-center space-y-4">
            <button
              type="button"
              onClick={startRecording}
              className="w-20 h-20 rounded-full bg-[#0B1E3D] text-[#E6C767] flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
              aria-label="بدء التسجيل الصوتي"
            >
              <Mic className="w-9 h-9" />
            </button>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              اضغط على الميكروفون وابدأ بالتحدث بالدارجة المغربية أو العربية أو الفرنسية
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
