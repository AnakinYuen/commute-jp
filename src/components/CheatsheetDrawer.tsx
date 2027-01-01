import { useState } from 'react';
import { AlertTriangle, BookOpen, X } from 'lucide-react';

interface CheatsheetDrawerProps {
  open: boolean;
  onClose: () => void;
}

type SheetTab = 'verbs' | 'adj_noun';

export function CheatsheetDrawer({ open, onClose }: CheatsheetDrawerProps) {
  const [sheetTab, setSheetTab] = useState<SheetTab>('verbs');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="規則速查"
    >
      <div
        className="w-full max-w-[480px] rounded-t-3xl bg-[#151B23] border-t border-x border-white/10 px-5 pt-4 pb-safe max-h-[86dvh] overflow-y-auto animate-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E87A4A]/14 text-[#E87A4A]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#F1F5F0]">口袋規則速查</h2>
              <p className="text-[11px] text-[#8490A0]">搭車時一撳即睇 · 100% 離線</p>
            </div>
          </div>
          <button
            id="cheatsheet-close-btn"
            type="button"
            onClick={onClose}
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1C2430] text-[#B9C2CF] active:bg-[#253040]"
            aria-label="關閉規則速查"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab switch */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#0D1117] p-1 border border-white/8 mb-4">
          <button
            type="button"
            onClick={() => setSheetTab('verbs')}
            className={`h-12 rounded-xl text-xs font-semibold transition-colors ${
              sheetTab === 'verbs'
                ? 'bg-[#222C3A] text-[#F1F5F0]'
                : 'text-[#8490A0]'
            }`}
          >
            動詞分類與音便
          </button>
          <button
            type="button"
            onClick={() => setSheetTab('adj_noun')}
            className={`h-12 rounded-xl text-xs font-semibold transition-colors ${
              sheetTab === 'adj_noun'
                ? 'bg-[#222C3A] text-[#F1F5F0]'
                : 'text-[#8490A0]'
            }`}
          >
            形容詞／名詞時態
          </button>
        </div>

        {sheetTab === 'verbs' ? (
          <div className="space-y-4 pb-3">
            {/* Group Classification Table */}
            <div className="surface-elevated rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/8 text-xs font-semibold text-[#F1F5F0]">
                1) 動詞三類分類法（ます形最穩陣）
              </div>
              <div className="divide-y divide-white/8 text-xs">
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-[#E87A4A]">1類（五段）</span>
                    <span className="text-[11px] text-[#8490A0]">ます前係 i 段</span>
                  </div>
                  <p className="text-[#B9C2CF] leading-relaxed">
                    書きます・飲みます・買います。有音便！
                  </p>
                </div>
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-[#3FB984]">2類（一段）</span>
                    <span className="text-[11px] text-[#8490A0]">直接去 る 加 ます</span>
                  </div>
                  <p className="text-[#B9C2CF] leading-relaxed">
                    食べる→食べます、見る→見ます、起きる→起きます。
                  </p>
                </div>
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-[#5BA4CF]">3類（不規則）</span>
                    <span className="text-[11px] text-[#8490A0]">只有兩個！</span>
                  </div>
                  <p className="text-[#B9C2CF] leading-relaxed">
                    する → します／して／しない　·　来る(くる) → 来ます／きて／こない
                  </p>
                </div>
              </div>
            </div>

            {/* Lookalike warning */}
            <div className="rounded-2xl border border-[#E5A93C]/35 bg-[#E5A93C]/10 px-4 py-3 text-xs leading-relaxed text-[#F4CE83]">
              <div className="flex items-center gap-1.5 font-semibold mb-1">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                假裝 2 類嘅 1 類陷阱（必背！）
              </div>
              <p className="text-[#F8E2B0]">
                <strong>帰る・切る・入る・走る・知る・要る・しゃべる</strong> — 雖然結尾似 -iru/-eru，但全部係 <strong>1 類</strong>（て形用「って」：帰って／切って／入って／走って）！
              </p>
            </div>

            {/* Sound change table */}
            <div className="surface-elevated rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/8 text-xs font-semibold text-[#F1F5F0]">
                2) 1類動詞 て／た 音便速查表
              </div>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/8 text-[#8490A0]">
                    <th className="py-2 px-3 font-medium">詞尾</th>
                    <th className="py-2 px-2 font-medium">音便</th>
                    <th className="py-2 px-2 font-medium">變化</th>
                    <th className="py-2 px-3 font-medium">例子</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 text-[#D6DDE7]">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">う つ る</td>
                    <td className="py-2.5 px-2 text-[#F2A684]">促音便</td>
                    <td className="py-2.5 px-2 font-semibold text-[#8BE2BA]">って／った</td>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">買う→買って</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">む ぶ ぬ</td>
                    <td className="py-2.5 px-2 text-[#F2A684]">撥音便</td>
                    <td className="py-2.5 px-2 font-semibold text-[#8BE2BA]">んで／んだ</td>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">飲む→飲んで</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">く</td>
                    <td className="py-2.5 px-2 text-[#F2A684]">イ音便</td>
                    <td className="py-2.5 px-2 font-semibold text-[#8BE2BA]">いて／いた</td>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">書く→書いて</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">ぐ</td>
                    <td className="py-2.5 px-2 text-[#F2A684]">イ音便</td>
                    <td className="py-2.5 px-2 font-semibold text-[#8BE2BA]">いで／いだ</td>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">急ぐ→急いで</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">す</td>
                    <td className="py-2.5 px-2 text-[#F2A684]">し音便</td>
                    <td className="py-2.5 px-2 font-semibold text-[#8BE2BA]">して／した</td>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">話す→話して</td>
                  </tr>
                  <tr className="bg-[#E56B6F]/8">
                    <td className="py-2.5 px-3 font-semibold text-[#F5A3A6]">行く</td>
                    <td className="py-2.5 px-2 text-[#F5A3A6]">例外</td>
                    <td className="py-2.5 px-2 font-semibold text-[#F5A3A6]">って／った</td>
                    <td className="py-2.5 px-3 text-[#F8C4C6]">行く→行って</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-3">
            {/* 2x2 Comparison Table */}
            <div className="surface-elevated rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/8 text-xs font-semibold text-[#F1F5F0]">
                形容詞 vs な形容詞／名詞（2×2 對比表）
              </div>
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/8 text-[#8490A0]">
                    <th className="py-2 px-3 font-medium">時態</th>
                    <th className="py-2 px-2 font-medium text-[#5BA4CF]">い形容詞（去い）</th>
                    <th className="py-2 px-3 font-medium text-[#3FB984]">な形／名詞</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8 text-[#D6DDE7]">
                  <tr>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">現在・肯定</td>
                    <td className="py-2.5 px-2 font-semibold">暑いです</td>
                    <td className="py-2.5 px-3 font-semibold">きれいです</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">現在・否定</td>
                    <td className="py-2.5 px-2 font-semibold text-[#9AD0EE]">暑くないです</td>
                    <td className="py-2.5 px-3 font-semibold text-[#8BE2BA]">きれいじゃないです</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">過去・肯定</td>
                    <td className="py-2.5 px-2 font-semibold text-[#9AD0EE]">暑かったです</td>
                    <td className="py-2.5 px-3 font-semibold text-[#8BE2BA]">きれいでした</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 text-[#B9C2CF]">過去・否定</td>
                    <td className="py-2.5 px-2 font-semibold text-[#9AD0EE]">暑くなかったです</td>
                    <td className="py-2.5 px-3 font-semibold text-[#8BE2BA]">きれいじゃなかったです</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Trap callout */}
            <div className="rounded-2xl border border-[#E56B6F]/35 bg-[#E56B6F]/10 px-4 py-3 text-xs leading-relaxed text-[#F8C4C6] space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-[#F5A3A6]">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                「い」尾陷阱（最高頻扣分位！）
              </div>
              <p>
                <strong>きれい（靚）・嫌い（討厭）・有名（出名）</strong> 雖然尾音有「い」，但全部係 <strong>な形容詞</strong>！
              </p>
              <p className="rounded-xl bg-[#0D1117]/60 px-3 py-2 text-[#F1F5F0]">
                ✓ きれい<strong>じゃなかった</strong>です　<span className="text-[#F5A3A6]">✗ きれくなかった</span>
                <br />
                ✓ 嫌い<strong>じゃない</strong>です　<span className="text-[#F5A3A6]">✗ 嫌くない</span>
              </p>
            </div>

            {/* いい exception */}
            <div className="rounded-2xl border border-[#5BA4CF]/30 bg-[#5BA4CF]/10 px-4 py-3 text-xs leading-relaxed text-[#C2E2F4]">
              <div className="font-semibold text-[#9AD0EE] mb-1">例外い形容詞：いい（好）</div>
              <p>
                肯定現在保留「いいです」，其餘全部變返詞幹「<strong>よ-</strong>」：
                <br />
                <strong>よくないです</strong> ／ <strong>よかったです</strong> ／ <strong>よくなかったです</strong>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
