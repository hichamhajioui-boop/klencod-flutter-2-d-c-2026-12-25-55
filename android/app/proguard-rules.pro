# Kotlinx Serialization
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** { *** Companion; }
-keepclasseswithmembers class kotlinx.serialization.json.** { kotlinx.serialization.KSerializer serializer(...); }
-keep,includedescriptorclasses class ma.qanouni.app.model.**$$serializer { *; }
-keepclassmembers class ma.qanouni.app.model.** { *** Companion; }
-keepclasseswithmembers class ma.qanouni.app.model.** { kotlinx.serialization.KSerializer serializer(...); }

# Firebase & Credentials
-keepclassmembers class * {
    @com.google.firebase.firestore.PropertyName <fields>;
    @com.google.firebase.firestore.PropertyName <methods>;
}
-dontwarn com.google.firebase.**
-dontwarn androidx.credentials.**
