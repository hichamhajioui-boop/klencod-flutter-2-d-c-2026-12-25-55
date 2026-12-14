package ma.qanouni.app.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import ma.qanouni.app.model.CachedLawPack
import ma.qanouni.app.model.FollowedLaw
import ma.qanouni.app.model.FontScale
import ma.qanouni.app.model.NotificationPreferenceMode
import ma.qanouni.app.model.ReadingPosition
import ma.qanouni.app.model.SavedArticle
import ma.qanouni.app.model.ThemeMode
import java.io.File

private val Context.qanouniDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "qanouni_preferences"
)

class OfflineStorageManager(private val context: Context) {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val cacheDir: File by lazy {
        File(context.filesDir, "offline_cache").apply { mkdirs() }
    }

    private val offlinePacksFile: File by lazy {
        File(cacheDir, "offline_packs.json")
    }

    companion object {
        private val KEY_THEME = stringPreferencesKey("theme_mode")
        private val KEY_FONT_SCALE = stringPreferencesKey("font_scale")
        private val KEY_NOTIFICATION_MODE = stringPreferencesKey("notification_mode")
        private val KEY_GUEST_SAVED = stringPreferencesKey("guest_saved_articles")
        private val KEY_GUEST_FOLLOWED = stringPreferencesKey("guest_followed_laws")
        private val KEY_READING_POSITIONS = stringPreferencesKey("reading_positions")
        private val KEY_VISITED_LAW_IDS = stringPreferencesKey("visited_law_ids")
        private val KEY_SEEN_UPDATE_IDS = stringPreferencesKey("seen_update_ids")
        private val KEY_NOTIFIED_UPDATE_IDS = stringPreferencesKey("notified_update_ids")
    }

    val themeModeFlow: Flow<ThemeMode> = context.qanouniDataStore.data.map { prefs ->
        ThemeMode.fromKey(prefs[KEY_THEME])
    }

    val fontScaleFlow: Flow<FontScale> = context.qanouniDataStore.data.map { prefs ->
        FontScale.fromKey(prefs[KEY_FONT_SCALE])
    }

    val notificationModeFlow: Flow<NotificationPreferenceMode> =
        context.qanouniDataStore.data.map { prefs ->
            NotificationPreferenceMode.fromKey(prefs[KEY_NOTIFICATION_MODE])
        }

    suspend fun setThemeMode(mode: ThemeMode) {
        context.qanouniDataStore.edit { it[KEY_THEME] = mode.key }
    }

    suspend fun setFontScale(scale: FontScale) {
        context.qanouniDataStore.edit { it[KEY_FONT_SCALE] = scale.key }
    }

    suspend fun setNotificationMode(mode: NotificationPreferenceMode) {
        context.qanouniDataStore.edit { it[KEY_NOTIFICATION_MODE] = mode.key }
    }

    suspend fun getNotificationMode(): NotificationPreferenceMode {
        val prefs = context.qanouniDataStore.data.first()
        return NotificationPreferenceMode.fromKey(prefs[KEY_NOTIFICATION_MODE])
    }

    suspend fun loadOfflinePacks(): Map<String, CachedLawPack> = withContext(Dispatchers.IO) {
        if (!offlinePacksFile.exists()) return@withContext emptyMap()
        runCatching {
            val raw = offlinePacksFile.readText()
            json.decodeFromString<Map<String, CachedLawPack>>(raw)
        }.getOrDefault(emptyMap())
    }

    suspend fun saveOfflinePack(pack: CachedLawPack): Map<String, CachedLawPack> =
        withContext(Dispatchers.IO) {
            val current = loadOfflinePacks().toMutableMap()
            current[pack.law.id] = pack
            offlinePacksFile.writeText(json.encodeToString(current))
            current
        }

    suspend fun removeOfflinePack(lawId: String): Map<String, CachedLawPack> =
        withContext(Dispatchers.IO) {
            val current = loadOfflinePacks().toMutableMap()
            current.remove(lawId)
            offlinePacksFile.writeText(json.encodeToString(current))
            current
        }

    suspend fun clearAllOfflinePacks() = withContext(Dispatchers.IO) {
        if (offlinePacksFile.exists()) {
            offlinePacksFile.delete()
        }
    }

    suspend fun clearAllUserData() = withContext(Dispatchers.IO) {
        clearAllOfflinePacks()
        context.qanouniDataStore.edit { it.clear() }
    }

