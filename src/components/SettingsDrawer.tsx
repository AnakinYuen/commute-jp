import { useRef, useState } from 'react';
import {
  Download,
  Minus,
  Plus,
  RotateCcw,
  Upload,
  Volume2,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';
import type { AppSettings, PlaybackSpeed } from '../types';

interface SettingsDrawerProps {
  open: boolean;
  settings: AppSettings;
  totalCards: number;
  voiceLabel: string;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<Omit<AppSettings, 'id'>>) => Promise<void>;
  onExport: () => Promise<void>;
  onImport: (rawJson: string) => Promise<{ mode: 'backup' | 'cards'; cardsImported: number }>;
  onReset: () => Promise<void>;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [0.75, 1.0, 1.2];

export function SettingsDrawer({
  open,
  settings,
  totalCards,
  voiceLabel,
  onClose,
  onUpdateSettings,
  onExport,
  onImport,
  onReset,
}: SettingsDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await onImport(text);
      setStatusMessage({
        type: 'ok',
        text:
          result.mode === 'backup'
            ? `已還原備份（共 ${result.cardsImported} 張卡）。`
            : `已匯入 ${result.cardsImported} 張新卡（原有進度已保留）。`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : '匯入失敗，請檢查 JSON 格式。',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleExportClick = async () => {
    try {
      await onExport();
      setStatusMessage({ type: 'ok', text: '已下載 JSON 備份檔。' });
    } catch {
      setStatusMessage({ type: 'error', text: '匯出失敗，請再試一次。' });
    }
  };

  const handleResetConfirm = async () => {
    await onReset();
    setConfirmingReset(false);
    setStatusMessage({ type: 'ok', text: '已重設所有學習進度同紀錄。' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="設定"
    >
      <div
        className="w-full max-w-[480px] rounded-t-3xl bg-[#151B23] border-t border-x border-white/10 px-5 pt-4 pb-safe max-h-[88dvh] overflow-y-auto animate-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />

        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#F1F5F0]">設定</h2>
            <p className="text-xs text-[#8490A0]">全部資料離線儲存在呢部裝置 · 共 {totalCards} 張卡</p>
          </div>
          <button
            id="settings-close-btn"
            type="button"
            onClick={onClose}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1C2430] text-[#B9C2CF] active:bg-[#253040]"
            aria-label="關閉設定"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {statusMessage && (
          <div
            className={`mb-4 flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm ${
              statusMessage.type === 'ok'
                ? 'bg-[#3FB984]/12 text-[#86DFB7] border border-[#3FB984]/25'
                : 'bg-[#E56B6F]/12 text-[#F5A3A6] border border-[#E56B6F]/25'
            }`}
          >
            {statusMessage.type === 'ok' ? (
              <Check className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="space-y-4">
          {/* Daily new limit */}
          <div className="surface-elevated rounded-2xl p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#F1F5F0]">每日新卡上限</div>
                <div className="text-xs text-[#8490A0] mt-0.5">建議通勤每日 10–20 張</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  id="limit-decrease-btn"
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({
                      daily_new_limit: Math.max(5, settings.daily_new_limit - 5),
                    })
                  }
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#151B23] border border-white/10 text-[#F1F5F0] active:scale-95"
                  aria-label="減少每日新卡上限"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-lg font-semibold tabular-nums text-[#E87A4A]">
                  {settings.daily_new_limit}
                </span>
                <button
                  id="limit-increase-btn"
                  type="button"
                  onClick={() =>
                    void onUpdateSettings({
                      daily_new_limit: Math.min(50, settings.daily_new_limit + 5),
                    })
                  }
                  className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#151B23] border border-white/10 text-[#F1F5F0] active:scale-95"
                  aria-label="增加每日新卡上限"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Furigana toggle */}
          <button
            id="furigana-toggle-btn"
            type="button"
            onClick={() => void onUpdateSettings({ show_furigana: !settings.show_furigana })}
            className="surface-elevated w-full rounded-2xl p-4 flex items-center justify-between text-left active:bg-[#222C3A]"
          >
            <div>
              <div className="text-sm font-medium text-[#F1F5F0]">預設顯示振假名（Furigana）</div>
              <div className="text-xs text-[#8490A0] mt-0.5">卡面唔顯示羅馬拼音，練真正閱讀力</div>
            </div>
            <span
              className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
                settings.show_furigana ? 'bg-[#3FB984]' : 'bg-[#2C3748]'
              }`}
            >
              <span
                className={`h-5 w-5 rounded-full bg-[#F1F5F0] transition-transform ${
                  settings.show_furigana ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          {/* TTS Playback speed */}
          <div className="surface-elevated rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-[#3FB984]" />
                <span className="text-sm font-medium text-[#F1F5F0]">日文語音速度</span>
              </div>
              <span className="text-xs text-[#8490A0] truncate max-w-[140px]">{voiceLabel}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SPEED_OPTIONS.map((speed) => {
                const active = settings.tts_rate === speed;
                return (
                  <button
                    key={speed}
                    id={`speed-${speed}-btn`}
                    type="button"
                    onClick={() => void onUpdateSettings({ tts_rate: speed })}
                    className={`h-12 rounded-xl text-sm font-semibold tabular-nums transition-colors ${
                      active
                        ? 'bg-[#3FB984] text-[#0D1117]'
                        : 'bg-[#151B23] text-[#B9C2CF] border border-white/10 active:bg-[#222C3A]'
                    }`}
                  >
                    {speed.toFixed(speed === 1 ? 1 : speed === 1.2 ? 1 : 2)}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* Backup & Import */}
          <div className="surface-elevated rounded-2xl p-4 space-y-2.5">
            <div className="text-sm font-medium text-[#F1F5F0] mb-1">備份與擴充卡包（JSON）</div>
            <button
              id="export-json-btn"
              type="button"
              onClick={() => void handleExportClick()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#151B23] border border-white/10 text-sm font-medium text-[#F1F5F0] active:bg-[#222C3A]"
            >
              <Download className="h-4 w-4 text-[#5BA4CF]" />
              匯出 JSON 備份
            </button>
            <button
              id="import-json-btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#151B23] border border-white/10 text-sm font-medium text-[#F1F5F0] active:bg-[#222C3A]"
            >
              <Upload className="h-4 w-4 text-[#E87A4A]" />
              匯入備份／新 Stage 1 卡包
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
            <p className="text-[11px] leading-relaxed text-[#8490A0]">
              支援完整備份還原，亦可以直接匯入卡片陣列 JSON 來新增詞彙或動詞而唔會清走進度。
            </p>
          </div>

          {/* Danger zone: Reset */}
          <div className="pt-1 pb-2">
            {!confirmingReset ? (
              <button
                id="reset-progress-btn"
                type="button"
                onClick={() => setConfirmingReset(true)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#E56B6F]/30 bg-[#E56B6F]/8 text-sm font-medium text-[#F29B9E] active:bg-[#E56B6F]/18"
              >
                <RotateCcw className="h-4 w-4" />
                重設學習進度
              </button>
            ) : (
              <div className="rounded-2xl border border-[#E56B6F]/40 bg-[#E56B6F]/10 p-4 space-y-3">
                <p className="text-sm text-[#F8C4C6]">
                  確定要清走全部溫習紀錄同 SRS 排程嗎？（已匯入嘅卡片會保留，建議先匯出備份）
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="h-12 rounded-xl bg-[#151B23] text-sm font-medium text-[#B9C2CF] border border-white/10"
                  >
                    取消
                  </button>
                  <button
                    id="confirm-reset-btn"
                    type="button"
                    onClick={() => void handleResetConfirm()}
                    className="h-12 rounded-xl bg-[#E56B6F] text-sm font-semibold text-[#0D1117]"
                  >
                    確定重設
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
