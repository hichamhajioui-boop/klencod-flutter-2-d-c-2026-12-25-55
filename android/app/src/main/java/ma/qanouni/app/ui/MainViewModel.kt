package ma.qanouni.app.ui

import android.app.Application
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.auth.FirebaseAuthRecentLoginRequiredException
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.UserProfileChangeRequest
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import ma.qanouni.app.QanouniApp
import ma.qanouni.app.audio.AudioUiState
import ma.qanouni.app.audio.DarijaVoiceAndTtsController
import ma.qanouni.app.data.FirebaseClient
import ma.qanouni.app.model.AppTab
import ma.qanouni.app.model.Article
import ma.qanouni.app.model.AssistantChatMessage
import ma.qanouni.app.model.CachedLawPack
import ma.qanouni.app.model.Category
import ma.qanouni.app.model.FollowedLaw
import ma.qanouni.app.model.FontScale
import ma.qanouni.app.model.GlossaryCategory
import ma.qanouni.app.model.Law
import ma.qanouni.app.model.LawArchiveVersion
import ma.qanouni.app.model.LegalGlossaryTerm
import ma.qanouni.app.model.LegalUpdate
import ma.qanouni.app.model.NotificationPreferenceMode
import ma.qanouni.app.model.QuickSituationGuide
import ma.qanouni.app.model.ReadingPosition
import ma.qanouni.app.model.RightInMinuteItem
import ma.qanouni.app.model.SavedArticle
import ma.qanouni.app.model.ThemeMode
import ma.qanouni.app.model.UpdateImportance
import ma.qanouni.app.model.UserProfile
import ma.qanouni.app.notifications.FcmTopicManager
import ma.qanouni.app.util.SearchUtils
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

sealed interface NavScreen {
    data object Home : NavScreen
    data object Library : NavScreen
    data object Search : NavScreen
    data object Saved : NavScreen
    data object Account : NavScreen
    data object Assistant : NavScreen
    data class LawDetail(val lawId: String, val targetArticleId: String? = null) : NavScreen
    data class ArticleDetail(val articleId: String) : NavScreen
    data class WhatChanged(val lawId: String? = null) : NavScreen
    data class Glossary(val initialCategoryId: String? = null, val initialSearch: String = "") : NavScreen
    data object Sources : NavScreen
    data object PrivacyPolicy : NavScreen
    data object About : NavScreen
}

enum class VoiceTarget {
    SEARCH,
    LIBRARY,
    ASSISTANT
}

