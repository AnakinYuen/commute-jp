import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Eye,
  HelpCircle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { POS_LABELS, TENSE_CELL_LABELS } from '../lib/adjNoun';
import { conjugateVerb, FORM_LABELS, isLookalikeGroup1 } from '../lib/conjugation';
import { inferReviewErrorTag } from '../lib/errors';
import { speakJapanese, stopSpeaking } from '../lib/speech';
import { createInitialProgress, previewIntervals, reviewCard } from '../lib/srs';
import type { Card, ErrorTag, PlaybackSpeed, Rating, SRSProgress, TenseCellKey } from '../types';
import { TenseMatrixGrid, VerbDiffHighlight } from './DiffHighlight';
import { FuriganaSentence, FuriganaWord } from './FuriganaText';

interface MorningSessionProps {
  initialQueue: Card[];
  progressMap: Map<string, SRSProgress>;
  showFurigana: boolean;
  ttsRate: PlaybackSpeed;
  sessionTitle?: string;
  onToggleFurigana: () => void;
  onRateCard: (updated: SRSProgress) => Promise<void>;
  onRecordError?: (cardId: string, errorTag: ErrorTag) => Promise<void>;
  onFinishSession: (summary: {
    cardsReviewed: number;
    durationSec: number;
    wrongCardIds: string[];
  }) => Promise<void>;
  onExit: () => void;
}

const TYPE_BADGES: Record<Card['type'], { label: string; color: string }> = {
  vocab: { label: '詞彙', color: 'text-[#5BA4CF] bg-[#5BA4CF]/12' },
  verb_conjugation: { label: '動詞變化', color: 'text-[#E87A4A] bg-[#E87A4A]/14' },
  grammar_particle: { label: '助詞', color: 'text-[#3FB984] bg-[#3FB984]/14' },
  adj_noun_tense: { label: '對比題', color: 'text-[#9AD0EE] bg-[#5BA4CF]/16' },
};

const RATINGS: Array<{
  rating: Rating;
  label: string;
  sub: string;
  className: string;
}> = [
  {
    rating: 1,
    label: '再嚟',
    sub: 'Again',
    className: 'bg-[#E56B6F]/16 text-[#F6A5A8] border-[#E56B6F]/30 active:bg-[#E56B6F]/28',
  },
  {
    rating: 2,
    label: '有難度',
    sub: 'Hard',
    className: 'bg-[#E5A93C]/16 text-[#F4CE83] border-[#E5A93C]/30 active:bg-[#E5A93C]/28',
  },
  {
    rating: 3,
    label: '記得',
    sub: 'Good',
    className: 'bg-[#3FB984]/18 text-[#8BE2BA] border-[#3FB984]/35 active:bg-[#3FB984]/30',
  },
  {
    rating: 4,
    label: '輕鬆',
    sub: 'Easy',
    className: 'bg-[#5BA4CF]/16 text-[#9AD0EE] border-[#5BA4CF]/30 active:bg-[#5BA4CF]/28',
  },
];

const ADJ_PROMPT_CELLS: TenseCellKey[] = ['past_neg', 'present_neg', 'past_aff'];

function pickPromptCell(cardId: string): TenseCellKey {
  let sum = 0;
  for (let i = 0; i < cardId.length; i++) sum += cardId.charCodeAt(i);
  return ADJ_PROMPT_CELLS[sum % ADJ_PROMPT_CELLS.length];
}

