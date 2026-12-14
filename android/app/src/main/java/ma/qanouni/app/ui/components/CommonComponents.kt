package ma.qanouni.app.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Cancel
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.OfflinePin
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import ma.qanouni.app.audio.AudioUiState
import ma.qanouni.app.model.Article
import ma.qanouni.app.model.LawStatus
import ma.qanouni.app.model.LegalGlossaryTerm
import ma.qanouni.app.model.UpdateImportance
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusAmber
import ma.qanouni.app.ui.theme.StatusGreen
import ma.qanouni.app.ui.theme.StatusRed

fun copyToClipboard(context: Context, label: String, text: String, onDone: (String) -> Unit) {
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    cm?.setPrimaryClip(ClipData.newPlainText(label, text))
    onDone("تم النسخ إلى الحافظة")
}

fun sharePlainText(context: Context, title: String, text: String) {
    val intent = Intent(Intent.ACTION_SEND).apply {
        type = "text/plain"
        putExtra(Intent.EXTRA_SUBJECT, title)
        putExtra(Intent.EXTRA_TEXT, text)
    }
    context.startActivity(Intent.createChooser(intent, title))
}

fun openSafeExternalUrl(context: Context, url: String, onError: (String) -> Unit) {
    val trimmed = url.trim()
    if (!trimmed.startsWith("https://") && !trimmed.startsWith("http://")) {
        onError("رابط المصدر الرسمي غير صالح")
        return
    }
    runCatching {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(trimmed)))
    }.onFailure {
        onError("لا يوجد متصفح متاح لفتح الرابط")
    }
}

fun formatStorageSize(bytes: Long): String {
    if (bytes <= 0L) return "0 كيلوبايت"
    val kb = bytes / 1024.0
    return if (kb < 1024.0) {
        "${kb.toInt().coerceAtLeast(1)} كيلوبايت"
    } else {
        val mb = kb / 1024.0
        String.format("%.1f ميغابايت", mb)
    }
}

@Composable
fun LawStatusLabel(status: LawStatus, modifier: Modifier = Modifier) {
    val (icon, color) = when (status) {
        LawStatus.ACTIVE -> Icons.Rounded.CheckCircle to StatusGreen
        LawStatus.AMENDED -> Icons.Rounded.Edit to StatusAmber
        LawStatus.REPEALED -> Icons.Rounded.Cancel to StatusRed
    }
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = status.labelAr,
            tint = color,
            modifier = Modifier.size(15.dp)
        )
        Text(
            text = status.labelAr,
            style = MaterialTheme.typography.labelMedium,
            color = color,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
fun OfflineAvailableLabel(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(
            imageVector = Icons.Rounded.OfflinePin,
            contentDescription = "متاح دون إنترنت",
            tint = StatusGreen,
            modifier = Modifier.size(15.dp)
        )
        Text(
            text = "متاح دون إنترنت",
            style = MaterialTheme.typography.labelMedium,
            color = StatusGreen,
            fontWeight = FontWeight.Medium
        )
    }
}

@Composable
fun UpdateImportanceLabel(importance: UpdateImportance, modifier: Modifier = Modifier) {
    val (color, label) = when (importance) {
        UpdateImportance.MAJOR -> StatusAmber to importance.labelAr
        UpdateImportance.MINOR -> MaterialTheme.colorScheme.onSurfaceVariant to importance.labelAr
    }
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        Icon(
            imageVector = Icons.Rounded.Schedule,
            contentDescription = label,
            tint = color,
            modifier = Modifier.size(14.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = color,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
fun LegalDisclaimerCard(disclaimer: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(14.dp),
        color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.45f),
        border = BorderStroke(1.dp, GoldAccent.copy(alpha = 0.4f))
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Rounded.Info,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.onSecondaryContainer,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = disclaimer,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSecondaryContainer
            )
        }
    }
}

