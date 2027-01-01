import { describe, expect, it } from 'vitest';
import type { Card, SRSProgress } from '../types';
import {
  boostCardPriority,
  buildStudyQueue,
  createInitialProgress,
  DEFAULT_EASE_FACTOR,
  MIN_EASE_FACTOR,
  MS_PER_DAY,
  previewIntervals,
  reviewCard,
} from './srs';

const BASE_TIME = new Date('2027-01-01T00:30:00.000Z'); // 08:30 HKT morning commute

function makeCard(id: string, type: Card['type']): Card {
  return {
    id,
    type,
    level: 'N5',
    japanese: id,
    kana: id,
    meaning_zh: id,
    example_ja: id,
    example_kana: id,
    example_zh: id,
  };
}

describe('SM-2 SRS engine', () => {
  it('initializes new cards with default ease factor and due now', () => {
    const p = createInitialProgress('vocab-01', BASE_TIME);
    expect(p.state).toBe('new');
    expect(p.ease_factor).toBe(DEFAULT_EASE_FACTOR);
    expect(p.interval_days).toBe(0);
    expect(p.repetitions).toBe(0);
    expect(p.lapses).toBe(0);
    expect(p.due_at).toBe(BASE_TIME.toISOString());
    expect(p.last_reviewed_at).toBeNull();
  });

  it('re-queues Again (1) within the session and lowers ease factor', () => {
    const init = createInitialProgress('v1', BASE_TIME);
    const res = reviewCard(init, 1, BASE_TIME);
    expect(res.requeueInSession).toBe(true);
    expect(res.next.state).toBe('learning');
    expect(res.next.ease_factor).toBe(2.3);
    expect(res.next.repetitions).toBe(0);
    expect(res.intervalLabel).toBe('1m');
  });

  it('moves graduated review cards into relearning and increments lapses on Again (1)', () => {
    const reviewed: SRSProgress = {
      card_id: 'v1',
      state: 'review',
      ease_factor: 2.5,
      interval_days: 6,
      repetitions: 2,
      lapses: 0,
      due_at: BASE_TIME.toISOString(),
      last_reviewed_at: new Date(BASE_TIME.getTime() - 6 * MS_PER_DAY).toISOString(),
    };
    const res = reviewCard(reviewed, 1, BASE_TIME);
    expect(res.requeueInSession).toBe(true);
    expect(res.next.state).toBe('relearning');
    expect(res.next.lapses).toBe(1);
    expect(res.next.interval_days).toBe(0);
    expect(res.next.repetitions).toBe(0);
  });

  it('never drops ease factor below MIN_EASE_FACTOR (1.3)', () => {
    let p = createInitialProgress('v1', BASE_TIME);
    for (let i = 0; i < 20; i++) {
      p = reviewCard(p, 1, BASE_TIME).next;
    }
    expect(p.ease_factor).toBe(MIN_EASE_FACTOR);
  });

  it('progresses Good (3) deterministically: new -> 10m -> 1d -> 6d -> interval * EF', () => {
    const init = createInitialProgress('v1', BASE_TIME);
    const step1 = reviewCard(init, 3, BASE_TIME);
    expect(step1.next.state).toBe('learning');
    expect(step1.intervalLabel).toBe('10m');

    const step2 = reviewCard(step1.next, 3, BASE_TIME);
    expect(step2.next.state).toBe('review');
    expect(step2.next.interval_days).toBe(1);
    expect(step2.next.repetitions).toBe(2);

    // Next review with Good on repetitions=2 uses round(1 * 2.5) = 3
    const step3 = reviewCard(step2.next, 3, BASE_TIME);
    expect(step3.next.interval_days).toBe(3);

    // Review with repetitions=1 jumps to 6 days (classic SM-2)
    const freshReview: SRSProgress = {
      ...step2.next,
      repetitions: 1,
      interval_days: 1,
    };
    const jump6 = reviewCard(freshReview, 3, BASE_TIME);
    expect(jump6.next.interval_days).toBe(6);
  });

  it('graduates Easy (4) immediately to 4 days with ease boost', () => {
    const init = createInitialProgress('v1', BASE_TIME);
    const res = reviewCard(init, 4, BASE_TIME);
    expect(res.next.state).toBe('review');
    expect(res.next.interval_days).toBe(4);
    expect(res.next.ease_factor).toBe(2.65);
    expect(res.intervalLabel).toBe('4d');
  });

  it('previews intervals for all 4 thumb rating buttons', () => {
    const init = createInitialProgress('v1', BASE_TIME);
    const labels = previewIntervals(init, BASE_TIME);
    expect(labels[1]).toBe('1m');
    expect(labels[2]).toBe('6m');
    expect(labels[3]).toBe('10m');
    expect(labels[4]).toBe('4d');
  });

  it('boosts drill mistake cards into immediate relearning', () => {
    const futureReview: SRSProgress = {
      card_id: 'verb-01',
      state: 'review',
      ease_factor: 2.5,
      interval_days: 10,
      repetitions: 3,
      lapses: 0,
      due_at: new Date(BASE_TIME.getTime() + 10 * MS_PER_DAY).toISOString(),
      last_reviewed_at: BASE_TIME.toISOString(),
    };
    const boosted = boostCardPriority(futureReview, BASE_TIME);
    expect(boosted.state).toBe('relearning');
    expect(boosted.due_at).toBe(BASE_TIME.toISOString());
    expect(boosted.lapses).toBe(1);
    expect(boosted.ease_factor).toBe(2.35);
  });

  it('prioritizes overdue -> relearning -> learning -> capped interleaved new cards', () => {
    const cards = [
      makeCard('overdue-late', 'vocab'),
      makeCard('overdue-early', 'vocab'),
      makeCard('relearn-1', 'verb_conjugation'),
      makeCard('learn-due', 'vocab'),
      makeCard('future-review', 'vocab'),
      makeCard('new-v1', 'vocab'),
      makeCard('new-v2', 'vocab'),
      makeCard('new-verb1', 'verb_conjugation'),
      makeCard('new-part1', 'grammar_particle'),
    ];

    const map = new Map<string, SRSProgress>([
      [
        'overdue-late',
        {
          card_id: 'overdue-late',
          state: 'review',
          ease_factor: 2.5,
          interval_days: 3,
          repetitions: 2,
          lapses: 0,
          due_at: new Date(BASE_TIME.getTime() - 1 * MS_PER_DAY).toISOString(),
          last_reviewed_at: null,
        },
      ],
      [
        'overdue-early',
        {
          card_id: 'overdue-early',
          state: 'review',
          ease_factor: 2.5,
          interval_days: 3,
          repetitions: 2,
          lapses: 0,
          due_at: new Date(BASE_TIME.getTime() - 4 * MS_PER_DAY).toISOString(),
          last_reviewed_at: null,
        },
      ],
      [
        'relearn-1',
        {
          card_id: 'relearn-1',
          state: 'relearning',
          ease_factor: 2.2,
          interval_days: 0,
          repetitions: 0,
          lapses: 1,
          due_at: new Date(BASE_TIME.getTime() + 60_000).toISOString(),
          last_reviewed_at: null,
        },
      ],
      [
        'learn-due',
        {
          card_id: 'learn-due',
          state: 'learning',
          ease_factor: 2.5,
          interval_days: 0,
          repetitions: 1,
          lapses: 0,
          due_at: new Date(BASE_TIME.getTime() - 60_000).toISOString(),
          last_reviewed_at: null,
        },
      ],
      [
        'future-review',
        {
          card_id: 'future-review',
          state: 'review',
          ease_factor: 2.5,
          interval_days: 5,
          repetitions: 2,
          lapses: 0,
          due_at: new Date(BASE_TIME.getTime() + 5 * MS_PER_DAY).toISOString(),
          last_reviewed_at: null,
        },
      ],
    ]);

    const result = buildStudyQueue(cards, map, {
      dailyNewLimit: 3,
      newIntroducedToday: 0,
      now: BASE_TIME,
    });

    expect(result.queue.map((c) => c.id)).toEqual([
      'overdue-early',
      'overdue-late',
      'relearn-1',
      'learn-due',
      'new-v1',
      'new-verb1',
      'new-part1',
    ]);
    expect(result.counts).toEqual({
      overdue: 2,
      relearning: 1,
      learning: 1,
      newAvailable: 4,
      newQueued: 3,
    });
  });

  it('respects remaining daily new card allowance', () => {
    const cards = [makeCard('n1', 'vocab'), makeCard('n2', 'vocab'), makeCard('n3', 'vocab')];
    const result = buildStudyQueue(cards, new Map(), {
      dailyNewLimit: 15,
      newIntroducedToday: 14,
      now: BASE_TIME,
    });
    expect(result.queue.map((c) => c.id)).toEqual(['n1']);
    expect(result.counts.newQueued).toBe(1);
  });
});
