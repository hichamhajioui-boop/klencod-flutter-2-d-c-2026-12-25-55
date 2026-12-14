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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.VoiceTarget
import ma.qanouni.app.ui.components.LegalDisclaimerCard
import ma.qanouni.app.ui.theme.GoldAccent

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AssistantScreen(
    uiState: MainUiState,
    onBack: () -> Unit,
    onSendQuestion: (String) -> Unit,
    onVoiceAsk: (VoiceTarget) -> Unit,
    onOpenArticle: (String) -> Unit
) {
    var input by remember { mutableStateOf("") }

    val quickPrompts = remember {
        listOf(
            "فصلني المشغل فجأة بدون جلسة استماع، ما هي حقوقي؟",
            "كم الحد الأقصى لزيادة الكراء والضمانة في القانون 67.12؟",
            "كيف أطلب النفقة والحضانة في حالة الشقاق؟",
            "ما هي حقوقي عند شراء منتوج معيب عبر الإنترنت؟"
        )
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
                Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = GoldAccent)
                Spacer(Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("المساعد القانوني الموثق", style = MaterialTheme.typography.titleMedium)
                    Text(
                        "يجيب حصرياً من النصوص الرسمية المتوفرة في التطبيق",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        LazyColumn(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                LegalDisclaimerCard(uiState.disclaimerAr)
            }

            if (uiState.assistantMessages.isEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            "اطرح سؤالك بالدارجة أو العربية الفصحى، أو اختر موقفاً للبدء:",
                            style = MaterialTheme.typography.titleMedium
                        )
                        quickPrompts.forEach { prompt ->
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onSendQuestion(prompt) },
                                shape = RoundedCornerShape(14.dp),
                                color = MaterialTheme.colorScheme.surface,
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                            ) {
                                Text(
                                    text = prompt,
                                    style = MaterialTheme.typography.bodyMedium,
                                    modifier = Modifier.padding(14.dp)
                                )
                            }
                        }
                    }
                }
            }

            items(uiState.assistantMessages, key = { it.id }) { msg ->
                val isUser = msg.role == "user"
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(
                        containerColor = if (isUser) {
                            MaterialTheme.colorScheme.primaryContainer
                        } else {
                            MaterialTheme.colorScheme.surface
                        }
                    ),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = if (isUser) "سؤالك" else "المساعد القانوني الموثق",
                            style = MaterialTheme.typography.labelMedium,
                            color = GoldAccent,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = msg.content,
                            style = MaterialTheme.typography.bodyLarge
                        )

                        if (!isUser) {
                            Text(
                                text = "تنبيه: ${uiState.disclaimerAr}",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }

                        val steps = if (msg.citedArticleIds.isNotEmpty()) {
                            msg.structured?.practicalSteps.orEmpty()
                        } else {
                            emptyList()
                        }
                        if (steps.isNotEmpty()) {
                            Text("خطوات عملية:", style = MaterialTheme.typography.labelLarge)
                            steps.forEachIndexed { idx, step ->
                                Text(
                                    text = "${idx + 1}. $step",
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                        }

                        if (msg.citedArticleIds.isNotEmpty()) {
                            Text(
                                "المواد القانونية المعتمدة:",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                msg.citedArticleIds.forEach { artId ->
                                    val art = uiState.articles.firstOrNull { it.id == artId }
                                    if (art != null) {
                                        OutlinedButton(
                                            onClick = { onOpenArticle(art.id) },
                                            shape = RoundedCornerShape(10.dp)
                                        ) {
                                            Icon(
                                                Icons.AutoMirrored.Rounded.MenuBook,
                                                contentDescription = null,
                                                modifier = Modifier.size(16.dp)
                                            )
                                            Spacer(Modifier.width(4.dp))
                                            Text("${art.articleNumber}: ${art.title.take(24)}")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (uiState.assistantLoading) {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        CircularProgressIndicator(modifier = Modifier.size(20.dp))
                        Text("جاري البحث في النصوص الرسمية وصياغة الإجابة...")
                    }
                }
            }
        }

        Surface(color = MaterialTheme.colorScheme.surface, tonalElevation = 4.dp) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(
                    onClick = { onVoiceAsk(VoiceTarget.ASSISTANT) },
                    modifier = Modifier.size(48.dp)
                ) {
                    Icon(Icons.Rounded.Mic, contentDescription = "اسأل بالصوت", tint = GoldAccent)
                }
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    placeholder = { Text("اكتب سؤالك هنا...") },
                    modifier = Modifier.weight(1f),
                    maxLines = 3,
                    shape = RoundedCornerShape(14.dp)
                )
                IconButton(
                    onClick = {
                        val q = input.trim()
                        if (q.isNotBlank()) {
                            input = ""
                            onSendQuestion(q)
                        }
                    },
                    enabled = input.isNotBlank() && !uiState.assistantLoading,
                    modifier = Modifier.size(48.dp)
                ) {
                    Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = "إرسال")
                }
            }
        }
    }
}
