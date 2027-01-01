import type { Card, Rating, SRSProgress } from '../types';

export const DEFAULT_EASE_FACTOR = 2.5;
export const MIN_EASE_FACTOR = 1.3;
export const MS_PER_MINUTE = 60 * 1000;
export const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

const AGAIN_STEP_MINUTES = 1;
const HARD_LEARNING_MINUTES = 6;
const GOOD_LEARNING_MINUTES = 10;
const RELEARN_STEP_MINUTES = 10;

export interface ReviewResult {
  next: SRSProgress;
  requeueInSession: boolean;
  intervalLabel: string;
}

export interface QueueCounts {
  overdue: number;
  relearning: number;
  learning: number;
  newAvailable: number;
  newQueued: number;
}

export interface StudyQueueResult {
  queue: Card[];
  counts: QueueCounts;
}

export function createInitialProgress(
  cardId: string,
  now: Date = new Date(),
): SRSProgress {
  return {
    card_id: cardId,
    state: 'new',
    ease_factor: DEFAULT_EASE_FACTOR,
    interval_days: 0,
    repetitions: 0,
    lapses: 0,
    due_at: now.toISOString(),
    last_reviewed_at: null,
  };
}

function addMinutes(date: Date, minutes: number): string {
  return new Date(date.getTime() + minutes * MS_PER_MINUTE).toISOString();
}

function addDays(date: Date, days: number): string {
  return new Date(date.getTime() + days * MS_PER_DAY).toISOString();
}

function clampEase(value: number): number {
  return Math.round(Math.max(MIN_EASE_FACTOR, value) * 100) / 100;
}

export function formatIntervalLabel(intervalDays: number, minutesFallback?: number): string {
  if (minutesFallback !== undefined && minutesFallback > 0) {
    if (minutesFallback < 60) return `${minutesFallback}m`;
    const hours = Math.round(minutesFallback / 60);
    return `${hours}h`;
  }
  if (intervalDays < 1) {
    const mins = Math.max(1, Math.round(intervalDays * 24 * 60));
    if (mins < 60) return `${mins}m`;
    return `${Math.round(mins / 60)}h`;
  }
  if (intervalDays < 30) {
    return `${intervalDays}d`;
  }
  if (intervalDays < 365) {
    const months = Math.round((intervalDays / 30) * 10) / 10;
    return `${months}mo`;
  }
  const years = Math.round((intervalDays / 365) * 10) / 10;
  return `${years}y`;
}

/**
 * Deterministic SM-2 inspired scheduling engine.
 * - Rating 1 (Again / 再嚟): short step & re-queue inside the active session
 * - Rating 2 (Hard / 有難度): modest growth with slight ease reduction
 * - Rating 3 (Good / 記得): standard SM-2 progression (1d -> 6d -> interval * EF)
 * - Rating 4 (Easy / 輕鬆): accelerated interval with slight ease boost
 */
