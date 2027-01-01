import type { AdjNounMeta, AdjNounPos, Card, ErrorTag, TenseCellKey } from '../types';

export const POS_LABELS: Record<AdjNounPos, { label: string; short: string; rule: string }> = {
  i_adj: {
    label: 'い形容詞',
    short: 'い形',
    rule: '去尾字「い」再加 くない／かった／くなかった（例外：いい→よ-）',
  },
  na_adj: {
    label: 'な形容詞',
    short: 'な形',
    rule: '詞尾唔會變，直接加 です／じゃない／でした／じゃなかった',
  },
  noun: {
    label: '名詞',
    short: '名詞',
    rule: '同名形容詞完全一樣：です／じゃない／でした／じゃなかった',
  },
};

export const TENSE_CELL_LABELS: Record<
  TenseCellKey,
  { row: string; col: string; full: string; cueZh: string }
> = {
  present_aff: { row: '現在', col: '肯定', full: '現在・肯定', cueZh: '依家係…' },
  present_neg: { row: '現在', col: '否定', full: '現在・否定', cueZh: '依家唔係…' },
  past_aff: { row: '過去', col: '肯定', full: '過去・肯定', cueZh: '以前／尋日係…' },
  past_neg: { row: '過去', col: '否定', full: '過去・否定', cueZh: '以前／尋日唔係…' },
};

export interface ContrastOption {
  text: string;
  reasonIfPicked?: {
    errorTag: ErrorTag;
    diagnosisZh: string;
  };
}

export interface ContrastQuestion {
  card: Card;
  targetCell: TenseCellKey;
  correctAnswer: string;
  options: ContrastOption[];
}

function getBaseStem(word: string, pos: AdjNounPos): string {
  if (pos === 'i_adj') {
    if (word === 'いい') return 'よ';
    return word.slice(0, -1);
  }
  return word;
}

/**
 * Generates confused-POS & wrong-tense distractors specifically designed to
 * diagnose whether the learner hit an adjective/noun trap (e.g. きれいじゃなかった
 * vs きれいくなかった) or simply slipped on negative/past tense.
 */
