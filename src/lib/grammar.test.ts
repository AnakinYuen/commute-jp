import { describe, expect, it } from 'vitest';
import grammarSeedRaw from '../data/seed_stage1_grammar_drills.json';
import baseSeedRaw from '../data/seed_stage1.json';
import type { Card, ErrorEvent, SRSProgress } from '../types';
import { buildContrastOptions } from './adjNoun';
import { conjugateVerb, isLookalikeGroup1 } from './conjugation';
import {
  inferReviewErrorTag,
  selectTargetedMiniSessionCards,
  summarizeErrorTags,
} from './errors';
import { buildStudyQueue } from './srs';

const baseCards = baseSeedRaw as Card[];
const grammarCards = grammarSeedRaw as Card[];
const allCards = [...baseCards, ...grammarCards];

describe('Expanded Stage 1 grammar drills dataset', () => {
  it('contains >= 15 i-adj, >= 15 na-adj, >= 10 nouns, and lookalike Group 1 verbs with unique IDs', () => {
    const iAdj = grammarCards.filter((c) => c.adj_noun_meta?.pos === 'i_adj');
    const naAdj = grammarCards.filter((c) => c.adj_noun_meta?.pos === 'na_adj');
    const nouns = grammarCards.filter((c) => c.adj_noun_meta?.pos === 'noun');
    const lookalikes = allCards.filter(
      (c) =>
        c.type === 'verb_conjugation' &&
        c.conjugation_meta &&
        isLookalikeGroup1(c.conjugation_meta.dictionary_form, c.kana, c.conjugation_meta.group),
    );

    expect(iAdj.length).toBeGreaterThanOrEqual(15);
    expect(naAdj.length).toBeGreaterThanOrEqual(15);
    expect(nouns.length).toBeGreaterThanOrEqual(10);
    expect(lookalikes.length).toBeGreaterThanOrEqual(6);
    expect(new Set(allCards.map((c) => c.id)).size).toBe(allCards.length);
  });

  it('marks きれい, 嫌い, 有名, and いい as traps with complete 4-cell tense grids', () => {
    for (const word of ['きれい', '嫌い', '有名', 'いい']) {
      const card = grammarCards.find((c) => c.japanese === word && c.type === 'adj_noun_tense');
      expect(card).toBeDefined();
      expect(card?.adj_noun_meta?.is_trap).toBe(true);
      const t = card!.adj_noun_meta!.tenses;
      expect(t.present_aff).toBeTruthy();
      expect(t.present_neg).toBeTruthy();
      expect(t.past_aff).toBeTruthy();
      expect(t.past_neg).toBeTruthy();
    }
  });
});

describe('Verb lookalike detection & stem/ending diff', () => {
  it('detects lookalike Group 1 verbs and leaves genuine Group 2 alone', () => {
    expect(isLookalikeGroup1('帰る', 'かえる', 1)).toBe(true);
    expect(isLookalikeGroup1('切る', 'きる', 1)).toBe(true);
    expect(isLookalikeGroup1('入る', 'はいる', 1)).toBe(true);
    expect(isLookalikeGroup1('走る', 'はしる', 1)).toBe(true);
    expect(isLookalikeGroup1('食べる', 'たべる', 2)).toBe(false);
    expect(isLookalikeGroup1('見る', 'みる', 2)).toBe(false);
  });

  it('provides accurate stem, ending, 音便 label, and masu hint', () => {
    const kaeru = conjugateVerb('帰る', 'かえる', 1, 'te');
    expect(kaeru.stem).toBe('帰');
    expect(kaeru.ending).toBe('って');
    expect(kaeru.soundChangeLabel).toBe('促音便');
    expect(kaeru.masuForm).toBe('帰ります');

    const nomu = conjugateVerb('飲む', 'のむ', 1, 'te');
    expect(nomu.stem).toBe('飲');
    expect(nomu.ending).toBe('んで');
    expect(nomu.soundChangeLabel).toBe('撥音便');

    const kaku = conjugateVerb('書く', 'かく', 1, 'te');
    expect(kaku.stem).toBe('書');
    expect(kaku.ending).toBe('いて');
    expect(kaku.soundChangeLabel).toBe('イ音便');
  });
});

