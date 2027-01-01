import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Eye,
  EyeOff,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { conjugateVerb, FORM_LABELS } from '../lib/conjugation';
import { speakJapanese, stopSpeaking, type VoiceStatus } from '../lib/speech';
import type { Card, PlaybackSpeed } from '../types';
import { FuriganaSentence } from './FuriganaText';

interface EveningSessionProps {
  cards: Card[];
  blindListen: boolean;
  ttsRate: PlaybackSpeed;
  voiceStatus: VoiceStatus;
  onToggleBlindListen: () => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onFinishSession: (summary: {
    cardsReviewed: number;
    durationSec: number;
    wrongCardIds: string[];
  }) => Promise<void>;
  onExit: () => void;
}

type ListenPhase = 'speaking' | 'waiting' | 'revealed';

const PAUSE_MS = 2500;
const REVEAL_HOLD_MS = 3400;
const SPEEDS: PlaybackSpeed[] = [0.75, 1.0, 1.2];

export function EveningSession({
  cards,
  blindListen,
  ttsRate,
  voiceStatus,
  onToggleBlindListen,
  onChangeSpeed,
  onFinishSession,
  onExit,
}: EveningSessionProps) {
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [phase, setPhase] = useState<ListenPhase>('speaking');
  const [waitProgress, setWaitProgress] = useState(0);
  const [heardIds, setHeardIds] = useState<Set<string>>(() => new Set());
  const startTimeRef = useRef(Date.now());
  const loggedRef = useRef(false);
  const runIdRef = useRef(0);

  const currentCard = cards[index] ?? null;

  const conjugationInfo = useMemo(() => {
    if (!currentCard?.conjugation_meta) return null;
    const { group, dictionary_form, target_form } = currentCard.conjugation_meta;
    return conjugateVerb(dictionary_form, currentCard.kana, group, target_form);
  }, [currentCard]);

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(ttsRate);
    onChangeSpeed(SPEEDS[(idx + 1) % SPEEDS.length]);
  };

  const finalize = useCallback(async () => {
    if (loggedRef.current) return;
    loggedRef.current = true;
    const count = heardIds.size;
    if (count > 0) {
      await onFinishSession({
        cardsReviewed: count,
        durationSec: Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000)),
        wrongCardIds: [],
      });
    }
  }, [heardIds.size, onFinishSession]);

  const handleExit = async () => {
    runIdRef.current++;
    stopSpeaking();
    await finalize();
    onExit();
  };

  // Autoplay state machine: speak -> pause 2.5s -> reveal -> hold -> next
  useEffect(() => {
    if (!isPlaying || !currentCard) return;

    const myRunId = ++runIdRef.current;
    let cancelled = false;
    let timerId: number | undefined;
    let tickId: number | undefined;

    const isAlive = () => !cancelled && runIdRef.current === myRunId;

    const startCycle = async () => {
      setPhase('speaking');
      setWaitProgress(0);
      setHeardIds((prev) => {
        if (prev.has(currentCard.id)) return prev;
        const next = new Set(prev);
        next.add(currentCard.id);
        return next;
      });

      const sentence = currentCard.example_ja;
      await speakJapanese(sentence, ttsRate);
      if (!isAlive()) return;

      // 2.5s comprehension pause (especially valuable in Blind Listen mode)
      setPhase('waiting');
      const pauseStart = Date.now();
      tickId = window.setInterval(() => {
        if (!isAlive()) return;
        const pct = Math.min(100, ((Date.now() - pauseStart) / PAUSE_MS) * 100);
        setWaitProgress(pct);
      }, 60);

      timerId = window.setTimeout(() => {
        if (tickId !== undefined) window.clearInterval(tickId);
        if (!isAlive()) return;
        setWaitProgress(100);
        setPhase('revealed');

        timerId = window.setTimeout(() => {
          if (!isAlive()) return;
          setIndex((prev) => (prev + 1 < cards.length ? prev + 1 : 0));
        }, REVEAL_HOLD_MS);
      }, PAUSE_MS);
    };

    void startCycle();

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      if (tickId !== undefined) window.clearInterval(tickId);
      stopSpeaking();
    };
  }, [index, isPlaying, currentCard, ttsRate, cards.length]);

  const handleManualJump = (delta: number) => {
    runIdRef.current++;
    stopSpeaking();
    setPhase(isPlaying ? 'speaking' : 'revealed');
    setWaitProgress(0);
    setIndex((prev) => {
      const next = prev + delta;
      if (next < 0) return cards.length - 1;
      if (next >= cards.length) return 0;
      return next;
    });
  };

  const handleReplay = () => {
    if (!currentCard) return;
    void speakJapanese(currentCard.example_ja, ttsRate);
  };

  const togglePlay = () => {
    if (isPlaying) {
      runIdRef.current++;
      stopSpeaking();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
    }
  };

  if (!currentCard) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <p className="text-[#8490A0]">暫時未有卡片可以播放。</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-6 h-12 rounded-2xl bg-[#3FB984] px-6 font-semibold text-[#0D1117]"
        >
          返回今日
        </button>
      </div>
    );
  }

  const hideTextNow = blindListen && phase !== 'revealed';
  const ruleLine =
    currentCard.type === 'verb_conjugation'
      ? conjugationInfo?.rule_zh
      : currentCard.particle_meta?.one_line_rule_zh;

  return (
    <div className="flex min-h-[100dvh] flex-col px-4 pt-safe pb-safe">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-2 py-2">
        <button
          id="evening-exit-btn"
          type="button"
          onClick={() => void handleExit()}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10 text-[#B9C2CF] active:bg-[#1C2430]"
          aria-label="結束聽讀模式"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div className="text-xs font-medium text-[#3FB984]">放工聽讀模式</div>
          <div className="text-[11px] text-[#8490A0] tabular-nums">
            {index + 1} / {cards.length} · 已聽 {heardIds.size}
          </div>
        </div>

        <button
          id="blind-listen-toggle-btn"
          type="button"
          onClick={onToggleBlindListen}
          className={`flex h-12 items-center gap-1.5 rounded-2xl border px-3 text-xs font-semibold transition-colors ${
            blindListen
              ? 'bg-[#3FB984]/18 border-[#3FB984]/40 text-[#8BE2BA]'
              : 'bg-[#151B23] border-white/10 text-[#8490A0]'
          }`}
          aria-label="切換只聽唔睇字"
        >
          {blindListen ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          <span>盲聽</span>
        </button>
      </header>

      {/* Graceful offline voice warning */}
      {(!voiceStatus.supported || !voiceStatus.hasJapaneseVoice) && (
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-[#E5A93C]/12 border border-[#E5A93C]/25 px-3.5 py-2.5 text-xs text-[#F4CE83]">
          <VolumeX className="h-4 w-4 shrink-0" />
          <span>
            {!voiceStatus.supported
              ? '瀏覽器唔支援 TTS，改以無聲倒數節奏播放。'
              : '未裝離線 ja-JP 語音包，可能會無聲或依賴網絡。'}
          </span>
        </div>
      )}

      {/* Center Listening Stage */}
      <main className="flex-1 flex flex-col justify-center py-4">
        <div className="surface-card rounded-3xl p-6 min-h-[360px] flex flex-col justify-between">
          {/* Status Indicator */}
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#1C2430] px-3 py-1.5 text-xs text-[#B9C2CF]">
              <span
                className={`h-2 w-2 rounded-full ${
                  !isPlaying
                    ? 'bg-[#8490A0]'
                    : phase === 'speaking'
                      ? 'bg-[#3FB984]'
                      : phase === 'waiting'
                        ? 'bg-[#E5A93C]'
                        : 'bg-[#5BA4CF]'
                }`}
              />
              {!isPlaying
                ? '已暫停'
                : phase === 'speaking'
                  ? '播放緊日文…'
                  : phase === 'waiting'
                    ? '停頓 2.5s · 試下聽懂'
                    : '顯示答案'}
            </span>

            <button
              id="evening-speed-btn"
              type="button"
              onClick={cycleSpeed}
              className="h-12 min-w-[56px] rounded-2xl bg-[#1C2430] px-3 text-xs font-semibold tabular-nums text-[#F1F5F0] active:bg-[#263142]"
              aria-label="切換語音速度"
            >
              {ttsRate.toFixed(ttsRate === 1 ? 1 : ttsRate === 1.2 ? 1 : 2)}x
            </button>
          </div>

          {/* Content or Blind Mask */}
          <div className="flex-1 flex flex-col items-center justify-center text-center my-6">
            {hideTextNow ? (
              <div className="flex flex-col items-center gap-4">
                <div className="relative flex h-24 w-24 items-center justify-center">
                  {isPlaying && (
                    <span className="absolute inset-0 rounded-full border-2 border-[#3FB984]/50 animate-pulse-ring" />
                  )}
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#3FB984]/14 text-[#3FB984]">
                    <Headphones className="h-9 w-9" />
                  </div>
                </div>
                <div>
                  <p className="text-base font-medium text-[#F1F5F0]">只聽唔睇字模式</p>
                  <p className="text-xs text-[#8490A0] mt-1">
                    {phase === 'waiting' ? '心入面估下呢句講緊咩…' : '專心聽日文節奏同助詞'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhase('revealed')}
                  className="mt-1 h-12 rounded-2xl bg-[#1C2430] px-5 text-xs font-medium text-[#B9C2CF] active:bg-[#263142]"
                >
                  即刻睇字
                </button>
              </div>
            ) : (
              <div className="w-full space-y-5 animate-reveal">
                <FuriganaSentence
                  japanese={currentCard.example_ja}
                  kana={currentCard.example_kana}
                  showFurigana={true}
                  className="text-2xl leading-relaxed font-semibold text-[#F1F5F0]"
                  kanaClassName="text-sm text-[#9AA6B6] mb-2"
                />

                {phase === 'revealed' || !blindListen ? (
                  <div className="pt-4 border-t border-white/10 space-y-2.5">
                    <div className="text-lg font-medium text-[#8BE2BA]">
                      {currentCard.example_zh}
                    </div>
                    <div className="text-xs text-[#8490A0]">
                      重點：
                      <span className="text-[#F1F5F0] font-medium ml-1">
                        {currentCard.japanese}（{currentCard.kana}）
                      </span>{' '}
                      — {currentCard.meaning_zh}
                    </div>
                    {currentCard.type === 'verb_conjugation' && conjugationInfo && (
                      <div className="text-xs text-[#E5C9A8]">
                        {FORM_LABELS[currentCard.conjugation_meta!.target_form].ja}：
                        <span className="font-semibold text-[#F1F5F0]">
                          {conjugationInfo.kanji}
                        </span>
                      </div>
                    )}
                    {ruleLine && (
                      <p className="rounded-xl bg-[#1C2430] px-3 py-2 text-xs text-[#B9C2CF] leading-relaxed">
                        {ruleLine}
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* 2.5s Pause Progress Bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2430]">
            <div
              className={`h-full rounded-full transition-all duration-75 ${
                phase === 'waiting' ? 'bg-[#E5A93C]' : 'bg-[#3FB984]'
              }`}
              style={{
                width:
                  phase === 'speaking' ? '25%' : phase === 'waiting' ? `${waitProgress}%` : '100%',
              }}
            />
          </div>
        </div>
      </main>

      {/* Bottom Hands-Light Thumb Controls */}
      <footer className="pb-2 flex items-center justify-between gap-2.5">
        <button
          id="evening-prev-btn"
          type="button"
          onClick={() => handleManualJump(-1)}
          className="flex h-14 flex-1 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10 text-[#B9C2CF] active:bg-[#1C2430]"
          aria-label="上一句"
        >
          <SkipBack className="h-5 w-5" />
        </button>

        <button
          id="evening-playpause-btn"
          type="button"
          onClick={togglePlay}
          className="flex h-16 w-20 shrink-0 items-center justify-center rounded-2xl bg-[#3FB984] text-[#0D1117] shadow-lg shadow-black/25 active:scale-95"
          aria-label={isPlaying ? '暫停自動播放' : '繼續自動播放'}
        >
          {isPlaying ? <Pause className="h-7 w-7" /> : <Play className="h-7 w-7 ml-0.5" />}
        </button>

        <button
          id="evening-replay-btn"
          type="button"
          onClick={handleReplay}
          className="flex h-14 flex-1 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10 text-[#B9C2CF] active:bg-[#1C2430]"
          aria-label="重播"
        >
          <Volume2 className="h-5 w-5" />
        </button>

        <button
          id="evening-next-btn"
          type="button"
          onClick={() => handleManualJump(1)}
          className="flex h-14 flex-1 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10 text-[#B9C2CF] active:bg-[#1C2430]"
          aria-label="下一句"
        >
          <SkipForward className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );
}
