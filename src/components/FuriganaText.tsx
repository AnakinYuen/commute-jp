import { buildWordRuby, containsKanji } from '../lib/furigana';

interface FuriganaWordProps {
  japanese: string;
  kana: string;
  showFurigana: boolean;
  className?: string;
}

export function FuriganaWord({
  japanese,
  kana,
  showFurigana,
  className = '',
}: FuriganaWordProps) {
  if (!showFurigana || !containsKanji(japanese) || japanese === kana) {
    return <span className={className}>{japanese}</span>;
  }

  const segments = buildWordRuby(japanese, kana);
  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.reading ? (
          <ruby key={`${seg.text}-${idx}`}>
            {seg.text}
            <rt>{seg.reading}</rt>
          </ruby>
        ) : (
          <span key={`${seg.text}-${idx}`}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

interface FuriganaSentenceProps {
  japanese: string;
  kana: string;
  showFurigana: boolean;
  className?: string;
  kanaClassName?: string;
}

export function FuriganaSentence({
  japanese,
  kana,
  showFurigana,
  className = 'text-xl leading-relaxed font-medium text-[#F1F5F0]',
  kanaClassName = 'text-xs leading-relaxed text-[#9AA6B6] mb-1 tracking-wide',
}: FuriganaSentenceProps) {
  const showKanaLine = showFurigana && kana && kana !== japanese && containsKanji(japanese);
  return (
    <div>
      {showKanaLine && <p className={kanaClassName}>{kana}</p>}
      <p className={className}>{japanese}</p>
    </div>
  );
}
