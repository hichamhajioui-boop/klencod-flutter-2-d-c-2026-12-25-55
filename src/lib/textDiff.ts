export interface DiffSegment {
  kind: 'equal' | 'removed' | 'added';
  text: string;
}

export interface WordDiffSummary {
  segments: DiffSegment[];
  addedWords: number;
  removedWords: number;
}

function tokenizePreservingSpaces(text: string): string[] {
  return text.split(/(\s+)/).filter((token) => token.length > 0);
}

/**
 * Computes a readable word-level diff between two Arabic/French legal text versions
 * using LCS while collapsing consecutive equal/added/removed tokens.
 */
export function computeWordDiff(previousText: string, newText: string): WordDiffSummary {
  const oldTokens = tokenizePreservingSpaces(previousText.trim());
  const newTokens = tokenizePreservingSpaces(newText.trim());

  const n = oldTokens.length;
  const m = newTokens.length;

  if (n === 0 && m === 0) {
    return { segments: [], addedWords: 0, removedWords: 0 };
  }
  if (n === 0) {
    return {
      segments: [{ kind: 'added', text: newText.trim() }],
      addedWords: newTokens.filter((t) => t.trim().length > 0).length,
      removedWords: 0,
    };
  }
  if (m === 0) {
    return {
      segments: [{ kind: 'removed', text: previousText.trim() }],
      addedWords: 0,
      removedWords: oldTokens.filter((t) => t.trim().length > 0).length,
    };
  }

  // Fallback for unusually huge texts (>600 tokens) to keep UI responsive
  if (n * m > 360000) {
    return {
      segments: [
        { kind: 'removed', text: previousText.trim() },
        { kind: 'equal', text: ' ' },
        { kind: 'added', text: newText.trim() },
      ],
      addedWords: newTokens.filter((t) => t.trim().length > 0).length,
      removedWords: oldTokens.filter((t) => t.trim().length > 0).length,
    };
  }

  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      if (oldTokens[i] === newTokens[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (oldTokens[i] === newTokens[j]) {
      raw.push({ kind: 'equal', text: oldTokens[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ kind: 'removed', text: oldTokens[i] });
      i += 1;
    } else {
      raw.push({ kind: 'added', text: newTokens[j] });
      j += 1;
    }
  }
  while (i < n) {
    raw.push({ kind: 'removed', text: oldTokens[i] });
    i += 1;
  }
  while (j < m) {
    raw.push({ kind: 'added', text: newTokens[j] });
    j += 1;
  }

  const merged: DiffSegment[] = [];
  let addedWords = 0;
  let removedWords = 0;

  for (const seg of raw) {
    if (seg.text.trim().length > 0) {
      if (seg.kind === 'added') addedWords += 1;
      if (seg.kind === 'removed') removedWords += 1;
    }
    const last = merged[merged.length - 1];
    if (last && last.kind === seg.kind) {
      last.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }

  return { segments: merged, addedWords, removedWords };
}