@Composable
fun GlossaryLinkedText(
    text: String,
    terms: List<LegalGlossaryTerm>,
    style: TextStyle,
    color: Color = MaterialTheme.colorScheme.onSurface,
    onTermClick: (LegalGlossaryTerm) -> Unit,
    modifier: Modifier = Modifier
) {
    val linkColor = MaterialTheme.colorScheme.primary
    val annotated = remember(text, terms, linkColor) {
        if (text.isBlank() || terms.isEmpty()) {
            buildAnnotatedString { append(text) }
        } else {
            val lookup = mutableMapOf<String, LegalGlossaryTerm>()
            terms.forEach { term ->
                lookup[term.term] = term
                term.aliases.forEach { alias ->
                    if (alias.isNotBlank()) lookup[alias] = term
                }
            }
            val sortedPhrases = lookup.keys.sortedByDescending { it.length }
            val matches = mutableListOf<Triple<Int, Int, LegalGlossaryTerm>>()
            val seenIds = mutableSetOf<String>()

            for (phrase in sortedPhrases) {
                var startIndex = 0
                while (startIndex < text.length) {
                    val idx = text.indexOf(phrase, startIndex)
                    if (idx < 0) break
                    val end = idx + phrase.length
                    val overlaps = matches.any { (s, e, _) -> idx < e && end > s }
                    val term = lookup[phrase]
                    if (!overlaps && term != null && !seenIds.contains(term.id)) {
                        matches.add(Triple(idx, end, term))
                        seenIds.add(term.id)
                        break
                    }
                    startIndex = idx + 1
                }
            }

            matches.sortBy { it.first }
            buildAnnotatedString {
                var cursor = 0
                for ((start, end, term) in matches) {
                    if (start > cursor) {
                        append(text.substring(cursor, start))
                    }
                    withLink(
                        LinkAnnotation.Clickable(
                            tag = term.id,
                            styles = TextLinkStyles(
                                style = SpanStyle(
                                    color = linkColor,
                                    fontWeight = FontWeight.SemiBold,
                                    textDecoration = TextDecoration.Underline
                                )
                            ),
                            linkInteractionListener = { onTermClick(term) }
                        )
                    ) {
                        append(text.substring(start, end))
                    }
                    cursor = end
                }
                if (cursor < text.length) {
                    append(text.substring(cursor))
                }
            }
        }
    }

    Text(
        text = annotated,
        style = style.copy(color = color),
        modifier = modifier
    )
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun GlossaryTermBottomSheet(
    term: LegalGlossaryTerm,
    articles: List<Article>,
    onDismiss: () -> Unit,
    onOpenArticle: (String) -> Unit,
    onOpenFullGlossary: (String) -> Unit
) {
    val relatedArticles = remember(term, articles) {
        articles.filter { term.relatedArticleIds.contains(it.id) }
    }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = term.categoryLabel,
                        style = MaterialTheme.typography.labelMedium,
                        color = GoldAccent,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = term.term,
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (!term.frenchTerm.isNullOrBlank()) {
                        Text(
                            text = term.frenchTerm,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
                IconButton(onClick = onDismiss) {
                    Icon(Icons.Rounded.Close, contentDescription = "إغلاق")
                }
            }

            Surface(
                shape = RoundedCornerShape(14.dp),
                color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.45f),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "الشرح بالدارجة المغربية",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSecondaryContainer
                    )
                    Text(
                        text = term.darijaExplanation.ifBlank { term.definition },
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    if (!term.exampleDarija.isNullOrBlank()) {
                        HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))
                        Text(
                            text = term.exampleDarija,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            if (term.simpleExplanation.isNotBlank()) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = "التعريف القانوني المبسط",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = term.simpleExplanation,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            if (relatedArticles.isNotEmpty()) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "مواد مرتبطة بهذا المصطلح",
                        style = MaterialTheme.typography.labelLarge
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        relatedArticles.forEach { art ->
                            OutlinedButton(
                                onClick = {
                                    onDismiss()
                                    onOpenArticle(art.id)
                                },
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Icon(
                                    Icons.AutoMirrored.Rounded.MenuBook,
                                    contentDescription = null,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text("${art.articleNumber}: ${art.title.take(28)}")
                            }
                        }
                    }
                }
            }

            TextButton(
                onClick = {
                    onDismiss()
                    onOpenFullGlossary(term.term)
                },
                modifier = Modifier.align(Alignment.End)
            ) {
                Text("عرض في قاموس معاني القانون")
            }
        }
    }
}

