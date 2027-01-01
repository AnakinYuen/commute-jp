export type CardType = 'vocab' | 'verb_conjugation' | 'grammar_particle';

export type JLPTLevel = 'N5' | 'N4';

export type TargetForm = 'masu' | 'te' | 'nai' | 'ta' | 'potential';

export interface ConjugationMeta {
  group: 1 | 2 | 3;
  dictionary_form: string;
  target_form: TargetForm;
}

export interface ParticleMeta {
  sentence_blank: string;
  answer: string;
  one_line_rule_zh: string;
}

export interface Card {
  id: string;
  type: CardType;
  level: JLPTLevel;
  japanese: string;
  kana: string;
  meaning_zh: string;
  example_ja: string;
  example_kana: string;
  example_zh: string;
  conjugation_meta?: ConjugationMeta;
  particle_meta?: ParticleMeta;
}

export type SRSState = 'new' | 'learning' | 'review' | 'relearning';

export interface SRSProgress {
  card_id: string;
  state: SRSState;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  lapses: number;
  due_at: string;
  last_reviewed_at: string | null;
}

export type Rating = 1 | 2 | 3 | 4;

export type SessionMode = 'morning_active' | 'evening_listen';

export interface SessionLog {
  id: string;
  date: string; // YYYY-MM-DD local date
  mode: SessionMode;
  cards_reviewed: number;
  duration_sec: number;
  wrong_card_ids: string[];
}

export type PlaybackSpeed = 0.75 | 1.0 | 1.2;

export interface AppSettings {
  id: 'default';
  daily_new_limit: number;
  show_furigana: boolean;
  tts_rate: PlaybackSpeed;
  blind_listen: boolean;
}

export interface BackupPayload {
  version: 1;
  exported_at: string;
  cards: Card[];
  srs_progress: SRSProgress[];
  session_logs: SessionLog[];
  settings: AppSettings;
}

export type AppTab = 'today' | 'drill' | 'progress';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  daily_new_limit: 15,
  show_furigana: true,
  tts_rate: 1.0,
  blind_listen: false,
};
