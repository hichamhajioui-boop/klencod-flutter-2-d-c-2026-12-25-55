package ma.qanouni.app.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import ma.qanouni.app.MainActivity
import ma.qanouni.app.R
import ma.qanouni.app.data.FirebaseClient
import ma.qanouni.app.data.OfflineStorageManager
import ma.qanouni.app.model.NotificationPreferenceMode

object FcmTopicManager {

    const val EXTRA_NAV_DESTINATION = "extra_nav_destination"
    const val EXTRA_LAW_ID = "extra_law_id"
    const val EXTRA_UPDATE_ID = "extra_update_id"
    const val DEST_WHAT_CHANGED = "what_changed"

    private const val MAJOR_TOPIC = "qanouni_updates_major"

    fun ensureNotificationChannel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channelId = context.getString(R.string.default_notification_channel_id)
            val name = context.getString(R.string.default_notification_channel_name)
            val desc = context.getString(R.string.default_notification_channel_desc)
            val channel = NotificationChannel(
                channelId,
                name,
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = desc
                enableVibration(true)
            }
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.createNotificationChannel(channel)
        }
    }

    fun syncTopics(
        context: Context,
        followedLawIds: Set<String>,
        allLawIds: Set<String>,
        mode: NotificationPreferenceMode
    ) {
        val messaging = FirebaseClient.messaging(context) ?: return
        runCatching {
            if (mode == NotificationPreferenceMode.IN_APP_ONLY) {
                messaging.unsubscribeFromTopic(MAJOR_TOPIC)
                allLawIds.forEach { lawId ->
                    messaging.unsubscribeFromTopic(topicForLaw(lawId))
                }
            } else {
                messaging.subscribeToTopic(MAJOR_TOPIC)
                allLawIds.forEach { lawId ->
                    val topic = topicForLaw(lawId)
                    if (followedLawIds.contains(lawId)) {
                        messaging.subscribeToTopic(topic)
                    } else {
                        messaging.unsubscribeFromTopic(topic)
                    }
                }
            }
        }.onFailure {
            Log.w("FcmTopicManager", "Unable to sync FCM topics", it)
        }
    }

    fun showLawUpdateNotification(
        context: Context,
        title: String,
        body: String,
        lawId: String?,
        updateId: String?
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                android.Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        ensureNotificationChannel(context)
        val channelId = context.getString(R.string.default_notification_channel_id)

        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_NAV_DESTINATION, DEST_WHAT_CHANGED)
            if (!lawId.isNullOrBlank()) putExtra(EXTRA_LAW_ID, lawId)
            if (!updateId.isNullOrBlank()) putExtra(EXTRA_UPDATE_ID, updateId)
        }

        val requestCode = (updateId ?: lawId ?: title).hashCode()
        val pendingIntent = PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(ContextCompat.getColor(context, R.color.gold_accent))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        runCatching {
            NotificationManagerCompat.from(context).notify(requestCode, notification)
        }
    }

    private fun topicForLaw(lawId: String): String {
        val safe = lawId.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
        return "qanouni_law_$safe"
    }
}

class QanouniMessagingService : FirebaseMessagingService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d("QanouniFCM", "FCM token refreshed")
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val data = message.data
        val importance = data["importance"] ?: "major"
        val lawId = data["law_id"]
        val updateId = data["update_id"]
        val title = message.notification?.title ?: data["title"] ?: "تحديث قانوني جديد"
        val body = message.notification?.body ?: data["body"]
            ?: "صدر تعديل رسمي على أحد القوانين التي تتابعها. اضغط لمعرفة ما تغيّر."

        scope.launch {
            val storage = OfflineStorageManager(applicationContext)
            val mode = storage.getNotificationMode()
            if (mode == NotificationPreferenceMode.IN_APP_ONLY) return@launch
            if (mode == NotificationPreferenceMode.MAJOR_ONLY && importance == "minor") return@launch

            if (!updateId.isNullOrBlank()) {
                val alreadyNotified = storage.loadNotifiedUpdateIds()
                if (alreadyNotified.contains(updateId)) return@launch
                storage.markUpdatesNotified(listOf(updateId))
            }

            FcmTopicManager.showLawUpdateNotification(
                context = applicationContext,
                title = title,
                body = body,
                lawId = lawId,
                updateId = updateId
            )
        }
    }
}
