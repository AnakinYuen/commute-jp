import type { TargetForm } from '../types';

export interface ConjugationOutput {
  kanji: string;
  kana: string;
  stem: string;
  ending: string;
  dictStem: string;
  dictEnding: string;
  soundChangeLabel?: string;
  rule_zh: string;
  masuForm: string;
  masuHintZh: string;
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

const KNOWN_LOOKALIKE_G1 = new Set([
  '帰る',
  '切る',
  '入る',
  '走る',
  '知る',
  '要る',
  'しゃべる',
  '喋る',
  '減る',
  '滑る',
  '蹴る',
  '握る',
  '焦る',
  '限る',
]);

export const FORM_LABELS: Record<TargetForm, { ja: string; zh: string }> = {
  masu: { ja: 'ます形', zh: '丁寧形' },
  te: { ja: 'て形', zh: '連接／請求形' },
  nai: { ja: 'ない形', zh: '否定形' },
  ta: { ja: 'た形', zh: '過去簡體' },
  potential: { ja: '可能形', zh: '能力形（識／做到）' },
};

export const GROUP_LABELS: Record<1 | 2 | 3, { short: string; label: string; desc: string }> = {
  1: { short: '1類', label: '1類（五段）', desc: 'u-verb · 有音便' },
  2: { short: '2類', label: '2類（一段）', desc: 'ru-verb · 直接去 る' },
  3: { short: '3類', label: '3類（不規則）', desc: 'する／来る' },
};

/**
 * Identifies Group 1 verbs that end in -iru / -eru and commonly trick learners
 * into misclassifying them as Group 2 ichidan verbs.
 */
export function isLookalikeGroup1(
  dictKanji: string,
  dictKana: string,
  group: 1 | 2 | 3,
): boolean {
  if (group !== 1) return false;
  if (KNOWN_LOOKALIKE_G1.has(dictKanji)) return true;
  if (!dictKana.endsWith('る') || dictKana.length < 2) return false;
  const beforeRu = dictKana[dictKana.length - 2];
  return 'いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ'.includes(beforeRu);
}

function teTaEnding(
  last: string,
  dictKanji: string,
  isTa: boolean,
): { ending: string; soundChangeLabel: string; rule: string } {
  const t = isTa ? 'た' : 'て';
  const d = isTa ? 'だ' : 'で';

  if (dictKanji === '行く' || dictKanji === 'いく') {
    return {
      ending: `っ${t}`,
      soundChangeLabel: '例外・促音便',
      rule: `例外：「行く」變「行っ${t}」（促音便，唔係行い${t}）。`,
    };
  }
  if (last === 'う' || last === 'つ' || last === 'る') {
    return {
      ending: `っ${t}`,
      soundChangeLabel: '促音便',
      rule: `促音便（う／つ／る）→ 去掉「${last}」加「っ${t}」。`,
    };
  }
  if (last === 'む' || last === 'ぶ' || last === 'ぬ') {
    return {
      ending: `ん${d}`,
      soundChangeLabel: '撥音便',
      rule: `撥音便（む／ぶ／ぬ）→ 去掉「${last}」加「ん${d}」（有濁音）。`,
    };
  }
  if (last === 'く') {
    return {
      ending: `い${t}`,
      soundChangeLabel: 'イ音便',
      rule: `イ音便（く）→ 去掉「く」變「い${t}」（記住「行く」係例外）。`,
    };
  }
  if (last === 'ぐ') {
    return {
      ending: `い${d}`,
      soundChangeLabel: 'イ音便',
      rule: `イ音便（ぐ）→ 去掉「ぐ」變「い${d}」（記得濁音）。`,
    };
  }
  if (last === 'す') {
    return {
      ending: `し${t}`,
      soundChangeLabel: 'し音便',
      rule: `一類（す）→ 去掉「す」變「し${t}」（無促音）。`,
    };
  }
  return {
    ending: t,
    soundChangeLabel: '基本變化',
    rule: `去掉尾字加「${t}」。`,
  };
}

function getMasuHint(
  dictKanji: string,
  dictKana: string,
  group: 1 | 2 | 3,
): { masuForm: string; masuHintZh: string } {
  if (group === 3) {
    if (dictKanji.endsWith('する') || dictKana === 'する') {
      const kStem = dictKanji.slice(0, -2);
      return {
        masuForm: `${kStem}します`,
        masuHintZh: `ます形係「${kStem}します」→ 固定屬於 3 類（不規則動詞 する）。`,
      };
    }
    const kStem = dictKanji.slice(0, -2);
    return {
      masuForm: `${kStem}来ます`,
      masuHintZh: `ます形係「${kStem}来ます（きます）」→ 固定屬於 3 類（不規則動詞 来る）。`,
    };
  }

  if (group === 2) {
    const kStem = dictKanji.slice(0, -1);
    const beforeRu = dictKana.length >= 2 ? dictKana[dictKana.length - 2] : '';
    return {
      masuForm: `${kStem}ます`,
      masuHintZh: `ます形係「${kStem}ます」（直接去 る，前面係「${beforeRu}」i/e 段）→ 2 類！`,
    };
  }

  const last = dictKana.slice(-1);
  const kStem = dictKanji.slice(0, -1);
  const row = I_ROW[last] ?? last;
  const masuForm = `${kStem}${row}ます`;
  if (isLookalikeGroup1(dictKanji, dictKana, group)) {
    return {
      masuForm,
      masuHintZh: `⚠️ 假裝 2 類陷阱！ます形係「${masuForm}」（留低「${row}」唔係直接去 る）→ 所以係 1 類！`,
    };
  }
  return {
    masuForm,
    masuHintZh: `ます形係「${masuForm}」（「${last}」轉 i 段「${row}」）→ 屬於 1 類（五段）！`,
  };
}

export function conjugateVerb(
  dictKanji: string,
  dictKana: string,
  group: 1 | 2 | 3,
  targetForm: TargetForm,
): ConjugationOutput {
  const { masuForm, masuHintZh } = getMasuHint(dictKanji, dictKana, group);

  // Group 3 irregulars
  if (group === 3) {
    if (dictKanji.endsWith('する') || dictKana === 'する') {
      const kStem = dictKanji.slice(0, -2);
      const rStem = dictKana.slice(0, -2);
      const map: Record<TargetForm, Omit<ConjugationOutput, 'masuForm' | 'masuHintZh'>> = {
        masu: { kanji: `${kStem}します`, kana: `${rStem}します`, stem: kStem, ending: 'します', dictStem: kStem, dictEnding: 'する', soundChangeLabel: '不規則', rule_zh: '三類不規則：「する」→「します」。' },
        te: { kanji: `${kStem}して`, kana: `${rStem}して`, stem: kStem, ending: 'して', dictStem: kStem, dictEnding: 'する', soundChangeLabel: '不規則', rule_zh: '三類不規則：「する」→「して」。' },
        nai: { kanji: `${kStem}しない`, kana: `${rStem}しない`, stem: kStem, ending: 'しない', dictStem: kStem, dictEnding: 'する', soundChangeLabel: '不規則', rule_zh: '三類不規則：「する」→「しない」。' },
        ta: { kanji: `${kStem}した`, kana: `${rStem}した`, stem: kStem, ending: 'した', dictStem: kStem, dictEnding: 'する', soundChangeLabel: '不規則', rule_zh: '三類不規則：「する」→「した」。' },
        potential: { kanji: `${kStem}できる`, kana: `${rStem}できる`, stem: kStem, ending: 'できる', dictStem: kStem, dictEnding: 'する', soundChangeLabel: '不規則', rule_zh: '三類不規則：「する」可能形係「できる」。' },
      };
      return { ...map[targetForm], masuForm, masuHintZh };
    }

    // 来る / くる
    const kStem = dictKanji.slice(0, -2);
    const rStem = dictKana.slice(0, -2);
    const map: Record<TargetForm, Omit<ConjugationOutput, 'masuForm' | 'masuHintZh'>> = {
      masu: { kanji: `${kStem}来ます`, kana: `${rStem}きます`, stem: kStem, ending: '来ます', dictStem: kStem, dictEnding: '来る', soundChangeLabel: '不規則', rule_zh: '三類不規則：「来る(くる)」→「来ます(きます)」。' },
      te: { kanji: `${kStem}来て`, kana: `${rStem}きて`, stem: kStem, ending: '来て', dictStem: kStem, dictEnding: '来る', soundChangeLabel: '不規則', rule_zh: '三類不規則：「来る(くる)」→「来て(きて)」。' },
      nai: { kanji: `${kStem}来ない`, kana: `${rStem}こない`, stem: kStem, ending: '来ない', dictStem: kStem, dictEnding: '来る', soundChangeLabel: '不規則', rule_zh: '三類不規則：「来る(くる)」→「来ない(こない)」。' },
      ta: { kanji: `${kStem}来た`, kana: `${rStem}きた`, stem: kStem, ending: '来た', dictStem: kStem, dictEnding: '来る', soundChangeLabel: '不規則', rule_zh: '三類不規則：「来る(くる)」→「来た(きた)」。' },
      potential: { kanji: `${kStem}来られる`, kana: `${rStem}こられる`, stem: kStem, ending: '来られる', dictStem: kStem, dictEnding: '来る', soundChangeLabel: '不規則', rule_zh: '三類不規則：「来る(くる)」→「来られる(こられる)」。' },
    };
    return { ...map[targetForm], masuForm, masuHintZh };
  }

  // Group 2 (一段動詞): simply drop final る
  if (group === 2) {
    const kStem = dictKanji.slice(0, -1);
    const rStem = dictKana.slice(0, -1);
    const map: Record<TargetForm, Omit<ConjugationOutput, 'masuForm' | 'masuHintZh'>> = {
      masu: { kanji: `${kStem}ます`, kana: `${rStem}ます`, stem: kStem, ending: 'ます', dictStem: kStem, dictEnding: 'る', soundChangeLabel: '一段直去る', rule_zh: '二類（一段）：直接去「る」加「ます」。' },
      te: { kanji: `${kStem}て`, kana: `${rStem}て`, stem: kStem, ending: 'て', dictStem: kStem, dictEnding: 'る', soundChangeLabel: '一段直去る', rule_zh: '二類（一段）：直接去「る」加「て」。' },
      nai: { kanji: `${kStem}ない`, kana: `${rStem}ない`, stem: kStem, ending: 'ない', dictStem: kStem, dictEnding: 'る', soundChangeLabel: '一段直去る', rule_zh: '二類（一段）：直接去「る」加「ない」。' },
      ta: { kanji: `${kStem}た`, kana: `${rStem}た`, stem: kStem, ending: 'た', dictStem: kStem, dictEnding: 'る', soundChangeLabel: '一段直去る', rule_zh: '二類（一段）：直接去「る」加「た」。' },
      potential: { kanji: `${kStem}られる`, kana: `${rStem}られる`, stem: kStem, ending: 'られる', dictStem: kStem, dictEnding: 'る', soundChangeLabel: '一段直去る', rule_zh: '二類（一段）：去「る」加「られる」（口語常簡稱れる）。' },
    };
    return { ...map[targetForm], masuForm, masuHintZh };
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
      stem: kStem,
      ending: `${row}ます`,
      dictStem: kStem,
      dictEnding: last,
      soundChangeLabel: 'い段變化',
      rule_zh: `一類（${last}）→ 轉い段「${row}」再加「ます」。`,
      masuForm,
      masuHintZh,
    };
  }