export function buildContrastOptions(
  card: Card,
  targetCell: TenseCellKey,
): ContrastOption[] {
  const meta: AdjNounMeta = card.adj_noun_meta!;
  const correct = meta.tenses[targetCell];
  const baseWord = card.japanese;
  const stem = getBaseStem(baseWord, meta.pos);

  const map = new Map<string, ContrastOption>();
  map.set(correct, { text: correct });

  const addWrong = (text: string, errorTag: ErrorTag, diagnosisZh: string) => {
    if (!text || text === correct || map.has(text)) return;
    map.set(text, { text, reasonIfPicked: { errorTag, diagnosisZh } });
  };

  if (meta.pos === 'i_adj') {
    // 1. Wrong POS trap: treating i-adj as na-adj/noun (e.g., 暑いじゃなかったです)
    if (targetCell === 'past_neg') {
      addWrong(
        `${baseWord}じゃなかったです`,
        'adj_pos_trap',
        `詞性混淆：「${baseWord}」係い形容詞，唔好用名詞嘅「〜じゃなかった」，要去「い」變「${correct}」。`,
      );
      if (baseWord === 'いい') {
        addWrong(
          'いくなかったです',
          'adj_pos_trap',
          '例外陷阱：「いい」變化要先轉返「よ-」，所以係「よくなかったです」（唔係 いくなかった）。',
        );
      }
      addWrong(
        `${stem}くないです`,
        'tense_neg_past',
        `時態差一步：「${stem}くないです」係現在否定；過去否定要再變「${correct}」。`,
      );
      addWrong(
        `${stem}かったです`,
        'tense_neg_past',
        `漏咗否定：「${stem}かったです」係過去肯定；否定過去應該係「${correct}」。`,
      );
    } else if (targetCell === 'present_neg') {
      addWrong(
        `${baseWord}じゃないです`,
        'adj_pos_trap',
        `詞性混淆：「${baseWord}」係い形容詞，否定唔係加「じゃない」，要去「い」變「${correct}」。`,
      );
      if (baseWord === 'いい') {
        addWrong(
          'いくないです',
          'adj_pos_trap',
          '例外陷阱：「いい」否定係「よくないです」（用詞幹 よ-）。',
        );
      }
      addWrong(
        `${stem}くなかったです`,
        'tense_neg_past',
        `時態過咗去：「${stem}くなかったです」係過去式；現在否定係「${correct}」。`,
      );
      addWrong(
        `${stem}かったです`,
        'tense_neg_past',
        `搞錯時態同否定：「${stem}かったです」係過去肯定；現在否定係「${correct}」。`,
      );
    } else if (targetCell === 'past_aff') {
      addWrong(
        `${baseWord}でした`,
        'adj_pos_trap',
        `詞性混淆：「${baseWord}」係い形容詞，過去式要去「い」加「かったです」，唔可以直接加「でした」。`,
      );
      if (baseWord === 'いい') {
        addWrong(
          'いかったです',
          'adj_pos_trap',
          '例外陷阱：「いい」過去式係「よかったです」（唔係 いかった）。',
        );
      }
      addWrong(
        `${stem}くなかったです`,
        'tense_neg_past',
        `多咗否定：「${stem}くなかったです」係過去否定；肯定過去係「${correct}」。`,
      );
      addWrong(
        `${stem}くないです`,
        'tense_neg_past',
        `搞錯肯定否定：「${correct}」先係過去肯定。`,
      );
    } else {
      addWrong(
        `${stem}かったです`,
        'tense_neg_past',
        `變咗過去式；現在肯定係「${correct}」。`,
      );
      addWrong(
        `${stem}くないです`,
        'tense_neg_past',
        `變咗否定式；現在肯定係「${correct}」。`,
      );
      addWrong(
        `${baseWord}でした`,
        'adj_pos_trap',
        `「${baseWord}」係い形容詞且題目係現在肯定，直接用「${correct}」。`,
      );
    }
  } else {
    // na_adj or noun — especially crucial for きれい / 嫌い / 有名 traps!
    const fakeIStem =
      baseWord.endsWith('い') && baseWord.length >= 2 ? baseWord.slice(0, -1) : baseWord;
    const posLabel = POS_LABELS[meta.pos].label;
    const trapPrefix = meta.is_trap
      ? `踩中「い」尾陷阱！「${baseWord}」雖然似い形容詞，但其實係【${posLabel}】，`
      : `詞性混淆：「${baseWord}」係【${posLabel}】，`;

    if (targetCell === 'past_neg') {
      addWrong(
        `${fakeIStem}くなかったです`,
        'adj_pos_trap',
        `${trapPrefix}唔可以用「〜くなかった」，正確係「${correct}」。`,
      );
      addWrong(
        `${baseWord}じゃないです`,
        'tense_neg_past',
        `差咗過去式：「${baseWord}じゃないです」係現在否定；過去否定要用「${correct}」。`,
      );
      addWrong(
        `${baseWord}でした`,
        'tense_neg_past',
        `漏咗否定：「${baseWord}でした」係過去肯定；過去否定要用「${correct}」。`,
      );
    } else if (targetCell === 'present_neg') {
      addWrong(
        `${fakeIStem}くないです`,
        'adj_pos_trap',
        `${trapPrefix}唔可以用「〜くない」，正確係「${correct}」。`,
      );
      addWrong(
        `${baseWord}じゃなかったです`,
        'tense_neg_past',
        `變咗過去否定：「${correct}」先係現在否定。`,
      );
      addWrong(
        `${baseWord}でした`,
        'tense_neg_past',
        `搞錯時態同否定：「${correct}」先係現在否定。`,
      );
    } else if (targetCell === 'past_aff') {
      addWrong(
        `${fakeIStem}かったです`,
        'adj_pos_trap',
        `${trapPrefix}過去式唔用「〜かった」，正確係「${correct}」。`,
      );
      addWrong(
        `${baseWord}じゃなかったです`,
        'tense_neg_past',
        `變咗過去否定；過去肯定係「${correct}」。`,
      );
      addWrong(
        `${baseWord}じゃないです`,
        'tense_neg_past',
        `變咗現在否定；過去肯定係「${correct}」。`,
      );
    } else {
      addWrong(
        `${baseWord}でした`,
        'tense_neg_past',
        `變咗過去式；現在肯定係「${correct}」。`,
      );
      addWrong(
        `${baseWord}じゃないです`,
        'tense_neg_past',
        `變咗否定式；現在肯定係「${correct}」。`,
      );
      addWrong(
        `${fakeIStem}かったです`,
        'adj_pos_trap',
        `${trapPrefix}而且題目係現在肯定「${correct}」。`,
      );
    }
  }

  // Fallback fill if ever short of 4 options
  const fallbackCells: TenseCellKey[] = ['present_aff', 'present_neg', 'past_aff', 'past_neg'];
  for (const key of fallbackCells) {
    if (map.size >= 4) break;
    addWrong(
      meta.tenses[key],
      'tense_neg_past',
      `呢個係「${TENSE_CELL_LABELS[key].full}」，題目問緊「${TENSE_CELL_LABELS[targetCell].full}」。`,
    );
  }

  return Array.from(map.values()).slice(0, 4);
}