export function reviewCard(
  current: SRSProgress,
  rating: Rating,
  now: Date = new Date(),
): ReviewResult {
  const nowIso = now.toISOString();
  const ef = current.ease_factor || DEFAULT_EASE_FACTOR;

  // Rating 1: Again -> relearning / short interval, always requeue in current session
  if (rating === 1) {
    const isGraduated = current.state === 'review';
    const nextState = isGraduated || current.state === 'relearning' ? 'relearning' : 'learning';
    const next: SRSProgress = {
      card_id: current.card_id,
      state: nextState,
      ease_factor: clampEase(ef - 0.2),
      interval_days: 0,
      repetitions: 0,
      lapses: isGraduated ? current.lapses + 1 : current.lapses,
      due_at: addMinutes(now, AGAIN_STEP_MINUTES),
      last_reviewed_at: nowIso,
    };
    return {
      next,
      requeueInSession: true,
      intervalLabel: formatIntervalLabel(0, AGAIN_STEP_MINUTES),
    };
  }

  // New / Learning / Relearning transitions
  if (current.state === 'new' || current.state === 'learning' || current.state === 'relearning') {
    if (rating === 2) {
      const mins = current.state === 'relearning' ? RELEARN_STEP_MINUTES : HARD_LEARNING_MINUTES;
      const next: SRSProgress = {
        card_id: current.card_id,
        state: current.state === 'relearning' ? 'relearning' : 'learning',
        ease_factor: clampEase(ef - 0.12),
        interval_days: 0,
        repetitions: current.repetitions,
        lapses: current.lapses,
        due_at: addMinutes(now, mins),
        last_reviewed_at: nowIso,
      };
      return {
        next,
        requeueInSession: true,
        intervalLabel: formatIntervalLabel(0, mins),
      };
    }

    if (rating === 3) {
      // First Good on a brand new card goes to short learning step (10m) or graduates to 1d if already learning
      if (current.state === 'new') {
        const next: SRSProgress = {
          card_id: current.card_id,
          state: 'learning',
          ease_factor: clampEase(ef),
          interval_days: 0,
          repetitions: 1,
          lapses: current.lapses,
          due_at: addMinutes(now, GOOD_LEARNING_MINUTES),
          last_reviewed_at: nowIso,
        };
        return {
          next,
          requeueInSession: false,
          intervalLabel: formatIntervalLabel(0, GOOD_LEARNING_MINUTES),
        };
      }

      const graduatedInterval = 1;
      const next: SRSProgress = {
        card_id: current.card_id,
        state: 'review',
        ease_factor: clampEase(ef),
        interval_days: graduatedInterval,
        repetitions: Math.max(1, current.repetitions + 1),
        lapses: current.lapses,
        due_at: addDays(now, graduatedInterval),
        last_reviewed_at: nowIso,
      };
      return {
        next,
        requeueInSession: false,
        intervalLabel: formatIntervalLabel(graduatedInterval),
      };
    }

    // rating === 4 (Easy) graduates immediately with a 4-day interval
    const easyInterval = 4;
    const next: SRSProgress = {
      card_id: current.card_id,
      state: 'review',
      ease_factor: clampEase(ef + 0.15),
      interval_days: easyInterval,
      repetitions: Math.max(1, current.repetitions + 1),
      lapses: current.lapses,
      due_at: addDays(now, easyInterval),
      last_reviewed_at: nowIso,
    };
    return {
      next,
      requeueInSession: false,
      intervalLabel: formatIntervalLabel(easyInterval),
    };
  }

  // Review state (standard SM-2 progression)
  const prevInterval = Math.max(1, current.interval_days);
  let nextInterval: number;
  let nextEf = ef;

  if (rating === 2) {
    nextInterval = Math.max(prevInterval + 1, Math.round(prevInterval * 1.2));
    nextEf = clampEase(ef - 0.15);
  } else if (rating === 3) {
    if (current.repetitions <= 1) {
      nextInterval = 6;
    } else {
      nextInterval = Math.max(prevInterval + 1, Math.round(prevInterval * ef));
    }
    nextEf = clampEase(ef);
  } else {
    // rating === 4
    const base = current.repetitions <= 1 ? 6 : Math.round(prevInterval * ef);
    nextInterval = Math.max(prevInterval + 2, Math.round(base * 1.3));
    nextEf = clampEase(ef + 0.15);
  }

  const next: SRSProgress = {
    card_id: current.card_id,
    state: 'review',
    ease_factor: nextEf,
    interval_days: nextInterval,
    repetitions: current.repetitions + 1,
    lapses: current.lapses,
    due_at: addDays(now, nextInterval),
    last_reviewed_at: nowIso,
  };
  return {
    next,
    requeueInSession: false,
    intervalLabel: formatIntervalLabel(nextInterval),
  };
}

