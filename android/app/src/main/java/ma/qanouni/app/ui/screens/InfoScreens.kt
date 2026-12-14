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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Balance
import androidx.compose.material.icons.rounded.Policy
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import ma.qanouni.app.BuildConfig
import ma.qanouni.app.ui.components.LegalDisclaimerCard
import ma.qanouni.app.ui.components.openSafeExternalUrl
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusGreen

@Composable
fun PrivacyPolicyScreen(
    onBack: () -> Unit
) {
    val sections = listOf(
        "1. البيانات التي نجمعها" to
            "يمكنك تصفح القوانين والمدونات وقاموس «معاني القانون» والعمل دون إنترنت بدون إنشاء حساب. عند اختيارك تسجيل الدخول عبر Firebase Authentication، نحفظ فقط معرف الحساب والبريد الإلكتروني والمواد التي تحفظها أو القوانين التي تتابعها لمزامنتها عبر أجهزتك.",
        "2. البحث الصوتي والميكروفون" to
            "يُستخدم إذن الميكروفون (RECORD_AUDIO) حصرياً عند ضغطك على زر البحث الصوتي بالدارجة. يُرسل المقطع الصوتي مؤقتاً لتفريغه إلى نص ولا يتم الاحتفاظ بأي تسجيلات صوتية على خوادمنا بعد تحويلها.",
        "3. الإشعارات (FCM)" to
            "تُستخدم خدمة Firebase Cloud Messaging لإرسال تنبيهات محدودة ومنضبطة حول التعديلات القانونية المهمة في القوانين التي اخترت متابعتها. يمكنك تعطيل الإشعارات أو حصرها داخل التطبيق في أي وقت من شاشة «حسابي».",
        "4. التخزين المحلي دون إنترنت" to
            "يحتفظ التطبيق بنسخة القوانين التي تحمّلها وموضع القراءة وتفضيلات المظهر والخط محلياً على جهازك فقط. يمكنك حذف أي حزمة محملة أو تفريغ الذاكرة بالكامل من تبويب «المحفوظات».",
        "5. مشاركة البيانات وحذف الحساب" to
            "لا يبيع تطبيق «قانوني» بياناتك ولا يشاركها مع شبكات إعلانية. يمكنك في أي وقت حذف حسابك وجميع محفوظاتك وقوانينك المتابَعة نهائياً عبر زر «حذف الحساب والبيانات» داخل شاشة «حسابي»، كما يمكنك مسح المحتوى المحمّل محلياً دون تسجيل دخول."
    )

    Column(modifier = Modifier.fillMaxSize()) {
        Surface(color = MaterialTheme.colorScheme.surface, tonalElevation = 2.dp) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "رجوع")
                }
                Icon(Icons.Rounded.Policy, contentDescription = null, tint = GoldAccent)
                Spacer(Modifier.width(8.dp))
                Text("سياسة الخصوصية", style = MaterialTheme.typography.titleLarge)
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Text(
                    "يلتزم تطبيق «قانوني» بحماية خصوصية المستخدمين وشفافية معالجة البيانات وفق المعايير المعمول بها في المغرب ومتطلبات Google Play.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            sections.forEach { (title, body) ->
                item {
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.primary)
                            Text(body, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun AboutScreen(
    disclaimerAr: String,
    lastReviewDate: String,
    onBack: () -> Unit
) {
    Column(modifier = Modifier.fillMaxSize()) {
        Surface(color = MaterialTheme.colorScheme.surface, tonalElevation = 2.dp) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "رجوع")
                }
                Icon(Icons.Rounded.Balance, contentDescription = null, tint = GoldAccent)
                Spacer(Modifier.width(8.dp))
                Text("من نحن", style = MaterialTheme.typography.titleLarge)
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Card(
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("تطبيق «قانوني» — القانون المغربي بلغة واضحة", style = MaterialTheme.typography.headlineMedium)
                        Text(
                            "الإصدار ${BuildConfig.VERSION_NAME} (Android Native)",
                            style = MaterialTheme.typography.labelLarge,
                            color = GoldAccent
                        )
                        Text(
                            "«قانوني» مبادرة معرفية مغربية تهدف إلى تقريب النصوص التشريعية والتنظيمية الرسمية من المواطن والمقاولة، مع ربط كل مادة بالنص الرسمي المنشور في الجريدة الرسمية وتقديم شرح مبسط وبالدارجة المغربية وقراءة صوتية ميسّرة.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        if (lastReviewDate.isNotBlank()) {
                            Text(
                                "آخر مراجعة موثقة للنصوص: $lastReviewDate",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }

            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("الحياد القانوني وحدود المسؤولية", style = MaterialTheme.typography.titleMedium)
                        Text(
                            "لا يُعد تطبيق «قانوني» جهة حكومية ولا مكتب استشارات قانونية، كما لا يغني عن استشارة محامٍ بهيئة المحامين عند مباشرة المساطر القضائية أو النزاعات الفردية.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }

            item {
                LegalDisclaimerCard(disclaimerAr)
            }
        }
    }
}

@Composable
fun SourcesScreen(
    lastReviewDate: String,
    onBack: () -> Unit,
    onShowMessage: (String) -> Unit
) {
    val context = LocalContext.current
    val officialLinks = listOf(
        Triple(
            "الأمانة العامة للحكومة — الجريدة الرسمية",
            "المصدر المرجعي الأول للنصوص القانونية والمراسيم المنشورة في الجريدة الرسمية للمملكة المغربية.",
            "https://www.sgg.gov.ma/arabe/Legislation/BulletinOfficiel.aspx"
        ),
        Triple(
            "بوابة العدالة — وزارة العدل المغربية",
            "المدونات القانونية الموطدة ومشاريع القوانين والمنصة التشريعية الرسمية.",
            "https://adala.justice.gov.ma"
        ),
        Triple(
            "مديرية المطبعة الرسمية",
            "الأرشيف الرسمي للأعداد والظهائر والقوانين التنظيمية الصادرة بالمملكة.",
            "https://www.sgg.gov.ma"
        )
    )

    Column(modifier = Modifier.fillMaxSize()) {
        Surface(color = MaterialTheme.colorScheme.surface, tonalElevation = 2.dp) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "رجوع")
                }
                Icon(Icons.Rounded.Verified, contentDescription = null, tint = StatusGreen)
                Spacer(Modifier.width(8.dp))
                Text("مصادرنا الرسمية", style = MaterialTheme.typography.titleLarge)
            }
        }

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("منهجية التوثيق في «قانوني»", style = MaterialTheme.typography.titleLarge)
                        Text(
                            "• نعتمد حصرياً على النصوص الرسمية الصادرة في الجريدة الرسمية والنصوص الموطدة الرسمية.\n• يُعرض كل فصل أو مادة مصحوباً برقم النص الرسمي وتاريخ النشر وحالته (ساري / معدّل / ملغى).\n• عند تعديل أي نص نحتفظ بالنسخة السابقة في الأرشيف لتوضيح ما تغيّر دون تقديم نصوص قديمة كأنها سارية.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        if (lastReviewDate.isNotBlank()) {
                            Text(
                                "تاريخ آخر تحيين ومراجعة: $lastReviewDate",
                                style = MaterialTheme.typography.labelLarge,
                                color = StatusGreen
                            )
                        }
                    }
                }
            }

            officialLinks.forEach { (title, desc, url) ->
                item {
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
                    ) {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(title, style = MaterialTheme.typography.titleMedium)
                            Text(desc, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            OutlinedButton(
                                onClick = { openSafeExternalUrl(context, url, onShowMessage) },
                                modifier = Modifier.fillMaxWidth().height(46.dp)
                            ) {
                                Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("زيارة البوابة الرسمية")
                            }
                        }
                    }
                }
            }
        }
    }
}
