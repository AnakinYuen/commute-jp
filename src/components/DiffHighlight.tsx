import { ArrowRight } from 'lucide-react';
import type { ConjugationOutput } from '../lib/conjugation';
import { TENSE_CELL_LABELS } from '../lib/adjNoun';
import type { AdjNounMeta, TenseCellKey } from '../types';

interface VerbDiffHighlightProps {
  output: ConjugationOutput;
  targetFormLabel: string;
}

/**
 * Renders unchanged stem vs changed ending with clear visual contrast and
 * optional 音便 badge (促音便 / 撥音便 / イ音便 / 例外).
 */
export function VerbDiffHighlight({ output, targetFormLabel }: VerbDiffHighlightProps) {
  return (
    <div className="rounded-2xl bg-[#0D1117]/75 border border-white/10 p-3.5 text-left space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#8490A0]">
          詞幹／詞尾對照 · {targetFormLabel}
        </span>
        {output.soundChangeLabel && (
          <span className="rounded-full bg-[#E87A4A]/18 border border-[#E87A4A]/35 px-2.5 py-0.5 text-[10px] font-semibold text-[#F2A684]">
            {output.soundChangeLabel}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 py-1 text-xl font-bold tracking-wide">
        <span className="inline-flex items-baseline">
          <span className="text-[#B9C2CF]">{output.dictStem}</span>
          <span className="rounded-md bg-[#E56B6F]/16 px-1 text-[#F5A3A6] line-through decoration-[#E56B6F]/70">
            {output.dictEnding}
          </span>
        </span>
        <ArrowRight className="h-4 w-4 text-[#8490A0] shrink-0" />
        <span className="inline-flex items-baseline">
          <span className="text-[#F1F5F0]">{output.stem}</span>
          <span className="rounded-md bg-[#3FB984]/20 border border-[#3FB984]/40 px-1.5 text-[#9EE7C5]">
            {output.ending}
          </span>
        </span>
      </div>

      <div className="flex items-center justify-center gap-4 text-[10px] text-[#8490A0]">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-[#B9C2CF]/60" />
          詞幹唔變
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-[#3FB984]/80" />
          新詞尾
        </span>
      </div>
    </div>
  );
}

interface TenseMatrixGridProps {
  meta: AdjNounMeta;
  highlightCell?: TenseCellKey;
  compact?: boolean;
}

const CELL_ORDER: TenseCellKey[] = ['present_aff', 'present_neg', 'past_aff', 'past_neg'];

/**
 * 2x2 Tense Matrix (Present/Past x Affirmative/Negative) for adjectives and nouns.
 */
export function TenseMatrixGrid({
  meta,
  highlightCell,
  compact = false,
}: TenseMatrixGridProps) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {CELL_ORDER.map((cellKey) => {
        const info = TENSE_CELL_LABELS[cellKey];
        const active = highlightCell === cellKey;
        const val = meta.tenses[cellKey];
        const kana = meta.tense_kana?.[cellKey];
        return (
          <div
            key={cellKey}
            className={`rounded-xl border px-2.5 ${compact ? 'py-2' : 'py-2.5'} text-left ${
              active
                ? 'bg-[#3FB984]/14 border-[#3FB984]/45'
                : 'bg-[#0D1117]/65 border-white/8'
            }`}
          >
            <div
              className={`text-[10px] font-medium mb-0.5 ${
                active ? 'text-[#8BE2BA]' : 'text-[#8490A0]'
              }`}
            >
              {info.full}
            </div>
            <div
              className={`font-semibold leading-snug ${
                compact ? 'text-xs' : 'text-sm'
              } ${active ? 'text-[#F1F5F0]' : 'text-[#D6DDE7]'}`}
            >
              {val}
            </div>
            {kana && !compact && kana !== val && (
              <div className="text-[10px] text-[#8490A0] mt-0.5">{kana}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