describe('Adjective & noun contrast drills and trap diagnosis', () => {
  it('creates きれい past_neg contrast pairing じゃなかった vs くなかった with adj_pos_trap tag', () => {
    const kirei = grammarCards.find((c) => c.japanese === 'きれい')!;
    const options = buildContrastOptions(kirei, 'past_neg');
    expect(options.length).toBe(4);
    expect(options.some((o) => o.text === 'きれいじゃなかったです')).toBe(true);
    const trapOpt = options.find((o) => o.text === 'きれくなかったです');
    expect(trapOpt).toBeDefined();
    expect(trapOpt?.reasonIfPicked?.errorTag).toBe('adj_pos_trap');
  });

  it('creates いい exception trap distractor (いくなかったです)', () => {
    const ii = grammarCards.find((c) => c.japanese === 'いい')!;
    const options = buildContrastOptions(ii, 'past_neg');
    expect(options.some((o) => o.text === 'よくなかったです')).toBe(true);
    const wrongPos = options.find((o) => o.text === 'いいじゃなかったです');
    expect(wrongPos?.reasonIfPicked?.errorTag).toBe('adj_pos_trap');
  });
});

describe('Error taxonomy & adaptive queue', () => {
  it('summarizes top 2 error tags and picks 5 targeted mini-session cards', () => {
    const logs: ErrorEvent[] = [
      { id: 'e1', card_id: 'adj-na-01', error_tag: 'adj_pos_trap', created_at: '2027-01-01T00:00:00Z', source: 'drill' },
      { id: 'e2', card_id: 'adj-na-02', error_tag: 'adj_pos_trap', created_at: '2027-01-01T00:01:00Z', source: 'drill' },
      { id: 'e3', card_id: 'verb-la-01', error_tag: 'group_mismatch', created_at: '2027-01-01T00:02:00Z', source: 'drill' },
      { id: 'e4', card_id: 'part-01', error_tag: 'particle_mismatch', created_at: '2027-01-01T00:03:00Z', source: 'drill' },
      { id: 'e5', card_id: 'adj-na-01', error_tag: 'adj_pos_trap', created_at: '2027-01-01T00:04:00Z', source: 'drill' },
    ];
    const top = summarizeErrorTags(logs, 2);
    expect(top.map((x) => x.tag)).toEqual(['adj_pos_trap', 'group_mismatch']);
    expect(top[0].count).toBe(3);

    const session = selectTargetedMiniSessionCards(allCards, logs, new Map<string, SRSProgress>(), 5);
    expect(session.cards.length).toBe(5);
    expect(session.cards[0].id).toBe('adj-na-01');
    expect(session.focusTags).toEqual(['adj_pos_trap', 'group_mismatch']);
  });

  it('infers appropriate error tags from review misses', () => {
    const lookalike = grammarCards.find((c) => c.japanese === '切る')!;
    const trapAdj = grammarCards.find((c) => c.japanese === 'きれい')!;
    const regVerb = baseCards.find((c) => c.japanese === '飲む')!;
    expect(inferReviewErrorTag(lookalike)).toBe('group_mismatch');
    expect(inferReviewErrorTag(trapAdj)).toBe('adj_pos_trap');
    expect(inferReviewErrorTag(regVerb)).toBe('sound_change_音便');
  });

  it('includes adj_noun_tense cards in interleaved daily study queue', () => {
    const sample: Card[] = [
      baseCards.find((c) => c.type === 'vocab')!,
      baseCards.find((c) => c.type === 'verb_conjugation')!,
      grammarCards.find((c) => c.type === 'adj_noun_tense')!,
      baseCards.find((c) => c.type === 'grammar_particle')!,
    ];
    const q = buildStudyQueue(sample, new Map(), { dailyNewLimit: 4, newIntroducedToday: 0 });
    expect(q.queue.map((c) => c.type)).toEqual([
      'vocab',
      'verb_conjugation',
      'adj_noun_tense',
      'grammar_particle',
    ]);
  });
});
