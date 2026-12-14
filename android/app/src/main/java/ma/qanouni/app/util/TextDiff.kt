package ma.qanouni.app.util

enum class DiffKind {
    SAME,
    ADDED,
    REMOVED
}

data class DiffSegment(
    val kind: DiffKind,
    val text: String
)

data class WordDiffResult(
    val segments: List<DiffSegment>,
    val addedCount: Int,
    val removedCount: Int
)

object TextDiff {

    private val whitespaceSplit = Regex("""\s+""")

    fun computeWordDiff(previousText: String, newText: String): WordDiffResult {
        val oldWords = previousText.trim().split(whitespaceSplit).filter { it.isNotEmpty() }
        val newWords = newText.trim().split(whitespaceSplit).filter { it.isNotEmpty() }

        val n = oldWords.size
        val m = newWords.size

        if (n == 0 && m == 0) {
            return WordDiffResult(emptyList(), 0, 0)
        }

        // Guard against overly huge texts using fallback line/sentence split if ever needed
        if (n * m > 250_000) {
            return WordDiffResult(
                segments = listOf(
                    DiffSegment(DiffKind.REMOVED, previousText.trim()),
                    DiffSegment(DiffKind.ADDED, newText.trim())
                ),
                addedCount = m,
                removedCount = n
            )
        }

        val dp = Array(n + 1) { IntArray(m + 1) }
        for (i in n - 1 downTo 0) {
            for (j in m - 1 downTo 0) {
                dp[i][j] = if (oldWords[i] == newWords[j]) {
                    1 + dp[i + 1][j + 1]
                } else {
                    maxOf(dp[i + 1][j], dp[i][j + 1])
                }
            }
        }

        val rawSegments = mutableListOf<DiffSegment>()
        var i = 0
        var j = 0
        var added = 0
        var removed = 0

        while (i < n && j < m) {
            when {
                oldWords[i] == newWords[j] -> {
                    rawSegments.add(DiffSegment(DiffKind.SAME, oldWords[i]))
                    i++
                    j++
                }
                dp[i + 1][j] >= dp[i][j + 1] -> {
                    rawSegments.add(DiffSegment(DiffKind.REMOVED, oldWords[i]))
                    removed++
                    i++
                }
                else -> {
                    rawSegments.add(DiffSegment(DiffKind.ADDED, newWords[j]))
                    added++
                    j++
                }
            }
        }
        while (i < n) {
            rawSegments.add(DiffSegment(DiffKind.REMOVED, oldWords[i]))
            removed++
            i++
        }
        while (j < m) {
            rawSegments.add(DiffSegment(DiffKind.ADDED, newWords[j]))
            added++
            j++
        }

        val merged = mutableListOf<DiffSegment>()
        for (seg in rawSegments) {
            val last = merged.lastOrNull()
            if (last != null && last.kind == seg.kind) {
                merged[merged.lastIndex] = last.copy(text = "${last.text} ${seg.text}")
            } else {
                merged.add(seg)
            }
        }

        return WordDiffResult(
            segments = merged,
            addedCount = added,
            removedCount = removed
        )
    }
}
