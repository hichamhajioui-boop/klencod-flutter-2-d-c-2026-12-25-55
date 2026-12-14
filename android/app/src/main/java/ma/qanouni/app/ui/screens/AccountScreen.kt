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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.FormatSize
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Policy
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import ma.qanouni.app.BuildConfig
import ma.qanouni.app.model.FontScale
import ma.qanouni.app.model.NotificationPreferenceMode
import ma.qanouni.app.model.ThemeMode
import ma.qanouni.app.ui.MainUiState
import ma.qanouni.app.ui.theme.GoldAccent
import ma.qanouni.app.ui.theme.StatusAmber
import ma.qanouni.app.ui.theme.StatusGreen
import ma.qanouni.app.ui.theme.StatusRed

@Composable
fun AccountScreen(
    uiState: MainUiState,
    onSignInEmail: (String, String) -> Unit,
    onRegisterEmail: (String, String, String) -> Unit,
    onGoogleSignInClick: () -> Unit,
    onPasswordReset: (String) -> Unit,
    onResendVerification: () -> Unit,
    onSignOut: () -> Unit,
    onDeleteAccount: () -> Unit,
    onClearLocalData: () -> Unit,
    onThemeModeChange: (ThemeMode) -> Unit,
    onFontScaleChange: (FontScale) -> Unit,
    onNotificationModeChange: (NotificationPreferenceMode) -> Unit,
    onRequestNotificationPermission: () -> Unit,
    onOpenPrivacyPolicy: () -> Unit,
    onOpenAbout: () -> Unit,
    onOpenSources: () -> Unit
) {
    var isRegisterMode by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showDeleteAccountDialog by remember { mutableStateOf(false) }
    var showClearLocalDialog by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Text("الحساب والإعدادات", style = MaterialTheme.typography.headlineMedium)
        }

        // Auth Card
        item {
            Card(
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    val user = uiState.user
                    if (user != null) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Icon(
                                Icons.Rounded.AccountCircle,
                                contentDescription = null,
                                tint = GoldAccent,
                                modifier = Modifier.size(48.dp)
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(user.displayName, style = MaterialTheme.typography.titleLarge)
                                Text(
                                    user.email,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                Text(
                                    if (user.emailVerified) "البريد الإلكتروني مؤكّد" else "يرجى تأكيد البريد الإلكتروني",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (user.emailVerified) StatusGreen else StatusAmber
                                )
                            }
                        }

                        if (!user.emailVerified) {
                            TextButton(onClick = onResendVerification) {
                                Text("إعادة إرسال رابط التأكيد")
                            }
                        }

                        OutlinedButton(
                            onClick = onSignOut,
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text("تسجيل الخروج")
                        }
                    } else {
                        Text("مزامنة محفوظاتك ومتابعاتك عبر الأجهزة", style = MaterialTheme.typography.titleLarge)
                        Text(
                            "سجّل الدخول لحفظ موادك المفضلة والقوانين التي تتابعها على السحابة عبر Firebase.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )

                        if (!uiState.isFirebaseConfigured) {
                            Surface(
                                shape = RoundedCornerShape(12.dp),
                                color = StatusAmber.copy(alpha = 0.12f),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    "ملاحظة للمراجع: التطبيق يعمل الآن بالوضع المحلي بالكامل؛ لتفعيل حسابات Firebase والسحابة أضف ملف google-services.json دون تضمين مفاتيح في الكود.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = StatusAmber,
                                    modifier = Modifier.padding(10.dp)
                                )
                            }
                        }

                        if (isRegisterMode) {
                            OutlinedTextField(
                                value = fullName,
                                onValueChange = { fullName = it },
                                label = { Text("الاسم الكامل") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("البريد الإلكتروني") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = { Text("كلمة المرور") },
                            visualTransformation = PasswordVisualTransformation(),
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )

                        if (!uiState.authError.isNullOrBlank()) {
                            Text(uiState.authError, style = MaterialTheme.typography.bodySmall, color = StatusRed)
                        }

                        Button(
                            onClick = {
                                if (isRegisterMode) onRegisterEmail(fullName, email, password)
                                else onSignInEmail(email, password)
                            },
                            enabled = !uiState.authLoading && email.isNotBlank() && password.isNotBlank(),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            if (uiState.authLoading) {
                                CircularProgressIndicator(modifier = Modifier.size(20.dp))
                            } else {
                                Text(if (isRegisterMode) "إنشاء حساب جديد" else "تسجيل الدخول")
                            }
                        }

                        if (BuildConfig.GOOGLE_WEB_CLIENT_ID.isNotBlank()) {
                            OutlinedButton(
                                onClick = onGoogleSignInClick,
                                modifier = Modifier.fillMaxWidth().height(48.dp)
                            ) {
                                Text("المتابعة بحساب Google")
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            TextButton(onClick = { isRegisterMode = !isRegisterMode }) {
                                Text(if (isRegisterMode) "لدي حساب بالفعل" else "إنشاء حساب جديد")
                            }
                            if (!isRegisterMode) {
                                TextButton(onClick = { onPasswordReset(email) }) {
                                    Text("نسيت كلمة المرور؟")
                                }
                            }
                        }
                    }
                }
            }
        }

        // Theme & Dark Mode Card
        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.DarkMode, contentDescription = null, tint = GoldAccent)
                        Text("المظهر والوضع الليلي", style = MaterialTheme.typography.titleMedium)
                    }
                    ThemeMode.entries.forEach { mode ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onThemeModeChange(mode) }
                                .padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            RadioButton(
                                selected = uiState.themeMode == mode,
                                onClick = { onThemeModeChange(mode) }
                            )
                            Text(mode.labelAr, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }

        // Font Scale Accessibility Card
        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.FormatSize, contentDescription = null, tint = GoldAccent)
                        Text("حجم خط القراءة", style = MaterialTheme.typography.titleMedium)
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        FontScale.entries.forEach { scale ->
                            val selected = uiState.fontScale == scale
                            OutlinedButton(
                                onClick = { onFontScaleChange(scale) },
                                modifier = Modifier.weight(1f).height(46.dp),
                                border = BorderStroke(
                                    width = if (selected) 2.dp else 1.dp,
                                    color = if (selected) GoldAccent else MaterialTheme.colorScheme.outline
                                )
                            ) {
                                Text(scale.labelAr, fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal)
                            }
                        }
                    }
                }
            }
        }

        // FCM Push Notifications Card
        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.NotificationsActive, contentDescription = null, tint = GoldAccent)
                        Text("إشعارات تحديث القوانين (FCM)", style = MaterialTheme.typography.titleMedium)
                    }
                    NotificationPreferenceMode.entries.forEach { mode ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onNotificationModeChange(mode) }
                                .padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            RadioButton(
                                selected = uiState.notificationMode == mode,
                                onClick = { onNotificationModeChange(mode) }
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
                    OutlinedButton(
                        onClick = onRequestNotificationPermission,
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Text("تفعيل إذن الإشعارات في الهاتف")
                    }
                }
            }
        }

        // Google Play Compliance Links: Privacy Policy, About Us, Official Sources
        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outline)
            ) {
                Column {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClick = onOpenPrivacyPolicy)
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(Icons.Rounded.Policy, contentDescription = null, tint = GoldAccent)
                        Column(modifier = Modifier.weight(1f)) {
                            Text("سياسة الخصوصية", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "كيف نحمي بياناتك وحسابك والصوت دون تخزين غير مبرر",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    HorizontalDivider()
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClick = onOpenAbout)
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(Icons.Rounded.Info, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Column(modifier = Modifier.weight(1f)) {
                            Text("من نحن", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "رسالة تطبيق قانوني، حدود المسؤولية القانونية، ورقم الإصدار",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                    HorizontalDivider()
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClick = onOpenSources)
                            .padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Icon(Icons.Rounded.Verified, contentDescription = null, tint = StatusGreen)
                        Column(modifier = Modifier.weight(1f)) {
                            Text("مصادرنا ومنهجية التوثيق", style = MaterialTheme.typography.titleMedium)
                            Text(
                                "الجريدة الرسمية، مديرية المطبعة الرسمية، والأمانة العامة للحكومة",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
        }
        // Data Management & Account Deletion Card (Google Play User Data Policy Compliance)
        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = BorderStroke(1.dp, StatusRed.copy(alpha = 0.4f))
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Rounded.DeleteForever, contentDescription = null, tint = StatusRed)
                        Text(
                            "إدارة البيانات وحذف الحساب",
                            style = MaterialTheme.typography.titleMedium,
                            color = StatusRed
                        )
                    }
                    Text(
                        if (uiState.user != null) {
                            "يمكنك حذف حسابك نهائياً مع مسح جميع المواد المحفوظة والقوانين المتابَعة والبيانات المخزنة دون إنترنت."
                        } else {
                            "يمكنك مسح جميع المحفوظات المحلية وسجل القراءة والقوانين المحملة على هذا الجهاز."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (uiState.user != null) {
                        Button(
                            onClick = { showDeleteAccountDialog = true },
                            enabled = !uiState.authLoading,
                            colors = ButtonDefaults.buttonColors(containerColor = StatusRed),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Icon(Icons.Rounded.DeleteForever, contentDescription = null)
                            Spacer(Modifier.width(6.dp))
                            Text("حذف الحساب والبيانات")
                        }
                    }
                    OutlinedButton(
                        onClick = { showClearLocalDialog = true },
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text("حذف البيانات المحلية على هذا الجهاز")
                    }
                }
            }
        }
    }

    if (showDeleteAccountDialog) {
        AlertDialog(
            onDismissRequest = { showDeleteAccountDialog = false },
            title = { Text("تأكيد حذف الحساب والبيانات") },
            text = {
                Text("سيتم حذف حسابك وجميع محفوظاتك وقوانينك المتابعة والنسخ المحملة نهائياً ولا يمكن التراجع عن هذه الخطوة.")
            },
            confirmButton = {
                Button(
                    onClick = {
                        showDeleteAccountDialog = false
                        onDeleteAccount()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = StatusRed)
                ) {
                    Text("تأكيد الحذف النهائي")
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteAccountDialog = false }) {
                    Text("إلغاء")
                }
            }
        )
    }

    if (showClearLocalDialog) {
        AlertDialog(
            onDismissRequest = { showClearLocalDialog = false },
            title = { Text("حذف البيانات المحلية") },
            text = {
                Text("هل تريد مسح القوانين المحملة دون إنترنت وسجل القراءة والإعدادات المحلية على هذا الجهاز؟")
            },
            confirmButton = {
                Button(
                    onClick = {
                        showClearLocalDialog = false
                        onClearLocalData()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = StatusRed)
                ) {
                    Text("نعم، احذف البيانات المحلية")
                }
            },
            dismissButton = {
                TextButton(onClick = { showClearLocalDialog = false }) {
                    Text("إلغاء")
                }
            }
        )
    }
}