  if (targetForm === 'nai') {
    const row = A_ROW[last] ?? last;
    const extra = last === 'う' ? '（特別：う變「わ」唔係「あ」）' : '';
    return {
      kanji: `${kStem}${row}ない`,
      kana: `${rStem}${row}ない`,
      stem: kStem,
      ending: `${row}ない`,
      dictStem: kStem,
      dictEnding: last,
      soundChangeLabel: last === 'う' ? 'う→わ例外' : 'あ段變化',
      rule_zh: `一類（${last}）→ 轉あ段「${row}」再加「ない」${extra}。`,
      masuForm,
      masuHintZh,
    };
  }

  if (targetForm === 'potential') {
    const row = E_ROW[last] ?? last;
    return {
      kanji: `${kStem}${row}る`,
      kana: `${rStem}${row}る`,
      stem: kStem,
      ending: `${row}る`,
      dictStem: kStem,
      dictEnding: last,
      soundChangeLabel: 'え段變化',
      rule_zh: `一類（${last}）→ 轉え段「${row}」再加「る」。`,
      masuForm,
      masuHintZh,
    };
  }

  const isTa = targetForm === 'ta';
  const { ending, soundChangeLabel, rule } = teTaEnding(last, dictKanji, isTa);
  return {
    kanji: `${kStem}${ending}`,
    kana: `${rStem}${ending}`,
    stem: kStem,
    ending,
    dictStem: kStem,
    dictEnding: last,
    soundChangeLabel,
    rule_zh: rule,
    masuForm,
    masuHintZh,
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
    // Put lookalike Group 2 mistake right at top for trick verbs!
    if (isLookalikeGroup1(dictKanji, dictKana, group)) {
      candidates.add(`${kStem}${t}`);
    }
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
    if (isLookalikeGroup1(dictKanji, dictKana, group)) {
      candidates.add(`${kStem}ない`);
    }
    candidates.add(`${kStem}あない`);
    candidates.add(`${kStem}いない`);
    candidates.add(`${kStem}らない`);
    candidates.add(`${kStem}さない`);
    candidates.add(`${kStem}かない`);
    candidates.add(`${kStem}わない`);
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
    if (isLookalikeGroup1(dictKanji, dictKana, group)) {
      candidates.add(`${kStem}ます`);
    }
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
