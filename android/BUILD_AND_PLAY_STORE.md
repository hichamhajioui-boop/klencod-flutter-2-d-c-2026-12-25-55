# دليل تجهيز وبناء تطبيق «قانوني» بصيغة Android App Bundle (.aab) للنشر في Google Play

> **ملاحظة:** المشروع جاهز للمراجعة أولاً. لا تقم برفع الحزمة إلى Google Play قبل مراجعة جميع الإعدادات والاختبارات.

## 1. إعداد مفاتيح Firebase بأمان (بدون وضعها في الكود)
1. أنشئ تطبيق Android في مشروع Firebase بمعرف الحزمة: `ma.qanouni.app`.
2. أضف بصمة **SHA-1** و**SHA-256** لشهادة التوقيع في إعدادات تطبيق Android داخل Firebase Console (ضروري لتسجيل الدخول بحساب Google).
3. حمّل ملف `google-services.json` من Firebase Console وضعه في المسار:
   `android/app/google-services.json`
   *(هذا الملف مستثنى تلقائياً في `.gitignore` ولن يُرفع في المستودع).*
4. انسخ `local.properties.example` إلى `local.properties` وأضف مسار Android SDK ومعرّف `QANOUNI_GOOGLE_WEB_CLIENT_ID` إذا لزم الأمر.

## 2. إعداد توقيع الإصدار (Release Keystore)
1. أنشئ مفتاح رفع (Upload Keystore) عبر `keytool`:
   ```bash
   keytool -genkey -v -keystore qanouni-upload-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias qanouni-release
   ```
2. انسخ `keystore.properties.example` إلى `keystore.properties` وأدخل المسار وكلمات المرور (مستثنى أيضاً في `.gitignore`).

## 3. بناء حزمة Google Play (.aab)
من داخل مجلد `android`:
```bash
./gradlew bundleRelease
```
تُنشأ الحزمة النهائية في:
`android/app/build/outputs/bundle/release/app-release.aab`

## 4. فحوصات ما قبل النشر في Google Play Console
- التحقق من تفعيل **Play App Signing**.
- إرفاق رابط أو نص **سياسة الخصوصية** المتوفرة داخل التطبيق (`سياسة الخصوصية` في شاشة «حسابي»).
- ملء نموذج **أمان البيانات (Data Safety)** في Play Console (المصادقة عبر Firebase Auth، تفضيلات المحفوظات في Firestore، ومعالجة الصوت المؤقتة دون تخزين).
- اختبار الإشعارات (`FCM`) عبر الموضوعات (`qanouni_updates_major` و`qanouni_law_<lawId>`).
