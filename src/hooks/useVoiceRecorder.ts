import { useCallback, useEffect, useRef, useState } from 'react';

export type VoiceLanguage = 'darija' | 'ar' | 'fr' | 'auto';

export type VoiceRecorderStatus =
  | 'idle'
  | 'privacy_prompt'
  | 'requesting_permission'
  | 'recording'
  | 'transcribing'
  | 'transcribed'
  | 'permission_denied'
  | 'empty'
  | 'unclear'
  | 'timeout'
  | 'network_error'
  | 'unsupported'
  | 'error';

export const MAX_RECORDING_SECONDS = 30;
const MIC_PRIVACY_STORAGE_KEY = 'qanouni_mic_privacy_v1';

interface TranscribeApiResponse {
  status?: 'ok' | 'empty' | 'unclear' | 'error';
  transcript?: string;
  normalized_legal_query?: string;
  detected_language?: 'darija' | 'ar' | 'fr';
  engine?: 'google_stt' | 'gemini';
  error?: string;
}

function getSupportedAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return undefined;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Invalid audio read result'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceRecorder() {
  const [status, setStatus] = useState<VoiceRecorderStatus>('idle');
  const [language, setLanguage] = useState<VoiceLanguage>('darija');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [normalizedQuery, setNormalizedQuery] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState<'darija' | 'ar' | 'fr'>('darija');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hitMaxDuration, setHitMaxDuration] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);
  const languageRef = useRef<VoiceLanguage>(language);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const hasAcceptedPrivacy = (): boolean => {
    try {
      return localStorage.getItem(MIC_PRIVACY_STORAGE_KEY) === 'accepted';
    } catch {
      return false;
    }
  };

  const cleanupMedia = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      abortControllerRef.current?.abort();
      cleanupMedia();
    };
  }, [cleanupMedia]);

  const sendAudioForTranscription = useCallback(async (audioBlob: Blob, mimeType: string) => {
    if (cancelledRef.current) return;

    if (audioBlob.size < 400) {
      setStatus('empty');
      setErrorMessage('التسجيل فارغ أو قصير جداً. يرجى التحدث بوضوح وإعادة المحاولة.');
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setStatus('network_error');
      setErrorMessage('أنت غير متصل بالإنترنت حالياً. يرجى التحقق من الشبكة أو الكتابة يدوياً.');
      return;
    }

    setStatus('transcribing');
    setErrorMessage(null);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 30_000);

    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const response = await fetch('/api/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          audioBase64,
          mimeType,
          language: languageRef.current,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as TranscribeApiResponse;

      if (cancelledRef.current) return;

      if (!response.ok) {
        setStatus('error');
        setErrorMessage(data.error || 'تعذر تحويل الصوت إلى نص. يرجى المحاولة مجدداً.');
        return;
      }

      if (data.status === 'empty') {
        setStatus('empty');
        setErrorMessage(
          data.error || 'لم نلتقط أي صوت واضح. تحدث بوضوح وبجوار الميكروفون ثم أعد المحاولة.'
        );
        return;
      }

      if (data.status === 'unclear') {
        setStatus('unclear');
        setErrorMessage(
          data.error || 'تعذر فهم الكلام بسبب ضوضاء أو عدم وضوح الصوت. يرجى إعادة التسجيل.'
        );
        return;
      }

      const text = (data.transcript ?? '').trim();
      if (!text) {
        setStatus('empty');
        setErrorMessage('لم يتم التعرف على كلام واضح. يرجى المحاولة مجدداً.');
        return;
      }

      setTranscript(text);
      setNormalizedQuery((data.normalized_legal_query ?? text).trim());
      setDetectedLanguage(data.detected_language ?? 'darija');
      setStatus('transcribed');
    } catch (err) {
      if (cancelledRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatus('timeout');
        setErrorMessage('انتهت مهلة معالجة الصوت. يرجى إعادة المحاولة بتسجيل أقصر أو الكتابة يدوياً.');
      } else {
        setStatus('network_error');
        setErrorMessage('تعذر الاتصال بخدمة التحويل الصوتي. تحقق من الإنترنت أو جرّب مرة أخرى.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      abortControllerRef.current = null;
    }
  }, []);

  const beginCapture = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setStatus('unsupported');
      setErrorMessage('متصفحك لا يدعم التسجيل الصوتي المباشر. يمكنك الكتابة يدوياً في مربع البحث.');
      return;
    }

    cancelledRef.current = false;
    setErrorMessage(null);
    setHitMaxDuration(false);
    setElapsedSeconds(0);
    setStatus('requesting_permission');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (cancelledRef.current) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];

      const chosenMime = getSupportedAudioMimeType();
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupMedia();
        if (!cancelledRef.current) {
          setStatus('error');
          setErrorMessage('حدث خطأ أثناء التسجيل الصوتي. يرجى إعادة المحاولة.');
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        const parts = chunksRef.current;
        chunksRef.current = [];
        cleanupMedia();

        if (cancelledRef.current) {
          return;
        }
        const blob = new Blob(parts, { type: mimeType });
        void sendAudioForTranscription(blob, mimeType);
      };

      recorder.start(250);
      setStatus('recording');

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.min(
          MAX_RECORDING_SECONDS,
          Math.floor((Date.now() - startedAt) / 1000)
        );
        setElapsedSeconds(secs);
        if (secs >= MAX_RECORDING_SECONDS) {
          setHitMaxDuration(true);
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.stop();
          }
        }
      }, 250);
    } catch (err) {
      cleanupMedia();
      const name = err instanceof Error ? err.name : '';
      if (
        name === 'NotAllowedError' ||
        name === 'PermissionDeniedError' ||
        name === 'SecurityError'
      ) {
        setStatus('permission_denied');
        setErrorMessage(
          'تم رفض إذن الميكروفون. يرجى السماح باستخدام الميكروفون من إعدادات المتصفح ثم الضغط على إعادة المحاولة.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setStatus('unsupported');
        setErrorMessage('لم يتم العثور على ميكروفون متصل بهذا الجهاز.');
      } else {
        setStatus('error');
        setErrorMessage('تعذر تشغيل الميكروفون حالياً. يرجى المحاولة مجدداً أو الكتابة يدوياً.');
      }
    }
  }, [cleanupMedia, sendAudioForTranscription]);

  const startRecording = useCallback(() => {
    if (!hasAcceptedPrivacy()) {
      setErrorMessage(null);
      setStatus('privacy_prompt');
      return;
    }
    void beginCapture();
  }, [beginCapture]);

  const acceptPrivacyAndStart = useCallback(() => {
    try {
      localStorage.setItem(MIC_PRIVACY_STORAGE_KEY, 'accepted');
    } catch {
      // ignore storage failure
    }
    void beginCapture();
  }, [beginCapture]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    abortControllerRef.current?.abort();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    chunksRef.current = [];
    cleanupMedia();
    setElapsedSeconds(0);
    setHitMaxDuration(false);
    setErrorMessage(null);
    setStatus('idle');
  }, [cleanupMedia]);

  const reset = useCallback(() => {
    cancelRecording();
    setTranscript('');
    setNormalizedQuery('');
  }, [cancelRecording]);

  return {
    status,
    language,
    setLanguage,
    elapsedSeconds,
    maxSeconds: MAX_RECORDING_SECONDS,
    hitMaxDuration,
    transcript,
    setTranscript,
    normalizedQuery,
    setNormalizedQuery,
    detectedLanguage,
    errorMessage,
    startRecording,
    acceptPrivacyAndStart,
    stopRecording,
    cancelRecording,
    reset,
  };
}
