package ma.qanouni.app.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

enum class LawStatus(val apiValue: String, val labelAr: String) {
    ACTIVE("active", "ساري"),
    AMENDED("amended", "معدّل"),
    REPEALED("repealed", "ملغى");

    companion object {
        fun fromValue(value: String?): LawStatus = when (value?.lowercase()) {
            "amended" -> AMENDED
            "repealed" -> REPEALED
            else -> ACTIVE
        }
    }
}

enum class UpdateImportance(val apiValue: String, val labelAr: String) {
    MAJOR("major", "تعديل جوهري"),
    MINOR("minor", "تحديث طفيف");

    companion object {
        fun fromValue(value: String?): UpdateImportance = when (value?.lowercase()) {
            "minor" -> MINOR
            else -> MAJOR
        }
    }
}

enum class ThemeMode(val key: String, val labelAr: String) {
    SYSTEM("system", "تلقائي حسب الجهاز"),
    LIGHT("light", "الوضع النهاري"),
    DARK("dark", "الوضع الليلي");

    companion object {
        fun fromKey(key: String?): ThemeMode = entries.firstOrNull { it.key == key } ?: SYSTEM
    }
}

enum class FontScale(val key: String, val labelAr: String, val multiplier: Float) {
    NORMAL("normal", "عادي", 1.0f),
    LARGE("large", "كبير", 1.16f),
    XLARGE("xlarge", "كبير جداً", 1.32f);

    companion object {
        fun fromKey(key: String?): FontScale = entries.firstOrNull { it.key == key } ?: NORMAL
    }
}

enum class NotificationPreferenceMode(
    val key: String,
    val titleAr: String,
    val descriptionAr: String
) {
    MAJOR_ONLY(
        "major_only",
        "التعديلات الجوهرية فقط (موصى به)",
        "نرسل لك إشعاراً فقط عند صدور تعديل جوهري في القوانين التي تتابعها لتجنب الإزعاج."
    ),
    ALL_FOLLOWED(
        "all_followed",
        "كل تحديثات القوانين المتابَعة",
        "تنبيه عند أي تعديل جديد أو مستجد في القوانين التي تتابعها."
    ),
    IN_APP_ONLY(
        "in_app_only",
        "داخل التطبيق فقط (بدون إشعارات هاتف)",
        "تظهر التعديلات الجديدة في شارة التحديثات وصفحة «ما تغيّر؟» دون إرسال إشعارات منبثقة."
    );

    companion object {
        fun fromKey(key: String?): NotificationPreferenceMode =
            entries.firstOrNull { it.key == key } ?: MAJOR_ONLY
    }
}

enum class AppTab(val route: String, val labelAr: String) {
    HOME("home", "الرئيسية"),
    LIBRARY("library", "القوانين"),
    SEARCH("search", "البحث"),
    SAVED("saved", "المحفوظات"),
    ACCOUNT("account", "حسابي")
}

@Serializable
data class Category(
    val id: String,
    @SerialName("name_ar") val nameAr: String,
    @SerialName("name_fr") val nameFr: String = "",
    val slug: String = "",
    val icon: String = "",
    val description: String = ""
)

@Serializable
data class Law(
    val id: String,
    @SerialName("title_ar") val titleAr: String,
    @SerialName("title_fr") val titleFr: String = "",
    @SerialName("category_id") val categoryId: String,
    @SerialName("summary_ar") val summaryAr: String = "",
    @SerialName("summary_fr") val summaryFr: String = "",
    @SerialName("official_reference") val officialReference: String = "",
    @SerialName("official_source_url") val officialSourceUrl: String = "",
    @SerialName("publication_date") val publicationDate: String = "",
    @SerialName("last_updated_at") val lastUpdatedAt: String = "",
    val status: String = "active",
    val language: String = "ar"
) {
    val statusEnum: LawStatus get() = LawStatus.fromValue(status)
}

@Serializable
data class Article(
    val id: String,
    @SerialName("law_id") val lawId: String,
    @SerialName("section_title") val sectionTitle: String? = null,
    @SerialName("article_number") val articleNumber: String,
    val title: String,
    @SerialName("original_text") val originalText: String,
    @SerialName("simple_explanation") val simpleExplanation: String = "",
    @SerialName("darija_explanation") val darijaExplanation: String = "",
    @SerialName("source_url") val sourceUrl: String = "",
    @SerialName("official_reference") val officialReference: String = "",
    @SerialName("publication_date") val publicationDate: String = ""
)

