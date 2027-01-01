import { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Headphones,
  SunMedium,
} from 'lucide-react';
import { summarizeErrorTags } from '../lib/errors';
import { getLocalDateKey } from '../lib/srs';
import type { Card, ErrorEvent, SessionLog, SRSProgress } from '../types';

interface ProgressViewProps {
  cards: Card[];
  progressMap: Map<string, SRSProgress>;
  sessionLogs: SessionLog[];
  errorLogs: ErrorEvent[];
  streakDays: number;
  onStartTargetedSession: () => void;
}

export function ProgressView({
  cards,
  progressMap,
  sessionLogs,
  errorLogs,
  streakDays,
  onStartTargetedSession,
}: ProgressViewProps) {
  const mastery = useMemo(() => {
    let review = 0;
    let learning = 0;
    let relearning = 0;
    let isNew = 0;

    for (const c of cards) {
      const p = progressMap.get(c.id);
      if (!p || p.state === 'new') isNew++;
      else if (p.state === 'review') review++;
      else if (p.state === 'relearning') relearning++;
      else learning++;
    }
    return { total: cards.length || 1, review, learning, relearning, isNew };
  }, [cards, progressMap]);

  const totalReviewed = useMemo(
    () => sessionLogs.reduce((sum, l) => sum + l.cards_reviewed, 0),
    [sessionLogs],
  );

  const topErrors = useMemo(() => summarizeErrorTags(errorLogs, 2), [errorLogs]);

  const last7Days = useMemo(() => {
    const days: Array<{ key: string; label: string; morning: number; evening: number }> = [];
    const weekday = ['日', '一', '二', '三', '四', '五', '六'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDateKey(d);
      const dayLogs = sessionLogs.filter((l) => l.date === key);
      days.push({
        key,
        label: i === 0 ? '今' : weekday[d.getDay()],
        morning: dayLogs
          .filter((l) => l.mode === 'morning_active')
          .reduce((s, l) => s + l.cards_reviewed, 0),
        evening: dayLogs
          .filter((l) => l.mode === 'evening_listen')
          .reduce((s, l) => s + l.cards_reviewed, 0),
      });
    }
    return days;
  }, [sessionLogs]);

  const maxDayTotal = Math.max(10, ...last7Days.map((d) => d.morning + d.evening));

  return (
    <div className="flex flex-col gap-5 px-4 pt-safe pb-28">
      <header className="pt-2">
        <h1 className="text-lg font-semibold tracking-tight text-[#F1F5F0]">學習進度</h1>
        <p className="text-xs text-[#8490A0]">Stage 1 · JLPT N5 → 早期 N4</p>
      </header>

      {/* Top 3 clean summary tiles */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="surface-card rounded-2xl p-3.5 text-center">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E5A93C]/14 text-[#E5A93C] mb-1.5">
            <Flame className="h-4 w-4" />
          </div>
          <div className="text-xl font-bold tabular-nums text-[#F1F5F0]">{streakDays}</div>
          <div className="text-[11px] text-[#8490A0]">連續日數</div>
        </div>

        <div className="surface-card rounded-2xl p-3.5 text-center">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#3FB984]/14 text-[#3FB984] mb-1.5">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="text-xl font-bold tabular-nums text-[#F1F5F0]">{mastery.review}</div>
          <div className="text-[11px] text-[#8490A0]">已進入複習</div>
        </div>

        <div className="surface-card rounded-2xl p-3.5 text-center">
          <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#5BA4CF]/14 text-[#5BA4CF] mb-1.5">
            <Clock className="h-4 w-4" />
          </div>
          <div className="text-xl font-bold tabular-nums text-[#F1F5F0]">{totalReviewed}</div>
          <div className="text-[11px] text-[#8490A0]">累計溫習</div>
        </div>
      </section>

      {/* Compact Weakness Diagnosis Card */}
      <section className="surface-card rounded-3xl p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-[#E87A4A]" />
            <h2 className="text-sm font-semibold text-[#F1F5F0]">弱點診斷</h2>
          </div>
          <span className="text-[11px] text-[#8490A0] tabular-nums">
            累計 {errorLogs.length} 次錯誤
          </span>
        </div>

        {topErrors.length === 0 ? (
          <p className="text-xs leading-relaxed text-[#8490A0]">
            暫時未有錯誤紀錄。做幾題動詞分類或對比題之後，呢度會自動整理你最易錯嘅 2 個重點，方便針對式特訓。
          </p>
        ) : (
          <div className="space-y-2.5">
            {topErrors.map((item) => (
              <div
                key={item.tag}
                className="rounded-2xl bg-[#0D1117]/65 border border-white/8 px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: item.meta.color }}
                  >
                    {item.meta.label}
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-[#F1F5F0]">
                    {item.count} 次
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#9AA6B6]">{item.meta.tip}</p>
              </div>
            ))}
          </div>
        )}

        <button
          id="start-targeted-session-btn"
          type="button"
          onClick={onStartTargetedSession}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#E87A4A] text-sm font-semibold text-[#0D1117] active:scale-[0.98]"
        >
          <span>{topErrors.length > 0 ? '特訓呢類弱點（5 張）' : '陷阱題熱身特訓（5 張）'}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      {/* Mastery distribution */}
      <section className="surface-card rounded-3xl p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-[#F1F5F0]">卡庫狀態分布</h2>
          <span className="text-xs text-[#8490A0] tabular-nums">共 {cards.length} 張</span>
        </div>

        <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#1C2430] gap-[2px]">
          {mastery.review > 0 && (
            <div
              className="bg-[#3FB984] h-full"
              style={{ width: `${(mastery.review / mastery.total) * 100}%` }}
            />
          )}
          {mastery.learning > 0 && (
            <div
              className="bg-[#5BA4CF] h-full"
              style={{ width: `${(mastery.learning / mastery.total) * 100}%` }}
            />
          )}
          {mastery.relearning > 0 && (
            <div
              className="bg-[#E56B6F] h-full"
              style={{ width: `${(mastery.relearning / mastery.total) * 100}%` }}
            />
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-[#B9C2CF]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#3FB984]" />
              已掌握／複習
            </span>
            <span className="font-semibold tabular-nums text-[#F1F5F0]">{mastery.review}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-[#B9C2CF]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#5BA4CF]" />
              學習中
            </span>
            <span className="font-semibold tabular-nums text-[#F1F5F0]">{mastery.learning}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-[#B9C2CF]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#E56B6F]" />
              重點重溫
            </span>
            <span className="font-semibold tabular-nums text-[#F1F5F0]">{mastery.relearning}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-[#B9C2CF]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2F3B4D]" />
              未學新卡
            </span>
            <span className="font-semibold tabular-nums text-[#F1F5F0]">{mastery.isNew}</span>
          </div>
        </div>
      </section>

      {/* 7-day Morning vs Evening commute chart */}
      <section className="surface-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-[#F1F5F0]">近 7 日通勤紀錄</h2>
          <div className="flex items-center gap-3 text-[11px] text-[#8490A0]">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#E87A4A]" /> 返工
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#3FB984]" /> 放工
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
          {last7Days.map((d) => {
            const mPct = (d.morning / maxDayTotal) * 100;
            const ePct = (d.evening / maxDayTotal) * 100;
            return (
              <div key={d.key} className="flex flex-col items-center gap-2 h-full justify-end">
                <div className="w-full max-w-[26px] flex flex-col-reverse gap-0.5 flex-1 justify-start">
                  {d.morning > 0 && (
                    <div
                      className="w-full rounded-sm bg-[#E87A4A]"
                      style={{ height: `${Math.max(8, mPct)}%` }}
                    />
                  )}
                  {d.evening > 0 && (
                    <div
                      className="w-full rounded-sm bg-[#3FB984]"
                      style={{ height: `${Math.max(8, ePct)}%` }}
                    />
                  )}
                  {d.morning === 0 && d.evening === 0 && (
                    <div className="w-full h-1 rounded-full bg-white/8" />
                  )}
                </div>
                <span
                  className={`text-[11px] ${
                    d.label === '今' ? 'text-[#F1F5F0] font-semibold' : 'text-[#8490A0]'
                  }`}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent session logs */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[#F1F5F0] px-1">最近通勤節</h2>
        {sessionLogs.length === 0 ? (
          <div className="surface-card rounded-2xl p-5 text-center text-xs text-[#8490A0]">
            暫時未有溫習紀錄。喺「今日」開始第一節返工或放工模式啦！
          </div>
        ) : (
          sessionLogs.slice(0, 8).map((log) => {
            const isMorning = log.mode === 'morning_active';
            const mins = Math.max(1, Math.round(log.duration_sec / 60));
            return (
              <div
                key={log.id}
                className="surface-card rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      isMorning
                        ? 'bg-[#E87A4A]/14 text-[#E87A4A]'
                        : 'bg-[#3FB984]/14 text-[#3FB984]'
                    }`}
                  >
                    {isMorning ? (
                      <SunMedium className="h-5 w-5" />
                    ) : (
                      <Headphones className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-[#F1F5F0]">
                      {isMorning ? '返工 · 主動記憶' : '放工 · 聽讀模式'}
                    </div>
                    <div className="text-xs text-[#8490A0] tabular-nums">
                      {log.date} · 約 {mins} 分鐘
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-sm font-semibold text-[#F1F5F0]">
                    {log.cards_reviewed} 張
                  </div>
                  {log.wrong_card_ids.length > 0 && (
                    <div className="text-[11px] text-[#E56B6F]">
                      重溫 {log.wrong_card_ids.length}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