@Composable
fun VoiceSearchDialog(
    audioState: AudioUiState,
    transcriptText: String?,
    onStartRecording: (String) -> Unit,
    onStopAndTranscribe: (String) -> Unit,
    onCancel: () -> Unit,
    onConfirmQuery: (String) -> Unit
) {
    var selectedLang by remember { mutableStateOf("ar-MA") }
    var editableTranscript by remember { mutableStateOf("") }
    var hasTranscript by remember { mutableStateOf(false) }

    androidx.compose.runtime.LaunchedEffect(transcriptText) {
        if (!transcriptText.isNullOrBlank()) {
            editableTranscript = transcriptText
            hasTranscript = true
        }
    }

    Dialog(onDismissRequest = onCancel) {
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 6.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "البحث الصوتي بالدارجة",
                        style = MaterialTheme.typography.titleLarge
                    )
                    IconButton(onClick = onCancel) {
                        Icon(Icons.Rounded.Close, contentDescription = "إغلاق")
                    }
                }

                Text(
                    text = "تكلم بعفوية بالدارجة المغربية أو العربية أو الفرنسية (حتى 30 ثانية)",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        "ar-MA" to "الدارجة",
                        "ar" to "العربية",
                        "fr" to "الفرنسية",
                        "auto" to "تلقائي"
                    ).forEach { (code, label) ->
                        val active = selectedLang == code
                        Surface(
                            modifier = Modifier
                                .weight(1f)
                                .height(40.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { selectedLang = code },
                            color = if (active) MaterialTheme.colorScheme.primary
                            else MaterialTheme.colorScheme.surfaceVariant,
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Text(
                                    text = label,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (active) MaterialTheme.colorScheme.onPrimary
                                    else MaterialTheme.colorScheme.onSurface
                                )
                            }
                        }
                    }
                }

                if (!hasTranscript) {
                    Box(
                        modifier = Modifier
                            .size(92.dp)
                            .clip(CircleShape)
                            .background(
                                if (audioState.isRecording) StatusRed.copy(alpha = 0.16f)
                                else MaterialTheme.colorScheme.primaryContainer
                            )
                            .clickable(enabled = !audioState.isTranscribing) {
                                if (audioState.isRecording) {
                                    onStopAndTranscribe(selectedLang)
                                } else {
                                    onStartRecording(selectedLang)
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        if (audioState.isTranscribing) {
                            CircularProgressIndicator(modifier = Modifier.size(34.dp))
                        } else {
                            Icon(
                                imageVector = if (audioState.isRecording) Icons.Rounded.Stop else Icons.Rounded.Mic,
                                contentDescription = "تسجيل الصوت",
                                tint = if (audioState.isRecording) StatusRed else MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(40.dp)
                            )
                        }
                    }

                    Text(
                        text = when {
                            audioState.isTranscribing -> "جاري تفريغ وتحليل كلامك..."
                            audioState.isRecording -> "جاري التسجيل... ${audioState.recordingSeconds} / 30 ث"
                            else -> "اضغط على الميكروفون وابدأ بالكلام"
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.Medium
                    )

                    if (audioState.isRecording) {
                        Button(
                            onClick = {
                                onStopAndTranscribe(selectedLang)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = StatusRed),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("إيقاف والبحث الآن")
                        }
                    }
                } else {
                    OutlinedTextField(
                        value = editableTranscript,
                        onValueChange = { editableTranscript = it },
                        label = { Text("عدّل النص قبل البحث إذا أردت") },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 2,
                        maxLines = 4
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedButton(
                            onClick = { hasTranscript = false },
                            modifier = Modifier.weight(1f).height(48.dp)
                        ) {
                            Text("إعادة التسجيل")
                        }
                        Button(
                            onClick = { onConfirmQuery(editableTranscript.trim()) },
                            enabled = editableTranscript.isNotBlank(),
                            modifier = Modifier.weight(1f).height(48.dp)
                        ) {
                            Text("بحث الآن")
                        }
                    }
                }

                if (!audioState.voiceError.isNullOrBlank()) {
                    Text(
                        text = audioState.voiceError,
                        style = MaterialTheme.typography.bodySmall,
                        color = StatusRed
                    )
                }

                if (!hasTranscript && !audioState.isRecording && !audioState.isTranscribing) {
                    TextButton(onClick = {
                        hasTranscript = true
                        editableTranscript = ""
                    }) {
                        Text("أو اكتب سؤالك يدوياً")
                    }
                }
            }
        }
    }
}

@Composable
fun ArticleActionRow(
    isSaved: Boolean,
    onSaveToggle: () -> Unit,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    onOfficialSource: () -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        OutlinedButton(
            onClick = onSaveToggle,
            modifier = Modifier.weight(1f).height(48.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Icon(
                imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                contentDescription = null,
                modifier = Modifier.size(18.dp)
            )
            Spacer(Modifier.width(4.dp))
            Text(if (isSaved) "محفوظة" else "احفظ", maxLines = 1)
        }
        OutlinedButton(
            onClick = onCopy,
            modifier = Modifier.weight(1f).height(48.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(4.dp))
            Text("انسخ", maxLines = 1)
        }
        OutlinedButton(
            onClick = onShare,
            modifier = Modifier.weight(1f).height(48.dp),
            shape = RoundedCornerShape(12.dp)
        ) {
            Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(4.dp))
            Text("شارك", maxLines = 1)
        }
    }
    Spacer(Modifier.height(8.dp))
    OutlinedButton(
        onClick = onOfficialSource,
        modifier = Modifier.fillMaxWidth().height(48.dp),
        shape = RoundedCornerShape(12.dp)
    ) {
        Icon(Icons.Rounded.Verified, contentDescription = null, tint = StatusGreen, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(6.dp))
        Text("فتح المصدر الرسمي (الجريدة الرسمية)")
        Spacer(Modifier.width(4.dp))
        Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
    }
}