    suspend fun computeOfflineStorageBytes(): Long = withContext(Dispatchers.IO) {
        var total = 0L
        if (offlinePacksFile.exists()) {
            total += offlinePacksFile.length()
        }
        val prefsFile = File(context.filesDir, "datastore/qanouni_preferences.preferences_pb")
        if (prefsFile.exists()) {
            total += prefsFile.length()
        }
        total
    }

    suspend fun loadGuestSavedArticles(): List<SavedArticle> {
        val prefs = context.qanouniDataStore.data.first()
        val raw = prefs[KEY_GUEST_SAVED] ?: return emptyList()
        return runCatching { json.decodeFromString<List<SavedArticle>>(raw) }.getOrDefault(emptyList())
    }

    suspend fun saveGuestSavedArticles(items: List<SavedArticle>) {
        context.qanouniDataStore.edit {
            it[KEY_GUEST_SAVED] = json.encodeToString(items)
        }
    }

    suspend fun loadGuestFollowedLaws(): List<FollowedLaw> {
        val prefs = context.qanouniDataStore.data.first()
        val raw = prefs[KEY_GUEST_FOLLOWED] ?: return emptyList()
        return runCatching { json.decodeFromString<List<FollowedLaw>>(raw) }.getOrDefault(emptyList())
    }

    suspend fun saveGuestFollowedLaws(items: List<FollowedLaw>) {
        context.qanouniDataStore.edit {
            it[KEY_GUEST_FOLLOWED] = json.encodeToString(items)
        }
    }

    suspend fun loadReadingPositions(): Map<String, ReadingPosition> {
        val prefs = context.qanouniDataStore.data.first()
        val raw = prefs[KEY_READING_POSITIONS] ?: return emptyMap()
        return runCatching { json.decodeFromString<Map<String, ReadingPosition>>(raw) }
            .getOrDefault(emptyMap())
    }

    suspend fun saveReadingPosition(position: ReadingPosition): Map<String, ReadingPosition> {
        val current = loadReadingPositions().toMutableMap()
        current[position.lawId] = position
        context.qanouniDataStore.edit {
            it[KEY_READING_POSITIONS] = json.encodeToString(current)
        }
        return current
    }

    suspend fun loadVisitedLawIds(): List<String> {
        val prefs = context.qanouniDataStore.data.first()
        val raw = prefs[KEY_VISITED_LAW_IDS] ?: return emptyList()
        return runCatching { json.decodeFromString<List<String>>(raw) }.getOrDefault(emptyList())
    }

    suspend fun recordVisitedLaw(lawId: String): List<String> {
        val current = loadVisitedLawIds().filterNot { it == lawId }.toMutableList()
        current.add(0, lawId)
        val trimmed = current.take(10)
        context.qanouniDataStore.edit {
            it[KEY_VISITED_LAW_IDS] = json.encodeToString(trimmed)
        }
        return trimmed
    }

    suspend fun loadSeenUpdateIds(): Set<String> {
        val prefs = context.qanouniDataStore.data.first()
        val raw = prefs[KEY_SEEN_UPDATE_IDS] ?: return emptySet()
        return runCatching { json.decodeFromString<List<String>>(raw).toSet() }
            .getOrDefault(emptySet())
    }

    suspend fun markUpdatesSeen(ids: Collection<String>): Set<String> {
        val updated = (loadSeenUpdateIds() + ids).toSet()
        context.qanouniDataStore.edit {
            it[KEY_SEEN_UPDATE_IDS] = json.encodeToString(updated.toList())
        }
        return updated
    }

    suspend fun loadNotifiedUpdateIds(): Set<String> {
        val prefs = context.qanouniDataStore.data.first()
        val raw = prefs[KEY_NOTIFIED_UPDATE_IDS] ?: return emptySet()
        return runCatching { json.decodeFromString<List<String>>(raw).toSet() }
            .getOrDefault(emptySet())
    }

    suspend fun markUpdatesNotified(ids: Collection<String>): Set<String> {
        val updated = (loadNotifiedUpdateIds() + ids).toSet()
        context.qanouniDataStore.edit {
            it[KEY_NOTIFIED_UPDATE_IDS] = json.encodeToString(updated.toList())
        }
        return updated
    }
}