export function previewIntervals(
  current: SRSProgress,
  now: Date = new Date(),
): Record<Rating, string> {
  return {
    1: reviewCard(current, 1, now).intervalLabel,
    2: reviewCard(current, 2, now).intervalLabel,
    3: reviewCard(current, 3, now).intervalLabel,
    4: reviewCard(current, 4, now).intervalLabel,
  };
}

/**
 * Boosts a card's priority after a missed drill answer so it surfaces at the
 * front of the next commute session.
 */
export function boostCardPriority(
  current: SRSProgress,
  now: Date = new Date(),
): SRSProgress {
  return {
    card_id: current.card_id,
    state: 'relearning',
    ease_factor: clampEase((current.ease_factor || DEFAULT_EASE_FACTOR) - 0.15),
    interval_days: 0,
    repetitions: 0,
    lapses: current.lapses + 1,
    due_at: now.toISOString(),
    last_reviewed_at: current.last_reviewed_at,
  };
}

/**
 * Interleave new cards across vocab, verb conjugation, and particle types so
 * a 30-minute morning commute session always mixes active recall formats.
 */
function interleaveNewCards(cards: Card[]): Card[] {
  const vocab = cards.filter((c) => c.type === 'vocab');
  const verbs = cards.filter((c) => c.type === 'verb_conjugation');
  const particles = cards.filter((c) => c.type === 'grammar_particle');
  const adjNouns = cards.filter((c) => c.type === 'adj_noun_tense');
  const result: Card[] = [];

  const maxLen = Math.max(vocab.length, verbs.length, particles.length, adjNouns.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < vocab.length) result.push(vocab[i]);
    if (i < verbs.length) result.push(verbs[i]);
    if (i < adjNouns.length) result.push(adjNouns[i]);
    if (i < particles.length) result.push(particles[i]);
  }
  return result;
}

export interface BuildQueueOptions {
  dailyNewLimit: number;
  newIntroducedToday: number;
  now?: Date;
}

/**
 * Queue ordering:
 * 1. Overdue review cards (oldest due_at first)
 * 2. Relearning cards (due or boosted from drill mistakes)
 * 3. Due learning cards
 * 4. New cards capped by remaining daily limit
 */
export function buildStudyQueue(
  cards: Card[],
  progressMap: Map<string, SRSProgress>,
  options: BuildQueueOptions,
): StudyQueueResult {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();

  const overdue: Array<{ card: Card; dueMs: number }> = [];
  const relearning: Array<{ card: Card; dueMs: number }> = [];
  const learning: Array<{ card: Card; dueMs: number }> = [];
  const newCards: Card[] = [];

  for (const card of cards) {
    const prog = progressMap.get(card.id);
    if (!prog || prog.state === 'new') {
      newCards.push(card);
      continue;
    }

    const dueMs = new Date(prog.due_at).getTime();
    if (prog.state === 'review') {
      if (dueMs <= nowMs) {
        overdue.push({ card, dueMs });
      }
    } else if (prog.state === 'relearning') {
      // Relearning cards stay prioritized in the next session
      relearning.push({ card, dueMs });
    } else if (prog.state === 'learning') {
      if (dueMs <= nowMs) {
        learning.push({ card, dueMs });
      }
    }
  }

  overdue.sort((a, b) => a.dueMs - b.dueMs);
  relearning.sort((a, b) => a.dueMs - b.dueMs);
  learning.sort((a, b) => a.dueMs - b.dueMs);

  const remainingNewAllowance = Math.max(
    0,
    options.dailyNewLimit - options.newIntroducedToday,
  );
  const interleavedNew = interleaveNewCards(newCards);
  const selectedNew = interleavedNew.slice(0, remainingNewAllowance);

  const queue: Card[] = [
    ...overdue.map((x) => x.card),
    ...relearning.map((x) => x.card),
    ...learning.map((x) => x.card),
    ...selectedNew,
  ];

  return {
    queue,
    counts: {
      overdue: overdue.length,
      relearning: relearning.length,
      learning: learning.length,
      newAvailable: newCards.length,
      newQueued: selectedNew.length,
    },
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
