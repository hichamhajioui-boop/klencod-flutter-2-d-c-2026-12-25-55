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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Search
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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.components.copyToClipboard
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.util.SearchUtils

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GlossaryScreen(
    initialCategoryId: String?,
    initialSearch: String,
    uiState: MainUiState,
    onBack: () -> Unit,
    onOpenArticle: (String) -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    var selectedCategory by remember(initialCategoryId) { mutableStateOf(initialCategoryId) }
    var query by remember(initialSearch) { mutableStateOf(initialSearch) }

    val filteredTerms = remember(uiState.glossaryTerms, selectedCategory, query) {
        val normQ = SearchUtils.normalizeArabic(query)
        uiState.glossaryTerms.filter { term ->
            val catMatch = selectedCategory.isNullOrBlank() || term.categoryId == selectedCategory
            val qMatch = normQ.isBlank() || SearchUtils.normalizeArabic(
                "${term.term} ${term.aliases.joinToString(" ")} ${term.frenchTerm.orEmpty()} ${term.darijaExplanation} ${term.simpleExplanation}"
            ).contains(normQ)
            catMatch && qMatch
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
                    Text("معاني القانون (القاموس بالدارجة)", style = MaterialTheme.typography.titleLarge)
                    Text(
                        "${uiState.glossaryTerms.size} مصطلحاً قانونياً مشروحاً بالدارجة والمثال العملي",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    placeholder = { Text("ابحث بمصطلح فصيح أو بالدارجة (مثلاً: الكونسطا، الباترون، الشقاق)...") },
                    leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
            }

            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    item {
                        FilterChip(
                            selected = selectedCategory == null,
                            onClick = { selectedCategory = null },
                            label = { Text("الكل (${uiState.glossaryTerms.size})") }
                        )
                    }
                    items(uiState.glossaryCategories, key = { it.id }) { cat ->
                        FilterChip(
                            selected = selectedCategory == cat.id,
                            onClick = {
                                selectedCategory = if (selectedCategory == cat.id) null else cat.id
                            },
                            label = { Text(cat.label) }
                        )
                    }
                }
            }

            items(filteredTerms, key = { it.id }) { term ->
                Card(
                    shape = RoundedCornerShape(16.dp),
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
                            Column(modifier = Modifier.weight(1f)) {
                                Text(term.categoryLabel, style = MaterialTheme.typography.labelMedium, color = GoldAccent)
                                Text(term.term, style = MaterialTheme.typography.titleLarge)
                                if (!term.frenchTerm.isNullOrBlank()) {
                                    Text(
                                        term.frenchTerm,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            IconButton(onClick = {
                                copyToClipboard(
                                    context,
                                    term.term,
                                    "${term.term}\nبالدارجة: ${term.darijaExplanation}\nالتعريف: ${term.simpleExplanation}",
                                    onShowMessage
                                )
                            }) {
                                Icon(Icons.Rounded.ContentCopy, contentDescription = "نسخ التعريف")
                            }
                        }

                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = MaterialTheme.colorScheme.secondaryContainer.copy(alpha = 0.45f),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("بالدارجة:", style = MaterialTheme.typography.labelLarge)
                                Text(term.darijaExplanation.ifBlank { term.definition }, style = MaterialTheme.typography.bodyMedium)
                                if (!term.exampleDarija.isNullOrBlank()) {
                                    Text(
                                        term.exampleDarija,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }

                        if (term.simpleExplanation.isNotBlank()) {
                            Text(
                                "التعريف القانوني: ${term.simpleExplanation}",
                                style = MaterialTheme.typography.bodySmall
                            )
                        }

                        if (term.relatedArticleIds.isNotEmpty()) {
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                term.relatedArticleIds.forEach { artId ->
                                    val art = uiState.articles.firstOrNull { it.id == artId }
                                    if (art != null) {
                                        OutlinedButton(onClick = { onOpenArticle(art.id) }) {
                                            Icon(Icons.AutoMirrored.Rounded.MenuBook, contentDescription = null, modifier = Modifier.size(16.dp))
                                            Spacer(Modifier.width(4.dp))
                                            Text(art.articleNumber)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
