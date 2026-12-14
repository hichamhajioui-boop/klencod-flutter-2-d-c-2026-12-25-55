package ma.qanouni.app.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CompareArrows
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.components.UpdateImportanceLabel
import ma.qanouni.app.ui.components.openSafeExternalUrl
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusGreen
import ma.qanouni.app.ui.theme.StatusRed
import ma.qanouni.app.util.DiffKind
import ma.qanouni.app.util.TextDiff

@Composable
fun WhatChangedScreen(
    initialLawId: String?,
    uiState: MainUiState,
    onBack: () -> Unit,
    onMarkAllSeen: () -> Unit,
    onOpenLaw: (String) -> Unit,
    onToggleFollowLaw: (String) -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    var filterMode by remember(initialLawId) {
        mutableStateOf(if (initialLawId != null) "law" else "all")
    }
    var sideBySide by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        onMarkAllSeen()
    }

    val versions = remember(uiState.lawVersions, filterMode, initialLawId, uiState.followedLawIds) {
        uiState.lawVersions.filter { ver ->
            when (filterMode) {
                "law" -> ver.lawId == initialLawId
                "followed" -> uiState.followedLawIds.contains(ver.lawId)
                else -> true
            }
        }
    }

    val updates = remember(uiState.legalUpdates, filterMode, initialLawId, uiState.followedLawIds) {
        uiState.legalUpdates.filter { up ->
            when (filterMode) {
                "law" -> up.lawId == initialLawId
                "followed" -> uiState.followedLawIds.contains(up.lawId)
                "major" -> up.importanceEnum.apiValue == "major"
                else -> true
            }
        }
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
                    Text("ما تغيّر؟ وأرشيف التعديلات", style = MaterialTheme.typography.titleLarge)
                    Text(
                        "مقارنة واضحة بين الصيغة القديمة والنص المعدّل",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                IconButton(onClick = { sideBySide = !sideBySide }) {
                    Icon(Icons.Rounded.CompareArrows, contentDescription = "تبديل طريقة العرض")
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = filterMode == "all",
                        onClick = { filterMode = "all" },
                        label = { Text("الكل") }
                    )
                    FilterChip(
                        selected = filterMode == "followed",
                        onClick = { filterMode = "followed" },
                        label = { Text("المتابَعة") }
                    )
                    FilterChip(
                        selected = filterMode == "major",
                        onClick = { filterMode = "major" },
                        label = { Text("الجوهرية") }
                    )
                }
            }

            if (updates.isNotEmpty()) {
                item {
                    Text("مستجدات التشريع (${updates.size})", style = MaterialTheme.typography.titleMedium)
                }
                items(updates, key = { it.id }) { update ->
                    val law = uiState.laws.firstOrNull { it.id == update.lawId }
                    val isFollowing = uiState.followedLawIds.contains(update.lawId)
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                UpdateImportanceLabel(update.importanceEnum)
                                Text(update.publishedAt, style = MaterialTheme.typography.bodySmall)
                            }
                            Text(update.title, style = MaterialTheme.typography.titleMedium)
                            if (law != null) {
                                Text(law.titleAr, style = MaterialTheme.typography.labelMedium, color = GoldAccent)
                            }
                            Text(update.changeSummary, style = MaterialTheme.typography.bodySmall)
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                if (law != null) {
                                    TextButton(onClick = { onOpenLaw(law.id) }) {
                                        Text("فتح القانون")
                                    }
                                }
                                TextButton(onClick = { onToggleFollowLaw(update.lawId) }) {
                                    Icon(
                                        if (isFollowing) Icons.Rounded.CheckCircle else Icons.Rounded.NotificationsActive,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(if (isFollowing) "متابَع" else "تابع القانون")
                                }
                            }
                        }
                    }
                }
            }

            item {
                Text("مقارنة النسخة القديمة والجديدة (${versions.size})", style = MaterialTheme.typography.titleMedium)
            }

            items(versions, key = { it.id }) { ver ->
                val law = uiState.laws.firstOrNull { it.id == ver.lawId }
                val diffResult = remember(ver.id, ver.previousText, ver.newText) {
                    TextDiff.computeWordDiff(ver.previousText, ver.newText)
                }

                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = "${law?.titleAr.orEmpty()} • ${ver.articleNumber.orEmpty()}",
                            style = MaterialTheme.typography.labelLarge,
                            color = GoldAccent,
                            fontWeight = FontWeight.Bold
                        )
                        Text(ver.versionLabel, style = MaterialTheme.typography.titleMedium)
                        Text(ver.changeSummary, style = MaterialTheme.typography.bodySmall)
                        Text(
                            "المرجع: ${ver.officialReference} • ${ver.archivedAt} (+${diffResult.addedCount} / -${diffResult.removedCount} كلمة)",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        HorizontalDivider()

                        if (!sideBySide) {
                            val inlineDiffText = buildAnnotatedString {
                                diffResult.segments.forEach { seg ->
                                    when (seg.kind) {
                                        DiffKind.SAME -> append("${seg.text} ")
                                        DiffKind.REMOVED -> {
                                            withStyle(
                                                SpanStyle(
                                                    color = StatusRed,
                                                    background = StatusRed.copy(alpha = 0.12f),
                                                    textDecoration = TextDecoration.LineThrough
                                                )
                                            ) {
                                                append("${seg.text} ")
                                            }
                                        }
                                        DiffKind.ADDED -> {
                                            withStyle(
                                                SpanStyle(
                                                    color = StatusGreen,
                                                    background = StatusGreen.copy(alpha = 0.12f),
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            ) {
                                                append("${seg.text} ")
                                            }
                                        }
                                    }
                                }
                            }
                            Text(inlineDiffText, style = MaterialTheme.typography.bodyMedium)
                        } else {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = StatusRed.copy(alpha = 0.08f),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("النص القديم (المؤرشف):", style = MaterialTheme.typography.labelLarge, color = StatusRed)
                                    Text(ver.previousText, style = MaterialTheme.typography.bodySmall)
                                }
                            }
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = StatusGreen.copy(alpha = 0.08f),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text("النص الجديد (الساري):", style = MaterialTheme.typography.labelLarge, color = StatusGreen)
                                    Text(ver.newText, style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }

                        if (ver.sourceUrl.isNotBlank()) {
                            OutlinedButton(
                                onClick = { openSafeExternalUrl(context, ver.sourceUrl, onShowMessage) },
                                modifier = Modifier.fillMaxWidth().height(44.dp)
                            ) {
                                Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("المصدر الرسمي للتعديل")
                            }
                        }
                    }
                }
            }
        }
    }
}
