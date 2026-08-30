# 配音實驗室 VoiceLab

可在本機或安全雲端執行的 Fish Audio 聲音克隆介面。上傳自己的錄音建立聲音模型，然後讓它唸任何台詞。

正式網頁版有獨立登入密碼；Fish Audio 金鑰只存在伺服器環境變數，不會進入瀏覽器、GitHub 或 treefar.link 靜態頁。

建立日期：2026-08-26
來源：`docs\來源_FacebookReel_Claude_FishAudio.md（原在 桌面\雜項\，2026-08-28 併入本專案）`

## 三步驟啟動

**一、建立金鑰**

到 https://fish.audio/app/api-keys/ 建立一把 API Key。API Key 就是讓程式呼叫服務用的鑰匙。建議有效期設 7 或 30 天。

**二、寫進 .env.local**

複製 `.env.local.example` 成 `.env.local`，把金鑰填進去：

```dotenv
FISH_API_KEY=你的金鑰
VOICELAB_ACCESS_PASSWORD=一組夠長且只給自己使用的密碼
```

金鑰不要貼在對話裡、不要貼在程式裡、不要截圖。`.env.local` 已被 `.gitignore` 擋住。

**三、啟動**

```bash
cd "C:/Project/配音實驗室 VoiceLab" && npm run dev
```

開 http://localhost:3000，先輸入 `VOICELAB_ACCESS_PASSWORD`，再使用配音功能。

## 網頁版部署

GitHub Pages 只能放靜態檔，不能安全保存 Fish Audio 金鑰，因此正式結構是：

```text
treefar.link 入口卡片 → Vercel 上的 VoiceLab → Fish Audio API
```

Vercel 專案必須設定兩個加密環境變數：`FISH_API_KEY` 與 `VOICELAB_ACCESS_PASSWORD`。正式網址上線後，再把網址填進 treefar.link 的入口頁。

網頁版受 Vercel Function 4.5 MB 負載上限影響，介面會在 4 MB 擋下錄音。60 到 120 秒樣本請優先用 MP3、M4A 或 OPUS；本機版沒有這項限制。

## 錄音怎麼錄

看 [docs/錄音指引.md](docs/錄音指引.md)。裡面有規格、環境、要唸的稿，以及一段 ffmpeg 裁切指令。

**重點只有一個：官方說的 10 秒是下限不是建議值，錄 60 到 120 秒效果差很多。**

## 這個專案怎麼運作

```
瀏覽器                     本機 Next.js 伺服器              Fish Audio
  |                              |                            |
  |-- 上傳音檔 + 標題 ---------->|                            |
  |                              |-- POST /model ------------>|
  |                              |   Bearer FISH_API_KEY      |
  |<-- 模型 ID (_id) ------------|<-- _id --------------------|
  |                              |                            |
  |-- 台詞 + 參數 -------------->|                            |
  |                              |-- POST /v1/tts ----------->|
  |                              |   header model:            |
  |                              |   s2.1-pro-free            |
  |<-- 音訊 bytes ---------------|<-- 音訊 bytes -------------|
```

金鑰只存在中間那一欄。瀏覽器永遠拿不到。

## 檔案結構

| 路徑 | 做什麼 |
|---|---|
| `lib/fish.ts` | 共用設定、金鑰讀取、錯誤翻譯 |
| `app/api/auth/*` | 登入／登出與 HttpOnly Cookie |
| `app/api/health/route.ts` | 登入後回報伺服器是否已設定，只回 true/false |
| `app/api/model/route.ts` | 建立聲音模型 |
| `app/api/tts/route.ts` | 生成語音 |
| `app/page.tsx` | 整個操作介面 |
| `docs/錄音指引.md` | 錄音規格與唸稿 |
| `samples/` | 放你的錄音，不進版控 |

## 最重要的一行

`lib/fish.ts` 裡的：

```ts
export const TTS_MODEL = "s2.1-pro-free";
```

官方規則是：**model header 漏填或填錯，會自動退回 `s2.1-pro`。**

`s2.1-pro` 每百萬 UTF-8 bytes 收 15 美元，`s2.1-pro-free` 是 0 美元。所以這個值寫死在伺服器端，前端傳什麼都改不了。

## 已知的錯誤狀態碼

程式會把這些翻成中文顯示，這裡是對照表。

| 狀態碼 | 意思 | 怎麼處理 |
|---|---|---|
| 401 | 金鑰無效或過期 | 重建金鑰，更新 `.env.local`，**重啟伺服器** |
| 402 | 額度不足 | 免費模型本身不計費，出現這個代表帳號有其他限制 |
| 413 | 檔案太大 | 換一段短一點的錄音 |
| 422 | 欄位不符規格 | 建模最常見是漏 title，或音檔格式不支援 |
| 429 | 太頻繁 | 等幾秒再試 |
| 503 | 沒讀到金鑰 | `.env.local` 沒設，或設了沒重啟 |

改 `.env.local` 之後**一定要重啟**。環境變數不會熱更新，這是最常見的假故障。

## 安全規則

- 聲音模型一律建成 `private`，程式寫死，介面上沒有改的選項
- 建模與生成 API 一律要求通過 `VOICELAB_ACCESS_PASSWORD` 登入
- 只複製自己的聲音，或有本人明確授權的聲音
- 對外發布時要標示為 AI 合成聲音
- 不要上傳含個資、學生聲音或未公開研究素材的錄音

## 未查證的部分

- `prosody.volume` 的官方上下限。官方只寫「分貝調整」，沒給範圍。程式自行收斂到 -20 到 20
- 免費模型 `s2.1-pro-free` 的並發上限。官方把最低的 Starter 層列為 5 個並發，但沒明說免費模型算哪一層

## 更簡單的替代方案

只是想讓 Claude 用現成聲線生成語音、不需要這個網頁的話，直接裝官方 MCP：

```bash
claude mcp add --transport http fish-audio https://api.fish.audio/mcp
```

要注意 MCP 扣的是方案內的 package credits，不是 developer API credits。要建自己的持久聲音模型，還是走這個網頁比較明確。
