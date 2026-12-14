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
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.EditNote
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.OfflinePin
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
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
import androidx.compose.ui.unit.dp
import ma.qanouni.app.model.NotificationPreferenceMode
import ma.qanouni.app.model.SavedArticle
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.components.formatStorageSize
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusGreen
import ma.qanouni.app.ui.theme.StatusRed

@Composable
fun SavedScreen(
    uiState: MainUiState,
    onOpenArticle: (String) -> Unit,
    onOpenLaw: (String) -> Unit,
    onRemoveSavedArticle: (String) -> Unit,
    onUpdateSavedMeta: (String, String, String) -> Unit,
    onToggleFollowLaw: (String) -> Unit,
    onRemoveOfflineLaw: (String) -> Unit,
    onClearAllOffline: () -> Unit,
    onChangeNotificationMode: (NotificationPreferenceMode) -> Unit,
    onOpenWhatChanged: () -> Unit
) {
    var selectedFolder by remember { mutableStateOf<String?>(null) }
    var editingSaved by remember { mutableStateOf<SavedArticle?>(null) }

    val filteredSaved = remember(uiState.savedArticles, selectedFolder) {
        if (selectedFolder.isNullOrBlank()) uiState.savedArticles
        else uiState.savedArticles.filter { (it.folder ?: "عام") == selectedFolder }
    }

    val followedLawObjects = remember(uiState.followedLaws, uiState.laws) {
        val ids = uiState.followedLawIds
        uiState.laws.filter { ids.contains(it.id) }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Text("المحفوظات وإدارة الأوفلاين", style = MaterialTheme.typography.headlineMedium)
        }

        // Section 1: Saved Articles & Folders
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "المواد المحفوظة (${uiState.savedArticles.size})",
                    style = MaterialTheme.typography.titleLarge
                )
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    item {
                        FilterChip(
                            selected = selectedFolder == null,
                            onClick = { selectedFolder = null },
                            label = { Text("الكل") }
                        )
                    }
                    items(uiState.savedFolders) { folder ->
                        FilterChip(
                            selected = selectedFolder == folder,
                            onClick = { selectedFolder = if (selectedFolder == folder) null else folder },
                            label = { Text(folder) }
                        )
                    }
                }
            }
        }

        if (filteredSaved.isEmpty()) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "لا توجد مواد محفوظة في هذا المجلد بعد. يمكنك حفظ أي مادة من صفحة القراءة.",
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(16.dp)
                    )
                }
            }
        } else {
            items(filteredSaved, key = { it.id }) { item ->
                val art = uiState.articles.firstOrNull { it.id == item.articleId }
                val law = art?.let { a -> uiState.laws.firstOrNull { it.id == a.lawId } }
                if (art != null) {
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onOpenArticle(art.id) },
                        shape = RoundedCornerShape(14.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    "${item.folder ?: "عام"} • ${art.articleNumber}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = GoldAccent,
                                    fontWeight = FontWeight.Bold
                                )
                                Row {
                                    IconButton(
                                        onClick = { editingSaved = item },
                                        modifier = Modifier.size(40.dp)
                                    ) {
                                        Icon(Icons.Rounded.EditNote, contentDescription = "تعديل الملاحظة")
                                    }
                                    IconButton(
                                        onClick = { onRemoveSavedArticle(art.id) },
                                        modifier = Modifier.size(40.dp)
                                    ) {
                                        Icon(Icons.Rounded.Delete, contentDescription = "حذف", tint = StatusRed)
                                    }
                                }
                            }
                            Text(art.title, style = MaterialTheme.typography.titleMedium)
                            if (law != null) {
                                Text(
                                    law.titleAr,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            if (!item.note.isNullOrBlank()) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant,
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        "ملاحظتك: ${item.note}",
                                        style = MaterialTheme.typography.bodySmall,
                                        modifier = Modifier.padding(8.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Section 2: Followed Laws & Restrained Alerts
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "تنبيهات القوانين المتابَعة (${followedLawObjects.size})",
                        style = MaterialTheme.typography.titleLarge
                    )
                    TextButton(onClick = onOpenWhatChanged) {
                        Text("ما تغيّر؟")
                    }
                }

                if (followedLawObjects.isEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            "لم تتابع أي قانون بعد. اضغط «تابع القانون» في المكتبة لتصلك تنبيهات التعديلات المهمة.",
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    followedLawObjects.forEach { law ->
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp)
                                .clickable { onOpenLaw(law.id) },
                            shape = RoundedCornerShape(14.dp),
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Rounded.NotificationsActive, contentDescription = null, tint = GoldAccent)
                                Spacer(Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(law.titleAr, style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        "آخر تحديث: ${law.lastUpdatedAt}",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                TextButton(onClick = { onToggleFollowLaw(law.id) }) {
                                    Text("إلغاء")
                                }
                            }
                        }
                    }
                }

                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("وتيرة إشعارات التحديثات", style = MaterialTheme.typography.titleMedium)
                        NotificationPreferenceMode.entries.forEach { mode ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onChangeNotificationMode(mode) }
                                    .padding(vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                RadioButton(
                                    selected = uiState.notificationMode == mode,
                                    onClick = { onChangeNotificationMode(mode) }
                                )
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(mode.titleAr, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                    Text(
                                        mode.descriptionAr,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Section 3: Offline Storage Management
        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Storage, contentDescription = null, tint = StatusGreen)
                        Text("إدارة التخزين دون إنترنت", style = MaterialTheme.typography.titleLarge)
                    }
                    Text(
                        "المساحة المستخدمة للمحتوى المحمّل: ${formatStorageSize(uiState.offlineStorageBytes)}",
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        "القوانين المحمّلة يدوياً (${uiState.offlinePacks.size}):",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    uiState.offlinePacks.values.forEach { pack ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Rounded.OfflinePin, contentDescription = null, tint = StatusGreen, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(8.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(pack.law.titleAr, style = MaterialTheme.typography.bodyMedium)
                                Text(
                                    "${pack.articles.size} مادة • حُفظ في ${pack.downloadedAt.take(10)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            IconButton(onClick = { onRemoveOfflineLaw(pack.law.id) }) {
                                Icon(Icons.Rounded.Delete, contentDescription = "حذف النسخة", tint = StatusRed)
                            }
                        }
                    }

                    if (uiState.offlinePacks.isNotEmpty()) {
                        OutlinedButton(
                            onClick = onClearAllOffline,
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Text("حذف كل المحتوى المحمّل", color = StatusRed)
                        }
                    }
                }
            }
        }
    }

    editingSaved?.let { savedItem ->
        var folder by remember(savedItem) { mutableStateOf(savedItem.folder ?: "عام") }
        var note by remember(savedItem) { mutableStateOf(savedItem.note.orEmpty()) }
        AlertDialog(
            onDismissRequest = { editingSaved = null },
            title = { Text("تعديل المجلد والملاحظة") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(uiState.savedFolders) { f ->
                            FilterChip(
                                selected = folder == f,
                                onClick = { folder = f },
                                label = { Text(f) }
                            )
                        }
                    }
                    OutlinedTextField(
                        value = note,
                        onValueChange = { note = it },
                        label = { Text("ملاحظتك الشخصية") },
                        minLines = 3,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(onClick = {
                    onUpdateSavedMeta(savedItem.articleId, folder, note)
                    editingSaved = null
                }) {
                    Text("حفظ")
                }
            },
            dismissButton = {
                TextButton(onClick = { editingSaved = null }) { Text("إلغاء") }
            }
        )
    }
}
