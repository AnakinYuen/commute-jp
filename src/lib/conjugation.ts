import type { TargetForm } from '../types';

export interface ConjugationOutput {
  kanji: string;
  kana: string;
  rule_zh: string;
}

const I_ROW: Record<string, string> = {
  う: 'い',
  つ: 'ち',
  る: 'り',
  む: 'み',
  ぶ: 'び',
  ぬ: 'に',
  く: 'き',
  ぐ: 'ぎ',
  す: 'し',
};

const A_ROW: Record<string, string> = {
  う: 'わ',
  つ: 'た',
  る: 'ら',
  む: 'ま',
  ぶ: 'ば',
  ぬ: 'な',
  く: 'か',
  ぐ: 'が',
  す: 'さ',
};

const E_ROW: Record<string, string> = {
  う: 'え',
  つ: 'て',
  る: 'れ',
  む: 'め',
  ぶ: 'べ',
  ぬ: 'ね',
  く: 'け',
  ぐ: 'げ',
  す: 'せ',
};

export const FORM_LABELS: Record<TargetForm, { ja: string; zh: string }> = {
  masu: { ja: 'ます形', zh: '丁寧形' },
  te: { ja: 'て形', zh: '連接／請求形' },
  nai: { ja: 'ない形', zh: '否定形' },
  ta: { ja: 'た形', zh: '過去簡體' },
  potential: { ja: '可能形', zh: '能力形（識／做到）' },
};

function teTaEnding(last: string, dictKanji: string, isTa: boolean): { ending: string; rule: string } {
  const t = isTa ? 'た' : 'て';
  const d = isTa ? 'だ' : 'で';

  if (dictKanji === '行く' || dictKanji === 'いく') {
    return {
      ending: `っ${t}`,
      rule: `例外：「行く」變「行っ${t}」（唔係行い${t}）。`,
    };
  }
  if (last === 'う' || last === 'つ' || last === 'る') {
    return {
      ending: `っ${t}`,
      rule: `一類（う／つ／る）→ 去掉尾字加「っ${t}」。`,
    };
  }
  if (last === 'む' || last === 'ぶ' || last === 'ぬ') {
    return {
      ending: `ん${d}`,
      rule: `一類（む／ぶ／ぬ）→ 去掉尾字加「ん${d}」。`,
    };
  }
  if (last === 'く') {
    return {
      ending: `い${t}`,
      rule: `一類（く）→ 變「い${t}」（記住「行く」係例外）。`,
    };
  }
  if (last === 'ぐ') {
    return {
      ending: `い${d}`,
      rule: `一類（ぐ）→ 變「い${d}」（有濁音）。`,
    };
  }
  if (last === 'す') {
    return {
      ending: `し${t}`,
      rule: `一類（す）→ 變「し${t}」。`,
    };
  }
  return {
    ending: t,
    rule: `去掉尾字加「${t}」。`,
  };
}

