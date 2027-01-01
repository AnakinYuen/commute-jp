export type CardType = 'vocab' | 'verb_conjugation' | 'grammar_particle' | 'adj_noun_tense';

export type JLPTLevel = 'N5' | 'N4';

export type TargetForm = 'masu' | 'te' | 'nai' | 'ta' | 'potential';

export type AdjNounPos = 'i_adj' | 'na_adj' | 'noun';

export type TenseCellKey = 'present_aff' | 'present_neg' | 'past_aff' | 'past_neg';

export type ErrorTag =
  | 'group_mismatch'
  | 'sound_change_音便'
  | 'adj_pos_trap'
  | 'tense_neg_past'
  | 'particle_mismatch';

export interface ConjugationMeta {
  group: 1 | 2 | 3;
  dictionary_form: string;
  target_form: TargetForm;
  is_lookalike?: boolean;
  masu_hint_zh?: string;
}

export interface ParticleMeta {
  sentence_blank: string;
  answer: string;
  one_line_rule_zh: string;
}

export interface AdjNounTenses {
  present_aff: string;
  present_neg: string;
  past_aff: string;
  past_neg: string;
}

export interface AdjNounMeta {
  pos: AdjNounPos;
  is_trap?: boolean;
  trap_note_zh?: string;
  tenses: AdjNounTenses;
  tense_kana?: AdjNounTenses;
  one_line_rule_zh?: string;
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
  adj_noun_meta?: AdjNounMeta;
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

export interface ErrorEvent {
  id: string;
  card_id: string;
  error_tag: ErrorTag;
  created_at: string;
  source: 'drill' | 'review';
}

export type PlaybackSpeed = 0.75 | 1.0 | 1.2;

export interface AppSettings {
  id: 'default';
  daily_new_limit: number;
  show_furigana: boolean;
  tts_rate: PlaybackSpeed;
  blind_listen: boolean;
  verb_drill_guided?: boolean;
}

export interface BackupPayload {
  version: 1 | 2;
  exported_at: string;
  cards: Card[];
  srs_progress: SRSProgress[];
  session_logs: SessionLog[];
  settings: AppSettings;
  error_logs?: ErrorEvent[];
}

export type AppTab = 'today' | 'drill' | 'progress';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  daily_new_limit: 15,
  show_furigana: true,
  tts_rate: 1.0,
  blind_listen: false,
  verb_drill_guided: true,
};
