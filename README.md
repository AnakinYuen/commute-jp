# 通勤日語 · Commute JP (Offline-First PWA)

專為香港通勤族設計嘅**離線優先日文學習 PWA**（目標：JLPT N5 → 早期 N4，每日兩節 30 分鐘返工＋放工車程練習）。

- **100% 離線運作**：透過 Workbox Service Worker 預載 app shell、圖示同種子 JSON；所有學習紀錄、SRS 排程同設定都儲存在本機 **IndexedDB**（Dexie.js），唔需要後端伺服器。
- **暗色單手 UX**：深炭藍護眼主題、底部 3 個分頁（`今日` / `練習` / `進度`），所有可點擊目標 ≥ 48px。
- **無羅馬拼音干擾**：卡面只顯示日文＋可開關振假名（Furigana），幫你真正由假名過渡到漢字閱讀。

## 主要功能

1. **返工 30m — 主動記憶（Morning Active Mode）**
   - 混合到期 SRS 詞彙、助詞填空同動詞變化題。
   - 確定性 **SM-2** 排程引擎（`src/lib/srs.ts`）：優先排到期複習 → 重溫中（Relearning）→ 每日新卡上限（預設 15 張）。
   - 底部拇指區四鍵評分：`1 再嚟 (Again)` / `2 有難度 (Hard)` / `3 記得 (Good)` / `4 輕鬆 (Easy)`。
2. **放工 30m — 聽讀模式（Evening Listen Mode）**
   - 使用瀏覽器 Web Speech API（優先揀離線 `ja-JP` 語音）。
   - 支援 **「只聽唔睇字（盲聽）」** 模式：播日文例句 → 停頓 2.5 秒 → 顯示日文、振假名、中文意思與一行規則 → 自動跳下一句。
   - 若裝置未安裝離線日文語音包，會溫和提示並自動改以無聲倒數節奏播放。
3. **快測練習（`練習` 分頁）**
   - 2 分鐘無限循環快測：一二三類動詞變化（`辞書形 ↔ て形 / ない形 / た形`）及 9 個核心助詞（`は / が / を / に / で / へ / と / から / まで`）。
   - 答錯即刻顯示一行變化／文法規則，並自動提升該卡喺下一節嘅優先度（移入 `relearning`）。
4. **進度與設定**
   - 連續日數、卡庫狀態分布、近 7 日返工／放工統計圖。
   - 設定抽屜：每日新卡上限、預設振假名開關、TTS 語音速度（`0.75x` / `1.0x` / `1.2x`）、JSON 匯出／匯入、雙重確認重設進度。

## 內置 Stage 1 種子資料（`src/data/seed_stage1.json`）

- **30 個**高頻 N5 動詞（涵蓋一類五段、二類一段、三類不規則 `する` / `来る`）
- **20 題**核心 N5 助詞填空（涵蓋 `は / が / を / に / で / へ / と / から / まで`）
- **30 個**日常／通勤高頻 N5 詞彙（繁體中文／香港口語釋義，純 N5 例句）

## 本機執行

```bash
npm install
npm run dev       # 啟動開發伺服器
npm test          # 執行 SRS 與動詞變化單元測試
npm run build     # TypeScript 檢查並產生離線 PWA dist/
npm run preview   # 預覽正式 build（可測試 Service Worker 離線運作）
```

## 安裝成為手機 PWA（iOS / Android）

> 提示：正式離線安裝需透過 **HTTPS**（例如部署到 GitHub Pages、Cloudflare Pages、Netlify、Vercel）或本機 `localhost`。

### iOS (Safari)
1. 用 **Safari** 開啟網站 URL。
2. 點擊底部「分享」圖示 → 選擇 **「加入主畫面」**。
3. 點擊右上角「新增」，之後就可以由主畫面全螢幕離線開啟。
4. **離線日文語音建議**：去 iOS `設定 → 輔助使用 → 朗讀內容 → 聲音 → 日文`，下載「Kyoko」或「Otoya」（增強型），喺港鐵隧道都可以離線讀句。

### Android (Chrome)
1. 用 **Chrome** 開啟網站 URL。
2. 點右上角選單 `⋮` → 選擇 **「安裝應用程式」** 或 **「加到主畫面」**。
3. **離線日文語音建議**：去 Android `設定 → 系統 → 語言與輸入 → 文字轉語音輸出 → Google 語音引擎`，下載日文（日本）離線語音資料。

## 新增更多 AI 產生嘅 Stage 1 / N4 卡片（JSON 匯入）

「設定 → **匯入備份／新 Stage 1 卡包**」同時支援兩種 JSON：
1. 由本 App 匯出嘅完整備份檔（還原全部卡片、SRS 進度、紀錄與設定）。
2. 純粹係 **Card 陣列**（`[ ... ]`）——只會新增／更新卡片，**唔會清走你現有嘅溫習進度**。

你可以直接叫 AI 照以下格式產生 N5／早期 N4 新卡包，儲存成 `.json` 後匯入：

```json
[
  {
    "id": "vocab-n4-01",
    "type": "vocab",
    "level": "N4",
    "japanese": "乗り換え",
    "kana": "のりかえ",
    "meaning_zh": "轉車",
    "example_ja": "次の 駅で 乗り換えます。",
    "example_kana": "つぎの えきで のりかえます。",
    "example_zh": "下一個站轉車。"
  },
  {
    "id": "verb-n4-01",
    "type": "verb_conjugation",
    "level": "N4",
    "japanese": "走る",
    "kana": "はしる",
    "meaning_zh": "跑",
    "example_ja": "朝は よく 公園を 走ります。",
    "example_kana": "あさは よく こうえんを はしります。",
    "example_zh": "朝早成日喺公園跑步。",
    "conjugation_meta": {
      "group": 1,
      "dictionary_form": "走る",
      "target_form": "te"
    }
  },
  {
    "id": "part-n4-01",
    "type": "grammar_particle",
    "level": "N4",
    "japanese": "駅（　）着いたら 電話します。",
    "kana": "えき（　）ついたら でんわします。",
    "meaning_zh": "去到車站就打電話俾你。",
    "example_ja": "駅に 着いたら 電話します。",
    "example_kana": "えきに ついたら でんわします。",
    "example_zh": "去到車站就打電話俾你。",
    "particle_meta": {
      "sentence_blank": "駅（　）着いたら 電話します。",
      "answer": "に",
      "one_line_rule_zh": "「着く（到達）」嘅地點固定用「に」。"
    }
  }
]
```

## 測試與驗證結構

- `src/lib/srs.ts` + `src/lib/srs.test.ts` — SM-2 排程、易記度下限 `1.3`、錯誤重排、佇列優先序、每日新卡上限。
- `src/lib/conjugation.ts` + `src/lib/conjugation.test.ts` — 一二三類動詞變化（含 `行く`、`帰る`、`する`、`来る`）及種子資料完整性檢查。
