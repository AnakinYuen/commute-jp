import Dexie, { type EntityTable } from 'dexie';
import seedDataRaw from '../data/seed_stage1.json';
import type {
  AppSettings,
  BackupPayload,
  Card,
  SessionLog,
  SessionMode,
  SRSProgress,
} from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { boostCardPriority, createInitialProgress, getLocalDateKey } from './srs';

const SEED_CARDS = seedDataRaw as Card[];

export class CommuteJPDatabase extends Dexie {
  cards!: EntityTable<Card, 'id'>;
  srs_progress!: EntityTable<SRSProgress, 'card_id'>;
  session_logs!: EntityTable<SessionLog, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    super('commute_jp_db');
    this.version(1).stores({
      cards: 'id, type, level',
      srs_progress: 'card_id, state, due_at',
      session_logs: 'id, date, mode',
      settings: 'id',
    });
  }
}

export const db = new CommuteJPDatabase();

export async function ensureDatabaseSeeded(): Promise<void> {
  const cardCount = await db.cards.count();
  if (cardCount === 0) {
    const now = new Date();
    await db.transaction('rw', db.cards, db.srs_progress, db.settings, async () => {
      await db.cards.bulkPut(SEED_CARDS);
      const initialProgress = SEED_CARDS.map((card) => createInitialProgress(card.id, now));
      await db.srs_progress.bulkPut(initialProgress);
      const existingSettings = await db.settings.get('default');
      if (!existingSettings) {
        await db.settings.put(DEFAULT_SETTINGS);
      }
    });
    return;
  }

  // Ensure settings record always exists even after partial imports
  const existingSettings = await db.settings.get('default');
  if (!existingSettings) {
    await db.settings.put(DEFAULT_SETTINGS);
  }
}

export async function loadAllData(): Promise<{
  cards: Card[];
  progressMap: Map<string, SRSProgress>;
  sessionLogs: SessionLog[];
  settings: AppSettings;
}> {
  await ensureDatabaseSeeded();

  const [cards, progressList, sessionLogs, settingsRecord] = await Promise.all([
    db.cards.toArray(),
    db.srs_progress.toArray(),
    db.session_logs.toArray(),
    db.settings.get('default'),
  ]);

  const progressMap = new Map<string, SRSProgress>();
  for (const p of progressList) {
    progressMap.set(p.card_id, p);
  }

  // Ensure any newly imported cards have a progress entry
  const missing: SRSProgress[] = [];
  const now = new Date();
  for (const c of cards) {
    if (!progressMap.has(c.id)) {
      const init = createInitialProgress(c.id, now);
      progressMap.set(c.id, init);
      missing.push(init);
    }
  }
  if (missing.length > 0) {
    await db.srs_progress.bulkPut(missing);
  }

  sessionLogs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1));

  return {
    cards,
    progressMap,
    sessionLogs,
    settings: settingsRecord ?? DEFAULT_SETTINGS,
  };
}

export async function saveProgress(progress: SRSProgress): Promise<void> {
  await db.srs_progress.put(progress);
}

export async function boostCardFromDrill(cardId: string): Promise<SRSProgress> {
  const existing = await db.srs_progress.get(cardId);
  const base = existing ?? createInitialProgress(cardId);
  const boosted = boostCardPriority(base);
  await db.srs_progress.put(boosted);
  return boosted;
}

