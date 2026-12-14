package ma.qanouni.app

import android.app.Application
import ma.qanouni.app.data.FirebaseClient
import ma.qanouni.app.data.OfflineStorageManager
import ma.qanouni.app.data.QanouniApiClient
import ma.qanouni.app.data.QanouniRepository
import ma.qanouni.app.notifications.FcmTopicManager

class QanouniApp : Application() {

    lateinit var storageManager: OfflineStorageManager
        private set

    lateinit var repository: QanouniRepository
        private set

    override fun onCreate() {
        super.onCreate()
        storageManager = OfflineStorageManager(this)
        repository = QanouniRepository(
            context = this,
            storage = storageManager,
            apiClient = QanouniApiClient()
        )
        // Initialize Firestore persistent offline cache and FCM channel early
        FirebaseClient.firestore(this)
        FcmTopicManager.ensureNotificationChannel(this)
    }
}
