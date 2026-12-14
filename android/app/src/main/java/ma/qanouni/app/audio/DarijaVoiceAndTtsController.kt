package ma.qanouni.app.audio

import android.content.Context
import android.content.Intent
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.util.Base64
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import ma.qanouni.app.data.QanouniApiClient
import java.io.File
import java.util.Locale

data class AudioUiState(
    val isPlayingTts: Boolean = false,
    val isLoadingTts: Boolean = false,
    val activeTtsArticleId: String? = null,
    val isRecording: Boolean = false,
    val recordingSeconds: Int = 0,
    val isTranscribing: Boolean = false,
    val voiceError: String? = null
)

class DarijaVoiceAndTtsController(
    private val context: Context,
    private val apiClient: QanouniApiClient,
    private val scope: CoroutineScope
) {
    private val _state = MutableStateFlow(AudioUiState())
    val state: StateFlow<AudioUiState> = _state.asStateFlow()

    private var mediaPlayer: MediaPlayer? = null
    private var mediaRecorder: MediaRecorder? = null
    private var recordedFile: File? = null
    private var timerJob: Job? = null

    private var androidTts: android.speech.tts.TextToSpeech? = null
    private var androidTtsReady: Boolean = false

    private var speechRecognizer: SpeechRecognizer? = null

    init {
        androidTts = android.speech.tts.TextToSpeech(context.applicationContext) { status ->
            if (status == android.speech.tts.TextToSpeech.SUCCESS) {
                val res = androidTts?.setLanguage(Locale("ar", "MA"))
                if (res == android.speech.tts.TextToSpeech.LANG_MISSING_DATA ||
                    res == android.speech.tts.TextToSpeech.LANG_NOT_SUPPORTED
                ) {
                    androidTts?.setLanguage(Locale("ar"))
                }
                androidTtsReady = true
            }
        }
    }

    fun playDarijaExplanation(articleId: String, text: String, onError: (String) -> Unit) {
        if (_state.value.isPlayingTts && _state.value.activeTtsArticleId == articleId) {
            stopTts()
            return
        }
        stopTts()

        _state.value = _state.value.copy(
            isLoadingTts = true,
            activeTtsArticleId = articleId
        )

        scope.launch {
            val remote = apiClient.synthesizeDarijaSpeech(text)
            remote.onSuccess { (audioBase64, _) ->
                playBase64Audio(articleId, audioBase64, fallbackText = text, onError = onError)
            }.onFailure {
                // Offline / fallback to native Android Arabic TTS
                speakWithAndroidTts(articleId, text, onError)
            }
        }
    }

    private fun playBase64Audio(
        articleId: String,
        audioBase64: String,
        fallbackText: String,
        onError: (String) -> Unit
    ) {
        scope.launch(Dispatchers.IO) {
            runCatching {
                val bytes = Base64.decode(audioBase64, Base64.DEFAULT)
                val tempAudio = File.createTempFile("qanouni_tts_", ".wav", context.cacheDir)
                tempAudio.writeBytes(bytes)
                tempAudio
            }.onSuccess { audioFile ->
                scope.launch(Dispatchers.Main) {
                    runCatching {
                        mediaPlayer?.release()
                        mediaPlayer = MediaPlayer().apply {
                            setDataSource(audioFile.absolutePath)
                            setOnCompletionListener {
                                audioFile.delete()
                                _state.value = _state.value.copy(
                                    isPlayingTts = false,
                                    isLoadingTts = false,
                                    activeTtsArticleId = null
                                )
                            }
                            setOnErrorListener { _, _, _ ->
                                audioFile.delete()
                                speakWithAndroidTts(articleId, fallbackText, onError)
                                true
                            }
                            prepare()
                            start()
                        }
                        _state.value = _state.value.copy(
                            isLoadingTts = false,
                            isPlayingTts = true,
                            activeTtsArticleId = articleId
                        )
                    }.onFailure {
                        audioFile.delete()
                        speakWithAndroidTts(articleId, fallbackText, onError)
                    }
                }
            }.onFailure {
                scope.launch(Dispatchers.Main) {
                    speakWithAndroidTts(articleId, fallbackText, onError)
                }
            }
        }
    }

    private fun speakWithAndroidTts(articleId: String, text: String, onError: (String) -> Unit) {
        val tts = androidTts
        if (tts != null && androidTtsReady) {
            tts.setOnUtteranceProgressListener(object : android.speech.tts.UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {
                    _state.value = _state.value.copy(
                        isLoadingTts = false,
                        isPlayingTts = true,
                        activeTtsArticleId = articleId
                    )
                }

                override fun onDone(utteranceId: String?) {
                    _state.value = _state.value.copy(
                        isLoadingTts = false,
                        isPlayingTts = false,
                        activeTtsArticleId = null
                    )
                }

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    _state.value = _state.value.copy(
                        isLoadingTts = false,
                        isPlayingTts = false,
                        activeTtsArticleId = null
                    )
                }
            })
            val result = tts.speak(
                text,
                android.speech.tts.TextToSpeech.QUEUE_FLUSH,
                null,
                "qanouni_$articleId"
            )
            if (result == android.speech.tts.TextToSpeech.SUCCESS) {
                _state.value = _state.value.copy(
                    isLoadingTts = false,
                    isPlayingTts = true,
                    activeTtsArticleId = articleId
                )
                return
            }
        }
        _state.value = _state.value.copy(
            isLoadingTts = false,
            isPlayingTts = false,
            activeTtsArticleId = null
        )
        onError("تعذر تشغيل القراءة الصوتية على هذا الجهاز حالياً.")
    }

    fun stopTts() {
        runCatching {
            mediaPlayer?.stop()
            mediaPlayer?.release()
        }
        mediaPlayer = null
        runCatching {
            androidTts?.stop()
        }
        _state.value = _state.value.copy(
            isLoadingTts = false,
            isPlayingTts = false,
            activeTtsArticleId = null
        )
    }

    fun startVoiceRecording(
        languageHint: String,
        onTranscriptReady: (transcript: String, normalizedQuery: String) -> Unit
    ) {
        stopVoiceRecordingInternal(cancel = true)

        val outputFile = File(context.cacheDir, "qanouni_voice_query.m4a")
        recordedFile = outputFile

        val startedRecorder = runCatching {
            val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                MediaRecorder(context)
            } else {
                @Suppress("DEPRECATION")
                MediaRecorder()
            }
            recorder.apply {
                setAudioSource(MediaRecorder.AudioSource.MIC)
                setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                setAudioEncodingBitRate(96000)
                setAudioSamplingRate(16000)
                setOutputFile(outputFile.absolutePath)
                prepare()
                start()
            }
            mediaRecorder = recorder
        }

        if (startedRecorder.isFailure) {
            // Fallback directly to Android SpeechRecognizer if MediaRecorder unavailable
            startNativeSpeechRecognizer(languageHint, onTranscriptReady)
            return
        }

        _state.value = _state.value.copy(
            isRecording = true,
            recordingSeconds = 0,
            isTranscribing = false,
            voiceError = null
        )

        timerJob?.cancel()
        timerJob = scope.launch {
            for (sec in 1..30) {
                delay(1000)
                if (!_state.value.isRecording) break
                _state.value = _state.value.copy(recordingSeconds = sec)
                if (sec == 30) {
                    finishRecordingAndTranscribe(languageHint, onTranscriptReady)
                }
            }
        }
    }

    fun finishRecordingAndTranscribe(
        languageHint: String,
        onTranscriptReady: (transcript: String, normalizedQuery: String) -> Unit
    ) {
        timerJob?.cancel()
        val file = recordedFile
        stopVoiceRecordingInternal(cancel = false)

        if (file == null || !file.exists() || file.length() < 512L) {
            _state.value = _state.value.copy(
                isRecording = false,
                isTranscribing = false,
                voiceError = "لم نلتقط صوتاً واضحاً. جرّب التحدث قرب الميكروفون."
            )
            return
        }

        _state.value = _state.value.copy(
            isRecording = false,
            isTranscribing = true,
            voiceError = null
        )

        scope.launch {
            val result = apiClient.transcribeVoice(file, languageHint)
            file.delete()
            result.onSuccess { res ->
                val text = res.cleanedText.ifBlank { res.transcript }
                val query = res.searchQuery.ifBlank { text }
                _state.value = _state.value.copy(
                    isTranscribing = false,
                    voiceError = if (text.isBlank()) "لم يُسمع كلام واضح، يمكنك الكتابة يدوياً." else null
                )
                if (text.isNotBlank()) {
                    onTranscriptReady(text, query)
                }
            }.onFailure { err ->
                _state.value = _state.value.copy(
                    isTranscribing = false,
                    voiceError = err.message ?: "تعذر تفريغ الصوت. تأكد من الاتصال بالإنترنت أو اكتب سؤالك."
                )
            }
        }
    }

    fun startNativeSpeechRecognizer(
        languageHint: String,
        onTranscriptReady: (transcript: String, normalizedQuery: String) -> Unit
    ) {
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            _state.value = _state.value.copy(
                voiceError = "التعرف الصوتي غير متوفر على هذا الجهاز. يمكنك كتابة سؤالك."
            )
            return
        }
        runCatching { speechRecognizer?.destroy() }
        val recognizer = SpeechRecognizer.createSpeechRecognizer(context)
        speechRecognizer = recognizer

        recognizer.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                _state.value = _state.value.copy(isRecording = true, voiceError = null)
            }

            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {
                _state.value = _state.value.copy(isRecording = false, isTranscribing = true)
            }

            override fun onError(error: Int) {
                _state.value = _state.value.copy(
                    isRecording = false,
                    isTranscribing = false,
                    voiceError = "تعذر التعرف على الصوت. حاول مجدداً أو اكتب السؤال."
                )
            }

            override fun onResults(results: Bundle?) {
                val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val transcript = matches?.firstOrNull().orEmpty()
                if (transcript.isBlank()) {
                    _state.value = _state.value.copy(
                        isRecording = false,
                        isTranscribing = false,
                        voiceError = "لم نلتقط كلاماً واضحاً."
                    )
                    return
                }
                scope.launch {
                    val normalized = apiClient.normalizeTranscript(transcript).getOrNull()
                    _state.value = _state.value.copy(isRecording = false, isTranscribing = false)
                    onTranscriptReady(
                        normalized?.cleanedText?.ifBlank { transcript } ?: transcript,
                        normalized?.searchQuery?.ifBlank { transcript } ?: transcript
                    )
                }
            }

            override fun onPartialResults(partialResults: Bundle?) {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })

        val lang = when (languageHint) {
            "fr" -> "fr-FR"
            "ar" -> "ar-SA"
            else -> "ar-MA"
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
        }
        recognizer.startListening(intent)
    }

    fun cancelVoiceRecording() {
        timerJob?.cancel()
        stopVoiceRecordingInternal(cancel = true)
        runCatching { speechRecognizer?.cancel() }
        _state.value = _state.value.copy(
            isRecording = false,
            recordingSeconds = 0,
            isTranscribing = false,
            voiceError = null
        )
    }

    private fun stopVoiceRecordingInternal(cancel: Boolean) {
        runCatching {
            mediaRecorder?.stop()
        }
        runCatching {
            mediaRecorder?.release()
        }
        mediaRecorder = null
        if (cancel) {
            recordedFile?.delete()
            recordedFile = null
        }
    }

    fun release() {
        stopTts()
        cancelVoiceRecording()
        runCatching { androidTts?.shutdown() }
        runCatching { speechRecognizer?.destroy() }
    }
}