export function MorningSession({
  initialQueue,
  progressMap,
  showFurigana,
  ttsRate,
  sessionTitle = '主動記憶',
  onToggleFurigana,
  onRateCard,
  onRecordError,
  onFinishSession,
  onExit,
}: MorningSessionProps) {
  const [queue, setQueue] = useState<Card[]>(initialQueue);
  const [localProgress, setLocalProgress] = useState<Map<string, SRSProgress>>(
    () => new Map(progressMap),
  );
  const [revealed, setRevealed] = useState(false);
  const [showMasuHint, setShowMasuHint] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [finished, setFinished] = useState(initialQueue.length === 0);
  const [finishedDurationMins, setFinishedDurationMins] = useState(1);
  const [totalTarget] = useState(Math.max(1, initialQueue.length));
  const startTimeRef = useRef<number>(0);
  const loggedRef = useRef(false);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  const currentCard = queue[0] ?? null;
  const currentProgress = currentCard
    ? localProgress.get(currentCard.id) ?? createInitialProgress(currentCard.id)
    : null;

  const intervalLabels = useMemo(() => {
    if (!currentProgress) return null;
    return previewIntervals(currentProgress);
  }, [currentProgress]);

  const conjugationInfo = useMemo(() => {
    if (!currentCard?.conjugation_meta) return null;
    const { group, dictionary_form, target_form } = currentCard.conjugation_meta;
    return conjugateVerb(dictionary_form, currentCard.kana, group, target_form);
  }, [currentCard]);

  const adjPromptCell = useMemo(
    () => (currentCard?.type === 'adj_noun_tense' ? pickPromptCell(currentCard.id) : null),
    [currentCard],
  );

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const finalize = async (finalReviewed: number, finalWrong: string[]) => {
    if (loggedRef.current) return;
    loggedRef.current = true;
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - (startTimeRef.current || Date.now())) / 1000),
    );
    setFinishedDurationMins(Math.max(1, Math.round(durationSec / 60)));
    if (finalReviewed > 0) {
      await onFinishSession({
        cardsReviewed: finalReviewed,
        durationSec,
        wrongCardIds: finalWrong,
      });
    }
  };

  const handleExit = async () => {
    stopSpeaking();
    await finalize(reviewedCount, wrongIds);
    onExit();
  };

  const handleRate = async (rating: Rating) => {
    if (!currentCard || !currentProgress) return;
    stopSpeaking();

    const result = reviewCard(currentProgress, rating);
    await onRateCard(result.next);

    if (rating === 1 && onRecordError) {
      await onRecordError(currentCard.id, inferReviewErrorTag(currentCard));
    }

    const nextMap = new Map(localProgress);
    nextMap.set(currentCard.id, result.next);
    setLocalProgress(nextMap);

    const nextReviewed = reviewedCount + 1;
    const nextWrong = rating === 1 ? [...wrongIds, currentCard.id] : wrongIds;
    setReviewedCount(nextReviewed);
    setWrongIds(nextWrong);

    const rest = queue.slice(1);
    let nextQueue: Card[];
    if (result.requeueInSession) {
      const insertAt = Math.min(rest.length, rating === 1 ? 2 : 3);
      nextQueue = [...rest.slice(0, insertAt), currentCard, ...rest.slice(insertAt)];
    } else {
      nextQueue = rest;
    }

    setRevealed(false);
    setShowMasuHint(false);
    setQueue(nextQueue);

    if (nextQueue.length === 0) {
      setFinished(true);
      await finalize(nextReviewed, nextWrong);
    }
  };

  useEffect(() => {
    if (finished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        void handleRate(Number(e.key) as Rating);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (finished) {
    const mins = finishedDurationMins;
    const uniqueWrong = new Set(wrongIds).size;
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center pb-safe">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#3FB984]/16 text-[#3FB984] mb-5">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-[#F1F5F0]">
          {reviewedCount > 0 ? '呢節完成，叻仔！' : '今日排程已全部清晒'}
        </h2>
        <p className="mt-2 text-sm text-[#8490A0] leading-relaxed">
          {reviewedCount > 0
            ? `啱啱溫咗 ${reviewedCount} 次（約 ${mins} 分鐘）· 需要重溫 ${uniqueWrong} 張。`
            : '可以去「練習」做 2 分鐘動詞／對比題快測，或者聽住放工模式溫故知新。'}
        </p>
        <button
          id="morning-done-btn"
          type="button"
          onClick={onExit}
          className="mt-8 h-14 w-full max-w-[300px] rounded-2xl bg-[#E87A4A] text-base font-semibold text-[#0D1117] active:scale-[0.98]"
        >
          返回
        </button>
      </div>
    );
  }

  if (!currentCard || !currentProgress || !intervalLabels) return null;

  const badge = TYPE_BADGES[currentCard.type];
  const progressPct = Math.min(100, Math.round(((totalTarget - queue.length) / totalTarget) * 100));
  const isRelearning = currentProgress.state === 'relearning';

  const ruleLine =
    currentCard.type === 'verb_conjugation'
      ? conjugationInfo?.rule_zh
      : currentCard.type === 'adj_noun_tense' && currentCard.adj_noun_meta
        ? currentCard.adj_noun_meta.trap_note_zh ??
          currentCard.adj_noun_meta.one_line_rule_zh ??
          POS_LABELS[currentCard.adj_noun_meta.pos].rule
        : currentCard.particle_meta?.one_line_rule_zh;

  const audioText =
    currentCard.type === 'grammar_particle' ? currentCard.example_ja : currentCard.japanese;

  const isLookalikeVerb =
    currentCard.type === 'verb_conjugation' &&
    currentCard.conjugation_meta &&
    (currentCard.conjugation_meta.is_lookalike ||
      isLookalikeGroup1(
        currentCard.conjugation_meta.dictionary_form,
        currentCard.kana,
        currentCard.conjugation_meta.group,
      ));

  const masuHintText =
    currentCard.conjugation_meta?.masu_hint_zh ?? conjugationInfo?.masuHintZh ?? '';

  return (
    <div className="flex min-h-[100dvh] flex-col px-4 pt-safe pb-safe">
      {/* Top Bar */}
      <header className="flex items-center gap-3 py-2">
        <button
          id="morning-exit-btn"
          type="button"
          onClick={() => void handleExit()}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10 text-[#B9C2CF] active:bg-[#1C2430]"
          aria-label="結束主動記憶"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex-1">
          <div className="flex items-center justify-between text-[11px] text-[#8490A0] mb-1.5">
            <span className="truncate">{sessionTitle}</span>
            <span className="tabular-nums shrink-0 ml-2">餘 {queue.length} 張</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2430]">
            <div
              className="h-full rounded-full bg-[#E87A4A] transition-all duration-300"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
        </div>

        <button
          id="morning-furigana-btn"
          type="button"
          onClick={onToggleFurigana}
          className={`flex h-12 min-w-[48px] items-center justify-center rounded-2xl border px-3 text-sm font-semibold transition-colors ${
            showFurigana
              ? 'bg-[#E87A4A]/16 border-[#E87A4A]/40 text-[#F2A684]'
              : 'bg-[#151B23] border-white/10 text-[#8490A0]'
          }`}
          aria-label="切換振假名"
        >
          {showFurigana ? 'あ' : '漢'}
        </button>
      </header>

      {/* Main Flashcard */}
      <main className="flex-1 flex flex-col justify-center py-3">
        <div className="surface-card rounded-3xl p-5 flex flex-col min-h-[340px]">
          {/* Card Meta */}
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${badge.color}`}>
                {badge.label}
              </span>
              <span className="rounded-full bg-[#1C2430] px-2.5 py-1 text-xs font-medium text-[#8490A0]">
                {currentCard.level}
              </span>
              {isRelearning && (
                <span className="rounded-full bg-[#E56B6F]/16 px-2.5 py-1 text-xs font-medium text-[#F5A3A6]">
                  重溫
                </span>
              )}
              {revealed && currentCard.adj_noun_meta?.is_trap && (
                <span className="rounded-full bg-[#E56B6F]/16 px-2.5 py-1 text-xs font-semibold text-[#F5A3A6]">
                  陷阱詞
                </span>
              )}
              {revealed && isLookalikeVerb && (
                <span className="rounded-full bg-[#E5A93C]/16 px-2.5 py-1 text-xs font-semibold text-[#F4CE83]">
                  假裝2類
                </span>
              )}
            </div>

            <button
              id="morning-speak-btn"
              type="button"
              onClick={() => void speakJapanese(audioText, ttsRate)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1C2430] text-[#B9C2CF] active:bg-[#263142]"
              aria-label="播放日文讀音"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>

          {/* Front Prompt */}
          <div className="flex-1 flex flex-col items-center justify-center text-center my-2">
            {currentCard.type === 'grammar_particle' ? (
              <div className="w-full">
                <FuriganaSentence
                  japanese={
                    revealed
                      ? currentCard.example_ja
                      : currentCard.particle_meta?.sentence_blank ?? currentCard.japanese
                  }
                  kana={revealed ? currentCard.example_kana : currentCard.kana}
                  showFurigana={revealed || showFurigana}
                  className="text-2xl leading-relaxed font-semibold text-[#F1F5F0]"
                  kanaClassName="text-sm text-[#9AA6B6] mb-2"
                />
                {!revealed && (
                  <p className="mt-4 text-xs text-[#8490A0]">諗一諗括號應該填咩助詞？</p>
                )}
              </div>
            ) : (
              <div className="w-full">
                <div className="text-4xl leading-snug font-bold tracking-wide text-[#F1F5F0]">
                  <FuriganaWord
                    japanese={currentCard.japanese}
                    kana={currentCard.kana}
                    showFurigana={revealed || showFurigana}
                  />
                </div>

                {currentCard.type === 'verb_conjugation' && currentCard.conjugation_meta && (
                  <div className="mt-4 flex flex-col items-center gap-2.5">
                    <div className="inline-flex items-center gap-2 rounded-2xl bg-[#1C2430] px-4 py-2 text-xs text-[#B9C2CF]">
                      <span>{revealed ? `${currentCard.conjugation_meta.group}類動詞` : '先分動詞類'}</span>
                      <span className="text-white/20">·</span>
                      <span className="font-semibold text-[#E87A4A]">
                        變「{FORM_LABELS[currentCard.conjugation_meta.target_form].ja}」
                      </span>
                    </div>

                    {!revealed && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowMasuHint((v) => !v)}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1C2430]/80 border border-white/8 px-3.5 text-xs text-[#B9C2CF]"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-[#E5A93C]" />
                          <span>{showMasuHint ? '收起提示' : 'ます形驗算提示'}</span>
                        </button>
                        {showMasuHint && (
                          <p className="max-w-[340px] rounded-xl bg-[#E5A93C]/10 border border-[#E5A93C]/25 px-3 py-2 text-xs text-[#F4CE83] leading-relaxed">
                            {masuHintText}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                )}

                {currentCard.type === 'adj_noun_tense' && adjPromptCell && !revealed && (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-[#1C2430] px-4 py-2 text-xs text-[#B9C2CF]">
                    <span className="font-semibold text-[#9AD0EE]">
                      講出「{TENSE_CELL_LABELS[adjPromptCell].full}」
                    </span>
                    <span className="text-white/20">·</span>
                    <span>{TENSE_CELL_LABELS[adjPromptCell].cueZh}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Revealed Back */}
          {revealed && (
            <div className="mt-4 pt-4 border-t border-white/10 space-y-3.5 animate-reveal">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  {currentCard.type !== 'grammar_particle' && (
                    <div className="text-xs text-[#9AA6B6] mb-0.5">
                      {currentCard.kana}
                      {currentCard.adj_noun_meta && (
                        <span className="ml-2 text-[#8490A0]">
                          · {POS_LABELS[currentCard.adj_noun_meta.pos].label}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="text-lg font-semibold text-[#F1F5F0]">
                    {currentCard.meaning_zh}
                  </div>
                </div>

                {currentCard.type === 'grammar_particle' && currentCard.particle_meta && (
                  <div className="rounded-2xl bg-[#3FB984]/16 px-4 py-1.5 text-center">
                    <div className="text-[10px] text-[#8BE2BA]">答案</div>
                    <div className="text-xl font-bold text-[#F1F5F0]">
                      {currentCard.particle_meta.answer}
                    </div>
                  </div>
                )}
              </div>

              {/* Verb Stem/Ending Diff Highlight */}
              {currentCard.type === 'verb_conjugation' && conjugationInfo && currentCard.conjugation_meta && (
                <VerbDiffHighlight
                  output={conjugationInfo}
                  targetFormLabel={FORM_LABELS[currentCard.conjugation_meta.target_form].ja}
                />
              )}

              {/* Adj / Noun 2x2 Tense Matrix */}
              {currentCard.type === 'adj_noun_tense' && currentCard.adj_noun_meta && (
                <TenseMatrixGrid
                  meta={currentCard.adj_noun_meta}
                  highlightCell={adjPromptCell ?? 'past_neg'}
                  compact
                />
              )}

              {/* 1-line Rule / Trap Warning */}
              {ruleLine && (
                <div
                  className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    currentCard.adj_noun_meta?.is_trap
                      ? 'bg-[#E56B6F]/10 border border-[#E56B6F]/30 text-[#F8C4C6]'
                      : 'bg-[#1C2430] text-[#E5C9A8]'
                  }`}
                >
                  {currentCard.adj_noun_meta?.is_trap ? (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#E56B6F] mt-0.5" />
                  ) : (
                    <Sparkles className="h-4 w-4 shrink-0 text-[#E87A4A] mt-0.5" />
                  )}
                  <span>{ruleLine}</span>
                </div>
              )}

              {/* Concise Example Sentence */}
              {currentCard.type !== 'grammar_particle' && (
                <div className="rounded-2xl bg-[#0D1117]/70 border border-white/8 p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <FuriganaSentence
                      japanese={currentCard.example_ja}
                      kana={currentCard.example_kana}
                      showFurigana={true}
                      className="text-sm font-medium leading-relaxed text-[#F1F5F0]"
                      kanaClassName="text-[11px] text-[#8490A0] mb-0.5"
                    />
                    <p className="text-xs text-[#9AA6B6] mt-1">{currentCard.example_zh}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void speakJapanese(currentCard.example_ja, ttsRate)}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1C2430] text-[#B9C2CF] active:bg-[#263142]"
                    aria-label="讀出例句"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Thumb Action Zone */}
      <footer className="pt-2 pb-2">
        {!revealed ? (
          <button
            id="morning-reveal-btn"
            type="button"
            onClick={() => setRevealed(true)}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#E87A4A] text-base font-semibold text-[#0D1117] shadow-lg shadow-black/25 active:scale-[0.98]"
          >
            <Eye className="h-5 w-5" />
            顯示答案
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map(({ rating, label, sub, className }) => (
              <button
                key={rating}
                id={`rate-${rating}-btn`}
                type="button"
                onClick={() => void handleRate(rating)}
                className={`flex min-h-[60px] flex-col items-center justify-center rounded-2xl border px-1 py-2 transition-transform active:scale-95 ${className}`}
              >
                <span className="text-xs font-bold leading-tight">{label}</span>
                <span className="mt-0.5 text-[11px] font-medium opacity-80 tabular-nums">
                  {intervalLabels[rating]}
                </span>
                <span className="sr-only">{sub}</span>
              </button>
            ))}
          </div>
        )}
      </footer>
    </div>
  );
}
