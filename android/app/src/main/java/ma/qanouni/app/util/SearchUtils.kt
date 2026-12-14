package ma.qanouni.app.util

import ma.qanouni.app.model.Article
import ma.qanouni.app.model.Category
import ma.qanouni.app.model.Law

object SearchUtils {

    private val darijaSynonyms: Map<String, List<String>> = mapOf(
        "الخدمه" to listOf("الشغل", "العمل", "الأجير", "المشغل", "فصل"),
        "الخلصة" to listOf("الأجر", "الراتب", "العمل"),
        "خلصة" to listOf("الأجر", "الراتب", "التعويض"),
        "المانضا" to listOf("الأجر", "الراتب"),
        "السميك" to listOf("الحد الأدنى للأجر", "الأجر"),
        "الباترون" to listOf("المشغل", "صاحب العمل"),
        "جرا علي" to listOf("فصل", "الطرد التعسفي", "إنهاء العقد"),
        "طردني" to listOf("الفصل التعسفي", "إنهاء عقد الشغل"),
        "تطردت" to listOf("الفصل التعسفي", "الشغل"),
        "الكونجي" to listOf("العطلة السنوية", "الإجازة"),
        "الدار" to listOf("الكراء", "السكن", "العقار", "الإفراغ"),
        "الكرا" to listOf("الكراء", "المكتري", "السومة الكرائية"),
        "مول الدار" to listOf("المكري", "الكراء", "الإفراغ"),
        "التسبيق" to listOf("الضمانة", "وجيبة"),
        "كسيدة" to listOf("حادث سير", "المرور", "التأمين", "الكونسطا"),
        "البيرمي" to listOf("رخصة السياقة", "النقط", "السير"),
        "الطوموبيل" to listOf("المركبة", "السياقة", "المرور"),
        "البروصي" to listOf("مخالفة السير", "الغرامة التصالحية"),
        "الفوريان" to listOf("المحجز", "المرور"),
        "طلاق" to listOf("التطليق", "الشقاق", "الأسرة", "النفقة", "الحضانة"),
        "النفقه" to listOf("النفقة", "الأولاد", "الأسرة"),
        "الشيك" to listOf("شيك بدون رصيد", "البنك"),
        "نصب" to listOf("النصب", "الاحتيال", "الشكاية"),
        "لاكارط" to listOf("البطاقة الوطنية", "التعريف"),
        "ورقة الزيادة" to listOf("رسم الولادة", "الحالة المدنية"),
        "شركه" to listOf("شركة", "SARL", "المقاولة", "السجل التجاري"),
        "سلعه خاسره" to listOf("عيوب خفية", "المستهلك", "التراجع", "ضمان"),
        "شريت اونلاين" to listOf("البيع عن بعد", "التراجع", "المستهلك")
    )

    private val punctuationRegex = Regex("""[^\p{L}\p{N}\s]""")
    private val whitespaceRegex = Regex("""\s+""")
    private val diacriticsRegex = Regex("""[\u064B-\u065F\u0670]""")

    fun normalizeArabic(text: String): String {
        val noDiacritics = diacriticsRegex.replace(text, "")
        val normalizedChars = buildString(noDiacritics.length) {
            for (ch in noDiacritics.lowercase()) {
                when (ch) {
                    'أ', 'إ', 'آ' -> append('ا')
                    'ى' -> append('ي')
                    'ة' -> append('ه')
                    'ـ' -> Unit
                    else -> append(ch)
                }
            }
        }
        return whitespaceRegex
            .replace(punctuationRegex.replace(normalizedChars, " "), " ")
            .trim()
    }

    fun expandQueryWithDarija(rawQuery: String): List<String> {
        val norm = normalizeArabic(rawQuery)
        if (norm.isBlank()) return emptyList()

        val tokens = norm.split(" ").filter { it.length >= 2 }.toMutableSet()
        for ((darijaKey, synonyms) in darijaSynonyms) {
            val normKey = normalizeArabic(darijaKey)
            if (norm.contains(normKey)) {
                synonyms.forEach { syn ->
                    normalizeArabic(syn).split(" ")
                        .filter { it.length >= 2 }
                        .forEach { tokens.add(it) }
                }
            }
        }
        return tokens.toList()
    }

    data class SearchResult(
        val article: Article,
        val law: Law?,
        val category: Category?,
        val score: Int
    )

    fun searchLegalCorpus(
        query: String,
        articles: List<Article>,
        laws: List<Law>,
        categories: List<Category>,
        categoryId: String? = null,
        statusFilter: String? = null,
        yearFilter: String? = null
    ): List<SearchResult> {
        val lawMap = laws.associateBy { it.id }
        val categoryMap = categories.associateBy { it.id }
        val tokens = expandQueryWithDarija(query)
        val normQuery = normalizeArabic(query)

        val results = mutableListOf<SearchResult>()

        for (article in articles) {
            val law = lawMap[article.lawId]
            val category = law?.let { categoryMap[it.categoryId] }

            if (!categoryId.isNullOrBlank() && law?.categoryId != categoryId) continue
            if (!statusFilter.isNullOrBlank() && law?.status != statusFilter) continue
            if (!yearFilter.isNullOrBlank() && !article.publicationDate.startsWith(yearFilter)) continue

            if (tokens.isEmpty()) {
                results.add(SearchResult(article, law, category, 1))
                continue
            }

            val titleNorm = normalizeArabic(article.title)
            val originalNorm = normalizeArabic(article.originalText)
            val simpleNorm = normalizeArabic(article.simpleExplanation)
            val darijaNorm = normalizeArabic(article.darijaExplanation)
            val lawTitleNorm = normalizeArabic("${law?.titleAr.orEmpty()} ${law?.titleFr.orEmpty()}")
            val numberNorm = normalizeArabic(article.articleNumber)

            var score = 0
            if (normQuery.isNotBlank() && titleNorm.contains(normQuery)) score += 20
            if (normQuery.isNotBlank() && darijaNorm.contains(normQuery)) score += 14
            if (normQuery.isNotBlank() && originalNorm.contains(normQuery)) score += 10

            for (token in tokens) {
                if (numberNorm == token) score += 15
                if (titleNorm.contains(token)) score += 8
                if (darijaNorm.contains(token)) score += 6
                if (simpleNorm.contains(token)) score += 5
                if (originalNorm.contains(token)) score += 4
                if (lawTitleNorm.contains(token)) score += 3
            }

            if (score > 0) {
                results.add(SearchResult(article, law, category, score))
            }
        }

        return results.sortedByDescending { it.score }
    }

    fun selectGroundedArticles(
        query: String,
        articles: List<Article>,
        laws: List<Law>,
        categories: List<Category>,
        limit: Int = 8
    ): List<Article> {
        return searchLegalCorpus(
            query = query,
            articles = articles,
            laws = laws,
            categories = categories
        ).take(limit).map { it.article }
    }
}
