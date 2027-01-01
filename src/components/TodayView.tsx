import {
  ChevronRight,
  Headphones,
  Settings,
  SunMedium,
  VolumeX,
  Flame,
  TrainFront,
} from 'lucide-react';
import type { QueueCounts } from '../lib/srs';
import type { VoiceStatus } from '../lib/speech';

interface TodayViewProps {
  queueCount: number;
  counts: QueueCounts;
  dailyNewLimit: number;
  newIntroducedToday: number;
  streakDays: number;
  todayReviewed: number;
  voiceStatus: VoiceStatus;
  onStartMorning: () => void;
  onStartEvening: () => void;
  onOpenSettings: () => void;
}

export function TodayView({
  queueCount,
  counts,
  dailyNewLimit,
  newIntroducedToday,
  streakDays,
  todayReviewed,
  voiceStatus,
  onStartMorning,
  onStartEvening,
  onOpenSettings,
}: TodayViewProps) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? '早晨，返工加油' : hour < 18 ? '午安，小休一陣' : '辛苦晒，放工返屋企';
  const recommendedMorning = hour < 15;

  return (
    <div className="flex flex-col gap-5 px-4 pt-safe pb-28">
      {/* Header */}
      <header className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10">
            <TrainFront className="h-5 w-5 text-[#E87A4A]" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-[#F1F5F0]">
              通勤日語
            </h1>
            <p className="text-xs text-[#8490A0]">{greeting} · N5 → N4</p>
          </div>
        </div>
        <button
          id="open-settings-btn"
          type="button"
          onClick={onOpenSettings}
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#151B23] border border-white/10 text-[#B9C2CF] active:bg-[#1C2430]"
          aria-label="開啟設定"
        >
          <Settings className="h-5 w-5" />
        </button>
      </header>

      {/* Compact Daily Queue Strip */}
      <section className="surface-card rounded-3xl px-5 py-4">
        <div className="flex items-baseline justify-between mb-3.5">
          <div>
            <span className="text-xs font-medium text-[#8490A0]">今日待溫</span>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums tracking-tight text-[#F1F5F0]">
                {queueCount}
              </span>
              <span className="text-xs text-[#8490A0]">張卡</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-[#1C2430] px-3 py-1.5 text-xs font-medium text-[#E5A93C]">
            <Flame className="h-3.5 w-3.5" />
            <span className="tabular-nums">{streakDays} 日連續</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/8 text-center">
          <div>
            <div className="text-base font-semibold tabular-nums text-[#E87A4A]">
              {counts.overdue + counts.learning}
            </div>
            <div className="text-[11px] text-[#8490A0]">到期複習</div>
          </div>
          <div className="border-x border-white/8">
            <div className="text-base font-semibold tabular-nums text-[#E56B6F]">
              {counts.relearning}
            </div>
            <div className="text-[11px] text-[#8490A0]">重點重溫</div>
          </div>
          <div>
            <div className="text-base font-semibold tabular-nums text-[#3FB984]">
              {Math.min(newIntroducedToday, dailyNewLimit)}/{dailyNewLimit}
            </div>
            <div className="text-[11px] text-[#8490A0]">今日新卡</div>
          </div>
        </div>
      </section>

      {/* Mode A: Morning Active */}
      <button
        id="start-morning-btn"
        type="button"
        onClick={onStartMorning}
        className={`group w-full rounded-3xl p-5 text-left transition-transform active:scale-[0.98] surface-card ${
          recommendedMorning ? 'ring-1 ring-[#E87A4A]/40' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E87A4A]/14 text-[#E87A4A]">
              <SunMedium className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-[#F1F5F0]">
                  返工 30m · 主動記憶
                </span>
                {recommendedMorning && (
                  <span className="text-[10px] font-semibold tracking-wider text-[#E87A4A] bg-[#E87A4A]/14 px-2 py-0.5 rounded-full">
                    建議
                  </span>
                )}
              </div>
              <p className="text-xs text-[#8490A0] mt-1">
                詞彙 + 動詞引導 + 形容詞對比 + 助詞 · 單手四鍵
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#8490A0] shrink-0 mt-1 group-active:translate-x-0.5 transition-transform" />
        </div>

        <div className="mt-4 flex items-center justify-between pt-3 border-t border-white/8 text-xs">
          <span className="text-[#B9C2CF]">
            {queueCount > 0 ? `準備好 ${queueCount} 張卡` : '今日排程已完成，可隨時自由複習'}
          </span>
          <span className="font-semibold text-[#E87A4A]">開始 →</span>
        </div>
      </button>

      {/* Mode B: Evening Audio/Listen */}
      <button
        id="start-evening-btn"
        type="button"
        onClick={onStartEvening}
        className={`group w-full rounded-3xl p-5 text-left transition-transform active:scale-[0.98] surface-card ${
          !recommendedMorning ? 'ring-1 ring-[#3FB984]/40' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#3FB984]/14 text-[#3FB984]">
              <Headphones className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-[#F1F5F0]">
                  放工 30m · 聽讀模式
                </span>
                {!recommendedMorning && (
                  <span className="text-[10px] font-semibold tracking-wider text-[#3FB984] bg-[#3FB984]/14 px-2 py-0.5 rounded-full">
                    建議
                  </span>
                )}
              </div>
              <p className="text-xs text-[#8490A0] mt-1">
                自動播放日文例句 · 支援「只聽唔睇字」盲聽
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 text-[#8490A0] shrink-0 mt-1 group-active:translate-x-0.5 transition-transform" />
        </div>

        <div className="mt-4 flex items-center justify-between pt-3 border-t border-white/8 text-xs">
          <span className="text-[#B9C2CF]">先聽 → 停 2.5 秒 → 顯示中文與例句</span>
          <span className="font-semibold text-[#3FB984]">開聽 →</span>
        </div>
      </button>

      {/* Offline TTS fallback notice if Japanese voice missing */}
      {(!voiceStatus.supported || !voiceStatus.hasJapaneseVoice) && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-[#1C2430] border border-white/8 px-4 py-3 text-xs text-[#B9C2CF]">
          <VolumeX className="h-4 w-4 text-[#E5A93C] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {!voiceStatus.supported
              ? '呢個瀏覽器唔支援離線語音合成（SpeechSynthesis），聽讀模式會自動改用節奏倒數顯示。'
              : '未偵測到離線日文語音（ja-JP）。喺 iOS／Android 系統設定下載日文語音包，喺港鐵冇訊號都可以照聽。'}
          </p>
        </div>
      )}

      {/* Subtle today completed note */}
      {todayReviewed > 0 && (
        <p className="text-center text-xs text-[#8490A0]">
          今日已經溫咗 <span className="text-[#F1F5F0] font-semibold tabular-nums">{todayReviewed}</span> 張卡，繼續保持。
        </p>
      )}
    </div>
  );
}
