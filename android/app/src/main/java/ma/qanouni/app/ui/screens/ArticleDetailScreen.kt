package ma.qanouni.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import ma.qanouni.app.audio.AudioUiState
import ma.qanouni.app.model.Article
import ma.qanouni.app.model.LawStatus
import ma.qanouni.app.model.LegalGlossaryTerm
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.components.ArticleActionRow
import ma.qanouni.app.ui.components.GlossaryLinkedText
import ma.qanouni.app.ui.components.LawStatusLabel
import ma.qanouni.app.ui.components.LegalDisclaimerCard
import ma.qanouni.app.ui.components.OfflineAvailableLabel
import ma.qanouni.app.ui.components.copyToClipboard
import ma.qanouni.app.ui.components.openSafeExternalUrl
import ma.qanouni.app.ui.components.sharePlainText
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.NavyPrimary

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ArticleDetailScreen(
    articleId: String,
    uiState: MainUiState,
    audioState: AudioUiState,
    onBack: () -> Unit,
    onOpenArticle: (String) -> Unit,
    onOpenLaw: (String) -> Unit,
    onToggleSaveArticle: (String) -> Unit,
    onPlayAudio: (Article) -> Unit,
    onStopAudio: () -> Unit,
    onOpenGlossaryTerm: (LegalGlossaryTerm) -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    val article = remember(uiState.articles, articleId) {
        uiState.articles.firstOrNull { it.id == articleId }
    }
    if (article == null) {
        Column(modifier = Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center) {
            Text("المادة غير موجودة", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(12.dp))
            Button(onClick = onBack) { Text("رجوع") }
        }
        return
    }

    val law = remember(uiState.laws, article.lawId) {
        uiState.laws.firstOrNull { it.id == article.lawId }
    }
    val siblingArticles = remember(uiState.articles, article.lawId) {
        uiState.articles.filter { it.lawId == article.lawId }
    }
    val currentIdx = siblingArticles.indexOfFirst { it.id == article.id }
    val prevArticle = if (currentIdx > 0) siblingArticles[currentIdx - 1] else null
    val nextArticle = if (currentIdx in 0 until siblingArticles.lastIndex) siblingArticles[currentIdx + 1] else null

    val isSaved = uiState.savedArticleIds.contains(article.id)
    val isOffline = uiState.offlinePacks.containsKey(article.lawId)
    val isPlayingThis = audioState.isPlayingTts && audioState.activeTtsArticleId == article.id
    val isLoadingThis = audioState.isLoadingTts && audioState.activeTtsArticleId == article.id

    var selectedTab by remember { mutableIntStateOf(0) }
    val tabs = listOf("النص", "الشرح المبسط", "الدارجة", "المصدر الرسمي")

    val matchedGlossaryTerms = remember(article, uiState.glossaryTerms) {
        val haystack = "${article.originalText} ${article.simpleExplanation} ${article.darijaExplanation}"
        uiState.glossaryTerms.filter { term ->
            term.relatedArticleIds.contains(article.id) ||
                haystack.contains(term.term) ||
                term.aliases.any { alias -> haystack.contains(alias) }
        }.take(6)
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Surface(color = MaterialTheme.colorScheme.surface, tonalElevation = 2.dp) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "رجوع")
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = article.articleNumber,
                        style = MaterialTheme.typography.labelLarge,
                        color = GoldAccent,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = law?.titleAr.orEmpty(),
                        style = MaterialTheme.typography.bodySmall,
                        maxLines = 1
                    )
                }
                if (law != null) {
                    TextButton(onClick = { onOpenLaw(law.id) }) {
                        Text("القانون كاملًا")
                    }
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        LawStatusLabel(law?.statusEnum ?: LawStatus.ACTIVE)
                        if (isOffline) OfflineAvailableLabel()
                    }
                    Text(article.title, style = MaterialTheme.typography.headlineMedium)
                    Text(
                        text = "المرجع: ${article.officialReference} • النشر: ${article.publicationDate}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            // Prominent Darija Audio Button
            item {
                Button(
                    onClick = {
                        if (isPlayingThis) onStopAudio() else onPlayAudio(article)
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = GoldAccent,
                        contentColor = NavyPrimary
                    ),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    when {
                        isLoadingThis -> {
                            CircularProgressIndicator(modifier = Modifier.size(20.dp), color = NavyPrimary)
                            Spacer(Modifier.width(8.dp))
                            Text("جاري تحضير الصوت بالدارجة...", fontWeight = FontWeight.Bold)
                        }
                        isPlayingThis -> {
                            Icon(Icons.Rounded.Stop, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text("إيقاف القراءة الصوتية", fontWeight = FontWeight.Bold)
                        }
                        else -> {
                            Icon(Icons.AutoMirrored.Rounded.VolumeUp, contentDescription = null)
                            Spacer(Modifier.width(8.dp))
                            Text("استمع بالدارجة", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // 4-Tab Content Card
            item {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column {
                        TabRow(selectedTabIndex = selectedTab) {
                            tabs.forEachIndexed { idx, label ->
                                Tab(
                                    selected = selectedTab == idx,
                                    onClick = { selectedTab = idx },
                                    text = { Text(label, style = MaterialTheme.typography.labelMedium, maxLines = 1) }
                                )
                            }
                        }

                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            when (selectedTab) {
                                0 -> {
                                    Text(
                                        "النص القانوني الكامل (${article.articleNumber})",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = GoldAccent
                                    )
                                    GlossaryLinkedText(
                                        text = article.originalText,
                                        terms = uiState.glossaryTerms,
                                        style = MaterialTheme.typography.bodyLarge,
                                        onTermClick = onOpenGlossaryTerm
                                    )
                                }
                                1 -> {
                                    Text(
                                        "الشرح المبسط بالعربية",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = GoldAccent
                                    )
                                    GlossaryLinkedText(
                                        text = article.simpleExplanation.ifBlank { article.originalText },
                                        terms = uiState.glossaryTerms,
                                        style = MaterialTheme.typography.bodyLarge,
                                        onTermClick = onOpenGlossaryTerm
                                    )
                                }
                                2 -> {
                                    Text(
                                        "الشرح بالدارجة المغربية",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = GoldAccent
                                    )
                                    GlossaryLinkedText(
                                        text = article.darijaExplanation.ifBlank { article.simpleExplanation },
                                        terms = uiState.glossaryTerms,
                                        style = MaterialTheme.typography.bodyLarge,
                                        onTermClick = onOpenGlossaryTerm
                                    )
                                }
                                3 -> {
                                    Text(
                                        "بيانات التوثيق والمصدر الرسمي",
                                        style = MaterialTheme.typography.labelLarge,
                                        color = GoldAccent
                                    )
                                    Text("القانون: ${law?.titleAr.orEmpty()}", style = MaterialTheme.typography.bodyMedium)
                                    Text("رقم العدد والمرجع: ${article.officialReference}", style = MaterialTheme.typography.bodyMedium)
                                    Text("تاريخ النشر: ${article.publicationDate}", style = MaterialTheme.typography.bodyMedium)
                                    Text("حالة النص: ${(law?.statusEnum ?: LawStatus.ACTIVE).labelAr}", style = MaterialTheme.typography.bodyMedium)
                                    Text(
                                        "الرابط الرسمي: ${article.sourceUrl}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Linked Darija Glossary Chips
            if (matchedGlossaryTerms.isNotEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("مصطلحات مرتبطة في هذه المادة (اضغط للشرح بالدارجة):", style = MaterialTheme.typography.labelLarge)
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            matchedGlossaryTerms.forEach { term ->
                                OutlinedButton(
                                    onClick = { onOpenGlossaryTerm(term) },
                                    shape = RoundedCornerShape(10.dp)
                                ) {
                                    Text(term.term)
                                }
                            }
                        }
                    }
                }
            }

            // Save / Copy / Share / Official Source
            item {
                ArticleActionRow(
                    isSaved = isSaved,
                    onSaveToggle = { onToggleSaveArticle(article.id) },
                    onCopy = {
                        copyToClipboard(
                            context,
                            article.articleNumber,
                            "${law?.titleAr.orEmpty()} — ${article.articleNumber}\n${article.originalText}\n(${article.officialReference})",
                            onShowMessage
                        )
                    },
                    onShare = {
                        sharePlainText(
                            context,
                            article.title,
                            "${law?.titleAr.orEmpty()} — ${article.articleNumber}\n${article.originalText}\nالشرح: ${article.simpleExplanation}\nالمصدر الرسمي: ${article.sourceUrl}"
                        )
                    },
                    onOfficialSource = {
                        openSafeExternalUrl(context, article.sourceUrl, onShowMessage)
                    }
                )
            }

            // Previous / Next article navigation
            if (prevArticle != null || nextArticle != null) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        if (prevArticle != null) {
                            OutlinedButton(
                                onClick = { onOpenArticle(prevArticle.id) },
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Text("السابقة: ${prevArticle.articleNumber}", maxLines = 1)
                            }
                        } else {
                            Spacer(Modifier.weight(1f))
                        }
                        if (nextArticle != null) {
                            OutlinedButton(
                                onClick = { onOpenArticle(nextArticle.id) },
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Text("التالية: ${nextArticle.articleNumber}", maxLines = 1)
                            }
                        } else {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            item {
                LegalDisclaimerCard(uiState.disclaimerAr)
            }
        }
    }
}
