package ma.qanouni.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Balance
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.launch
import ma.qanouni.app.model.AppTab
import ma.qanouni.app.notifications.FcmTopicManager
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.MainViewModel
import ma.qanouni.app.ui.NavScreen
import ma.qanouni.app.ui.VoiceTarget
import ma.qanouni.app.ui.components.GlossaryTermBottomSheet
import ma.qanouni.app.ui.components.VoiceSearchDialog
import ma.qanouni.app.ui.screens.AboutScreen
import ma.qanouni.app.ui.screens.AccountScreen
import ma.qanouni.app.ui.screens.ArticleDetailScreen
import ma.qanouni.app.ui.screens.AssistantScreen
import ma.qanouni.app.ui.screens.GlossaryScreen
import ma.qanouni.app.ui.screens.HomeScreen
import ma.qanouni.app.ui.screens.LawDetailScreen
import ma.qanouni.app.ui.screens.LibraryScreen
import ma.qanouni.app.ui.screens.PrivacyPolicyScreen
import ma.qanouni.app.ui.screens.SavedScreen
import ma.qanouni.app.ui.screens.SearchScreen
import ma.qanouni.app.ui.screens.SourcesScreen
import ma.qanouni.app.ui.screens.WhatChangedScreen
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.QanouniTheme
import ma.qanouni.app.ui.theme.StatusAmber

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        handleIntentDeepLink(intent)

        setContent {
            val uiState by viewModel.uiState.collectAsState()
            val audioState by viewModel.audioState.collectAsState()

            QanouniTheme(
                themeMode = uiState.themeMode,
                fontScale = uiState.fontScale
            ) {
                QanouniRootScaffold(
                    uiState = uiState,
                    audioState = audioState,
                    viewModel = viewModel,
                    onGoogleSignIn = { launchGoogleCredentialSignIn() }
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntentDeepLink(intent)
    }

    private fun handleIntentDeepLink(intent: Intent?) {
        val dest = intent?.getStringExtra(FcmTopicManager.EXTRA_NAV_DESTINATION)
        val lawId = intent?.getStringExtra(FcmTopicManager.EXTRA_LAW_ID)
        if (!dest.isNullOrBlank()) {
            viewModel.handleDeepLink(dest, lawId)
        }
    }

    private fun launchGoogleCredentialSignIn() {
        val webClientId = BuildConfig.GOOGLE_WEB_CLIENT_ID
        if (webClientId.isBlank()) {
            viewModel.showSnackbar("يرجى ضبط معرف Google Web Client ID في الإعدادات المحلية.")
            return
        }
        val credentialManager = CredentialManager.create(this)
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(webClientId)
            .build()

        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        lifecycleScope.launch {
            runCatching {
                val result = credentialManager.getCredential(
                    request = request,
                    context = this@MainActivity
                )
                val googleCred = GoogleIdTokenCredential.createFrom(result.credential.data)
                viewModel.signInWithGoogleIdToken(googleCred.idToken)
            }.onFailure {
                viewModel.showSnackbar("تعذر إتمام تسجيل الدخول بحساب Google")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun QanouniRootScaffold(
    uiState: MainUiState,
    audioState: ma.qanouni.app.audio.AudioUiState,
    viewModel: MainViewModel,
    onGoogleSignIn: () -> Unit
) {
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }
    var pendingVoiceTarget by remember { mutableStateOf<VoiceTarget?>(null) }

    val audioPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val target = pendingVoiceTarget
        pendingVoiceTarget = null
        if (granted && target != null) {
            viewModel.openVoiceDialog(target)
        } else if (!granted) {
            viewModel.showSnackbar("يرجى السماح بإذن الميكروفون لاستخدام البحث الصوتي بالدارجة")
        }
    }

    val notificationPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        viewModel.showSnackbar(
            if (granted) "تم تفعيل إشعارات تحديث القوانين بنجاح"
            else "يمكنك تفعيل الإشعارات لاحقاً من إعدادات الهاتف"
        )
    }

    val requestVoiceSearch: (VoiceTarget) -> Unit = { target ->
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            viewModel.openVoiceDialog(target)
        } else {
            pendingVoiceTarget = target
            audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
        }
    }

    val requestNotifications: () -> Unit = {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                viewModel.showSnackbar("إشعارات التحديثات مفعّلة بالفعل")
            } else {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        } else {
            viewModel.showSnackbar("الإشعارات مفعّلة على هذا الإصدار من أندرويد")
        }
    }

    LaunchedEffect(uiState.snackbarMessage) {
        val msg = uiState.snackbarMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.consumeSnackbar()
        }
    }

    BackHandler(enabled = uiState.backStack.size > 1) {
        viewModel.navigateBack()
    }

    val showMainChrome = uiState.activeTab != null

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        topBar = {
            if (showMainChrome) {
                Column {
                    CenterAlignedTopAppBar(
                        colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                            containerColor = MaterialTheme.colorScheme.surface
                        ),
                        navigationIcon = {
                            IconButton(
                                onClick = { viewModel.toggleDarkModeQuick() },
                                modifier = Modifier.size(48.dp)
                            ) {
                                Icon(Icons.Rounded.DarkMode, contentDescription = "الوضع الليلي")
                            }
                        },
                        title = {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    Icons.Rounded.Balance,
                                    contentDescription = null,
                                    tint = GoldAccent,
                                    modifier = Modifier.size(20.dp)
                                )
                                Text(
                                    text = "قانوني",
                                    style = MaterialTheme.typography.titleLarge,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        },
                        actions = {
                            TextButton(onClick = { viewModel.navigateTo(NavScreen.Assistant) }) {
                                Icon(
                                    Icons.Rounded.AutoAwesome,
                                    contentDescription = null,
                                    tint = GoldAccent,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(4.dp))
                                Text("المساعد")
                            }
                        }
                    )
                    if (!uiState.isOnline) {
                        Surface(
                            color = StatusAmber.copy(alpha = 0.14f),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    Icons.Rounded.WifiOff,
                                    contentDescription = null,
                                    tint = StatusAmber,
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = "وضع بدون إنترنت — كل النصوص المدمجة والمحملة تعمل بشكل كامل",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = StatusAmber
                                )
                            }
                        }
                    }
                }
            }
        },
        bottomBar = {
            if (showMainChrome) {
                NavigationBar {
                    AppTab.entries.forEach { tab ->
                        val icon = when (tab) {
                            AppTab.HOME -> Icons.Rounded.Home
                            AppTab.LIBRARY -> Icons.AutoMirrored.Rounded.MenuBook
                            AppTab.SEARCH -> Icons.Rounded.Search
                            AppTab.SAVED -> Icons.Rounded.Bookmark
                            AppTab.ACCOUNT -> Icons.Rounded.Person
                        }
                        val selected = uiState.activeTab == tab
                        NavigationBarItem(
                            selected = selected,
                            onClick = { viewModel.selectTab(tab) },
                            icon = {
                                if (tab == AppTab.SAVED && uiState.unreadFollowedUpdatesCount > 0) {
                                    BadgedBox(
                                        badge = {
                                            Badge {
                                                Text(uiState.unreadFollowedUpdatesCount.toString())
                                            }
                                        }
                                    ) {
                                        Icon(icon, contentDescription = tab.labelAr)
                                    }
                                } else {
                                    Icon(icon, contentDescription = tab.labelAr)
                                }
                            },
                            label = { Text(tab.labelAr, maxLines = 1) }
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            if (uiState.isLoadingCorpus) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator()
                }
            } else {
                when (val screen = uiState.currentScreen) {
                    NavScreen.Home -> HomeScreen(
                        uiState = uiState,
                        onSearchSubmit = { viewModel.openSearchWithQuery(it) },
                        onVoiceSearch = requestVoiceSearch,
                        onOpenCategory = { catId ->
                            viewModel.openCategoryInLibrary(catId.ifBlank { null })
                        },
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
                        onOpenLaw = { lawId -> viewModel.navigateTo(NavScreen.LawDetail(lawId)) },
                        onOpenAssistant = { viewModel.navigateTo(NavScreen.Assistant) },
                        onOpenWhatChanged = { viewModel.navigateTo(NavScreen.WhatChanged()) },
                        onOpenGlossary = { viewModel.navigateTo(NavScreen.Glossary()) },
                        onOpenSources = { viewModel.navigateTo(NavScreen.Sources) },
                        onOpenPrivacy = { viewModel.navigateTo(NavScreen.PrivacyPolicy) },
                        onOpenAbout = { viewModel.navigateTo(NavScreen.About) }
                    )

                    NavScreen.Library -> LibraryScreen(
                        uiState = uiState,
                        onCategorySelected = viewModel::setLibraryCategoryFilter,
                        onQueryChanged = viewModel::setLibraryQuery,
                        onVoiceSearch = requestVoiceSearch,
                        onOpenLaw = { lawId -> viewModel.navigateTo(NavScreen.LawDetail(lawId)) },
                        onToggleFollowLaw = viewModel::toggleFollowLaw,
                        onDownloadLawOffline = viewModel::downloadLawOffline,
                        onOpenWhatChanged = { lawId -> viewModel.navigateTo(NavScreen.WhatChanged(lawId)) },
                        onOpenGlossary = { viewModel.navigateTo(NavScreen.Glossary()) },
                        onOpenSources = { viewModel.navigateTo(NavScreen.Sources) }
                    )

                    NavScreen.Search -> SearchScreen(
                        uiState = uiState,
                        onQueryChanged = viewModel::setSearchQuery,
                        onVoiceSearch = requestVoiceSearch,
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
                        onOpenGlossaryWithQuery = { q ->
                            viewModel.navigateTo(NavScreen.Glossary(initialSearch = q))
                        }
                    )

                    NavScreen.Saved -> SavedScreen(
                        uiState = uiState,
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
                        onOpenLaw = { lawId -> viewModel.navigateTo(NavScreen.LawDetail(lawId)) },
                        onRemoveSavedArticle = { artId -> viewModel.toggleSaveArticle(artId) },
                        onUpdateSavedMeta = viewModel::updateSavedArticleMeta,
                        onToggleFollowLaw = viewModel::toggleFollowLaw,
                        onRemoveOfflineLaw = viewModel::removeOfflineLaw,
                        onClearAllOffline = viewModel::clearAllOfflineCache,
                        onChangeNotificationMode = viewModel::setNotificationMode,
                        onOpenWhatChanged = { viewModel.navigateTo(NavScreen.WhatChanged()) }
                    )

                    NavScreen.Account -> AccountScreen(
                        uiState = uiState,
                        onSignInEmail = viewModel::signInWithEmail,
                        onRegisterEmail = viewModel::registerWithEmail,
                        onGoogleSignInClick = onGoogleSignIn,
                        onPasswordReset = viewModel::sendPasswordReset,
                        onResendVerification = viewModel::sendVerificationEmail,
                        onSignOut = viewModel::signOut,
                        onDeleteAccount = viewModel::deleteAccountAndData,
                        onClearLocalData = viewModel::clearLocalDeviceData,
                        onThemeModeChange = viewModel::setThemeMode,
                        onFontScaleChange = viewModel::setFontScale,
                        onNotificationModeChange = viewModel::setNotificationMode,
                        onRequestNotificationPermission = requestNotifications,
                        onOpenPrivacyPolicy = { viewModel.navigateTo(NavScreen.PrivacyPolicy) },
                        onOpenAbout = { viewModel.navigateTo(NavScreen.About) },
                        onOpenSources = { viewModel.navigateTo(NavScreen.Sources) }
                    )

                    NavScreen.Assistant -> AssistantScreen(
                        uiState = uiState,
                        onBack = { viewModel.navigateBack() },
                        onSendQuestion = viewModel::sendAssistantQuestion,
                        onVoiceAsk = requestVoiceSearch,
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) }
                    )

                    is NavScreen.LawDetail -> LawDetailScreen(
                        lawId = screen.lawId,
                        targetArticleId = screen.targetArticleId,
                        uiState = uiState,
                        audioState = audioState,
                        onBack = { viewModel.navigateBack() },
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
                        onToggleSaveArticle = { artId -> viewModel.toggleSaveArticle(artId) },
                        onToggleFollowLaw = viewModel::toggleFollowLaw,
                        onDownloadLawOffline = viewModel::downloadLawOffline,
                        onSaveReadingPosition = viewModel::saveReadingPosition,
                        onStepFontScale = viewModel::stepFontScale,
                        onToggleDarkMode = viewModel::toggleDarkModeQuick,
                        onPlayAudio = viewModel::playDarijaAudio,
                        onStopAudio = viewModel::stopDarijaAudio,
                        onOpenGlossaryTerm = viewModel::openGlossaryTerm,
                        onOpenWhatChanged = { lawId -> viewModel.navigateTo(NavScreen.WhatChanged(lawId)) },
                        onShowMessage = viewModel::showSnackbar
                    )

                    is NavScreen.ArticleDetail -> ArticleDetailScreen(
                        articleId = screen.articleId,
                        uiState = uiState,
                        audioState = audioState,
                        onBack = { viewModel.navigateBack() },
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
                        onOpenLaw = { lawId -> viewModel.navigateTo(NavScreen.LawDetail(lawId)) },
                        onToggleSaveArticle = { artId -> viewModel.toggleSaveArticle(artId) },
                        onPlayAudio = viewModel::playDarijaAudio,
                        onStopAudio = viewModel::stopDarijaAudio,
                        onOpenGlossaryTerm = viewModel::openGlossaryTerm,
                        onShowMessage = viewModel::showSnackbar
                    )

                    is NavScreen.WhatChanged -> WhatChangedScreen(
                        initialLawId = screen.lawId,
                        uiState = uiState,
                        onBack = { viewModel.navigateBack() },
                        onMarkAllSeen = viewModel::markAllUpdatesSeen,
                        onOpenLaw = { lawId -> viewModel.navigateTo(NavScreen.LawDetail(lawId)) },
                        onToggleFollowLaw = viewModel::toggleFollowLaw,
                        onShowMessage = viewModel::showSnackbar
                    )

                    is NavScreen.Glossary -> GlossaryScreen(
                        initialCategoryId = screen.initialCategoryId,
                        initialSearch = screen.initialSearch,
                        uiState = uiState,
                        onBack = { viewModel.navigateBack() },
                        onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
                        onShowMessage = viewModel::showSnackbar
                    )

                    NavScreen.Sources -> SourcesScreen(
                        lastReviewDate = uiState.lastCorpusReviewDate,
                        onBack = { viewModel.navigateBack() },
                        onShowMessage = viewModel::showSnackbar
                    )

                    NavScreen.PrivacyPolicy -> PrivacyPolicyScreen(
                        onBack = { viewModel.navigateBack() }
                    )

                    NavScreen.About -> AboutScreen(
                        disclaimerAr = uiState.disclaimerAr,
                        lastReviewDate = uiState.lastCorpusReviewDate,
                        onBack = { viewModel.navigateBack() }
                    )
                }
            }
        }
    }

    uiState.selectedGlossaryTerm?.let { term ->
        GlossaryTermBottomSheet(
            term = term,
            articles = uiState.articles,
            onDismiss = viewModel::dismissGlossaryTerm,
            onOpenArticle = { artId -> viewModel.navigateTo(NavScreen.ArticleDetail(artId)) },
            onOpenFullGlossary = { q ->
                viewModel.navigateTo(NavScreen.Glossary(initialSearch = q))
            }
        )
    }

    if (uiState.activeVoiceTarget != null) {
        VoiceSearchDialog(
            audioState = audioState,
            transcriptText = uiState.voiceTranscriptText,
            onStartRecording = viewModel::startVoiceCapture,
            onStopAndTranscribe = viewModel::stopVoiceCapture,
            onCancel = viewModel::closeVoiceDialog,
            onConfirmQuery = viewModel::applyVoiceQuery
        )
    }
}
