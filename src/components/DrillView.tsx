import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildContrastOptions,
  POS_LABELS,
  TENSE_CELL_LABELS,
  type ContrastOption,
} from '../lib/adjNoun';
import {
  buildVerbDistractors,
  conjugateVerb,
  FORM_LABELS,
  GROUP_LABELS,
  isLookalikeGroup1,
  type ConjugationOutput,
} from '../lib/conjugation';
import { ERROR_TAG_META } from '../lib/errors';
import { speakJapanese } from '../lib/speech';
import type { Card, ErrorTag, PlaybackSpeed, TargetForm, TenseCellKey } from '../types';
import { CheatsheetDrawer } from './CheatsheetDrawer';
import { TenseMatrixGrid, VerbDiffHighlight } from './DiffHighlight';
import { FuriganaWord } from './FuriganaText';

type DrillMode = 'mix' | 'verb' | 'contrast' | 'particle';

interface DrillQuestion {
  key: string;
  card: Card;
  kind: 'verb' | 'contrast' | 'particle';
  targetForm?: TargetForm;
  conjugationOutput?: ConjugationOutput;
  targetCell?: TenseCellKey;
  promptMain: string;
  promptSub: string;
  correctAnswer: string;
  options: ContrastOption[];
  ruleZh: string;
}

interface DrillViewProps {
  cards: Card[];
  showFurigana: boolean;
  ttsRate: PlaybackSpeed;
  guidedVerbMode: boolean;
  onToggleGuidedMode: () => void;
  onMissCard: (cardId: string, errorTag: ErrorTag) => Promise<void>;
}

