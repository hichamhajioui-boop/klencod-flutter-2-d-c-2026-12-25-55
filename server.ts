import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const PORT = 3000;
const INSUFFICIENT_INFO_AR =
  'لم أجد نصًا رسميًا كافيًا للإجابة بدقة. يرجى استشارة محامٍ أو جهة مختصة.';

interface GroundedArticleInput {
  id: string;
  law_id: string;
  law_title_ar: string;
  article_number: string;
  title: string;
  original_text: string;
  simple_explanation: string;
  darija_explanation: string;
  official_reference: string;
  source_url: string;
}

interface AssistantRequestBody {
  question?: unknown;
  articles?: unknown;
  history?: unknown;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err ?? '');
      const isDailyQuota =
        msg.includes('PerDay') || msg.includes('GenerateRequestsPerDay');
      const isTransient =
        !isDailyQuota &&
        (msg.includes('503') ||
          msg.includes('500') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('DEADLINE_EXCEEDED') ||
          msg.toLowerCase().includes('fetch failed') ||
          msg.toLowerCase().includes('timeout'));
      if (!isTransient || attempt >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
  throw lastError;
}

function isGroundedArticle(item: unknown): item is GroundedArticleInput {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    obj.id.length > 0 &&
    obj.id.length <= 128 &&
    typeof obj.law_id === 'string' &&
    typeof obj.law_title_ar === 'string' &&
    typeof obj.article_number === 'string' &&
    typeof obj.title === 'string' &&
    typeof obj.original_text === 'string' &&
    typeof obj.simple_explanation === 'string'
  );
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
]);

type VoiceLanguageChoice = 'darija' | 'ar' | 'fr' | 'auto';

interface VoiceTranscribeRequestBody {
  audioBase64?: unknown;
  mimeType?: unknown;
  language?: unknown;
}

interface VoiceNormalizeRequestBody {
  text?: unknown;
  language?: unknown;
}

function normalizeMimeType(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const base = raw.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(base)) return null;
  return base === 'audio/mp3' ? 'audio/mpeg' : base === 'audio/x-wav' ? 'audio/wav' : base;
}

function normalizeLanguageChoice(raw: unknown): VoiceLanguageChoice {
  if (raw === 'ar' || raw === 'fr' || raw === 'auto' || raw === 'darija') {
    return raw;
  }
  return 'darija';
}

function mapMimeToGoogleSttEncoding(mimeType: string): string | null {
  switch (mimeType) {
    case 'audio/webm':
      return 'WEBM_OPUS';
    case 'audio/ogg':
      return 'OGG_OPUS';
    case 'audio/mpeg':
      return 'MP3';
    case 'audio/wav':
      return 'LINEAR16';
    default:
      return null;
  }
}

