import { describe, expect, it } from 'vitest';
import seedData from '../data/seed_stage1.json';
import type { Card } from '../types';
import { buildVerbDistractors, conjugateVerb } from './conjugation';
import { buildWordRuby } from './furigana';

const cards = seedData as Card[];

describe('Verb conjugation engine', () => {
  it('handles Group 1 sound changes and 行く exception', () => {
    expect(conjugateVerb('行く', 'いく', 1, 'te').kanji).toBe('行って');
    expect(conjugateVerb('行く', 'いく', 1, 'ta').kanji).toBe('行った');
    expect(conjugateVerb('帰る', 'かえる', 1, 'te').kanji).toBe('帰って');
    expect(conjugateVerb('買う', 'かう', 1, 'nai').kanji).toBe('買わない');
    expect(conjugateVerb('待つ', 'まつ', 1, 'te').kanji).toBe('待って');
    expect(conjugateVerb('書く', 'かく', 1, 'te').kanji).toBe('書いて');
    expect(conjugateVerb('急ぐ', 'いそぐ', 1, 'te').kanji).toBe('急いで');
    expect(conjugateVerb('飲む', 'のむ', 1, 'te').kanji).toBe('飲んで');
    expect(conjugateVerb('遊ぶ', 'あそぶ', 1, 'ta').kanji).toBe('遊んだ');
    expect(conjugateVerb('話す', 'はなす', 1, 'te').kanji).toBe('話して');
    expect(conjugateVerb('話す', 'はなす', 1, 'potential').kanji).toBe('話せる');
    expect(conjugateVerb('使う', 'つかう', 1, 'masu').kanji).toBe('使います');
  });

  it('handles Group 2 ichidan verbs', () => {
    expect(conjugateVerb('食べる', 'たべる', 2, 'te').kanji).toBe('食べて');
    expect(conjugateVerb('食べる', 'たべる', 2, 'nai').kanji).toBe('食べない');
    expect(conjugateVerb('食べる', 'たべる', 2, 'ta').kanji).toBe('食べた');
    expect(conjugateVerb('食べる', 'たべる', 2, 'masu').kanji).toBe('食べます');
    expect(conjugateVerb('食べる', 'たべる', 2, 'potential').kanji).toBe('食べられる');
  });

  it('handles Group 3 irregular verbs', () => {
    expect(conjugateVerb('する', 'する', 3, 'te').kanji).toBe('して');
    expect(conjugateVerb('する', 'する', 3, 'nai').kanji).toBe('しない');
    expect(conjugateVerb('する', 'する', 3, 'potential').kanji).toBe('できる');
    expect(conjugateVerb('来る', 'くる', 3, 'te').kana).toBe('きて');
    expect(conjugateVerb('来る', 'くる', 3, 'nai').kana).toBe('こない');
    expect(conjugateVerb('来る', 'くる', 3, 'masu').kana).toBe('きます');
    expect(conjugateVerb('来る', 'くる', 3, 'potential').kana).toBe('こられる');
  });

  it('generates 3 distinct wrong distractors for every verb card', () => {
    const verbs = cards.filter((c) => c.type === 'verb_conjugation');
    expect(verbs.length).toBe(30);
    for (const v of verbs) {
      const meta = v.conjugation_meta!;
      const distractors = buildVerbDistractors(meta.dictionary_form, v.kana, meta.group, meta.target_form);
      const correct = conjugateVerb(meta.dictionary_form, v.kana, meta.group, meta.target_form).kanji;
      expect(distractors.length).toBe(3);
      expect(distractors).not.toContain(correct);
      expect(new Set(distractors).size).toBe(3);
    }
  });
});

describe('Seed dataset integrity', () => {
  it('contains exact Stage 1 counts and unique IDs', () => {
    expect(cards.filter((c) => c.type === 'verb_conjugation').length).toBe(30);
    expect(cards.filter((c) => c.type === 'grammar_particle').length).toBe(20);
    expect(cards.filter((c) => c.type === 'vocab').length).toBe(30);
    expect(new Set(cards.map((c) => c.id)).size).toBe(80);
  });

  it('splits okurigana cleanly for furigana ruby display', () => {
    expect(buildWordRuby('食べる', 'たべる')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べる' },
    ]);
    expect(buildWordRuby('お弁当', 'おべんとう')).toEqual([
      { text: 'お' },
      { text: '弁当', reading: 'べんとう' },
    ]);
    expect(buildWordRuby('コーヒー', 'コーヒー')).toEqual([{ text: 'コーヒー' }]);
  });
});
