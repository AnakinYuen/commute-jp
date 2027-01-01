export interface RubySegment {
  text: string;
  reading?: string;
}

const HAS_KANJI = /[\u4e00-\u9faf\u3400-\u4dbf]/;
const IS_KANA = /^[\u3040-\u30ffー]+$/;

/**
 * Aligns a single Japanese word with its kana reading by stripping shared
 * leading and trailing okurigana so furigana sits cleanly over kanji only.
 * Example: ("食べる", "たべる") -> [{ text: "食", reading: "た" }, { text: "べる" }]
 */
export function buildWordRuby(japanese: string, kana: string): RubySegment[] {
  if (!japanese || !kana || !HAS_KANJI.test(japanese) || japanese === kana) {
    return [{ text: japanese }];
  }

  // Find shared prefix (e.g. お in お弁当 / おべんとう)
  let prefixLen = 0;
  while (
    prefixLen < japanese.length &&
    prefixLen < kana.length &&
    japanese[prefixLen] === kana[prefixLen] &&
    IS_KANA.test(japanese[prefixLen])
  ) {
    prefixLen++;
  }

  // Find shared suffix (e.g. べる in 食べる / たべる)
  let suffixLen = 0;
  while (
    suffixLen < japanese.length - prefixLen &&
    suffixLen < kana.length - prefixLen &&
    japanese[japanese.length - 1 - suffixLen] === kana[kana.length - 1 - suffixLen] &&
    IS_KANA.test(japanese[japanese.length - 1 - suffixLen])
  ) {
    suffixLen++;
  }

  const segments: RubySegment[] = [];
  const prefix = japanese.slice(0, prefixLen);
  const coreJa = japanese.slice(prefixLen, japanese.length - suffixLen);
  const coreKana = kana.slice(prefixLen, kana.length - suffixLen);
  const suffix = japanese.slice(japanese.length - suffixLen);

  if (prefix) segments.push({ text: prefix });
  if (coreJa) {
    if (HAS_KANJI.test(coreJa) && coreKana) {
      segments.push({ text: coreJa, reading: coreKana });
    } else {
      segments.push({ text: coreJa });
    }
  }
  if (suffix) segments.push({ text: suffix });

  return segments;
}

export function containsKanji(text: string): boolean {
  return HAS_KANJI.test(text);
}
