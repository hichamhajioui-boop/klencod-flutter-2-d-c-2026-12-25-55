package ma.qanouni.app.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import ma.qanouni.app.BuildConfig
import ma.qanouni.app.model.Article
import ma.qanouni.app.model.AssistantStructuredResponse
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.util.concurrent.TimeUnit

@Serializable
private data class GroundedArticlePayload(
    val id: String,
    val article_number: String,
    val title: String,
    val original_text: String,
    val simple_explanation: String,
    val darija_explanation: String,
    val official_reference: String
)

@Serializable
private data class AssistantRequestPayload(
    val question: String,
    val articles: List<GroundedArticlePayload>
)

@Serializable
private data class NormalizeRequestPayload(
    val transcript: String
)

@Serializable
private data class NormalizeResponsePayload(
    val cleanedText: String = "",
    val searchQuery: String = "",
    val error: String? = null
)

@Serializable
data class VoiceTranscriptionResult(
    val transcript: String = "",
    val cleanedText: String = "",
    val searchQuery: String = "",
    val error: String? = null
)

@Serializable
private data class TtsRequestPayload(
    val text: String
)

@Serializable
private data class TtsResponsePayload(
    val audioBase64: String? = null,
    val mimeType: String? = null,
    val error: String? = null
)

class QanouniApiClient {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(40, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()

    private val baseUrl: String
        get() = BuildConfig.API_BASE_URL.trimEnd('/')

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    suspend fun askAssistant(
        question: String,
        articles: List<Article>
    ): Result<AssistantStructuredResponse> = withContext(Dispatchers.IO) {
        runCatching {
            val payload = AssistantRequestPayload(
                question = question,
                articles = articles.map {
                    GroundedArticlePayload(
                        id = it.id,
                        article_number = it.articleNumber,
                        title = it.title,
                        original_text = it.originalText,
                        simple_explanation = it.simpleExplanation,
                        darija_explanation = it.darijaExplanation,
                        official_reference = it.officialReference
                    )
                }
            )
            val request = Request.Builder()
                .url("$baseUrl/api/assistant")
                .post(json.encodeToString(payload).toRequestBody(jsonMediaType))
                .build()

            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                if (!response.isSuccessful) {
                    throw IllegalStateException("تعذر الاتصال بالمساعد القانوني (${response.code})")
                }
                json.decodeFromString<AssistantStructuredResponse>(body)
            }
        }
    }

    suspend fun transcribeVoice(
        audioFile: File,
        languageHint: String = "ar-MA"
    ): Result<VoiceTranscriptionResult> = withContext(Dispatchers.IO) {
        runCatching {
            val mediaType = "audio/mp4".toMediaType()
            val multipart = MultipartBody.Builder()
                .setType(MultipartBody.FORM)
                .addFormDataPart("audio", audioFile.name, audioFile.asRequestBody(mediaType))
                .addFormDataPart("languageHint", languageHint)
                .build()

            val request = Request.Builder()
                .url("$baseUrl/api/voice/transcribe")
                .post(multipart)
                .build()

            client.newCall(request).execute().use { response ->
                val body = response.body?.string().orEmpty()
                val parsed = runCatching {
                    json.decodeFromString<VoiceTranscriptionResult>(body)
                }.getOrNull()

                if (!response.isSuccessful) {
                    throw IllegalStateException(parsed?.error ?: "تعذر تفريغ التسجيل الصوتي")
                }
                parsed ?: throw IllegalStateException("رد غير صالح من خدمة الصوت")
            }
        }
    }

    suspend fun normalizeTranscript(transcript: String): Result<VoiceTranscriptionResult> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = NormalizeRequestPayload(transcript = transcript)
                val request = Request.Builder()
                    .url("$baseUrl/api/voice/normalize")
                    .post(json.encodeToString(payload).toRequestBody(jsonMediaType))
                    .build()

                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    val parsed = runCatching {
                        json.decodeFromString<NormalizeResponsePayload>(body)
                    }.getOrNull()

                    if (!response.isSuccessful) {
                        throw IllegalStateException(parsed?.error ?: "تعذر تحليل النص الصوتي")
                    }
                    VoiceTranscriptionResult(
                        transcript = transcript,
                        cleanedText = parsed?.cleanedText?.ifBlank { transcript } ?: transcript,
                        searchQuery = parsed?.searchQuery?.ifBlank { transcript } ?: transcript
                    )
                }
            }
        }

    suspend fun synthesizeDarijaSpeech(text: String): Result<Pair<String, String>> =
        withContext(Dispatchers.IO) {
            runCatching {
                val payload = TtsRequestPayload(text = text)
                val request = Request.Builder()
                    .url("$baseUrl/api/tts/darija")
                    .post(json.encodeToString(payload).toRequestBody(jsonMediaType))
                    .build()

                client.newCall(request).execute().use { response ->
                    val body = response.body?.string().orEmpty()
                    val parsed = runCatching {
                        json.decodeFromString<TtsResponsePayload>(body)
                    }.getOrNull()

                    if (!response.isSuccessful || parsed?.audioBase64.isNullOrBlank()) {
                        throw IllegalStateException(parsed?.error ?: "تعذر توليد الصوت بالدارجة")
                    }
                    parsed!!.audioBase64!! to (parsed.mimeType ?: "audio/wav")
                }
            }
        }
}
