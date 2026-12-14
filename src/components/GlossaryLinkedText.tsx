import React, { useMemo } from 'react';
import { LEGAL_GLOSSARY_ITEMS } from '../data/legalGlossary';
import { normalizeText } from '../lib/searchUtils';
import type { LegalGlossaryTerm } from '../types/legal';

interface PhraseEntry {
  phrase: string;
  term: LegalGlossaryTerm;
}

const PHRASE_ENTRIES: PhraseEntry[] = (() => {
  const list: PhraseEntry[] = [];
  for (const item of LEGAL_GLOSSARY_ITEMS) {
    const candidates = [item.term, ...(item.aliases ?? [])];
    for (const raw of candidates) {
      const phrase = raw.trim();
      if (phrase.length >= 4) {
        list.push({ phrase, term: item });
      }
    }
  }
  // Longest phrases first to avoid partial shadowing (e.g., "الضمان القانوني للعيوب الخفية" before "العيوب الخفية")
  return list.sort((a, b) => b.phrase.length - a.phrase.length);
})();

const PHRASE_LOOKUP = new Map<string, LegalGlossaryTerm>();
for (const entry of PHRASE_ENTRIES) {
  if (!PHRASE_LOOKUP.has(entry.phrase)) {
    PHRASE_LOOKUP.set(entry.phrase, entry.term);
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MASTER_GLOSSARY_REGEX = new RegExp(
  `(${PHRASE_ENTRIES.map((e) => escapeRegex(e.phrase)).join('|')})`,
  'g'
);

export function findMatchingGlossaryTerms(text: string): LegalGlossaryTerm[] {
  const matchedIds = new Set<string>();
  const results: LegalGlossaryTerm[] = [];
  for (const entry of PHRASE_ENTRIES) {
    if (!matchedIds.has(entry.term.id) && text.includes(entry.phrase)) {
      matchedIds.add(entry.term.id);
      results.push(entry.term);
    }
  }
  return results;
}

const SearchHighlightedFragment: React.FC<{ text: string; query?: string }> = ({ text, query }) => {
  const trimmed = query?.trim() ?? '';
  if (!trimmed) return <>{text}</>;

  const tokens = trimmed
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const terms = tokens.length > 0 ? tokens : [trimmed];
  const pattern = new RegExp(`(${terms.map(escapeRegex).join('|')})`, 'gi');
  const parts = text.split(pattern);

  if (parts.length <= 1) return <>{text}</>;

  const normTerms = terms.map((t) => normalizeText(t));

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = normTerms.some((nt) => nt && normalizeText(part) === nt);
        return isMatch ? (
          <mark
            key={idx}
            className="bg-[#E6C767]/70 dark:bg-[#C8A24A]/45 text-[#0B1E3D] dark:text-slate-100 rounded px-1 py-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        );
      })}
    </>
  );
};

interface GlossaryLinkedTextProps {
  text: string;
  highlightQuery?: string;
  onSelectTerm: (term: LegalGlossaryTerm) => void;
}

export const GlossaryLinkedText: React.FC<GlossaryLinkedTextProps> = ({
  text,
  highlightQuery,
  onSelectTerm,
}) => {
  const segments = useMemo(() => {
    if (!text) return [];
    const parts = text.split(MASTER_GLOSSARY_REGEX);
    const seenInParagraph = new Set<string>();
    return parts.map((part, idx) => {
      const matched = PHRASE_LOOKUP.get(part);
      // Link the first occurrence of each glossary concept in a block to keep prose clean and readable
      if (matched && !seenInParagraph.has(matched.id)) {
        seenInParagraph.add(matched.id);
        return { key: idx, text: part, term: matched };
      }
      return { key: idx, text: part, term: null as LegalGlossaryTerm | null };
    });
  }, [text]);

  return (
    <>
      {segments.map((seg) =>
        seg.term ? (
          <button
            key={seg.key}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectTerm(seg.term!);
            }}
            title={`اضغط لمعرفة معنى: ${seg.term.term}`}
            className="inline underline decoration-dotted decoration-[#C8A24A] decoration-2 underline-offset-4 font-semibold text-[#0B1E3D] dark:text-[#E6C767] hover:bg-[#C8A24A]/15 rounded px-0.5 transition-colors cursor-pointer"
          >
            <SearchHighlightedFragment text={seg.text} query={highlightQuery} />
          </button>
        ) : (
          <React.Fragment key={seg.key}>
            <SearchHighlightedFragment text={seg.text} query={highlightQuery} />
          </React.Fragment>
        )
      )}
    </>
  );
};