export async function updateSettings(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings> {
  const current = (await db.settings.get('default')) ?? DEFAULT_SETTINGS;
  const next: AppSettings = { ...current, ...patch, id: 'default' };
  await db.settings.put(next);
  return next;
}

export async function recordSessionLog(input: {
  mode: SessionMode;
  cards_reviewed: number;
  duration_sec: number;
  wrong_card_ids: string[];
}): Promise<SessionLog> {
  const log: SessionLog = {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    date: getLocalDateKey(),
    mode: input.mode,
    cards_reviewed: input.cards_reviewed,
    duration_sec: Math.max(1, Math.round(input.duration_sec)),
    wrong_card_ids: Array.from(new Set(input.wrong_card_ids)),
  };
  await db.session_logs.put(log);
  return log;
}

export async function exportBackup(): Promise<BackupPayload> {
  const [cards, srs_progress, session_logs, settings] = await Promise.all([
    db.cards.toArray(),
    db.srs_progress.toArray(),
    db.session_logs.toArray(),
    db.settings.get('default'),
  ]);

  return {
    version: 1,
    exported_at: new Date().toISOString(),
    cards,
    srs_progress,
    session_logs,
    settings: settings ?? DEFAULT_SETTINGS,
  };
}

function isValidCard(obj: unknown): obj is Card {
  if (!obj || typeof obj !== 'object') return false;
  const c = obj as Record<string, unknown>;
  const validType = c.type === 'vocab' || c.type === 'verb_conjugation' || c.type === 'grammar_particle';
  const validLevel = c.level === 'N5' || c.level === 'N4';
  return (
    typeof c.id === 'string' &&
    c.id.trim().length > 0 &&
    validType &&
    validLevel &&
    typeof c.japanese === 'string' &&
    typeof c.kana === 'string' &&
    typeof c.meaning_zh === 'string' &&
    typeof c.example_ja === 'string' &&
    typeof c.example_kana === 'string' &&
    typeof c.example_zh === 'string'
  );
}

/**
 * Supports importing either:
 * 1. A full backup JSON exported from this app (restores cards, SRS, logs, settings)
 * 2. A raw JSON array of Stage 1/N4 Card objects (merges/upserts new cards without wiping progress!)
 */
export async function importBackupOrCards(rawJson: string): Promise<{
  mode: 'backup' | 'cards';
  cardsImported: number;
}> {
  const parsed: unknown = JSON.parse(rawJson);
  const now = new Date();

  if (Array.isArray(parsed)) {
    const validCards = parsed.filter(isValidCard);
    if (validCards.length === 0) {
      throw new Error('JSON 陣列入面搵唔到有效嘅卡片資料。');
    }

    await db.transaction('rw', db.cards, db.srs_progress, async () => {
      await db.cards.bulkPut(validCards);
      const existingIds = new Set((await db.srs_progress.toCollection().primaryKeys()) as string[]);
      const newProgress = validCards
        .filter((c) => !existingIds.has(c.id))
        .map((c) => createInitialProgress(c.id, now));
      if (newProgress.length > 0) {
        await db.srs_progress.bulkPut(newProgress);
      }
    });

    return { mode: 'cards', cardsImported: validCards.length };
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON 格式唔正確。');
  }

  const payload = parsed as Partial<BackupPayload>;
  if (!Array.isArray(payload.cards)) {
    throw new Error('備份檔缺少 cards 欄位。');
  }
  const validCards = payload.cards.filter(isValidCard);
  if (validCards.length === 0) {
    throw new Error('備份檔入面冇有效嘅卡片。');
  }

  await db.transaction('rw', db.cards, db.srs_progress, db.session_logs, db.settings, async () => {
    await db.cards.clear();
    await db.cards.bulkPut(validCards);

    await db.srs_progress.clear();
    if (Array.isArray(payload.srs_progress) && payload.srs_progress.length > 0) {
      await db.srs_progress.bulkPut(payload.srs_progress);
    } else {
      await db.srs_progress.bulkPut(validCards.map((c) => createInitialProgress(c.id, now)));
    }

    await db.session_logs.clear();
    if (Array.isArray(payload.session_logs) && payload.session_logs.length > 0) {
      await db.session_logs.bulkPut(payload.session_logs);
    }

    if (payload.settings && typeof payload.settings === 'object') {
      await db.settings.put({
        ...DEFAULT_SETTINGS,
        ...payload.settings,
        id: 'default',
      });
    }
  });

  return { mode: 'backup', cardsImported: validCards.length };
}

export async function resetAllProgress(): Promise<void> {
  const now = new Date();
  await db.transaction('rw', db.cards, db.srs_progress, db.session_logs, async () => {
    const cards = await db.cards.toArray();
    await db.srs_progress.clear();
    await db.srs_progress.bulkPut(cards.map((c) => createInitialProgress(c.id, now)));
    await db.session_logs.clear();
  });
}

export function computeNewIntroducedToday(progressMap: Map<string, SRSProgress>, todayKey: string): number {
  let count = 0;
  for (const p of progressMap.values()) {
    if (!p.last_reviewed_at) continue;
    const reviewedKey = getLocalDateKey(new Date(p.last_reviewed_at));
    // Approximate new cards first introduced today: reviewed today and still in learning/first rep or interval <= 4
    if (reviewedKey === todayKey && p.repetitions <= 1 && p.lapses === 0) {
      count++;
    }
  }
  return count;
}

export function computeStreakDays(sessionLogs: SessionLog[], today: Date = new Date()): number {
  const activeDates = new Set(
    sessionLogs.filter((l) => l.cards_reviewed > 0).map((l) => l.date),
  );
  if (activeDates.size === 0) return 0;

  let streak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  // Allow streak to stay alive if user hasn't reviewed today yet but reviewed yesterday
  if (!activeDates.has(getLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDates.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