@Serializable
data class LawArchiveVersion(
    val id: String,
    @SerialName("law_id") val lawId: String,
    @SerialName("article_id") val articleId: String? = null,
    @SerialName("article_number") val articleNumber: String? = null,
    @SerialName("version_label") val versionLabel: String,
    @SerialName("change_summary") val changeSummary: String,
    @SerialName("previous_text") val previousText: String,
    @SerialName("new_text") val newText: String,
    @SerialName("official_reference") val officialReference: String = "",
    @SerialName("archived_at") val archivedAt: String = "",
    @SerialName("source_url") val sourceUrl: String = ""
)

@Serializable
data class LegalUpdate(
    val id: String,
    @SerialName("law_id") val lawId: String,
    val title: String,
    @SerialName("change_summary") val changeSummary: String,
    @SerialName("published_at") val publishedAt: String = "",
    @SerialName("source_url") val sourceUrl: String = "",
    val importance: String? = "major"
) {
    val importanceEnum: UpdateImportance get() = UpdateImportance.fromValue(importance)
}

@Serializable
data class GlossaryCategory(
    val id: String,
    val label: String
)

@Serializable
data class LegalGlossaryTerm(
    val id: String,
    val term: String,
    val aliases: List<String> = emptyList(),
    val categoryId: String,
    val categoryLabel: String,
    @SerialName("french_term") val frenchTerm: String? = null,
    @SerialName("simple_explanation") val simpleExplanation: String = "",
    @SerialName("darija_explanation") val darijaExplanation: String = "",
    @SerialName("example_darija") val exampleDarija: String? = null,
    val relatedArticleIds: List<String> = emptyList(),
    val definition: String = ""
)

@Serializable
data class QuickSituationGuide(
    val id: String,
    val label: String,
    val query: String,
    val categoryId: String,
    val whatToDocument: String,
    val deadlines: String,
    val authority: String,
    val relatedArticleIds: List<String> = emptyList()
)

@Serializable
data class RightInMinuteItem(
    val id: String,
    val categoryId: String,
    val categoryName: String,
    val title: String,
    val summary: String,
    val articleId: String,
    val readTime: String
)

@Serializable
data class LegalCorpusBundle(
    val categories: List<Category> = emptyList(),
    val laws: List<Law> = emptyList(),
    val articles: List<Article> = emptyList(),
    val lawVersions: List<LawArchiveVersion> = emptyList(),
    val legalUpdates: List<LegalUpdate> = emptyList(),
    val glossaryCategories: List<GlossaryCategory> = emptyList(),
    val glossaryTerms: List<LegalGlossaryTerm> = emptyList(),
    val quickSituations: List<QuickSituationGuide> = emptyList(),
    val rightsInMinute: List<RightInMinuteItem> = emptyList(),
    val savedFolders: List<String> = emptyList(),
    val popularSuggestions: List<String> = emptyList(),
    val disclaimerAr: String = "هذه معلومات قانونية عامة وليست استشارة قانونية فردية",
    val insufficientInfoAr: String = "لم أجد نصًا رسميًا كافيًا للإجابة بدقة. يرجى استشارة محامٍ أو جهة مختصة.",
    val lastCorpusReviewDate: String = ""
)

@Serializable
data class ReadingPosition(
    val lawId: String,
    val articleId: String? = null,
    val articleNumber: String? = null,
    val progressPct: Float = 0f,
    val updatedAt: String = ""
)

@Serializable
data class SavedArticle(
    val id: String,
    @SerialName("user_id") val userId: String,
    @SerialName("article_id") val articleId: String,
    val folder: String? = "عام",
    val note: String? = null,
    @SerialName("created_at") val createdAt: String = ""
)

@Serializable
data class FollowedLaw(
    val id: String,
    @SerialName("user_id") val userId: String,
    @SerialName("law_id") val lawId: String,
    @SerialName("created_at") val createdAt: String = ""
)

@Serializable
data class CachedLawPack(
    val law: Law,
    val articles: List<Article>,
    val downloadedAt: String
)

@Serializable
data class AssistantStructuredResponse(
    @SerialName("has_sufficient_info") val hasSufficientInfo: Boolean = false,
    @SerialName("simple_answer") val simpleAnswer: String = "",
    @SerialName("practical_steps") val practicalSteps: List<String> = emptyList(),
    @SerialName("cited_article_ids") val citedArticleIds: List<String> = emptyList()
)

data class AssistantChatMessage(
    val id: String,
    val role: String, // "user" | "assistant"
    val content: String,
    val citedArticleIds: List<String> = emptyList(),
    val structured: AssistantStructuredResponse? = null,
    val createdAt: String = ""
)

data class UserProfile(
    val uid: String,
    val email: String,
    val displayName: String,
    val emailVerified: Boolean
)
