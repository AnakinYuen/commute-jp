import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, CalendarCheck2, Zap } from 'lucide-react';
import { DrillView } from './components/DrillView';
import { EveningSession } from './components/EveningSession';
import { MorningSession } from './components/MorningSession';
import { ProgressView } from './components/ProgressView';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TodayView } from './components/TodayView';
import {
  boostCardFromDrill,
  computeNewIntroducedToday,
  computeStreakDays,
  exportBackup,
  importBackupOrCards,
  loadAllData,
  recordErrorEvent,
  recordSessionLog,
  resetAllProgress,
  saveProgress,
  updateSettings,
} from './lib/db';
import { ERROR_TAG_META, selectTargetedMiniSessionCards } from './lib/errors';
import { getVoiceStatus, subscribeVoicesChanged, type VoiceStatus } from './lib/speech';
import { buildStudyQueue, getLocalDateKey } from './lib/srs';
import type {
  AppSettings,
  AppTab,
  Card,
  ErrorEvent,
  ErrorTag,
  PlaybackSpeed,
  SessionLog,
  SRSProgress,
} from './types';
import { DEFAULT_SETTINGS } from './types';

type ActiveSession = 'none' | 'morning' | 'evening' | 'targeted';

const NAV_TABS: Array<{ id: AppTab; label: string; icon: typeof CalendarCheck2 }> = [
  { id: 'today', label: '今日', icon: CalendarCheck2 },
  { id: 'drill', label: '練習', icon: Zap },
  { id: 'progress', label: '進度', icon: BarChart3 },
];

