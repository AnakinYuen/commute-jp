import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { buildVerbDistractors, conjugateVerb, FORM_LABELS } from '../lib/conjugation';
import { speakJapanese } from '../lib/speech';
import type { Card, PlaybackSpeed, TargetForm } from '../types';
import { FuriganaWord } from './FuriganaText';

type DrillMode = 'mix' | 'verb' | 'particle';

interface DrillQuestion {
  key: string;
  card: Card;
  kind: 'verb' | 'particle';
  targetForm?: TargetForm;
  promptMain: string;
  promptSub: string;
  correctAnswer: string;
  options: string[];
  ruleZh: string;
}

interface DrillViewProps {
  cards: Card[];
  showFurigana: boolean;
  ttsRate: PlaybackSpeed;
  onMissCard: (cardId: string) => Promise<void>;
}

const CORE_PARTICLES = ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'から', 'まで'];
const DRILL_VERB_FORMS: TargetForm[] = ['te', 'nai', 'ta'];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildQuestion(
  verbCards: Card[],
  particleCards: Card[],
  mode: DrillMode,
  lastCardId: string | null,
): DrillQuestion | null {
  const pickVerb =
    mode === 'verb'
      ? true
      : mode === 'particle'
        ? false
        : Math.random() < 0.55;

  if (pickVerb && verbCards.length > 0) {
    const pool = verbCards.filter((c) => c.id !== lastCardId);
    const card = (pool.length > 0 ? pool : verbCards)[
      Math.floor(Math.random() * (pool.length > 0 ? pool.length : verbCards.length))
    ];
    const meta = card.conjugation_meta!;
    const targetForm = DRILL_VERB_FORMS[Math.floor(Math.random() * DRILL_VERB_FORMS.length)];
    const output = conjugateVerb(meta.dictionary_form, card.kana, meta.group, targetForm);
    const distractors = buildVerbDistractors(
      meta.dictionary_form,
      card.kana,
      meta.group,
      targetForm,
    );
    return {
      key: `${card.id}-${targetForm}-${Date.now()}`,
      card,
      kind: 'verb',
      targetForm,
      promptMain: meta.dictionary_form,
      promptSub: `${meta.group}類動詞 · 請揀出「${FORM_LABELS[targetForm].ja}」`,
      correctAnswer: output.kanji,
      options: shuffle([output.kanji, ...distractors]),
      ruleZh: output.rule_zh,
    };
  }

  if (particleCards.length > 0) {
    const pool = particleCards.filter((c) => c.id !== lastCardId);
    const card = (pool.length > 0 ? pool : particleCards)[
      Math.floor(Math.random() * (pool.length > 0 ? pool.length : particleCards.length))
    ];
    const meta = card.particle_meta!;
    const wrongPool = shuffle(CORE_PARTICLES.filter((p) => p !== meta.answer)).slice(0, 3);
    return {
      key: `${card.id}-${Date.now()}`,
      card,
      kind: 'particle',
      promptMain: meta.sentence_blank,
      promptSub: card.meaning_zh,
      correctAnswer: meta.answer,
      options: shuffle([meta.answer, ...wrongPool]),
      ruleZh: meta.one_line_rule_zh,
    };
  }

  return null;
}

