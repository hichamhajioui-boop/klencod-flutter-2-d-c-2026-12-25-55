package ma.qanouni.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.HistoryEdu
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.OfflinePin
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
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
import ma.qanouni.app.model.LawStatus
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.VoiceTarget
import ma.qanouni.app.ui.components.LawStatusLabel
import ma.qanouni.app.ui.components.OfflineAvailableLabel
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.util.SearchUtils

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SearchScreen(
    uiState: MainUiState,
    onQueryChanged: (String) -> Unit,
    onVoiceSearch: (VoiceTarget) -> Unit,
    onOpenArticle: (String) -> Unit,
    onOpenGlossaryWithQuery: (String) -> Unit
) {
    var selectedCategory by remember { mutableStateOf<String?>(null) }
    var selectedStatus by remember { mutableStateOf<String?>(null) }
    var offlineOnly by remember { mutableStateOf(false) }

    val baseArticles = remember(uiState.articles, offlineOnly, uiState.offlinePacks) {
        if (!offlineOnly) uiState.articles
        else uiState.articles.filter { uiState.offlinePacks.containsKey(it.lawId) }
    }

    val results = remember(
        uiState.searchQuery,
        baseArticles,
        uiState.laws,
        uiState.categories,
        selectedCategory,
        selectedStatus
    ) {
        SearchUtils.searchLegalCorpus(
            query = uiState.searchQuery,
            articles = baseArticles,
            laws = uiState.laws,
            categories = uiState.categories,
            categoryId = selectedCategory,
            statusFilter = selectedStatus
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("البحث القانوني الشامل", style = MaterialTheme.typography.headlineMedium)
                OutlinedTextField(
                    value = uiState.searchQuery,
                    onValueChange = onQueryChanged,
                    placeholder = { Text("ابحث بالعربية، الدارجة، أو الفرنسية...") },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                    trailingIcon = {
                        IconButton(onClick = { onVoiceSearch(VoiceTarget.SEARCH) }) {
                            Icon(Icons.Rounded.Mic, contentDescription = "بحث صوتي", tint = GoldAccent)
                        }
                    },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        // Suggestions when query is empty
        if (uiState.searchQuery.isBlank() && uiState.popularSuggestions.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("عمليات بحث شائعة:", style = MaterialTheme.typography.labelLarge)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        uiState.popularSuggestions.forEach { suggestion ->
                            Surface(
                                modifier = Modifier.clickable { onQueryChanged(suggestion) },
                                shape = RoundedCornerShape(10.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant
                            ) {
                                Text(
                                    text = suggestion,
                                    style = MaterialTheme.typography.bodySmall,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }
                }
            }
        }

        // Filters
        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        selected = offlineOnly,
                        onClick = { offlineOnly = !offlineOnly },
                        label = { Text("في المحملة فقط") },
                        leadingIcon = {
                            Icon(Icons.Rounded.OfflinePin, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    )
                }
                item {
                    FilterChip(
                        selected = selectedStatus == "active",
                        onClick = { selectedStatus = if (selectedStatus == "active") null else "active" },
                        label = { Text("السارية فقط") }
                    )
                }
                items(uiState.categories, key = { it.id }) { cat ->
                    FilterChip(
                        selected = selectedCategory == cat.id,
                        onClick = { selectedCategory = if (selectedCategory == cat.id) null else cat.id },
                        label = { Text(cat.nameAr) }
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "النتائج المطابقة (${results.size})",
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                TextButton(onClick = { onOpenGlossaryWithQuery(uiState.searchQuery) }) {
                    Icon(Icons.Rounded.HistoryEdu, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("معاني المصطلحات")
                }
            }
        }

        if (results.isEmpty()) {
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
                        Text("لم نعثر على مواد مطابقة", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "جرّب كلمات أبسط أو ابحث بصوتك بالدارجة المغربية.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        items(results, key = { it.article.id }) { res ->
            val isOffline = uiState.offlinePacks.containsKey(res.article.lawId)
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onOpenArticle(res.article.id) },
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
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${res.law?.titleAr.orEmpty()} • ${res.article.articleNumber}",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldAccent,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (isOffline) OfflineAvailableLabel()
                            LawStatusLabel(res.law?.statusEnum ?: LawStatus.ACTIVE)
                        }
                    }

                    Text(res.article.title, style = MaterialTheme.typography.titleMedium)
                    Text(
                        text = res.article.simpleExplanation.ifBlank { res.article.originalText },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}