data class MainUiState(
    val isLoadingCorpus: Boolean = true,
    val isOnline: Boolean = true,
    val categories: List<Category> = emptyList(),
    val laws: List<Law> = emptyList(),
    val articles: List<Article> = emptyList(),
    val lawVersions: List<LawArchiveVersion> = emptyList(),
    val legalUpdates: List<LegalUpdate> = emptyList(),
    val glossaryCategories: List<GlossaryCategory> = emptyList(),
    val glossaryTerms: List<LegalGlossaryTerm> = emptyList(),
    val quickSituations: List<QuickSituationGuide> = emptyList(),
    val rightsInMinute: List<RightInMinuteItem> = emptyList(),
    val savedFolders: List<String> = listOf("عام"),
    val popularSuggestions: List<String> = emptyList(),
    val disclaimerAr: String = "هذه معلومات قانونية عامة وليست استشارة قانونية فردية",
    val insufficientInfoAr: String = "لم أجد نصًا رسميًا كافيًا للإجابة بدقة. يرجى استشارة محامٍ أو جهة مختصة.",
    val lastCorpusReviewDate: String = "",
    val backStack: List<NavScreen> = listOf(NavScreen.Home),
    val searchQuery: String = "",
    val libraryCategoryFilter: String? = null,
    val libraryQuery: String = "",
    val offlinePacks: Map<String, CachedLawPack> = emptyMap(),
    val visitedLawIds: List<String> = emptyList(),
    val readingPositions: Map<String, ReadingPosition> = emptyMap(),
    val offlineStorageBytes: Long = 0L,
    val savedArticles: List<SavedArticle> = emptyList(),
    val followedLaws: List<FollowedLaw> = emptyList(),
    val seenUpdateIds: Set<String> = emptySet(),
    val themeMode: ThemeMode = ThemeMode.SYSTEM,
    val fontScale: FontScale = FontScale.NORMAL,
    val notificationMode: NotificationPreferenceMode = NotificationPreferenceMode.MAJOR_ONLY,
    val user: UserProfile? = null,
    val isFirebaseConfigured: Boolean = false,
    val authLoading: Boolean = false,
    val authError: String? = null,
    val assistantMessages: List<AssistantChatMessage> = emptyList(),
    val assistantLoading: Boolean = false,
    val selectedGlossaryTerm: LegalGlossaryTerm? = null,
    val activeVoiceTarget: VoiceTarget? = null,
    val voiceTranscriptText: String? = null,
    val snackbarMessage: String? = null
) {
    val currentScreen: NavScreen get() = backStack.lastOrNull() ?: NavScreen.Home

    val activeTab: AppTab?
        get() = when (currentScreen) {
            NavScreen.Home -> AppTab.HOME
            NavScreen.Library -> AppTab.LIBRARY
            NavScreen.Search -> AppTab.SEARCH
            NavScreen.Saved -> AppTab.SAVED
            NavScreen.Account -> AppTab.ACCOUNT
            else -> null
        }

    val followedLawIds: Set<String> get() = followedLaws.map { it.lawId }.toSet()
    val savedArticleIds: Set<String> get() = savedArticles.map { it.articleId }.toSet()

    val unreadFollowedUpdatesCount: Int
        get() = legalUpdates.count { update ->
            followedLawIds.contains(update.lawId) &&
                !seenUpdateIds.contains(update.id) &&
                (notificationMode != NotificationPreferenceMode.MAJOR_ONLY ||
                    update.importanceEnum == UpdateImportance.MAJOR)
        }
}

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val app = application as QanouniApp
    private val repository = app.repository
    private val storage = app.storageManager

    val audioController = DarijaVoiceAndTtsController(
        context = application.applicationContext,
        apiClient = repository.apiClient,
        scope = viewModelScope
    )
    val audioState: StateFlow<AudioUiState> = audioController.state

    private val _uiState = MutableStateFlow(
        MainUiState(isFirebaseConfigured = FirebaseClient.isConfigured(application))
    )
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    private var savedObserverJob: Job? = null
    private var followedObserverJob: Job? = null
    private var connectivityCallback: ConnectivityManager.NetworkCallback? = null

    init {
        observeConnectivity()
        observePreferences()
        loadInitialData()
        setupAuthListener()
    }

    private fun observeConnectivity() {
        val cm = app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
        val activeNetwork = cm.activeNetwork
        val caps = cm.getNetworkCapabilities(activeNetwork)
        val onlineNow = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
        _uiState.update { it.copy(isOnline = onlineNow) }

        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                _uiState.update { it.copy(isOnline = true) }
            }

            override fun onLost(network: Network) {
                _uiState.update { it.copy(isOnline = false) }
            }
        }
        connectivityCallback = callback
        runCatching { cm.registerDefaultNetworkCallback(callback) }
    }

    private fun observePreferences() {
        viewModelScope.launch {
            storage.themeModeFlow.collect { mode ->
                _uiState.update { it.copy(themeMode = mode) }
            }
        }
        viewModelScope.launch {
            storage.fontScaleFlow.collect { scale ->
                _uiState.update { it.copy(fontScale = scale) }
            }
        }
        viewModelScope.launch {
            storage.notificationModeFlow.collect { mode ->
                _uiState.update { it.copy(notificationMode = mode) }
                syncFcmTopics()
            }
        }
    }

    private fun loadInitialData() {
        viewModelScope.launch {
            val bundle = repository.loadBundledCorpus()
            val offlinePacks = storage.loadOfflinePacks()
            val visited = storage.loadVisitedLawIds()
            val positions = storage.loadReadingPositions()
            val seenIds = storage.loadSeenUpdateIds()
            val guestSaved = storage.loadGuestSavedArticles()
            val guestFollowed = storage.loadGuestFollowedLaws()
            val bytes = storage.computeOfflineStorageBytes()

            _uiState.update {
                it.copy(
                    isLoadingCorpus = false,
                    categories = bundle.categories,
                    laws = bundle.laws,
                    articles = bundle.articles,
                    lawVersions = bundle.lawVersions,
                    legalUpdates = bundle.legalUpdates,
                    glossaryCategories = bundle.glossaryCategories,
                    glossaryTerms = bundle.glossaryTerms,
                    quickSituations = bundle.quickSituations,
                    rightsInMinute = bundle.rightsInMinute,
                    savedFolders = bundle.savedFolders.ifEmpty { listOf("عام") },
                    popularSuggestions = bundle.popularSuggestions,
                    disclaimerAr = bundle.disclaimerAr,
                    insufficientInfoAr = bundle.insufficientInfoAr,
                    lastCorpusReviewDate = bundle.lastCorpusReviewDate,
                    offlinePacks = offlinePacks,
                    visitedLawIds = visited,
                    readingPositions = positions,
                    seenUpdateIds = seenIds,
                    savedArticles = if (it.user == null) guestSaved else it.savedArticles,
                    followedLaws = if (it.user == null) guestFollowed else it.followedLaws,
                    offlineStorageBytes = bytes
                )
            }

            // Refresh updates/archive versions from Firestore if online & configured
            val remoteUpdates = repository.fetchRemoteLegalUpdates()
            val remoteVersions = repository.fetchRemoteLawVersions()
            _uiState.update { state ->
                val mergedUpdates = if (remoteUpdates.isNotEmpty()) {
                    (remoteUpdates + state.legalUpdates).distinctBy { it.id }
                } else {
                    state.legalUpdates
                }
                val mergedVersions = if (remoteVersions.isNotEmpty()) {
                    (remoteVersions + state.lawVersions).distinctBy { it.id }
                } else {
                    state.lawVersions
                }
                state.copy(
                    legalUpdates = mergedUpdates,
                    lawVersions = mergedVersions
                )
            }
            syncFcmTopics()
        }
    }

    private fun setupAuthListener() {
        val auth = FirebaseClient.auth(app) ?: return
        updateFirebaseUser(auth.currentUser)
        auth.addAuthStateListener { firebaseAuth ->
            updateFirebaseUser(firebaseAuth.currentUser)
        }
    }

    private fun updateFirebaseUser(firebaseUser: FirebaseUser?) {
        savedObserverJob?.cancel()
        followedObserverJob?.cancel()

        if (firebaseUser == null) {
            viewModelScope.launch {
                val guestSaved = storage.loadGuestSavedArticles()
                val guestFollowed = storage.loadGuestFollowedLaws()
                _uiState.update {
                    it.copy(
                        user = null,
                        savedArticles = guestSaved,
                        followedLaws = guestFollowed
                    )
                }
                syncFcmTopics()
            }
            return
        }

        val profile = UserProfile(
            uid = firebaseUser.uid,
            email = firebaseUser.email.orEmpty(),
            displayName = firebaseUser.displayName?.ifBlank { null }
                ?: firebaseUser.email?.substringBefore("@")
                ?: "مستخدم قانوني",
            emailVerified = firebaseUser.isEmailVerified
        )
        _uiState.update { it.copy(user = profile, authError = null) }

        viewModelScope.launch {
            repository.syncGuestDataToFirestore(firebaseUser.uid)
        }

        savedObserverJob = viewModelScope.launch {
            repository.observeSavedArticles(firebaseUser.uid).collect { items ->
                _uiState.update { it.copy(savedArticles = items) }
            }
        }
        followedObserverJob = viewModelScope.launch {
            repository.observeFollowedLaws(firebaseUser.uid).collect { items ->
                _uiState.update { it.copy(followedLaws = items) }
                syncFcmTopics()
            }
        }
    }

    private fun syncFcmTopics() {
        val state = _uiState.value
        FcmTopicManager.syncTopics(
            context = app,
            followedLawIds = state.followedLawIds,
            allLawIds = state.laws.map { it.id }.toSet(),
            mode = state.notificationMode
        )
    }

    // Navigation helpers
    fun selectTab(tab: AppTab) {
        val target = when (tab) {
            AppTab.HOME -> NavScreen.Home
            AppTab.LIBRARY -> NavScreen.Library
            AppTab.SEARCH -> NavScreen.Search
            AppTab.SAVED -> NavScreen.Saved
            AppTab.ACCOUNT -> NavScreen.Account
        }
        _uiState.update { it.copy(backStack = listOf(target)) }
    }

    fun navigateTo(screen: NavScreen) {
        _uiState.update { state ->
            if (state.currentScreen == screen) state
            else state.copy(backStack = state.backStack + screen)
        }
        if (screen is NavScreen.LawDetail) {
            viewModelScope.launch {
                val visited = storage.recordVisitedLaw(screen.lawId)
                _uiState.update { it.copy(visitedLawIds = visited) }
            }
        }
    }

    fun navigateBack(): Boolean {
        val stack = _uiState.value.backStack
        if (stack.size <= 1) return false
        _uiState.update { it.copy(backStack = stack.dropLast(1)) }
        return true
    }

    fun openCategoryInLibrary(categoryId: String?) {
        _uiState.update {
            it.copy(
                libraryCategoryFilter = categoryId,
                backStack = listOf(NavScreen.Library)
            )
        }
    }

    fun setLibraryCategoryFilter(categoryId: String?) {
        _uiState.update { it.copy(libraryCategoryFilter = categoryId) }
    }

    fun setLibraryQuery(query: String) {
        _uiState.update { it.copy(libraryQuery = query) }
    }

    fun openSearchWithQuery(query: String) {
        _uiState.update {
            it.copy(
                searchQuery = query,
                backStack = listOf(NavScreen.Search)
            )
        }
    }

    fun setSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun handleDeepLink(destination: String?, lawId: String?) {
        if (destination == FcmTopicManager.DEST_WHAT_CHANGED) {
            navigateTo(NavScreen.WhatChanged(lawId))
        }
    }

    // Theme & Accessibility
    fun setThemeMode(mode: ThemeMode) {
        viewModelScope.launch { storage.setThemeMode(mode) }
    }

    fun toggleDarkModeQuick() {
        val next = if (_uiState.value.themeMode == ThemeMode.DARK) ThemeMode.LIGHT else ThemeMode.DARK
        setThemeMode(next)
    }

    fun setFontScale(scale: FontScale) {
        viewModelScope.launch { storage.setFontScale(scale) }
    }

    fun stepFontScale(increase: Boolean) {
        val order = listOf(FontScale.NORMAL, FontScale.LARGE, FontScale.XLARGE)
        val idx = order.indexOf(_uiState.value.fontScale).coerceAtLeast(0)
        val nextIdx = if (increase) (idx + 1).coerceAtMost(order.lastIndex) else (idx - 1).coerceAtLeast(0)
        setFontScale(order[nextIdx])
    }

    fun setNotificationMode(mode: NotificationPreferenceMode) {
        viewModelScope.launch {
            storage.setNotificationMode(mode)
            syncFcmTopics()
        }
    }

    fun markAllUpdatesSeen() {
        val ids = _uiState.value.legalUpdates.map { it.id }
        viewModelScope.launch {
            val updated = storage.markUpdatesSeen(ids)
            _uiState.update { it.copy(seenUpdateIds = updated) }
        }
    }

    // Glossary sheet
    fun openGlossaryTerm(term: LegalGlossaryTerm) {
        _uiState.update { it.copy(selectedGlossaryTerm = term) }
    }

    fun dismissGlossaryTerm() {
        _uiState.update { it.copy(selectedGlossaryTerm = null) }
    }

    // Offline Law Packs & Reading Position
    fun downloadLawOffline(lawId: String) {
        val state = _uiState.value
        val law = state.laws.firstOrNull { it.id == lawId } ?: return
        val lawArticles = state.articles.filter { it.lawId == lawId }
        viewModelScope.launch {
            val updatedPacks = repository.downloadLawOffline(law, lawArticles)
            val bytes = storage.computeOfflineStorageBytes()
            _uiState.update {
                it.copy(
                    offlinePacks = updatedPacks,
                    offlineStorageBytes = bytes,
                    snackbarMessage = "تم حفظ «${law.titleAr}» للقراءة والبحث دون إنترنت"
                )
            }
        }
    }

    fun removeOfflineLaw(lawId: String) {
        viewModelScope.launch {
            val updatedPacks = storage.removeOfflinePack(lawId)
            val bytes = storage.computeOfflineStorageBytes()
            _uiState.update {
                it.copy(
                    offlinePacks = updatedPacks,
                    offlineStorageBytes = bytes,
                    snackbarMessage = "تم حذف النسخة المحملة من الجهاز"
                )
            }
        }
    }

    fun clearAllOfflineCache() {
        viewModelScope.launch {
            storage.clearAllOfflinePacks()
            val bytes = storage.computeOfflineStorageBytes()
            _uiState.update {
                it.copy(
                    offlinePacks = emptyMap(),
                    offlineStorageBytes = bytes,
                    snackbarMessage = "تم تفريغ ذاكرة القوانين المحملة بنجاح"
                )
            }
        }
    }

    fun saveReadingPosition(lawId: String, articleId: String?, articleNumber: String?, progressPct: Float) {
        val now = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.US).format(Date())
        val pos = ReadingPosition(
            lawId = lawId,
            articleId = articleId,
            articleNumber = articleNumber,
            progressPct = progressPct.coerceIn(0f, 100f),
            updatedAt = now
        )
        viewModelScope.launch {
            val updated = storage.saveReadingPosition(pos)
            _uiState.update { it.copy(readingPositions = updated) }
        }
    }

    // Bookmarks & Follow
    fun toggleSaveArticle(articleId: String, folder: String = "عام", note: String? = null) {
        val state = _uiState.value
        val isSaved = state.savedArticleIds.contains(articleId)
        val user = state.user

        viewModelScope.launch {
            if (user != null) {
                runCatching {
                    if (isSaved) {
                        repository.removeSavedArticleFirestore(user.uid, articleId)
                    } else {
                        repository.upsertSavedArticleFirestore(user.uid, articleId, folder, note)
                    }
                }.onFailure {
                    showSnackbar("تعذر مزامنة الحفظ حالياً")
                }
            } else {
                val current = storage.loadGuestSavedArticles().toMutableList()
                if (isSaved) {
                    current.removeAll { it.articleId == articleId }
                } else {
                    current.add(
                        0,
                        SavedArticle(
                            id = "guest_$articleId",
                            userId = "guest",
                            articleId = articleId,
                            folder = folder,
                            note = note,
                            createdAt = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
                        )
                    )
                }
                storage.saveGuestSavedArticles(current)
                _uiState.update { it.copy(savedArticles = current) }
            }
            showSnackbar(if (isSaved) "تمت إزالة المادة من المحفوظات" else "تم حفظ المادة بنجاح")
        }
    }

    fun updateSavedArticleMeta(articleId: String, folder: String, note: String) {
        val user = _uiState.value.user
        viewModelScope.launch {
            if (user != null) {
                runCatching {
                    repository.upsertSavedArticleFirestore(user.uid, articleId, folder, note)
                    showSnackbar("تم تحديث المجلد والملاحظة")
                }
            } else {
                val updated = storage.loadGuestSavedArticles().map { item ->
                    if (item.articleId == articleId) item.copy(folder = folder, note = note.ifBlank { null })
                    else item
                }
                storage.saveGuestSavedArticles(updated)
                _uiState.update { it.copy(savedArticles = updated) }
                showSnackbar("تم تحديث المجلد والملاحظة")
            }
        }
    }

    fun toggleFollowLaw(lawId: String) {
        val state = _uiState.value
        val isFollowing = state.followedLawIds.contains(lawId)
        val user = state.user

        viewModelScope.launch {
            if (user != null) {
                runCatching {
                    if (isFollowing) {
                        repository.unfollowLawFirestore(user.uid, lawId)
                    } else {
                        repository.followLawFirestore(user.uid, lawId)
                    }
                }.onFailure {
                    showSnackbar("تعذر تحديث حالة المتابعة")
                }
            } else {
                val current = storage.loadGuestFollowedLaws().toMutableList()
                if (isFollowing) {
                    current.removeAll { it.lawId == lawId }
                } else {
                    current.add(
                        0,
                        FollowedLaw(
                            id = "guest_$lawId",
                            userId = "guest",
                            lawId = lawId,
                            createdAt = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
                        )
                    )
                }
                storage.saveGuestFollowedLaws(current)
                _uiState.update { it.copy(followedLaws = current) }
                syncFcmTopics()
            }
            showSnackbar(
                if (isFollowing) "تم إلغاء متابعة هذا القانون"
                else "تمت متابعة القانون وستصلك تنبيهات التعديلات المهمة"
            )
        }
    }

    // Audio / Voice
    fun playDarijaAudio(article: Article) {
        val spoken = article.darijaExplanation.ifBlank { article.simpleExplanation }
        audioController.playDarijaExplanation(article.id, spoken) { msg ->
            showSnackbar(msg)
        }
    }

    fun stopDarijaAudio() {
        audioController.stopTts()
    }

    fun openVoiceDialog(target: VoiceTarget) {
        _uiState.update { it.copy(activeVoiceTarget = target, voiceTranscriptText = null) }
    }

    fun startVoiceCapture(languageHint: String) {
        _uiState.update { it.copy(voiceTranscriptText = null) }
        audioController.startVoiceRecording(languageHint) { cleaned, query ->
            _uiState.update { it.copy(voiceTranscriptText = cleaned.ifBlank { query }) }
        }
    }

    fun stopVoiceCapture(languageHint: String) {
        audioController.finishRecordingAndTranscribe(languageHint) { cleaned, query ->
            _uiState.update { it.copy(voiceTranscriptText = cleaned.ifBlank { query }) }
        }
    }

    fun closeVoiceDialog() {
        audioController.cancelVoiceRecording()
        _uiState.update { it.copy(activeVoiceTarget = null, voiceTranscriptText = null) }
    }

    fun applyVoiceQuery(query: String) {
        val target = _uiState.value.activeVoiceTarget
        _uiState.update { it.copy(activeVoiceTarget = null, voiceTranscriptText = null) }
        when (target) {
            VoiceTarget.LIBRARY -> {
                _uiState.update { it.copy(libraryQuery = query) }
            }
            VoiceTarget.ASSISTANT -> {
                navigateTo(NavScreen.Assistant)
                sendAssistantQuestion(query)
            }
            VoiceTarget.SEARCH, null -> {
                openSearchWithQuery(query)
            }
        }
    }

    // Smart Grounded Assistant
    fun sendAssistantQuestion(question: String) {
        val trimmed = question.trim()
        if (trimmed.isBlank()) return

        val userMsg = AssistantChatMessage(
            id = UUID.randomUUID().toString(),
            role = "user",
            content = trimmed
        )

        _uiState.update {
            it.copy(
                assistantMessages = it.assistantMessages + userMsg,
                assistantLoading = true
            )
        }

        viewModelScope.launch {
            val state = _uiState.value
            val grounded = SearchUtils.selectGroundedArticles(
                query = trimmed,
                articles = state.articles,
                laws = state.laws,
                categories = state.categories,
                limit = 8
            )

            if (grounded.isEmpty()) {
                val fallbackMsg = AssistantChatMessage(
                    id = UUID.randomUUID().toString(),
                    role = "assistant",
                    content = state.insufficientInfoAr
                )
                _uiState.update {
                    it.copy(
                        assistantMessages = it.assistantMessages + fallbackMsg,
                        assistantLoading = false
                    )
                }
                return@launch
            }

            if (!state.isOnline) {
                val top = grounded.first()
                val offlineMsg = AssistantChatMessage(
                    id = UUID.randomUUID().toString(),
                    role = "assistant",
                    content = "أنت تتصفح الآن بدون إنترنت. بناءً على النصوص المحملة في التطبيق:\n\n${top.simpleExplanation}",
                    citedArticleIds = grounded.take(3).map { it.id }
                )
                _uiState.update {
                    it.copy(
                        assistantMessages = it.assistantMessages + offlineMsg,
                        assistantLoading = false
                    )
                }
                return@launch
            }

            val result = repository.apiClient.askAssistant(trimmed, grounded)
            result.onSuccess { structured ->
                val verifiedCitedIds = structured.citedArticleIds.filter { id ->
                    grounded.any { it.id == id }
                }
                val hasGroundedReply = structured.hasSufficientInfo && verifiedCitedIds.isNotEmpty()
                val text = if (hasGroundedReply) {
                    structured.simpleAnswer.ifBlank { state.insufficientInfoAr }
                } else {
                    state.insufficientInfoAr
                }
                val finalCited = if (hasGroundedReply) verifiedCitedIds else emptyList()
                val finalStructured = if (hasGroundedReply) {
                    structured.copy(citedArticleIds = verifiedCitedIds)
                } else {
                    structured.copy(
                        hasSufficientInfo = false,
                        simpleAnswer = state.insufficientInfoAr,
                        practicalSteps = emptyList(),
                        citedArticleIds = emptyList()
                    )
                }
                val replyMsg = AssistantChatMessage(
                    id = UUID.randomUUID().toString(),
                    role = "assistant",
                    content = text,
                    citedArticleIds = finalCited,
                    structured = finalStructured
                )
                _uiState.update {
                    it.copy(
                        assistantMessages = it.assistantMessages + replyMsg,
                        assistantLoading = false
                    )
                }
            }.onFailure {
                val top = grounded.first()
                val fallbackReply = AssistantChatMessage(
                    id = UUID.randomUUID().toString(),
                    role = "assistant",
                    content = "تعذر الاتصال بالمساعد حالياً، لكن هذه المواد الرسمية تطابق سؤالك:\n\n${top.simpleExplanation}",
                    citedArticleIds = grounded.take(3).map { it.id }
                )
                _uiState.update {
                    it.copy(
                        assistantMessages = it.assistantMessages + fallbackReply,
                        assistantLoading = false
                    )
                }
            }
        }
    }

    // Firebase Authentication
    fun signInWithEmail(email: String, password: String) {
        val auth = FirebaseClient.auth(app)
        if (auth == null) {
            _uiState.update { it.copy(authError = "إعداد Firebase غير مكتمل في هذا البناء (أضف google-services.json).") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(authLoading = true, authError = null) }
            runCatching {
                auth.signInWithEmailAndPassword(email.trim(), password).await()
            }.onSuccess {
                _uiState.update { it.copy(authLoading = false) }
                showSnackbar("مرحباً بك في حسابك على قانوني")
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        authLoading = false,
                        authError = mapAuthError(err.message)
                    )
                }
            }
        }
    }

    fun registerWithEmail(name: String, email: String, password: String) {
        val auth = FirebaseClient.auth(app)
        if (auth == null) {
            _uiState.update { it.copy(authError = "إعداد Firebase غير مكتمل في هذا البناء.") }
            return
        }
        if (password.length < 6) {
            _uiState.update { it.copy(authError = "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(authLoading = true, authError = null) }
            runCatching {
                val res = auth.createUserWithEmailAndPassword(email.trim(), password).await()
                val fbUser = res.user
                if (fbUser != null && name.isNotBlank()) {
                    val req = UserProfileChangeRequest.Builder().setDisplayName(name.trim()).build()
                    fbUser.updateProfile(req).await()
                }
                fbUser?.sendEmailVerification()?.await()
            }.onSuccess {
                _uiState.update { it.copy(authLoading = false) }
                showSnackbar("تم إنشاء الحساب وإرسال رابط تأكيد البريد الإلكتروني")
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        authLoading = false,
                        authError = mapAuthError(err.message)
                    )
                }
            }
        }
    }

    fun signInWithGoogleIdToken(idToken: String) {
        val auth = FirebaseClient.auth(app) ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(authLoading = true, authError = null) }
            runCatching {
                val credential = GoogleAuthProvider.getCredential(idToken, null)
                auth.signInWithCredential(credential).await()
            }.onSuccess {
                _uiState.update { it.copy(authLoading = false) }
                showSnackbar("تم تسجيل الدخول بحساب Google بنجاح")
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        authLoading = false,
                        authError = mapAuthError(err.message)
                    )
                }
            }
        }
    }

    fun sendPasswordReset(email: String) {
        val auth = FirebaseClient.auth(app) ?: return
        if (email.isBlank()) {
            _uiState.update { it.copy(authError = "أدخل بريدك الإلكتروني أولاً لاستعادة كلمة المرور.") }
            return
        }
        viewModelScope.launch {
            runCatching {
                auth.sendPasswordResetEmail(email.trim()).await()
            }.onSuccess {
                showSnackbar("تم إرسال رابط استعادة كلمة المرور إلى بريدك")
            }.onFailure { err ->
                _uiState.update { it.copy(authError = mapAuthError(err.message)) }
            }
        }
    }

    fun sendVerificationEmail() {
        val user = FirebaseClient.auth(app)?.currentUser ?: return
        viewModelScope.launch {
            runCatching { user.sendEmailVerification().await() }
                .onSuccess { showSnackbar("تم إرسال رابط التحقق إلى بريدك الإلكتروني") }
                .onFailure { showSnackbar("تعذر إرسال رابط التحقق حالياً") }
        }
    }

    fun signOut() {
        FirebaseClient.auth(app)?.signOut()
        showSnackbar("تم تسجيل الخروج بنجاح")
    }

    fun deleteAccountAndData() {
        val firebaseUser = FirebaseClient.auth(app)?.currentUser
        if (firebaseUser == null) {
            clearLocalDeviceData()
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(authLoading = true, authError = null) }
            val lastSignInMs = firebaseUser.metadata?.lastSignInTimestamp ?: 0L
            if (lastSignInMs > 0L && (System.currentTimeMillis() - lastSignInMs) > 4 * 60 * 1000L) {
                val msg = "لأسباب أمنية، يرجى تسجيل الخروج ثم إعادة تسجيل الدخول أولاً قبل حذف الحساب."
                _uiState.update { it.copy(authLoading = false, authError = msg) }
                showSnackbar(msg)
                return@launch
            }
            runCatching {
                repository.deleteUserFirestoreData(firebaseUser.uid)
                firebaseUser.delete().await()
                storage.clearAllUserData()
                val allLawIds = _uiState.value.laws.map { it.id }.toSet()
                FcmTopicManager.syncTopics(
                    context = app,
                    followedLawIds = emptySet(),
                    allLawIds = allLawIds,
                    mode = _uiState.value.notificationMode
                )
            }.onSuccess {
                _uiState.update {
                    it.copy(
                        authLoading = false,
                        authError = null,
                        user = null,
                        savedArticles = emptyList(),
                        followedLaws = emptyList(),
                        offlinePacks = emptyMap(),
                        visitedLawIds = emptyList(),
                        readingPositions = emptyMap(),
                        seenUpdateIds = emptySet(),
                        assistantMessages = emptyList(),
                        offlineStorageBytes = 0L
                    )
                }
                showSnackbar("تم حذف الحساب وجميع البيانات نهائياً")
            }.onFailure { err ->
                val msg = if (err is FirebaseAuthRecentLoginRequiredException) {
                    "لأسباب أمنية، يرجى إعادة تسجيل الدخول ثم المحاولة لحذف الحساب."
                } else {
                    "تعذر حذف الحساب حالياً، يرجى التحقق من الاتصال وإعادة المحاولة."
                }
                _uiState.update { it.copy(authLoading = false, authError = msg) }
                showSnackbar(msg)
            }
        }
    }

    fun clearLocalDeviceData() {
        viewModelScope.launch {
            storage.clearAllUserData()
            val isGuest = _uiState.value.user == null
            if (isGuest) {
                FcmTopicManager.syncTopics(
                    context = app,
                    followedLawIds = emptySet(),
                    allLawIds = _uiState.value.laws.map { it.id }.toSet(),
                    mode = _uiState.value.notificationMode
                )
            }
            _uiState.update {
                it.copy(
                    offlinePacks = emptyMap(),
                    visitedLawIds = emptyList(),
                    readingPositions = emptyMap(),
                    seenUpdateIds = emptySet(),
                    assistantMessages = emptyList(),
                    savedArticles = if (isGuest) emptyList() else it.savedArticles,
                    followedLaws = if (isGuest) emptyList() else it.followedLaws,
                    offlineStorageBytes = 0L
                )
            }
            showSnackbar("تم حذف البيانات المحلية من هذا الجهاز بنجاح")
        }
    }

    private fun mapAuthError(raw: String?): String {
        val msg = raw?.lowercase().orEmpty()
        return when {
            msg.contains("password") && msg.contains("invalid") -> "كلمة المرور غير صحيحة."
            msg.contains("no user record") || msg.contains("invalid_login_credentials") ->
                "البريد الإلكتروني أو كلمة المرور غير صحيحة."
            msg.contains("already in use") -> "هذا البريد الإلكتروني مسجل مسبقاً."
            msg.contains("badly formatted") -> "صيغة البريد الإلكتروني غير صحيحة."
            msg.contains("network") -> "تحقق من اتصال الإنترنت ثم أعد المحاولة."
            else -> "تعذر إتمام العملية، يرجى المحاولة لاحقاً."
        }
    }

    fun showSnackbar(message: String) {
        _uiState.update { it.copy(snackbarMessage = message) }
    }

    fun consumeSnackbar() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    override fun onCleared() {
        super.onCleared()
        audioController.release()
        connectivityCallback?.let { cb ->
            val cm = app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            runCatching { cm?.unregisterNetworkCallback(cb) }
        }
    }
}
