package ma.qanouni.app.data

import android.content.Context
import android.util.Log
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.Query
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import ma.qanouni.app.model.Article
import ma.qanouni.app.model.CachedLawPack
import ma.qanouni.app.model.FollowedLaw
import ma.qanouni.app.model.Law
import ma.qanouni.app.model.LawArchiveVersion
import ma.qanouni.app.model.LegalCorpusBundle
import ma.qanouni.app.model.LegalUpdate
import ma.qanouni.app.model.SavedArticle
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class QanouniRepository(
    private val context: Context,
    val storage: OfflineStorageManager,
    val apiClient: QanouniApiClient
) {

    private val json = Json {
        ignoreUnknownKeys = true
    }

    private fun currentIsoDate(): String =
        SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US).format(Date())

    private fun sanitizeDocSegment(raw: String): String =
        raw.replace(Regex("[^a-zA-Z0-9_\\-]"), "_").take(64)

    suspend fun loadBundledCorpus(): LegalCorpusBundle = withContext(Dispatchers.IO) {
        val raw = context.assets.open("qanouni_corpus.json").bufferedReader().use { it.readText() }
        json.decodeFromString<LegalCorpusBundle>(raw)
    }

    suspend fun fetchRemoteLegalUpdates(): List<LegalUpdate> = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext emptyList()
        runCatching {
            val snap = db.collection("legal_updates")
                .orderBy("published_at", Query.Direction.DESCENDING)
                .get()
                .await()
            snap.documents.mapNotNull { doc ->
                val lawId = doc.getString("law_id") ?: return@mapNotNull null
                val title = doc.getString("title") ?: return@mapNotNull null
                val summary = doc.getString("change_summary") ?: return@mapNotNull null
                LegalUpdate(
                    id = doc.getString("id") ?: doc.id,
                    lawId = lawId,
                    title = title,
                    changeSummary = summary,
                    publishedAt = doc.getString("published_at") ?: "",
                    sourceUrl = doc.getString("source_url") ?: "",
                    importance = doc.getString("importance") ?: "major"
                )
            }
        }.getOrElse {
            Log.w("QanouniRepository", "Remote updates fallback to bundled corpus", it)
            emptyList()
        }
    }

    suspend fun fetchRemoteLawVersions(): List<LawArchiveVersion> = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext emptyList()
        runCatching {
            val snap = db.collection("law_versions").get().await()
            snap.documents.mapNotNull { doc ->
                val lawId = doc.getString("law_id") ?: return@mapNotNull null
                val label = doc.getString("version_label") ?: return@mapNotNull null
                val summary = doc.getString("change_summary") ?: return@mapNotNull null
                LawArchiveVersion(
                    id = doc.getString("id") ?: doc.id,
                    lawId = lawId,
                    articleId = doc.getString("article_id"),
                    articleNumber = doc.getString("article_number"),
                    versionLabel = label,
                    changeSummary = summary,
                    previousText = doc.getString("previous_text") ?: "",
                    newText = doc.getString("new_text") ?: "",
                    officialReference = doc.getString("official_reference") ?: "",
                    archivedAt = doc.getString("archived_at") ?: "",
                    sourceUrl = doc.getString("source_url") ?: ""
                )
            }
        }.getOrDefault(emptyList())
    }

    fun observeSavedArticles(userId: String): Flow<List<SavedArticle>> {
        val db = FirebaseClient.firestore(context) ?: return flowOf(emptyList())
        return callbackFlow {
            val registration = db.collection("saved_articles")
                .whereEqualTo("user_id", userId)
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.w("QanouniRepository", "observeSavedArticles error", error)
                        return@addSnapshotListener
                    }
                    val items = snapshot?.documents.orEmpty().mapNotNull { doc ->
                        val articleId = doc.getString("article_id") ?: return@mapNotNull null
                        val uid = doc.getString("user_id") ?: userId
                        val created = doc.getTimestamp("created_at")?.toDate()?.toString() ?: ""
                        SavedArticle(
                            id = doc.getString("id") ?: doc.id,
                            userId = uid,
                            articleId = articleId,
                            folder = doc.getString("folder") ?: "عام",
                            note = doc.getString("note"),
                            createdAt = created
                        )
                    }
                    trySend(items)
                }
            awaitClose { registration.remove() }
        }
    }

    fun observeFollowedLaws(userId: String): Flow<List<FollowedLaw>> {
        val db = FirebaseClient.firestore(context) ?: return flowOf(emptyList())
        return callbackFlow {
            val registration = db.collection("followed_laws")
                .whereEqualTo("user_id", userId)
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.w("QanouniRepository", "observeFollowedLaws error", error)
                        return@addSnapshotListener
                    }
                    val items = snapshot?.documents.orEmpty().mapNotNull { doc ->
                        val lawId = doc.getString("law_id") ?: return@mapNotNull null
                        val uid = doc.getString("user_id") ?: userId
                        val created = doc.getTimestamp("created_at")?.toDate()?.toString() ?: ""
                        FollowedLaw(
                            id = doc.getString("id") ?: doc.id,
                            userId = uid,
                            lawId = lawId,
                            createdAt = created
                        )
                    }
                    trySend(items)
                }
            awaitClose { registration.remove() }
        }
    }

    suspend fun syncGuestDataToFirestore(userId: String) = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext
        val guestSaved = storage.loadGuestSavedArticles()
        for (item in guestSaved) {
            val docId = "${sanitizeDocSegment(userId)}_${sanitizeDocSegment(item.articleId)}"
            val data = hashMapOf<String, Any>(
                "id" to docId,
                "user_id" to userId,
                "article_id" to item.articleId,
                "folder" to (item.folder ?: "عام"),
                "created_at" to FieldValue.serverTimestamp()
            )
            if (!item.note.isNullOrBlank()) {
                data["note"] = item.note
            }
            runCatching {
                db.collection("saved_articles").document(docId).set(data).await()
            }
        }
        val guestFollowed = storage.loadGuestFollowedLaws()
        for (follow in guestFollowed) {
            val docId = "${sanitizeDocSegment(userId)}_${sanitizeDocSegment(follow.lawId)}"
            val data = hashMapOf<String, Any>(
                "id" to docId,
                "user_id" to userId,
                "law_id" to follow.lawId,
                "created_at" to FieldValue.serverTimestamp()
            )
            runCatching {
                db.collection("followed_laws").document(docId).set(data).await()
            }
        }
    }

    suspend fun upsertSavedArticleFirestore(
        userId: String,
        articleId: String,
        folder: String,
        note: String?
    ) = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext
        val docId = "${sanitizeDocSegment(userId)}_${sanitizeDocSegment(articleId)}"
        val data = hashMapOf<String, Any>(
            "id" to docId,
            "user_id" to userId,
            "article_id" to articleId,
            "folder" to folder.ifBlank { "عام" },
            "created_at" to FieldValue.serverTimestamp()
        )
        if (!note.isNullOrBlank()) {
            data["note"] = note
        }
        db.collection("saved_articles").document(docId).set(data).await()
    }

    suspend fun removeSavedArticleFirestore(userId: String, articleId: String) =
        withContext(Dispatchers.IO) {
            val db = FirebaseClient.firestore(context) ?: return@withContext
            val docId = "${sanitizeDocSegment(userId)}_${sanitizeDocSegment(articleId)}"
            db.collection("saved_articles").document(docId).delete().await()
        }

    suspend fun followLawFirestore(userId: String, lawId: String) = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext
        val docId = "${sanitizeDocSegment(userId)}_${sanitizeDocSegment(lawId)}"
        val data = hashMapOf<String, Any>(
            "id" to docId,
            "user_id" to userId,
            "law_id" to lawId,
            "created_at" to FieldValue.serverTimestamp()
        )
        db.collection("followed_laws").document(docId).set(data).await()
    }

    suspend fun unfollowLawFirestore(userId: String, lawId: String) = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext
        val docId = "${sanitizeDocSegment(userId)}_${sanitizeDocSegment(lawId)}"
        db.collection("followed_laws").document(docId).delete().await()
    }

    suspend fun downloadLawOffline(law: Law, lawArticles: List<Article>): Map<String, CachedLawPack> {
        val pack = CachedLawPack(
            law = law,
            articles = lawArticles,
            downloadedAt = currentIsoDate()
        )
        return storage.saveOfflinePack(pack)
    }

    suspend fun deleteUserFirestoreData(userId: String) = withContext(Dispatchers.IO) {
        val db = FirebaseClient.firestore(context) ?: return@withContext
        val userCollections = listOf("saved_articles", "followed_laws")
        for (col in userCollections) {
            val snap = db.collection(col)
                .whereEqualTo("user_id", userId)
                .get()
                .await()
            val docs = snap.documents
            for (chunk in docs.chunked(400)) {
                val batch = db.batch()
                for (doc in chunk) {
                    batch.delete(doc.reference)
                }
                batch.commit().await()
            }
        }
    }
}