export function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [progressMap, setProgressMap] = useState<Map<string, SRSProgress>>(() => new Map());
  const [sessionLogs, setSessionLogs] = useState<SessionLog[]>([]);
  const [errorLogs, setErrorLogs] = useState<ErrorEvent[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [tab, setTab] = useState<AppTab>('today');
  const [activeSession, setActiveSession] = useState<ActiveSession>('none');
  const [targetedQueue, setTargetedQueue] = useState<Card[]>([]);
  const [targetedTitle, setTargetedTitle] = useState('弱點特訓');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>(() => getVoiceStatus());

  const refreshData = useCallback(async () => {
    try {
      const data = await loadAllData();
      setCards(data.cards);
      setProgressMap(data.progressMap);
      setSessionLogs(data.sessionLogs);
      setErrorLogs(data.errorLogs);
      setSettings(data.settings);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '無法讀取離線資料庫。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
    const unsub = subscribeVoicesChanged(() => setVoiceStatus(getVoiceStatus()));
    const t = window.setTimeout(() => setVoiceStatus(getVoiceStatus()), 500);
    return () => {
      unsub();
      window.clearTimeout(t);
    };
  }, [refreshData]);

  const todayKey = getLocalDateKey();
  const newIntroducedToday = useMemo(
    () => computeNewIntroducedToday(progressMap, todayKey),
    [progressMap, todayKey],
  );

  const studyQueueResult = useMemo(
    () =>
      buildStudyQueue(cards, progressMap, {
        dailyNewLimit: settings.daily_new_limit,
        newIntroducedToday,
      }),
    [cards, progressMap, settings.daily_new_limit, newIntroducedToday],
  );

  const eveningDeck = useMemo(() => {
    const queuedIds = new Set(studyQueueResult.queue.map((c) => c.id));
    const rest = cards.filter((c) => !queuedIds.has(c.id));
    return [...studyQueueResult.queue, ...rest];
  }, [cards, studyQueueResult.queue]);

  const streakDays = useMemo(() => computeStreakDays(sessionLogs), [sessionLogs]);

  const todayReviewed = useMemo(
    () =>
      sessionLogs
        .filter((l) => l.date === todayKey)
        .reduce((sum, l) => sum + l.cards_reviewed, 0),
    [sessionLogs, todayKey],
  );

  const handleUpdateSettings = async (patch: Partial<Omit<AppSettings, 'id'>>) => {
    const next = await updateSettings(patch);
    setSettings(next);
  };

  const handleRateCard = async (updated: SRSProgress) => {
    await saveProgress(updated);
    setProgressMap((prev) => {
      const next = new Map(prev);
      next.set(updated.card_id, updated);
      return next;
    });
  };

  const handleRecordError = async (
    cardId: string,
    errorTag: ErrorTag,
    source: 'drill' | 'review',
  ) => {
    const evt = await recordErrorEvent({ card_id: cardId, error_tag: errorTag, source });
    setErrorLogs((prev) => [evt, ...prev]);
  };

  const handleMissDrillCard = async (cardId: string, errorTag: ErrorTag) => {
    const [boosted] = await Promise.all([
      boostCardFromDrill(cardId),
      handleRecordError(cardId, errorTag, 'drill'),
    ]);
    setProgressMap((prev) => {
      const next = new Map(prev);
      next.set(cardId, boosted);
      return next;
    });
  };

  const handleStartTargetedSession = () => {
    const { cards: selected, focusTags } = selectTargetedMiniSessionCards(
      cards,
      errorLogs,
      progressMap,
      5,
    );
    const label = focusTags.map((t) => ERROR_TAG_META[t].short).join(' · ');
    setTargetedQueue(selected);
    setTargetedTitle(`弱點特訓：${label}`);
    setActiveSession('targeted');
  };

  const handleFinishSession = useCallback(
    async (
      mode: 'morning_active' | 'evening_listen',
      summary: { cardsReviewed: number; durationSec: number; wrongCardIds: string[] },
    ) => {
      const log = await recordSessionLog({
        mode,
        cards_reviewed: summary.cardsReviewed,
        duration_sec: summary.durationSec,
        wrong_card_ids: summary.wrongCardIds,
      });
      setSessionLogs((prev) => [log, ...prev]);
    },
    [],
  );

  const handleExport = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `commute-jp-backup-${getLocalDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (rawJson: string) => {
    const result = await importBackupOrCards(rawJson);
    await refreshData();
    return result;
  };

  const handleReset = async () => {
    await resetAllProgress();
    await refreshData();
  };

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#0D1117] text-[#8490A0] text-sm">
        載入離線卡庫中…
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#0D1117] px-6 text-center">
        <p className="text-sm text-[#F5A3A6] mb-4">{loadError}</p>
        <button
          type="button"
          onClick={() => void refreshData()}
          className="h-12 rounded-2xl bg-[#E87A4A] px-6 text-sm font-semibold text-[#0D1117]"
        >
          重試
        </button>
      </div>
    );
  }

  const voiceLabel = !voiceStatus.supported
    ? '無 TTS 支援'
    : voiceStatus.hasJapaneseVoice
      ? voiceStatus.voiceName ?? 'ja-JP'
      : '未有離線日文';

  return (
    <div className="min-h-[100dvh] bg-[#0D1117] text-[#F1F5F0]">
      <div className="mx-auto min-h-[100dvh] w-full max-w-[480px] relative">
        {activeSession === 'morning' || activeSession === 'targeted' ? (
          <MorningSession
            initialQueue={
              activeSession === 'targeted' ? targetedQueue : studyQueueResult.queue
            }
            progressMap={progressMap}
            showFurigana={settings.show_furigana}
            ttsRate={settings.tts_rate}
            sessionTitle={activeSession === 'targeted' ? targetedTitle : '主動記憶'}
            onToggleFurigana={() =>
              void handleUpdateSettings({ show_furigana: !settings.show_furigana })
            }
            onRateCard={handleRateCard}
            onRecordError={(cardId, tag) => handleRecordError(cardId, tag, 'review')}
            onFinishSession={(summary) => handleFinishSession('morning_active', summary)}
            onExit={() => setActiveSession('none')}
          />
        ) : activeSession === 'evening' ? (
          <EveningSession
            cards={eveningDeck}
            blindListen={settings.blind_listen}
            ttsRate={settings.tts_rate}
            voiceStatus={voiceStatus}
            onToggleBlindListen={() =>
              void handleUpdateSettings({ blind_listen: !settings.blind_listen })
            }
            onChangeSpeed={(speed: PlaybackSpeed) =>
              void handleUpdateSettings({ tts_rate: speed })
            }
            onFinishSession={(summary) => handleFinishSession('evening_listen', summary)}
            onExit={() => setActiveSession('none')}
          />
        ) : (
          <>
            {tab === 'today' && (
              <TodayView
                queueCount={studyQueueResult.queue.length}
                counts={studyQueueResult.counts}
                dailyNewLimit={settings.daily_new_limit}
                newIntroducedToday={newIntroducedToday}
                streakDays={streakDays}
                todayReviewed={todayReviewed}
                voiceStatus={voiceStatus}
                onStartMorning={() => setActiveSession('morning')}
                onStartEvening={() => setActiveSession('evening')}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {tab === 'drill' && (
              <DrillView
                cards={cards}
                showFurigana={settings.show_furigana}
                ttsRate={settings.tts_rate}
                guidedVerbMode={settings.verb_drill_guided ?? true}
                onToggleGuidedMode={() =>
                  void handleUpdateSettings({
                    verb_drill_guided: !(settings.verb_drill_guided ?? true),
                  })
                }
                onMissCard={handleMissDrillCard}
              />
            )}

            {tab === 'progress' && (
              <ProgressView
                cards={cards}
                progressMap={progressMap}
                sessionLogs={sessionLogs}
                errorLogs={errorLogs}
                streakDays={streakDays}
                onStartTargetedSession={handleStartTargetedSession}
              />
            )}

            {/* Minimal Bottom Tab Bar (3 tabs max, >= 48px targets) */}
            <nav
              className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-white/10 bg-[#0D1117]/95 backdrop-blur-md px-3 pt-2 pb-safe"
              aria-label="主導覽"
            >
              <div className="grid grid-cols-3 gap-1">
                {NAV_TABS.map(({ id, label, icon: Icon }) => {
                  const active = tab === id;
                  return (
                    <button
                      key={id}
                      id={`tab-${id}-btn`}
                      type="button"
                      onClick={() => setTab(id)}
                      className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-2xl transition-colors ${
                        active
                          ? 'bg-[#151B23] text-[#E87A4A]'
                          : 'text-[#8490A0] active:text-[#F1F5F0]'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-[11px] font-semibold leading-none">{label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            <SettingsDrawer
              open={settingsOpen}
              settings={settings}
              totalCards={cards.length}
              voiceLabel={voiceLabel}
              onClose={() => setSettingsOpen(false)}
              onUpdateSettings={handleUpdateSettings}
              onExport={handleExport}
              onImport={handleImport}
              onReset={handleReset}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default App;