async function transcribeWithGoogleCloudStt(
  audioBase64: string,
  mimeType: string,
  language: VoiceLanguageChoice
): Promise<string | null> {
  const sttKey = process.env.GOOGLE_CLOUD_SPEECH_API_KEY?.trim();
  if (!sttKey) return null;

  const encoding = mapMimeToGoogleSttEncoding(mimeType);
  if (!encoding) return null;

  const primaryLanguage = language === 'fr' ? 'fr-FR' : 'ar-MA';
  const alternativeLanguages =
    language === 'auto' ? ['fr-FR', 'ar-SA'] : language === 'darija' ? ['ar-SA', 'fr-FR'] : [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(sttKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          config: {
            encoding,
            languageCode: primaryLanguage,
            ...(alternativeLanguages.length > 0
              ? { alternativeLanguageCodes: alternativeLanguages }
              : {}),
            enableAutomaticPunctuation: true,
            model: 'default',
          },
          audio: {
            content: audioBase64,
          },
        }),
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      results?: Array<{ alternatives?: Array<{ transcript?: string }> }>;
    };

    const transcript = (data.results ?? [])
      .map((r) => r.alternatives?.[0]?.transcript ?? '')
      .join(' ')
      .trim();

    return transcript || '';
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function transcribeWithGemini(
  ai: GoogleGenAI,
  audioBase64: string,
  mimeType: string,
  language: VoiceLanguageChoice
): Promise<{ status: 'ok' | 'empty' | 'unclear'; transcript: string }> {
  const langInstruction =
    language === 'fr'
      ? 'The speaker is speaking French (possibly with Moroccan legal context). Transcribe accurately in French.'
      : language === 'ar'
      ? 'The speaker is speaking Modern Standard Arabic or Moroccan Arabic. Transcribe accurately in Arabic script.'
      : language === 'auto'
      ? 'Detect the spoken language automatically (prioritizing Moroccan Darija ar-MA, Arabic, or French). Transcribe in the exact language spoken using Arabic script for Arabic/Darija and Latin script for French.'
      : 'The speaker is speaking Moroccan Darija (ar-MA), possibly mixed with Arabic or French words. Transcribe faithfully in Arabic script (or keep French terms as spoken).';

  const prompt = `Transcribe this audio clip verbatim for a Moroccan legal search app.
${langInstruction}
Strict rules:
- Output ONLY the spoken transcript text, nothing else.
- If the audio contains only silence, background noise, or no speech at all, output exactly: [EMPTY]
- If speech is present but completely unintelligible/garbled, output exactly: [UNCLEAR]
- Do not answer the question or add commentary.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: audioBase64,
          },
        },
        { text: prompt },
      ],
    },
  });

  const text = (response.text ?? '').trim();
  if (!text || text === '[EMPTY]') {
    return { status: 'empty', transcript: '' };
  }
  if (text === '[UNCLEAR]') {
    return { status: 'unclear', transcript: '' };
  }
  return { status: 'ok', transcript: text };
}

async function normalizeDarijaToLegalQuery(
  ai: GoogleGenAI,
  transcript: string,
  languageHint: VoiceLanguageChoice
): Promise<{
  detected_language: 'darija' | 'ar' | 'fr';
  normalized_legal_query: string;
}> {
  const systemInstruction = `أنت محلل لغوي قانوني مغربي متخصص في تحويل الدارجة المغربية والأسئلة الشفوية إلى استعلامات بحث قانونية واضحة بالعربية الفصحى.
القواعد الصارمة:
1. افهم الدارجة المغربية والفرنسية والعربية بدقة (مثال: "جرى عليا الباترون" -> "فصل تعسفي من العمل"، "مول الدار بغا يخرجني" -> "إفراغ المكتري من السكن"، "البيرمي مشاو ليا النقط" -> "سحب نقط رخصة السياقة"، "شيك خاوي" -> "شيك بدون رصيد").
2. حوّل السؤال إلى عبارة بحث قانونية واضحة ومختصرة بالعربية الفصحى تساعد في البحث داخل قاعدة بيانات القوانين المغربية.
3. ممنوع منعاً باتاً تغيير معنى كلام المستخدم أو إضافة وقائع لم يقلها.
4. ممنوع منعاً باتاً اختراع أي قوانين أو أرقام مواد أو ظهائر.
5. إذا كان النص واضحاً أصلاً بالعربية الفصحى أو الفرنسية، صُغ استعلاماً قانونياً موجزاً ودقيقاً بالعربية الفصحى يحافظ على المعنى نفسه.`;

  const response = await withGeminiRetry(() =>
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `تلميح اللغة المختارة: ${languageHint}\nالنص المحول من الصوت:\n${transcript}`,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detected_language: {
              type: Type.STRING,
              description: 'Must be one of: darija, ar, fr',
            },
            normalized_legal_query: {
              type: Type.STRING,
              description:
                'Clear concise Modern Standard Arabic legal query preserving the exact user intent without inventing laws.',
            },
          },
          required: ['detected_language', 'normalized_legal_query'],
        },
      },
    })
  );

  try {
    const parsed = JSON.parse((response.text ?? '').trim()) as {
      detected_language?: string;
      normalized_legal_query?: string;
    };
    const detected =
      parsed.detected_language === 'fr' || parsed.detected_language === 'ar'
        ? parsed.detected_language
        : 'darija';
    const normalized =
      typeof parsed.normalized_legal_query === 'string' && parsed.normalized_legal_query.trim()
        ? parsed.normalized_legal_query.trim()
        : transcript;
    return { detected_language: detected, normalized_legal_query: normalized };
  } catch {
    return {
      detected_language: languageHint === 'fr' ? 'fr' : languageHint === 'ar' ? 'ar' : 'darija',
      normalized_legal_query: transcript,
    };
  }
}

async function startServer() {
  const app = express();
  const defaultJson = express.json({ limit: '512kb' });
  const voiceJson = express.json({ limit: '10mb' });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/voice/transcribe', voiceJson, async (req: Request, res: Response) => {
    let audioBase64 = '';
    try {
      const body = (req.body ?? {}) as VoiceTranscribeRequestBody;
      audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const mimeType = normalizeMimeType(body.mimeType);
      const language = normalizeLanguageChoice(body.language);

      if (!mimeType) {
        res.status(400).json({
          status: 'error',
          error: 'صيغة الملف الصوتي غير مدعومة.',
        });
        return;
      }

      if (!audioBase64 || audioBase64.length < 400) {
        res.status(200).json({
          status: 'empty',
          transcript: '',
          normalized_legal_query: '',
          detected_language: language === 'fr' ? 'fr' : 'darija',
          error: 'التسجيل فارغ أو قصير جداً. يرجى التحدث بوضوح وإعادة المحاولة.',
        });
        return;
      }

      if (audioBase64.length > 8_500_000) {
        res.status(413).json({
          status: 'error',
          error: 'حجم التسجيل الصوتي كبير جداً. الحد الأقصى هو 30 ثانية.',
        });
        return;
      }

      const ai = getGeminiClient();

      // Primary: Google Cloud Speech-to-Text (ar-MA) when server key is configured
      let transcript = '';
      let engine: 'google_stt' | 'gemini' = 'google_stt';
      const googleTranscript = await transcribeWithGoogleCloudStt(audioBase64, mimeType, language);

      if (googleTranscript && googleTranscript.trim().length > 0) {
        transcript = googleTranscript.trim();
      } else {
        // Fallback: Gemini Audio Transcription
        engine = 'gemini';
        const geminiResult = await transcribeWithGemini(ai, audioBase64, mimeType, language);
        // Immediately release audio buffer from memory after transcription
        audioBase64 = '';

        if (geminiResult.status === 'empty') {
          res.json({
            status: 'empty',
            transcript: '',
            normalized_legal_query: '',
            detected_language: language === 'fr' ? 'fr' : 'darija',
            engine,
            error: 'لم نلتقط أي صوت واضح. تحدث بوضوح وبجوار الميكروفون ثم أعد المحاولة.',
          });
          return;
        }
        if (geminiResult.status === 'unclear') {
          res.json({
            status: 'unclear',
            transcript: '',
            normalized_legal_query: '',
            detected_language: language === 'fr' ? 'fr' : 'darija',
            engine,
            error: 'تعذر فهم الكلام بسبب ضوضاء أو عدم وضوح الصوت. يرجى إعادة التسجيل.',
          });
          return;
        }
        transcript = geminiResult.transcript;
      }

      // Immediately release audio buffer reference
      audioBase64 = '';

      if (!transcript) {
        res.json({
          status: 'empty',
          transcript: '',
          normalized_legal_query: '',
          detected_language: language === 'fr' ? 'fr' : 'darija',
          engine,
          error: 'لم يتم التعرف على كلام في التسجيل الصوتي.',
        });
        return;
      }

      const normalized = await normalizeDarijaToLegalQuery(ai, transcript, language);

      res.json({
        status: 'ok',
        transcript,
        normalized_legal_query: normalized.normalized_legal_query,
        detected_language: normalized.detected_language,
        engine,
      });
    } catch (error) {
      audioBase64 = '';
      console.error('Voice Transcribe API Error:', error);
      const isMissingKey =
        error instanceof Error && error.message.includes('GEMINI_API_KEY');
      res.status(500).json({
        status: 'error',
        error: isMissingKey
          ? 'خدمة التحويل الصوتي غير مضبوطة على الخادم حالياً.'
          : 'تعذر تحويل الصوت إلى نص. يرجى المحاولة مجدداً أو الكتابة يدوياً.',
      });
    } finally {
      audioBase64 = '';
    }
  });

  app.post('/api/voice/normalize', defaultJson, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as VoiceNormalizeRequestBody;
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      const language = normalizeLanguageChoice(body.language);

      if (!text || text.length > 1000) {
        res.status(400).json({ error: 'النص غير صالح.' });
        return;
      }

      const ai = getGeminiClient();
      const result = await normalizeDarijaToLegalQuery(ai, text, language);
      res.json(result);
    } catch (error) {
      console.error('Voice Normalize API Error:', error);
      res.status(500).json({ error: 'تعذر تحليل الصياغة حالياً.' });
    }
  });

  app.post('/api/tts/darija', defaultJson, async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as { text?: unknown; title?: unknown };
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      const title = typeof body.title === 'string' ? body.title.trim() : '';

      if (!text || text.length > 2500) {
        res.status(400).json({ error: 'النص المطلوب قراءته غير صالح أو طويل جداً.' });
        return;
      }

      const ai = getGeminiClient();
      const spokenScript = title ? `${title}. ${text}` : text;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: spokenScript,
                  speechMetadata: {
                    style:
                      'Warm, clear, calm Moroccan Arabic narrator speaking Moroccan Darija naturally at a steady pace',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        })
      );

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: 'لم يتم توليد الصوت حالياً. يرجى المحاولة مجدداً.' });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: 'audio/wav',
      });
    } catch (error) {
      console.error('TTS API Error:', error);
      const errMsg = error instanceof Error ? error.message : String(error ?? '');
      const isMissingKey = errMsg.includes('GEMINI_API_KEY');
      const isQuota = errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED');
      res.status(isQuota ? 429 : 500).json({
        error: isMissingKey
          ? 'خدمة توليد الصوت غير مضبوطة على الخادم حالياً.'
          : isQuota
          ? 'تم بلوغ الحد اليومي لخدمة القراءة الصوتية حالياً. يرجى المحاولة لاحقاً.'
          : 'تعذر توليد القراءة الصوتية حالياً. يرجى المحاولة مجدداً.',
      });
    }
  });

  app.post('/api/assistant', defaultJson, async (req: Request, res: Response) => {
    try {
      const body = req.body as AssistantRequestBody;
      const question = typeof body.question === 'string' ? body.question.trim() : '';

      if (!question || question.length > 1500) {
        res.status(400).json({ error: 'يرجى كتابة سؤال واضح لا يتجاوز 1500 حرف.' });
        return;
      }

      const rawArticles = Array.isArray(body.articles) ? body.articles : [];
      const groundedArticles = rawArticles.filter(isGroundedArticle).slice(0, 8);

      // Strict database-first guard: if zero relevant articles exist in DB, do not invent anything.
      if (groundedArticles.length === 0) {
        res.json({
          has_sufficient_info: false,
          simple_answer: INSUFFICIENT_INFO_AR,
          practical_steps: [],
          cited_article_ids: [],
        });
        return;
      }

      const allowedIds = new Set(groundedArticles.map((a) => a.id));
      const contextPayload = groundedArticles.map((a) => ({
        article_id: a.id,
        law_name: a.law_title_ar,
        article_number: a.article_number,
        title: a.title,
        original_text: a.original_text,
        simple_explanation: a.simple_explanation,
        darija_explanation: a.darija_explanation,
        official_reference: a.official_reference,
      }));

      const ai = getGeminiClient();

      const systemInstruction = `أنت "المساعد القانوني الذكي" في تطبيق «قانوني» المغربي.
مهمتك مساعدة المستخدم المغربي على فهم حقوقه وواجباته بلغة واضحة وبسيطة، مع الالتزام الصارم بالقواعد التالية:
1. أجب حصراً وفقط استناداً إلى النصوص القانونية المرفقة لك في السياق أدناه (retrieved_articles).
2. ممنوع منعاً باتاً اختراع أي مادة قانونية، أو رقم مادة، أو قانون غير موجود في السياق المرفق، أو إضافة معلومات من خارج النصوص المرسلة إليك.
3. إذا كانت النصوص المرفقة لا تكفي للإجابة بدقة عن سؤال المستخدم، اجعل has_sufficient_info = false، واجعل simple_answer يساوي حرفياً: "${INSUFFICIENT_INFO_AR}"، واجعل practical_steps = [] و cited_article_ids = [].
4. لا تقدم استشارة قانونية فردية ملزمة ولا تمثل المستخدم قانونياً؛ التزم بالتوعية القانونية العامة المستندة فقط إلى النصوص المرسلة.
5. إذا سأل المستخدم بالدارجة المغربية أو الفرنسية أو العربية الفصحى، افهم سؤاله جيداً، وأجب بالعربية الواضحة البسيطة (مع لمسة قريبة للفهم عند الحاجة) مع خطوات عملية واقعية مستخلصة من النصوص المرفقة فقط.
6. في حقل cited_article_ids، أدرج فقط معرفات article_id التي استندت إليها فعلياً من القائمة المرفقة.`;

      const prompt = `سؤال المستخدم:
${question}

النصوص القانونية المتوفرة من قاعدة البيانات (retrieved_articles):
${JSON.stringify(contextPayload, null, 2)}`;

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                has_sufficient_info: {
                  type: Type.BOOLEAN,
                  description:
                    'True only if the provided database articles directly answer the user question.',
                },
                simple_answer: {
                  type: Type.STRING,
                  description:
                    'Clear, simple Arabic explanation based strictly on the provided articles, or the exact insufficient info message.',
                },
                practical_steps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Practical action steps derived strictly from the provided legal texts (empty if insufficient info).',
                },
                cited_article_ids: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description:
                    'Exact article_id strings from the provided context that support the answer.',
                },
              },
              required: [
                'has_sufficient_info',
                'simple_answer',
                'practical_steps',
                'cited_article_ids',
              ],
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      let parsed: {
        has_sufficient_info?: boolean;
        simple_answer?: string;
        practical_steps?: string[];
        cited_article_ids?: string[];
      } = {};

      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {
          has_sufficient_info: false,
          simple_answer: INSUFFICIENT_INFO_AR,
          practical_steps: [],
          cited_article_ids: [],
        };
      }

      const verifiedIds = Array.isArray(parsed.cited_article_ids)
        ? parsed.cited_article_ids.filter((id): id is string => typeof id === 'string' && allowedIds.has(id))
        : [];

      const hasSufficient = Boolean(parsed.has_sufficient_info) && verifiedIds.length > 0;

      if (!hasSufficient) {
        res.json({
          has_sufficient_info: false,
          simple_answer: INSUFFICIENT_INFO_AR,
          practical_steps: [],
          cited_article_ids: [],
        });
        return;
      }

      const steps = Array.isArray(parsed.practical_steps)
        ? parsed.practical_steps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 6)
        : [];

      res.json({
        has_sufficient_info: true,
        simple_answer: typeof parsed.simple_answer === 'string' && parsed.simple_answer.trim()
          ? parsed.simple_answer.trim()
          : INSUFFICIENT_INFO_AR,
        practical_steps: steps,
        cited_article_ids: Array.from(new Set(verifiedIds)),
      });
    } catch (error) {
      console.error('Assistant API Error:', error);
      const errMsg = error instanceof Error ? error.message : String(error ?? '');
      const isMissingKey = errMsg.includes('GEMINI_API_KEY');
      const isQuota = errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED');
      const message = isMissingKey
        ? 'مفتاح الذكاء الاصطناعي غير مضبوط على الخادم.'
        : isQuota
        ? 'تم بلوغ الحد اليومي المؤقت لخدمة المساعد الذكي. يمكنك متابعة البحث في القوانين والجهات القضائية أو المحاولة لاحقاً.'
        : 'تعذر معالجة سؤالك حالياً. يرجى المحاولة بعد لحظات.';
      res.status(isQuota ? 429 : 500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('registerSW.js')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=86400');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not Found');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Qanouni server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
