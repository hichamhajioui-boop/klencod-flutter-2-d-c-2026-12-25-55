package ma.qanouni.app.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.BookmarkAdded
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CloudDownload
import androidx.compose.material.icons.rounded.HistoryEdu
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.OfflinePin
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.VoiceTarget
import ma.qanouni.app.ui.components.LawStatusLabel
import ma.qanouni.app.ui.components.OfflineAvailableLabel
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusGreen
import ma.qanouni.app.util.SearchUtils

@Composable
fun LibraryScreen(
    uiState: MainUiState,
    onCategorySelected: (String?) -> Unit,
    onQueryChanged: (String) -> Unit,
    onVoiceSearch: (VoiceTarget) -> Unit,
    onOpenLaw: (String) -> Unit,
    onToggleFollowLaw: (String) -> Unit,
    onDownloadLawOffline: (String) -> Unit,
    onOpenWhatChanged: (String?) -> Unit,
    onOpenGlossary: () -> Unit,
    onOpenSources: () -> Unit
) {
    var offlineOnly by remember { mutableStateOf(false) }

    val filteredLaws = remember(
        uiState.laws,
        uiState.libraryCategoryFilter,
        uiState.libraryQuery,
        offlineOnly,
        uiState.offlinePacks
    ) {
        val normQ = SearchUtils.normalizeArabic(uiState.libraryQuery)
        uiState.laws.filter { law ->
            val matchesCat = uiState.libraryCategoryFilter.isNullOrBlank() ||
                law.categoryId == uiState.libraryCategoryFilter
            val matchesOffline = !offlineOnly || uiState.offlinePacks.containsKey(law.id)
            val matchesQuery = normQ.isBlank() ||
                SearchUtils.normalizeArabic("${law.titleAr} ${law.titleFr} ${law.summaryAr} ${law.officialReference}")
                    .contains(normQ)
            matchesCat && matchesOffline && matchesQuery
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
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("مكتبة القوانين المغربية", style = MaterialTheme.typography.headlineMedium)
                        Text(
                            "نصوص موطدة من الجريدة الرسمية (${uiState.laws.size} قانوناً • ${uiState.articles.size} مادة)",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedButton(
                        onClick = onOpenGlossary,
                        modifier = Modifier.weight(1f).height(44.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Rounded.HistoryEdu, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("معاني القانون", maxLines = 1)
                    }
                    OutlinedButton(
                        onClick = onOpenSources,
                        modifier = Modifier.weight(1f).height(44.dp),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Icon(Icons.Rounded.Verified, contentDescription = null, tint = StatusGreen, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("مصادرنا الرسمية", maxLines = 1)
                    }
                }
            }
        }

        item {
            OutlinedTextField(
                value = uiState.libraryQuery,
                onValueChange = onQueryChanged,
                placeholder = { Text("ابحث باسم القانون أو الرقم الرسمي (مثلاً 65.99 أو الكراء)...") },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                trailingIcon = {
                    IconButton(onClick = { onVoiceSearch(VoiceTarget.LIBRARY) }) {
                        Icon(Icons.Rounded.Mic, contentDescription = "بحث صوتي", tint = GoldAccent)
                    }
                },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Offline filter + Category Horizontal Filter Strip
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        selected = offlineOnly,
                        onClick = { offlineOnly = !offlineOnly },
                        label = { Text("المحملة دون إنترنت (${uiState.offlinePacks.size})") },
                        leadingIcon = {
                            Icon(
                                Icons.Rounded.OfflinePin,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    )
                }
                item {
                    FilterChip(
                        selected = uiState.libraryCategoryFilter.isNullOrBlank(),
                        onClick = { onCategorySelected(null) },
                        label = { Text("كل التصنيفات (${uiState.categories.size})") }
                    )
                }
                items(uiState.categories, key = { it.id }) { cat ->
                    FilterChip(
                        selected = uiState.libraryCategoryFilter == cat.id,
                        onClick = {
                            onCategorySelected(if (uiState.libraryCategoryFilter == cat.id) null else cat.id)
                        },
                        label = { Text(cat.nameAr) }
                    )
                }
            }
        }

        if (filteredLaws.isEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("لا توجد قوانين مطابقة لهذا الفلتر", style = MaterialTheme.typography.titleMedium)
                        TextButton(onClick = {
                            offlineOnly = false
                            onCategorySelected(null)
                            onQueryChanged("")
                        }) {
                            Text("إعادة ضبط الفلاتر")
                        }
                    }
                }
            }
        }

        items(filteredLaws, key = { it.id }) { law ->
            val category = uiState.categories.firstOrNull { it.id == law.categoryId }
            val articleCount = uiState.articles.count { it.lawId == law.id }
            val isOffline = uiState.offlinePacks.containsKey(law.id)
            val isFollowing = uiState.followedLawIds.contains(law.id)
            val hasUpdates = uiState.legalUpdates.any { it.lawId == law.id } ||
                uiState.lawVersions.any { it.lawId == law.id }
            val readingPos = uiState.readingPositions[law.id]

            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onOpenLaw(law.id) },
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = category?.nameAr.orEmpty(),
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldAccent,
                            fontWeight = FontWeight.Bold
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            if (isOffline) OfflineAvailableLabel()
                            LawStatusLabel(law.statusEnum)
                        }
                    }

                    Text(
                        text = law.titleAr,
                        style = MaterialTheme.typography.titleLarge
                    )
                    if (law.titleFr.isNotBlank()) {
                        Text(
                            text = law.titleFr,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        text = law.summaryAr,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis
                    )

                    Text(
                        text = "${law.officialReference} • النشر: ${law.publicationDate} • آخر تحديث: ${law.lastUpdatedAt}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    if (readingPos != null && readingPos.progressPct > 2f) {
                        Text(
                            text = "تابعت القراءة حتى ${readingPos.progressPct.toInt()}% (${readingPos.articleNumber ?: ""})",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Button(
                            onClick = { onOpenLaw(law.id) },
                            modifier = Modifier.weight(1f).height(48.dp),
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.MenuBook, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("اقرأ القانون ($articleCount)", maxLines = 1)
                        }

                        IconButton(
                            onClick = { onToggleFollowLaw(law.id) },
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(
                                imageVector = if (isFollowing) Icons.Rounded.NotificationsActive else Icons.Rounded.NotificationsOff,
                                contentDescription = if (isFollowing) "متابَع" else "تابع هذا القانون",
                                tint = if (isFollowing) GoldAccent else MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }

                        IconButton(
                            onClick = { onDownloadLawOffline(law.id) },
                            modifier = Modifier.size(48.dp)
                        ) {
                            Icon(
                                imageVector = if (isOffline) Icons.Rounded.CheckCircle else Icons.Rounded.CloudDownload,
                                contentDescription = "حفظ للقراءة دون إنترنت",
                                tint = if (isOffline) StatusGreen else MaterialTheme.colorScheme.primary
                            )
                        }
                    }

                    if (hasUpdates) {
                        TextButton(
                            onClick = { onOpenWhatChanged(law.id) },
                            contentPadding = PaddingValues(0.dp)
                        ) {
                            Icon(Icons.Rounded.BookmarkAdded, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("عرض ما تغيّر في هذا القانون")
                        }
                    }
                }
            }
        }
    }
}
