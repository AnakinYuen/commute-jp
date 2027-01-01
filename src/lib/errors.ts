import type { Card, ErrorEvent, ErrorTag, SRSProgress } from '../types';
import { isLookalikeGroup1 } from './conjugation';

export interface ErrorTagMeta {
  tag: ErrorTag;
  label: string;
  short: string;
  tip: string;
  color: string;
}

export const ERROR_TAG_META: Record<ErrorTag, ErrorTagMeta> = {
  group_mismatch: {
    tag: 'group_mismatch',
    label: '動詞分類混淆',
    short: '動詞分類',
    tip: '多用「ます形驗算」區分 假裝2類嘅1類動詞（帰る・切る・入る・走る）。',
    color: '#E87A4A',
  },
  sound_change_音便: {
    tag: 'sound_change_音便',
    label: '音便變形',
    short: '音便變形',
    tip: '記實三組口訣：う/つ/る→って、む/ぶ/ぬ→んで、く→いて／ぐ→いで。',
    color: '#E5A93C',
  },
  adj_pos_trap: {
    tag: 'adj_pos_trap',
    label: '詞性陷阱（い vs な）',
    short: '詞性陷阱',
    tip: '「きれい・嫌い・有名」都係な形容詞，否定過去要用 〜じゃなかった。',
    color: '#E56B6F',
  },
  tense_neg_past: {
    tag: 'tense_neg_past',
    label: '否定／過去時態',
    short: '否定過去',
    tip: '用 2×2 格子分清：肯定／否定 × 現在／過去。',
    color: '#5BA4CF',
  },
  particle_mismatch: {
    tag: 'particle_mismatch',
    label: '助詞用法',
    short: '助詞用法',
    tip: '重點分清：靜態存在「に」vs 動作地點「で」、主題「は」vs 主語「が」。',
    color: '#3FB984',
  },
};

export interface ErrorSummaryItem {
  tag: ErrorTag;
  count: number;
  meta: ErrorTagMeta;
}

/**
 * Aggregates wrong attempt logs and returns top error tags sorted descending.
 */
export function summarizeErrorTags(
  errorLogs: ErrorEvent[],
  limit = 2,
): ErrorSummaryItem[] {
  const counts = new Map<ErrorTag, number>();
  for (const log of errorLogs) {
    counts.set(log.error_tag, (counts.get(log.error_tag) ?? 0) + 1);
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([tag, count]) => ({
      tag,
      count,
      meta: ERROR_TAG_META[tag],
    }));
}

/**
 * Infers the most accurate ErrorTag when a user marks "1 再嚟 (Again)" inside
 * active card review.
 */
export function inferReviewErrorTag(card: Card): ErrorTag {
  if (card.type === 'grammar_particle') {
    return 'particle_mismatch';
  }
  if (card.type === 'adj_noun_tense') {
    return card.adj_noun_meta?.is_trap ? 'adj_pos_trap' : 'tense_neg_past';
  }
  if (card.type === 'verb_conjugation' && card.conjugation_meta) {
    const { dictionary_form, group, is_lookalike } = card.conjugation_meta;
    if (is_lookalike || isLookalikeGroup1(dictionary_form, card.kana, group)) {
      return 'group_mismatch';
    }
    return 'sound_change_音便';
  }
  return 'tense_neg_past';
}

function matchesTag(card: Card, tag: ErrorTag): boolean {
  if (tag === 'particle_mismatch') return card.type === 'grammar_particle';
  if (tag === 'group_mismatch') {
    return (
      card.type === 'verb_conjugation' &&
      Boolean(
        card.conjugation_meta &&
          (card.conjugation_meta.is_lookalike ||
            isLookalikeGroup1(
              card.conjugation_meta.dictionary_form,
              card.kana,
              card.conjugation_meta.group,
            )),
      )
    );
  }
  if (tag === 'sound_change_音便') return card.type === 'verb_conjugation';
  if (tag === 'adj_pos_trap') {
    return card.type === 'adj_noun_tense' && Boolean(card.adj_noun_meta?.is_trap);
  }
  if (tag === 'tense_neg_past') return card.type === 'adj_noun_tense';
  return false;
}

/**
 * Builds a focused 5-card mini-session prioritizing:
 * 1. Cards previously missed with the user's top error tag(s)
 * 2. Other cards matching the user's top error tag(s)
 * 3. Lookalike Group 1 verbs + trap adjectives (warm-up fallback)
 */
export function selectTargetedMiniSessionCards(
  cards: Card[],
  errorLogs: ErrorEvent[],
  progressMap: Map<string, SRSProgress>,
  targetCount = 5,
): { cards: Card[]; focusTags: ErrorTag[] } {
  const top = summarizeErrorTags(errorLogs, 2);
  const focusTags: ErrorTag[] =
    top.length > 0 ? top.map((x) => x.tag) : ['group_mismatch', 'adj_pos_trap'];

  const missCounts = new Map<string, number>();
  for (const log of errorLogs) {
    if (focusTags.includes(log.error_tag)) {
      missCounts.set(log.card_id, (missCounts.get(log.card_id) ?? 0) + 1);
    }
  }

  const chosen: Card[] = [];
  const chosenIds = new Set<string>();

  const pushCard = (c: Card) => {
    if (chosen.length >= targetCount || chosenIds.has(c.id)) return;
    chosen.push(c);
    chosenIds.add(c.id);
  };

  // Tier 1: cards actually missed under focus tags (highest misses / lapses first)
  const missedPool = cards
    .filter((c) => (missCounts.get(c.id) ?? 0) > 0)
    .sort((a, b) => {
      const diff = (missCounts.get(b.id) ?? 0) - (missCounts.get(a.id) ?? 0);
      if (diff !== 0) return diff;
      const lapseA = progressMap.get(a.id)?.lapses ?? 0;
      const lapseB = progressMap.get(b.id)?.lapses ?? 0;
      return lapseB - lapseA;
    });
  for (const c of missedPool) pushCard(c);

  // Tier 2: matching cards for each focus tag
  for (const tag of focusTags) {
    const tagPool = cards.filter((c) => matchesTag(c, tag));
    for (const c of tagPool) pushCard(c);
  }

  // Tier 3: broad fallback (any verb or adj_noun_tense card)
  for (const c of cards) {
    if (c.type === 'verb_conjugation' || c.type === 'adj_noun_tense') {
      pushCard(c);
    }
  }

  return { cards: chosen, focusTags };
}
