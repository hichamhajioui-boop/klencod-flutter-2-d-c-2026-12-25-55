package ma.qanouni.app.data

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreSettings
import com.google.firebase.firestore.PersistentCacheSettings
import com.google.firebase.messaging.FirebaseMessaging
import ma.qanouni.app.BuildConfig

object FirebaseClient {

    @Volatile
    private var initializedApp: FirebaseApp? = null

    @Volatile
    private var configuredFirestore: FirebaseFirestore? = null

    fun ensureInitialized(context: Context): Boolean {
        if (initializedApp != null) return true
        synchronized(this) {
            if (initializedApp != null) return true
            val existing = FirebaseApp.getApps(context)
            val app = existing.firstOrNull() ?: runCatching {
                FirebaseApp.initializeApp(context)
            }.getOrNull()
            initializedApp = app
            return app != null
        }
    }

    fun isConfigured(context: Context): Boolean = ensureInitialized(context)

    fun auth(context: Context): FirebaseAuth? {
        if (!ensureInitialized(context)) return null
        val app = initializedApp ?: return null
        return runCatching { FirebaseAuth.getInstance(app) }.getOrNull()
    }

    fun firestore(context: Context): FirebaseFirestore? {
        if (!ensureInitialized(context)) return null
        configuredFirestore?.let { return it }
        synchronized(this) {
            configuredFirestore?.let { return it }
            val app = initializedApp ?: return null
            val dbId = BuildConfig.FIRESTORE_DATABASE_ID.ifBlank { "(default)" }
            val instance = runCatching {
                if (dbId == "(default)") {
                    FirebaseFirestore.getInstance(app)
                } else {
                    FirebaseFirestore.getInstance(app, dbId)
                }
            }.getOrNull() ?: return null

            runCatching {
                val settings = FirebaseFirestoreSettings.Builder()
                    .setLocalCacheSettings(
                        PersistentCacheSettings.newBuilder()
                            .setSizeBytes(100L * 1024L * 1024L)
                            .build()
                    )
                    .build()
                instance.firestoreSettings = settings
            }

            configuredFirestore = instance
            return instance
        }
    }

    fun messaging(context: Context): FirebaseMessaging? {
        if (!ensureInitialized(context)) return null
        return runCatching { FirebaseMessaging.getInstance() }.getOrNull()
    }
}
