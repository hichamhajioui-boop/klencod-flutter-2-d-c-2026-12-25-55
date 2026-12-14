package ma.qanouni.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.FormatListBulleted
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.OfflinePin
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import ma.qanouni.app.audio.AudioUiState
import ma.qanouni.app.model.Article
import ma.qanouni.app.model.LawStatus
import ma.qanouni.app.model.LegalGlossaryTerm
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.components.GlossaryLinkedText
import ma.qanouni.app.ui.components.LawStatusLabel
import ma.qanouni.app.ui.components.OfflineAvailableLabel
import ma.qanouni.app.ui.components.copyToClipboard
import ma.qanouni.app.ui.components.openSafeExternalUrl
import ma.qanouni.app.ui.components.sharePlainText
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusAmber
import ma.qanouni.app.ui.theme.StatusGreen
import ma.qanouni.app.ui.theme.StatusRed
import ma.qanouni.app.util.SearchUtils

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LawDetailScreen(
    lawId: String,
    targetArticleId: String?,
    uiState: MainUiState,
    audioState: AudioUiState,
    onBack: () -> Unit,
    onOpenArticle: (String) -> Unit,
    onToggleSaveArticle: (String) -> Unit,
    onToggleFollowLaw: (String) -> Unit,
    onDownloadLawOffline: (String) -> Unit,
    onSaveReadingPosition: (String, String?, String?, Float) -> Unit,
    onStepFontScale: (Boolean) -> Unit,
    onToggleDarkMode: () -> Unit,
    onPlayAudio: (Article) -> Unit,
    onStopAudio: () -> Unit,
    onOpenGlossaryTerm: (LegalGlossaryTerm) -> Unit,
    onOpenWhatChanged: (String) -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    val law = remember(uiState.laws, lawId) { uiState.laws.firstOrNull { it.id == lawId } }
    if (law == null) {
        Column(modifier = Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center) {
            Text("لم يتم العثور على هذا القانون", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            Button(onClick = onBack) { Text("العودة للمكتبة") }
        }
        return
    }

    val allLawArticles = remember(uiState.articles, lawId) {
        uiState.articles.filter { it.lawId == lawId }
    }
    val archiveVersions = remember(uiState.lawVersions, lawId) {
        uiState.lawVersions.filter { it.lawId == lawId }
    }

    var inLawQuery by remember { mutableStateOf("") }
    var showTocSheet by remember { mutableStateOf(false) }

    val filteredArticles = remember(allLawArticles, inLawQuery) {
        val norm = SearchUtils.normalizeArabic(inLawQuery)
        if (norm.isBlank()) allLawArticles
        else allLawArticles.filter {
            SearchUtils.normalizeArabic("${it.articleNumber} ${it.title} ${it.originalText} ${it.simpleExplanation}")
                .contains(norm)
        }
    }

    val listState = rememberLazyListState()
    val savedPosition = uiState.readingPositions[lawId]
    var resumedBannerDismissed by remember { mutableStateOf(false) }

    LaunchedEffect(targetArticleId, filteredArticles) {
        if (!targetArticleId.isNullOrBlank()) {
            val idx = filteredArticles.indexOfFirst { it.id == targetArticleId }
            if (idx >= 0) {
                listState.scrollToItem(idx + 2)
            }
        }
    }

    val progressPct by remember(filteredArticles) {
        derivedStateOf {
            if (filteredArticles.isEmpty()) 0f
            else {
                val visible = (listState.firstVisibleItemIndex - 1).coerceAtLeast(0)
                ((visible.toFloat() / filteredArticles.size.toFloat()) * 100f).coerceIn(0f, 100f)
            }
        }
    }

    LaunchedEffect(listState.firstVisibleItemIndex, filteredArticles.size) {
        if (filteredArticles.isNotEmpty() && listState.firstVisibleItemIndex >= 2) {
            val idx = (listState.firstVisibleItemIndex - 2).coerceIn(0, filteredArticles.lastIndex)
            val currentArt = filteredArticles[idx]
            onSaveReadingPosition(lawId, currentArt.id, currentArt.articleNumber, progressPct)
        }
    }

    val isFollowing = uiState.followedLawIds.contains(lawId)
    val isOffline = uiState.offlinePacks.containsKey(lawId)

    Column(modifier = Modifier.fillMaxSize()) {
        // Sticky Reader Controls & Progress Bar
        Surface(
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 2.dp
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "رجوع")
                    }
                    Text(
                        text = law.titleAr,
                        style = MaterialTheme.typography.titleMedium,
                        maxLines = 1,
                        modifier = Modifier.weight(1f)
                    )
                    Row {
                        IconButton(onClick = { onStepFontScale(false) }, modifier = Modifier.size(44.dp)) {
                            Text("A-", style = MaterialTheme.typography.labelLarge)
                        }
                        IconButton(onClick = { onStepFontScale(true) }, modifier = Modifier.size(44.dp)) {
                            Text("A+", style = MaterialTheme.typography.labelLarge)
                        }
                        IconButton(onClick = onToggleDarkMode, modifier = Modifier.size(44.dp)) {
                            Icon(Icons.Rounded.DarkMode, contentDescription = "الوضع الليلي")
                        }
                        IconButton(onClick = { showTocSheet = true }, modifier = Modifier.size(44.dp)) {
                            Icon(Icons.Rounded.FormatListBulleted, contentDescription = "فهرس المواد")
                        }
                    }
                }
                LinearProgressIndicator(
                    progress = { (progressPct / 100f).coerceIn(0f, 1f) },
                    modifier = Modifier.fillMaxWidth().height(3.dp),
                    color = GoldAccent
                )
            }
        }

        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Item 0: Law Header & Actions
            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        LawStatusLabel(law.statusEnum)
                        if (isOffline) OfflineAvailableLabel()
                    }
                    Text(law.titleAr, style = MaterialTheme.typography.headlineMedium)
                    if (law.titleFr.isNotBlank()) {
                        Text(
                            law.titleFr,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        "${law.officialReference} • النشر: ${law.publicationDate} • التحديث: ${law.lastUpdatedAt}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    if (law.statusEnum == LawStatus.REPEALED) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = StatusRed.copy(alpha = 0.12f),
                            border = BorderStroke(1.dp, StatusRed.copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "تنبيه: هذا النص ملغى ولا يُعمل به حالياً. يُعرض لأغراض الأرشفة والاطلاع التاريخي فقط.",
                                style = MaterialTheme.typography.bodySmall,
                                color = StatusRed,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    } else if (law.statusEnum == LawStatus.AMENDED) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = StatusAmber.copy(alpha = 0.12f),
                            border = BorderStroke(1.dp, StatusAmber.copy(alpha = 0.4f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = "تم تعديل هذا النص بنصوص رسمية لاحقة — راجع سجل «ما تغيّر؟» للاطلاع على الفروقات.",
                                style = MaterialTheme.typography.bodySmall,
                                color = StatusAmber,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { onToggleFollowLaw(law.id) },
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(
                                if (isFollowing) Icons.Rounded.NotificationsActive else Icons.Rounded.NotificationsOff,
                                contentDescription = null,
                                tint = if (isFollowing) GoldAccent else MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(if (isFollowing) "متابَع" else "تابع القانون", maxLines = 1)
                        }

                        OutlinedButton(
                            onClick = { onDownloadLawOffline(law.id) },
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(
                                if (isOffline) Icons.Rounded.OfflinePin else Icons.Rounded.CloudDownload,
                                contentDescription = null,
                                tint = if (isOffline) StatusGreen else MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(if (isOffline) "محمّل" else "حمل أوفلاين", maxLines = 1)
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                openSafeExternalUrl(context, law.officialSourceUrl, onShowMessage)
                            },
                            modifier = Modifier.weight(1f).height(46.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("المصدر الرسمي", maxLines = 1)
                        }
                        if (archiveVersions.isNotEmpty()) {
                            OutlinedButton(
                                onClick = { onOpenWhatChanged(law.id) },
                                modifier = Modifier.weight(1f).height(46.dp),
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(Icons.Rounded.History, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("ما تغيّر؟ (${archiveVersions.size})", maxLines = 1)
                            }
                        }
                    }

                    if (!resumedBannerDismissed && savedPosition?.articleId != null && savedPosition.progressPct > 5f) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.primaryContainer,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = "استأنف من ${savedPosition.articleNumber ?: "آخر موضع"}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    modifier = Modifier.weight(1f)
                                )
                                TextButton(onClick = {
                                    val idx = filteredArticles.indexOfFirst { it.id == savedPosition.articleId }
                                    if (idx >= 0) {
                                        scope.launch { listState.animateScrollToItem(idx + 2) }
                                    }
                                    resumedBannerDismissed = true
                                }) {
                                    Text("انتقل الآن")
                                }
                            }
                        }
                    }
                }
            }

            // Item 1: In-Law Search Bar
            item {
                OutlinedTextField(
                    value = inLawQuery,
                    onValueChange = { inLawQuery = it },
                    placeholder = { Text("ابحث داخل مواد هذا القانون...") },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            // Items 2..N: Full Articles
            itemsIndexed(filteredArticles, key = { _, art -> art.id }) { index, article ->
                val prevSection = if (index > 0) filteredArticles[index - 1].sectionTitle else null
                val showSectionHeader = !article.sectionTitle.isNullOrBlank() && article.sectionTitle != prevSection
                val isSaved = uiState.savedArticleIds.contains(article.id)
                val isPlayingThis = audioState.isPlayingTts && audioState.activeTtsArticleId == article.id

                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (showSectionHeader) {
                        Text(
                            text = article.sectionTitle.orEmpty(),
                            style = MaterialTheme.typography.titleMedium,
                            color = GoldAccent,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                    }

                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = article.articleNumber,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = GoldAccent,
                                    fontWeight = FontWeight.Bold
                                )
                                Row {
                                    IconButton(
                                        onClick = {
                                            if (isPlayingThis) onStopAudio() else onPlayAudio(article)
                                        },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (isPlayingThis) Icons.Rounded.Stop else Icons.AutoMirrored.Rounded.VolumeUp,
                                            contentDescription = "استمع بالدارجة"
                                        )
                                    }
                                    IconButton(
                                        onClick = { onToggleSaveArticle(article.id) },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                                            contentDescription = "حفظ المادة",
                                            tint = if (isSaved) GoldAccent else MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    IconButton(
                                        onClick = {
                                            copyToClipboard(
                                                context,
                                                article.articleNumber,
                                                "${law.titleAr} — ${article.articleNumber}\n${article.originalText}\n(${article.officialReference})",
                                                onShowMessage
                                            )
                                        },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(Icons.Rounded.ContentCopy, contentDescription = "نسخ")
                                    }
                                    IconButton(
                                        onClick = {
                                            sharePlainText(
                                                context,
                                                article.title,
                                                "${law.titleAr} — ${article.articleNumber}\n${article.originalText}\nالمصدر: ${article.sourceUrl}"
                                            )
                                        },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(Icons.Rounded.Share, contentDescription = "مشاركة")
                                    }
                                }
                            }

                            Text(
                                text = article.title,
                                style = MaterialTheme.typography.titleMedium,
                                modifier = Modifier.clickable { onOpenArticle(article.id) }
                            )

                            GlossaryLinkedText(
                                text = article.originalText,
                                terms = uiState.glossaryTerms,
                                style = MaterialTheme.typography.bodyLarge,
                                onTermClick = onOpenGlossaryTerm
                            )

                            if (article.simpleExplanation.isNotBlank()) {
                                Surface(
                                    shape = RoundedCornerShape(12.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        text = "ببساطة: ${article.simpleExplanation}",
                                        style = MaterialTheme.typography.bodySmall,
                                        modifier = Modifier.padding(10.dp)
                                    )
                                }
                            }

                            TextButton(
                                onClick = { onOpenArticle(article.id) },
                                contentPadding = PaddingValues(0.dp)
                            ) {
                                Text("عرض الشرح بالدارجة والمصدر الرسمي الكامل")
                            }
                        }
                    }
                }
            }
        }
    }

    if (showTocSheet) {
        ModalBottomSheet(onDismissRequest = { showTocSheet = false }) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 12.dp)
            ) {
                Text("فهرس المواد والفصول (${filteredArticles.size})", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(10.dp))
                LazyColumn(
                    modifier = Modifier.height(380.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    itemsIndexed(filteredArticles) { idx, art ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    showTocSheet = false
                                    scope.launch { listState.animateScrollToItem(idx + 2) }
                                }
                                .padding(vertical = 10.dp)
                        ) {
                            Text(
                                "${art.articleNumber} — ${art.title}",
                                style = MaterialTheme.typography.bodyMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            if (!art.sectionTitle.isNullOrBlank()) {
                                Text(
                                    art.sectionTitle,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        HorizontalDivider()
                    }
                }
            }
        }
    }
}