export function DrillView({ cards, showFurigana, ttsRate, onMissCard }: DrillViewProps) {
  const verbCards = useMemo(
    () => cards.filter((c) => c.type === 'verb_conjugation' && c.conjugation_meta),
    [cards],
  );
  const particleCards = useMemo(
    () => cards.filter((c) => c.type === 'grammar_particle' && c.particle_meta),
    [cards],
  );

  const [mode, setMode] = useState<DrillMode>('mix');
  const [question, setQuestion] = useState<DrillQuestion | null>(() =>
    buildQuestion(verbCards, particleCards, 'mix', null),
  );
  const [selected, setSelected] = useState<string | null>(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [timerActive, setTimerActive] = useState(false);

  // Subtle 2-minute endless commuter sprint timer
  useEffect(() => {
    if (!timerActive || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, secondsLeft]);

  const switchMode = (nextMode: DrillMode) => {
    setMode(nextMode);
    setSelected(null);
    setQuestion(buildQuestion(verbCards, particleCards, nextMode, null));
  };

  const resetSprint = () => {
    setAnsweredCount(0);
    setCorrectCount(0);
    setStreak(0);
    setSecondsLeft(120);
    setTimerActive(false);
    setSelected(null);
    setQuestion(buildQuestion(verbCards, particleCards, mode, null));
  };

  const handleAnswer = async (option: string) => {
    if (!question || selected !== null) return;
    if (!timerActive && secondsLeft === 120) {
      setTimerActive(true);
    }

    setSelected(option);
    setAnsweredCount((n) => n + 1);

    const isCorrect = option === question.correctAnswer;
    if (isCorrect) {
      setCorrectCount((n) => n + 1);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
      await onMissCard(question.card.id);
    }
  };

  const handleNext = () => {
    setSelected(null);
    setQuestion(buildQuestion(verbCards, particleCards, mode, question?.card.id ?? null));
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isWrong = selected !== null && question !== null && selected !== question.correctAnswer;

  return (
    <div className="flex flex-col gap-4 px-4 pt-safe pb-28">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#F1F5F0]">快測練習</h1>
          <p className="text-xs text-[#8490A0]">動詞變化 ↔ 助詞 · 答錯自動提升重溫優先度</p>
        </div>
        <button
          id="drill-reset-btn"
          type="button"
          onClick={resetSprint}
          className={`flex h-12 items-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold tabular-nums ${
            secondsLeft === 0
              ? 'bg-[#E87A4A]/18 border-[#E87A4A]/40 text-[#F2A684]'
              : 'bg-[#151B23] border-white/10 text-[#B9C2CF]'
          }`}
          aria-label="重設 2 分鐘計時"
        >
          <Timer className="h-4 w-4" />
          <span>{secondsLeft === 0 ? '已完成' : `${mm}:${ss}`}</span>
          <RotateCcw className="h-3.5 w-3.5 opacity-70" />
        </button>
      </header>

      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#151B23] p-1 border border-white/8">
        {(
          [
            ['mix', '混合快測'],
            ['verb', '動詞變化'],
            ['particle', '助詞填空'],
          ] as Array<[DrillMode, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            id={`drill-mode-${key}-btn`}
            type="button"
            onClick={() => switchMode(key)}
            className={`h-12 rounded-xl text-xs font-semibold transition-colors ${
              mode === key
                ? 'bg-[#222C3A] text-[#F1F5F0]'
                : 'text-[#8490A0] active:text-[#F1F5F0]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Live accuracy bar */}
      <div className="flex items-center justify-between px-1 text-xs text-[#8490A0] tabular-nums">
        <span>
          答中 <strong className="text-[#3FB984]">{correctCount}</strong> / {answeredCount}
        </span>
        <span>
          連中 <strong className="text-[#E87A4A]">{streak}</strong> 題
        </span>
      </div>

      {/* Question Card */}
      {question && (
        <section className="surface-card rounded-3xl p-5 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                question.kind === 'verb'
                  ? 'bg-[#E87A4A]/14 text-[#F2A684]'
                  : 'bg-[#3FB984]/14 text-[#8BE2BA]'
              }`}
            >
              {question.kind === 'verb' ? '辞書形 → 變化形' : '核心助詞'}
            </span>
            <button
              type="button"
              onClick={() =>
                void speakJapanese(
                  question.kind === 'particle'
                    ? question.card.example_ja
                    : question.card.japanese,
                  ttsRate,
                )
              }
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1C2430] text-[#B9C2CF] active:bg-[#263142]"
              aria-label="播放題目讀音"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>

          <div className="text-center py-3">
            {question.kind === 'verb' ? (
              <div className="text-4xl font-bold tracking-wide text-[#F1F5F0]">
                <FuriganaWord
                  japanese={question.promptMain}
                  kana={question.card.kana}
                  showFurigana={showFurigana}
                />
              </div>
            ) : (
              <p className="text-2xl font-semibold leading-relaxed text-[#F1F5F0]">
                {selected !== null ? question.card.example_ja : question.promptMain}
              </p>
            )}
            <p className="mt-3 text-sm text-[#9AA6B6]">{question.promptSub}</p>
            {question.kind === 'verb' && (
              <p className="mt-1 text-xs text-[#8490A0]">{question.card.meaning_zh}</p>
            )}
          </div>

          {/* 4 Thumb-Friendly Options */}
          <div className="grid grid-cols-2 gap-2.5">
            {question.options.map((opt) => {
              const isPicked = selected === opt;
              const isRight = opt === question.correctAnswer;
              let style =
                'bg-[#1C2430] border-white/10 text-[#F1F5F0] active:scale-[0.97] active:bg-[#263142]';

              if (selected !== null) {
                if (isRight) {
                  style = 'bg-[#3FB984]/20 border-[#3FB984]/60 text-[#B4F0D3]';
                } else if (isPicked) {
                  style = 'bg-[#E56B6F]/20 border-[#E56B6F]/60 text-[#F9B7B9]';
                } else {
                  style = 'bg-[#151B23] border-white/5 text-[#667180]';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={selected !== null}
                  onClick={() => void handleAnswer(opt)}
                  className={`flex h-14 items-center justify-center gap-1.5 rounded-2xl border px-3 text-lg font-semibold transition-all ${style}`}
                >
                  <span>{opt}</span>
                  {selected !== null && isRight && <Check className="h-4 w-4 shrink-0" />}
                  {selected !== null && isPicked && !isRight && (
                    <X className="h-4 w-4 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Immediate Rule Feedback + Next */}
          {selected !== null && (
            <div className="space-y-3 pt-1 animate-reveal">
              <div
                className={`rounded-2xl px-4 py-3 text-xs leading-relaxed border ${
                  isWrong
                    ? 'bg-[#E56B6F]/10 border-[#E56B6F]/30 text-[#F5C1C3]'
                    : 'bg-[#3FB984]/10 border-[#3FB984]/25 text-[#9EE7C5]'
                }`}
              >
                <div className="flex items-start gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold mb-0.5">
                      {isWrong ? '答錯咗 — 已提高下節返工優先度' : '正確！記住條規則：'}
                    </div>
                    <div>{question.ruleZh}</div>
                  </div>
                </div>
              </div>

              <button
                id="drill-next-btn"
                type="button"
                onClick={handleNext}
                className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#E87A4A] text-base font-semibold text-[#0D1117] active:scale-[0.98]"
              >
                下一題
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