export function conjugateVerb(
  dictKanji: string,
  dictKana: string,
  group: 1 | 2 | 3,
  targetForm: TargetForm,
): ConjugationOutput {
  // Group 3 irregulars
  if (group === 3) {
    if (dictKanji.endsWith('する') || dictKana === 'する') {
      const kStem = dictKanji.slice(0, -2);
      const rStem = dictKana.slice(0, -2);
      const map: Record<TargetForm, ConjugationOutput> = {
        masu: { kanji: `${kStem}します`, kana: `${rStem}します`, rule_zh: '三類不規則：「する」→「します」。' },
        te: { kanji: `${kStem}して`, kana: `${rStem}して`, rule_zh: '三類不規則：「する」→「して」。' },
        nai: { kanji: `${kStem}しない`, kana: `${rStem}しない`, rule_zh: '三類不規則：「する」→「しない」。' },
        ta: { kanji: `${kStem}した`, kana: `${rStem}した`, rule_zh: '三類不規則：「する」→「した」。' },
        potential: { kanji: `${kStem}できる`, kana: `${rStem}できる`, rule_zh: '三類不規則：「する」可能形係「できる」。' },
      };
      return map[targetForm];
    }

    // 来る / くる
    const kStem = dictKanji.slice(0, -2);
    const rStem = dictKana.slice(0, -2);
    const map: Record<TargetForm, ConjugationOutput> = {
      masu: { kanji: `${kStem}来ます`, kana: `${rStem}きます`, rule_zh: '三類不規則：「来る(くる)」→「来ます(きます)」。' },
      te: { kanji: `${kStem}来て`, kana: `${rStem}きて`, rule_zh: '三類不規則：「来る(くる)」→「来て(きて)」。' },
      nai: { kanji: `${kStem}来ない`, kana: `${rStem}こない`, rule_zh: '三類不規則：「来る(くる)」→「来ない(こない)」。' },
      ta: { kanji: `${kStem}来た`, kana: `${rStem}きた`, rule_zh: '三類不規則：「来る(くる)」→「来た(きた)」。' },
      potential: { kanji: `${kStem}来られる`, kana: `${rStem}こられる`, rule_zh: '三類不規則：「来る(くる)」→「来られる(こられる)」。' },
    };
    return map[targetForm];
  }

  // Group 2 (一段動詞): simply drop final る
  if (group === 2) {
    const kStem = dictKanji.slice(0, -1);
    const rStem = dictKana.slice(0, -1);
    const map: Record<TargetForm, ConjugationOutput> = {
      masu: { kanji: `${kStem}ます`, kana: `${rStem}ます`, rule_zh: '二類（一段）：直接去「る」加「ます」。' },
      te: { kanji: `${kStem}て`, kana: `${rStem}て`, rule_zh: '二類（一段）：直接去「る」加「て」。' },
      nai: { kanji: `${kStem}ない`, kana: `${rStem}ない`, rule_zh: '二類（一段）：直接去「る」加「ない」。' },
      ta: { kanji: `${kStem}た`, kana: `${rStem}た`, rule_zh: '二類（一段）：直接去「る」加「た」。' },
      potential: { kanji: `${kStem}られる`, kana: `${rStem}られる`, rule_zh: '二類（一段）：去「る」加「られる」（口語常省略成れる）。' },
    };
    return map[targetForm];
  }

  // Group 1 (五段動詞)
  const last = dictKana.slice(-1);
  const kStem = dictKanji.slice(0, -1);
  const rStem = dictKana.slice(0, -1);

  if (targetForm === 'masu') {
    const row = I_ROW[last] ?? last;
    return {
      kanji: `${kStem}${row}ます`,
      kana: `${rStem}${row}ます`,
      rule_zh: `一類（${last}）→ 轉い段「${row}」再加「ます」。`,
    };
  }

  if (targetForm === 'nai') {
    const row = A_ROW[last] ?? last;
    const extra = last === 'う' ? '（特別：う變「わ」唔係「あ」）' : '';
    return {
      kanji: `${kStem}${row}ない`,
      kana: `${rStem}${row}ない`,
      rule_zh: `一類（${last}）→ 轉あ段「${row}」再加「ない」${extra}。`,
    };
  }

  if (targetForm === 'potential') {
    const row = E_ROW[last] ?? last;
    return {
      kanji: `${kStem}${row}る`,
      kana: `${rStem}${row}る`,
      rule_zh: `一類（${last}）→ 轉え段「${row}」再加「る」。`,
    };
  }

  const isTa = targetForm === 'ta';
  const { ending, rule } = teTaEnding(last, dictKanji, isTa);
  return {
    kanji: `${kStem}${ending}`,
    kana: `${rStem}${ending}`,
    rule_zh: rule,
  };
}

/**
 * Generates plausible wrong answers for a verb conjugation drill question so
 * learners actually have to recognize Group 1/2/3 sound-change rules.
 */
export function buildVerbDistractors(
  dictKanji: string,
  dictKana: string,
  group: 1 | 2 | 3,
  targetForm: TargetForm,
): string[] {
  const correct = conjugateVerb(dictKanji, dictKana, group, targetForm).kanji;
  const kStem = group === 3 ? dictKanji.slice(0, -2) : dictKanji.slice(0, -1);
  const candidates = new Set<string>();

  if (targetForm === 'te' || targetForm === 'ta') {
    const t = targetForm === 'te' ? 'て' : 'た';
    const d = targetForm === 'te' ? 'で' : 'だ';
    candidates.add(`${kStem}っ${t}`);
    candidates.add(`${kStem}い${t}`);
    candidates.add(`${kStem}い${d}`);
    candidates.add(`${kStem}ん${d}`);
    candidates.add(`${kStem}し${t}`);
    candidates.add(`${kStem}${t}`);
    if (dictKanji === '来る') {
      candidates.add('来て');
      candidates.add('くって');
      candidates.add('こて');
      candidates.add('きた');
      candidates.add('くた');
    }
    if (dictKanji === 'する') {
      candidates.add('すって');
      candidates.add('さて');
      candidates.add('すて');
      candidates.add('すった');
    }
  } else if (targetForm === 'nai') {
    candidates.add(`${kStem}あない`);
    candidates.add(`${kStem}いない`);
    candidates.add(`${kStem}らない`);
    candidates.add(`${kStem}さない`);
    candidates.add(`${kStem}かない`);
    candidates.add(`${kStem}わな` + 'い');
    candidates.add(`${kStem}ない`);
    if (dictKanji === '来る') {
      candidates.add('きない');
      candidates.add('くない');
      candidates.add('かれない');
    }
    if (dictKanji === 'する') {
      candidates.add('さない');
      candidates.add('すない');
      candidates.add('せない');
    }
  } else if (targetForm === 'masu') {
    candidates.add(`${kStem}ます`);
    candidates.add(`${kStem}ります`);
    candidates.add(`${kStem}います`);
    candidates.add(`${kStem}きます`);
    candidates.add(`${kStem}します`);
    candidates.add(`${kStem}えます`);
  } else {
    // potential
    candidates.add(`${kStem}る`);
    candidates.add(`${kStem}れる`);
    candidates.add(`${kStem}られる`);
    candidates.add(`${kStem}える`);
    candidates.add(`${kStem}せる`);
    candidates.add(`${kStem}ける`);
  }

  candidates.delete(correct);
  return Array.from(candidates).slice(0, 3);
}