const CORE_PARTICLES = ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'から', 'まで'];
const DRILL_VERB_FORMS: TargetForm[] = ['te', 'nai', 'ta', 'masu', 'potential'];
const DRILL_TENSE_CELLS: TenseCellKey[] = ['present_neg', 'past_aff', 'past_neg'];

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
  adjNounCards: Card[],
  particleCards: Card[],
  mode: DrillMode,
  lastCardId: string | null,
): DrillQuestion | null {
  let chosenKind: 'verb' | 'contrast' | 'particle';
  if (mode === 'verb') chosenKind = 'verb';
  else if (mode === 'contrast') chosenKind = 'contrast';
  else if (mode === 'particle') chosenKind = 'particle';
  else {
    const r = Math.random();
    chosenKind = r < 0.4 ? 'verb' : r < 0.78 ? 'contrast' : 'particle';
  }

  if (chosenKind === 'verb' && verbCards.length > 0) {
    const pool = verbCards.filter((c) => c.id !== lastCardId);
    const card = (pool.length > 0 ? pool : verbCards)[
      Math.floor(Math.random() * (pool.length > 0 ? pool : verbCards).length)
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
    const errorTag: ErrorTag =
      targetForm === 'te' || targetForm === 'ta' ? 'sound_change_音便' : 'group_mismatch';

    return {
      key: `${card.id}-${targetForm}-${Date.now()}`,
      card,
      kind: 'verb',
      targetForm,
      conjugationOutput: output,
      promptMain: meta.dictionary_form,
      promptSub: `目標：「${FORM_LABELS[targetForm].ja}」（${FORM_LABELS[targetForm].zh}）`,
      correctAnswer: output.kanji,
      options: shuffle([
        { text: output.kanji },
        ...distractors.map((text) => ({
          text,
          reasonIfPicked: {
            errorTag,
            diagnosisZh: output.rule_zh,
          },
        })),
      ]),
      ruleZh: output.rule_zh,
    };
  }

  if (chosenKind === 'contrast' && adjNounCards.length > 0) {
    // Slightly favor trap items (きれい/嫌い/有名/いい) so users build immunity
    const trapPool = adjNounCards.filter((c) => c.adj_noun_meta?.is_trap && c.id !== lastCardId);
    const generalPool = adjNounCards.filter((c) => c.id !== lastCardId);
    const sourcePool = trapPool.length > 0 && Math.random() < 0.35 ? trapPool : generalPool;
    const finalPool = sourcePool.length > 0 ? sourcePool : adjNounCards;
    const card = finalPool[Math.floor(Math.random() * finalPool.length)];
    const meta = card.adj_noun_meta!;
    const targetCell = DRILL_TENSE_CELLS[Math.floor(Math.random() * DRILL_TENSE_CELLS.length)];
    const cellInfo = TENSE_CELL_LABELS[targetCell];
    const options = shuffle(buildContrastOptions(card, targetCell));
    const defaultRule = meta.trap_note_zh ?? meta.one_line_rule_zh ?? POS_LABELS[meta.pos].rule;

    return {
      key: `${card.id}-${targetCell}-${Date.now()}`,
      card,
      kind: 'contrast',
      targetCell,
      promptMain: card.japanese,
      promptSub: `${cellInfo.full}（${cellInfo.cueZh}）`,
      correctAnswer: meta.tenses[targetCell],
      options,
      ruleZh: defaultRule,
    };
  }

  if (particleCards.length > 0) {
    const pool = particleCards.filter((c) => c.id !== lastCardId);
    const card = (pool.length > 0 ? pool : particleCards)[
      Math.floor(Math.random() * (pool.length > 0 ? pool : particleCards).length)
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
      options: shuffle([
        { text: meta.answer },
        ...wrongPool.map((text) => ({
          text,
          reasonIfPicked: {
            errorTag: 'particle_mismatch' as ErrorTag,
            diagnosisZh: meta.one_line_rule_zh,
          },
        })),
      ]),
      ruleZh: meta.one_line_rule_zh,
    };
  }

  return null;
}

export function DrillView({
  cards,
  showFurigana,
  ttsRate,
  guidedVerbMode,
  onToggleGuidedMode,
  onMissCard,
}: DrillViewProps) {
  const verbCards = useMemo(
    () => cards.filter((c) => c.type === 'verb_conjugation' && c.conjugation_meta),
    [cards],
  );
  const adjNounCards = useMemo(
    () => cards.filter((c) => c.type === 'adj_noun_tense' && c.adj_noun_meta),
    [cards],
  );
  const particleCards = useMemo(
    () => cards.filter((c) => c.type === 'grammar_particle' && c.particle_meta),
    [cards],
  );

  const [mode, setMode] = useState<DrillMode>('mix');
  const [question, setQuestion] = useState<DrillQuestion | null>(() =>
    buildQuestion(verbCards, adjNounCards, particleCards, 'mix', null),
  );
  // Guided 2-step state for verb drills
  const [groupStepDone, setGroupStepDone] = useState(false);
  const [pickedGroup, setPickedGroup] = useState<1 | 2 | 3 | null>(null);
  const [showMasuHint, setShowMasuHint] = useState(false);

  const [selected, setSelected] = useState<string | null>(null);
  const [diagnosisTag, setDiagnosisTag] = useState<ErrorTag | null>(null);
  const [diagnosisText, setDiagnosisText] = useState<string | null>(null);

  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [timerActive, setTimerActive] = useState(false);
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);

  useEffect(() => {
    if (!timerActive || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, secondsLeft]);

  const resetQuestionState = () => {
    setGroupStepDone(false);
    setPickedGroup(null);
    setShowMasuHint(false);
    setSelected(null);
    setDiagnosisTag(null);
    setDiagnosisText(null);
  };

  const switchMode = (nextMode: DrillMode) => {
    setMode(nextMode);
    resetQuestionState();
    setQuestion(buildQuestion(verbCards, adjNounCards, particleCards, nextMode, null));
  };

  const resetSprint = () => {
    setAnsweredCount(0);
    setCorrectCount(0);
    setStreak(0);
    setSecondsLeft(120);
    setTimerActive(false);
    resetQuestionState();
    setQuestion(buildQuestion(verbCards, adjNounCards, particleCards, mode, null));
  };

  const handleGroupChoice = async (group: 1 | 2 | 3) => {
    if (!question?.card.conjugation_meta || pickedGroup !== null) return;
    if (!timerActive && secondsLeft === 120) setTimerActive(true);

    setPickedGroup(group);
    const actual = question.card.conjugation_meta.group;
    if (group === actual) {
      setGroupStepDone(true);
    } else {
      await onMissCard(question.card.id, 'group_mismatch');
    }
  };

  const handleAnswer = async (option: ContrastOption) => {
    if (!question || selected !== null) return;
    if (!timerActive && secondsLeft === 120) setTimerActive(true);

    setSelected(option.text);
    setAnsweredCount((n) => n + 1);

    const isCorrect = option.text === question.correctAnswer;
    if (isCorrect) {
      setCorrectCount((n) => n + 1);
      setStreak((s) => s + 1);
      setDiagnosisTag(null);
      setDiagnosisText(question.ruleZh);
    } else {
      setStreak(0);
      const tag: ErrorTag =
        option.reasonIfPicked?.errorTag ??
        (question.kind === 'particle'
          ? 'particle_mismatch'
          : question.kind === 'contrast'
            ? 'tense_neg_past'
            : 'sound_change_音便');
      setDiagnosisTag(tag);
      setDiagnosisText(option.reasonIfPicked?.diagnosisZh ?? question.ruleZh);
      await onMissCard(question.card.id, tag);
    }
  };

  const handleNext = () => {
    const prevId = question?.card.id ?? null;
    resetQuestionState();
    setQuestion(buildQuestion(verbCards, adjNounCards, particleCards, mode, prevId));
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isWrong = selected !== null && question !== null && selected !== question.correctAnswer;

  const isGuidedVerbStep1 =
    question?.kind === 'verb' && guidedVerbMode && !groupStepDone;

  const verbMeta = question?.card.conjugation_meta;
  const isLookalike =
    Boolean(
      verbMeta &&
        question &&
        (verbMeta.is_lookalike ||
          isLookalikeGroup1(verbMeta.dictionary_form, question.card.kana, verbMeta.group)),
    );

  const masuHintText =
    verbMeta?.masu_hint_zh ?? question?.conjugationOutput?.masuHintZh ?? '';

  return (
    <div className="flex flex-col gap-3.5 px-4 pt-safe pb-28">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pt-2">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-[#F1F5F0]">快測練習</h1>
          <p className="text-[11px] text-[#8490A0] truncate">動詞引導 · 形容詞對比 · 規則速查</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="open-cheatsheet-btn"
            type="button"
            onClick={() => setCheatsheetOpen(true)}
            className="flex h-12 items-center gap-1.5 rounded-2xl bg-[#151B23] border border-white/10 px-3 text-xs font-semibold text-[#F2A684] active:bg-[#1C2430]"
            aria-label="開啟規則速查"
          >
            <BookOpen className="h-4 w-4" />
            <span>速查</span>
          </button>

          <button
            id="drill-reset-btn"
            type="button"
            onClick={resetSprint}
            className={`flex h-12 items-center gap-1 rounded-2xl border px-2.5 text-xs font-semibold tabular-nums ${
              secondsLeft === 0
                ? 'bg-[#E87A4A]/18 border-[#E87A4A]/40 text-[#F2A684]'
                : 'bg-[#151B23] border-white/10 text-[#B9C2CF]'
            }`}
            aria-label="重設 2 分鐘計時"
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{secondsLeft === 0 ? '完成' : `${mm}:${ss}`}</span>
            <RotateCcw className="h-3 w-3 opacity-70" />
          </button>
        </div>
      </header>

      {/* Mode Switcher */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#151B23] p-1 border border-white/8">
        {(
          [
            ['mix', '混合'],
            ['verb', '動詞'],
            ['contrast', '對比題'],
            ['particle', '助詞'],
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

      {/* Accuracy + Guided Mode toggle */}
      <div className="flex items-center justify-between gap-2 px-1 text-xs text-[#8490A0]">
        <div className="tabular-nums flex items-center gap-3">
          <span>
            答中 <strong className="text-[#3FB984]">{correctCount}</strong>/{answeredCount}
          </span>
          <span>
            連中 <strong className="text-[#E87A4A]">{streak}</strong>
          </span>
        </div>

        <button
          id="verb-guided-toggle-btn"
          type="button"
          onClick={onToggleGuidedMode}
          className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-colors ${
            guidedVerbMode
              ? 'bg-[#E87A4A]/14 border-[#E87A4A]/35 text-[#F2A684]'
              : 'bg-[#151B23] border-white/10 text-[#8490A0]'
          }`}
        >
          <span>{guidedVerbMode ? '引導模式 (2步)' : '速答模式'}</span>
        </button>
      </div>

      {/* Question Card */}
      {question && (
        <section className="surface-card rounded-3xl p-5 flex flex-col gap-4">
          {/* Card top meta */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  question.kind === 'verb'
                    ? 'bg-[#E87A4A]/14 text-[#F2A684]'
                    : question.kind === 'contrast'
                      ? 'bg-[#5BA4CF]/14 text-[#9AD0EE]'
                      : 'bg-[#3FB984]/14 text-[#8BE2BA]'
                }`}
              >
                {question.kind === 'verb'
                  ? guidedVerbMode
                    ? isGuidedVerbStep1
                      ? '第 1 步：分動詞類別'
                      : '第 2 步：動詞變形'
                    : '動詞變形'
                  : question.kind === 'contrast'
                    ? '對比題（形容詞／名詞）'
                    : '核心助詞'}
              </span>
              {selected !== null && question.kind === 'contrast' && question.card.adj_noun_meta?.is_trap && (
                <span className="rounded-full bg-[#E56B6F]/16 px-2.5 py-1 text-[11px] font-semibold text-[#F5A3A6]">
                  陷阱詞
                </span>
              )}
              {selected !== null && question.kind === 'verb' && isLookalike && (
                <span className="rounded-full bg-[#E5A93C]/16 px-2.5 py-1 text-[11px] font-semibold text-[#F4CE83]">
                  假裝2類陷阱
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                void speakJapanese(
                  question.kind === 'particle'
                    ? question.card.example_ja
                    : question.kind === 'contrast' && selected !== null
                      ? question.correctAnswer
                      : question.card.japanese,
                  ttsRate,
                )
              }
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1C2430] text-[#B9C2CF] active:bg-[#263142]"
              aria-label="播放題目讀音"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>

          {/* Prompt */}
          <div className="text-center py-2">
            {question.kind === 'verb' || question.kind === 'contrast' ? (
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
            <p className="mt-2.5 text-sm font-medium text-[#E5C9A8]">{question.promptSub}</p>
            {question.kind !== 'particle' && (
              <p className="mt-1 text-xs text-[#8490A0]">{question.card.meaning_zh}</p>
            )}
          </div>

          {/* STEP 1: Guided Verb Classification */}
          {isGuidedVerbStep1 && verbMeta ? (
            <div className="space-y-3">
              {/* Subtle ます形驗算提示 button */}
              <button
                id="masu-hint-btn"
                type="button"
                onClick={() => setShowMasuHint((v) => !v)}
                className="flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#1C2430] border border-white/8 text-xs font-medium text-[#B9C2CF] active:bg-[#253040]"
              >
                <HelpCircle className="h-4 w-4 text-[#E5A93C]" />
                <span>{showMasuHint ? '收起ます形驗算提示' : 'ます形驗算提示'}</span>
              </button>

              {showMasuHint && (
                <div className="rounded-2xl bg-[#E5A93C]/10 border border-[#E5A93C]/30 px-3.5 py-2.5 text-xs leading-relaxed text-[#F4CE83] animate-reveal">
                  {masuHintText}
                </div>
              )}

              {/* 3 Group buttons (>= 48px height) */}
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as Array<1 | 2 | 3>).map((g) => {
                  const isPicked = pickedGroup === g;
                  const isActual = verbMeta.group === g;
                  let btnStyle =
                    'bg-[#1C2430] border-white/10 text-[#F1F5F0] active:scale-[0.97]';
                  if (pickedGroup !== null) {
                    if (isActual) btnStyle = 'bg-[#3FB984]/20 border-[#3FB984]/60 text-[#B4F0D3]';
                    else if (isPicked) btnStyle = 'bg-[#E56B6F]/20 border-[#E56B6F]/60 text-[#F9B7B9]';
                    else btnStyle = 'bg-[#151B23] border-white/5 text-[#667180]';
                  }
                  return (
                    <button
                      key={g}
                      id={`group-choice-${g}-btn`}
                      type="button"
                      disabled={pickedGroup !== null}
                      onClick={() => void handleGroupChoice(g)}
                      className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border px-1 py-2 transition-all ${btnStyle}`}
                    >
                      <span className="text-sm font-bold">{GROUP_LABELS[g].short}</span>
                      <span className="text-[10px] opacity-80 mt-0.5">
                        {g === 1 ? '五段' : g === 2 ? '一段' : '不規則'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Wrong group feedback before moving to Step 2 */}
              {pickedGroup !== null && pickedGroup !== verbMeta.group && (
                <div className="space-y-2.5 animate-reveal">
                  <div className="rounded-2xl bg-[#E56B6F]/10 border border-[#E56B6F]/30 px-4 py-3 text-xs leading-relaxed text-[#F5C1C3]">
                    <div className="font-semibold mb-0.5">
                      分類錯誤（已記錄：{ERROR_TAG_META.group_mismatch.short}）
                    </div>
                    <div>{masuHintText}</div>
                  </div>
                  <button
                    id="proceed-step2-btn"
                    type="button"
                    onClick={() => setGroupStepDone(true)}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#E87A4A] text-sm font-semibold text-[#0D1117]"
                  >
                    繼續第 2 步：變「{FORM_LABELS[question.targetForm!].ja}」
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* STEP 2 / QUICK / CONTRAST / PARTICLE OPTIONS */
            <>
              {question.kind === 'verb' && verbMeta && guidedVerbMode && (
                <div className="text-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3FB984]/14 px-3 py-1 text-[11px] font-medium text-[#8BE2BA]">
                    <Check className="h-3.5 w-3.5" />
                    已確認：{GROUP_LABELS[verbMeta.group].label}
                  </span>
                </div>
              )}

              <div
                className={`grid gap-2.5 ${
                  question.kind === 'contrast' ? 'grid-cols-1' : 'grid-cols-2'
                }`}
              >
                {question.options.map((opt) => {
                  const isPicked = selected === opt.text;
                  const isRight = opt.text === question.correctAnswer;
                  let style =
                    'bg-[#1C2430] border-white/10 text-[#F1F5F0] active:scale-[0.98] active:bg-[#263142]';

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
                      key={opt.text}
                      type="button"
                      disabled={selected !== null}
                      onClick={() => void handleAnswer(opt)}
                      className={`flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 font-semibold transition-all ${
                        question.kind === 'contrast' ? 'text-base' : 'text-lg'
                      } ${style}`}
                    >
                      <span>{opt.text}</span>
                      {selected !== null && isRight && <Check className="h-4 w-4 shrink-0" />}
                      {selected !== null && isPicked && !isRight && (
                        <X className="h-4 w-4 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Feedback + Diff highlight / 2x2 Tense Matrix */}
              {selected !== null && (
                <div className="space-y-3 pt-1 animate-reveal">
                  {question.kind === 'verb' && question.conjugationOutput && question.targetForm && (
                    <VerbDiffHighlight
                      output={question.conjugationOutput}
                      targetFormLabel={FORM_LABELS[question.targetForm].ja}
                    />
                  )}

                  {question.kind === 'contrast' && question.card.adj_noun_meta && (
                    <TenseMatrixGrid
                      meta={question.card.adj_noun_meta}
                      highlightCell={question.targetCell}
                      compact
                    />
                  )}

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
                          {isWrong
                            ? `答錯咗（已提升優先度 · ${
                                diagnosisTag ? ERROR_TAG_META[diagnosisTag].short : '弱點'
                              }）`
                            : '正確！'}
                        </div>
                        <div>{diagnosisText ?? question.ruleZh}</div>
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
            </>
          )}
        </section>
      )}

      <CheatsheetDrawer open={cheatsheetOpen} onClose={() => setCheatsheetOpen(false)} />
    </div>
  );
}
