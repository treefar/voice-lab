# 用 Claude 與 Fish Audio 製作 AI 聲音分身

## 來源與整理方式

- 原始影片：[Facebook Reel](https://www.facebook.com/reel/1569248914335063)
- 發布者：S 的 AI 研究所
- 影片長度：1 分 04.7 秒
- 發布日期：2026-08-24
- 整理與查證日期：2026-08-26
- 整理方式：下載公開影片後，以兩次本機語音辨識交叉轉錄，再逐格核對畫面字幕、產品名稱、模型名稱與操作畫面。

> 說明：以下是忠實內容逐字稿。標點依語意補上；`Claude`、`Fish Audio`、`s2.1-pro-free` 等名稱以畫面校正。影片中的合成聲音另以「AI 聲音」標示。

## 逐字稿

| 時間 | 說話者 | 內容 |
|---|---|---|
| 00:00–00:02 | 旁白 | 我剛竟然在 Claude 裡複製自己的聲音分身。 |
| 00:02–00:03 | AI 聲音分身 | 這是我做的聲音實驗室。 |
| 00:03–00:06 | 旁白 | 可以讓它唸任何東西，效果好到幾乎一模一樣。 |
| 00:06–00:09 | 旁白 | 而且在 Claude 就可以用。先打開 Claude，然後切換到 Code。 |
| 00:09–00:16 | 旁白 | 你把這段 prompt 貼進去，描述一下整個概念，技術上會使用 Fish Audio 的聲音模型來整合等等，送出指令。 |
| 00:16–00:20 | 旁白 | 接著搜尋 Fish Audio API，點選第一個連結，然後創建新的 API。 |
| 00:20–00:24 | 旁白 | 重點是完全免費，然後貼到這裡。現在全都設定好之後呢…… |
| 00:24–00:30 | 旁白 | 就可以上傳十秒自己的聲音。Claude 就會使用 Fish Audio 的 `s2.1-pro-free` 來複製你的聲音。我們來聽看看。 |
| 00:30–00:33 | AI 聲音分身 | 聽起來像我的話就成功了！ |
| 00:33–00:36 | 旁白 | 這大概是我聽過最像的，而且還支援跨語言生成。 |
| 00:36–00:40 | 旁白 | 在台詞貼上一篇英文文章，就直接獲得英文的口播。 |
| 00:40–00:43 | AI 英文聲音 | 「……reports that NVIDIA’s investment in Cloverleaf.」〔影片剪接只保留此句片段〕 |
| 00:43–00:46 | 旁白 | 連情緒、速度都可以調整。而且如果你不想要用自己的聲音…… |
| 00:46–00:50 | 旁白 | 其實 Fish Audio 的官網裡，也有很多已經訓練好的可以直接選。 |
| 00:50–00:54 | 旁白 | 你可以直接試聽不同的聲線，找到喜歡的之後拿來生成內容。 |
| 00:54–00:56 | 預設 AI 聲音 | Don’t forget to like this video! |
| 00:56–01:02 | 旁白 | 效果也非常好。所以不管你是想要複製自己的聲音，還是直接找一個適合的 AI 聲線，都可以直接用。 |
| 01:02–01:05 | 旁白 | 如果你也需要的話，留言 fish，就把連結傳給你。 |

## 影片實際在做什麼

影片不是單純在 Claude 聊天視窗中「直接複製聲音」，而是讓 Claude Code 建立一個本機 Next.js／TypeScript 網頁，再由該網頁呼叫 Fish Audio API。

```mermaid
flowchart LR
    A[Claude Code] -->|產生程式| B[本機 Next.js 聲音實驗室]
    C[自己的聲音樣本] --> B
    B -->|POST /model| D[Fish Audio API]
    D -->|voice/model ID| B
    E[輸入台詞] --> B
    B -->|POST /v1/tts| D
    D -->|合成音訊| F[預聽與下載 MP3/WAV]
    G[.env.local 裡的 FISH_API_KEY] -->|只供伺服器端讀取| B
```

## 可重做的完整流程

### 1. 準備 Claude Code

1. 安裝並登入 Claude Desktop。
2. 開啟上方的 `Code` 分頁。
3. 選 `Local`，指定一個新的專案資料夾。
4. Windows 本機工作階段需要 Git；建立 Next.js 專案還需要可用的 Node.js／npm 環境。

Claude 官方確認 Desktop 的 Code 分頁可直接存取本機專案、編輯檔案、執行開發伺服器與預覽網頁；Code 功能需可用的付費方案。[Claude Code Desktop 快速開始](https://code.claude.com/docs/en/desktop-quickstart)

### 2. 讓 Claude 建立「聲音實驗室」

影片裡的原 prompt 沒有完整拍到。下面是依畫面功能與 Fish Audio 現行官方規格重建的安全版，可直接貼進 Claude Code：

```text
請在目前資料夾建立一個只在本機執行的「聲音實驗室」。

技術：Next.js、TypeScript。開始前先讀取這兩份官方文件：
https://docs.fish.audio/features/voice-cloning
https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech

功能需求：
1. 上傳或拖放自己的聲音錄音，支援 WAV、MP3、M4A、OPUS。
2. 可預聽上傳的音訊；不足 10 秒時阻止送出並說明原因。
3. 由伺服器端呼叫 POST https://api.fish.audio/model 建立持久聲音模型：
   必填欄位為 type=tts、title（模型名稱）、voices（音檔）；
   另設 train_mode=fast、visibility=private。缺 title 會回 422。
4. 儲存並重複使用 API 回傳的 voice/model ID（_id）。
5. 輸入台詞後，由伺服器端呼叫 POST https://api.fish.audio/v1/tts；
   Authorization 使用 Bearer FISH_API_KEY，model header 明確設為 s2.1-pro-free，
   request body 傳入 text、reference_id 與輸出格式。
6. 支援預聽、重新生成，以及 MP3/WAV 下載。
7. 支援速度 0.5–2.0（官方範圍）、音量為分貝調整（官方未公布上下限）；
   temperature 與 top_p 官方範圍皆為 0–1。
8. 情緒按鈕使用 S2 方括號標記，例如 [happy]、[calm]、[excited]、[sad]、[angry]。
9. 顯示上傳、建模、生成中的狀態，以及 401、402、422 與網路錯誤的可理解訊息。

安全要求：
- API Key 只能從伺服器端環境變數 FISH_API_KEY 讀取。
- Key 放在 .env.local；不得寫進原始碼、回傳給瀏覽器、輸出到 log 或提交 Git。
- 確認 .gitignore 涵蓋 .env 與 .env.local。
- 不得預設或建立公開聲音模型。
- 頁面加上勾選確認：「我擁有此聲音，或已取得聲音本人的明確授權。」

完成後：
- 執行 build、測試與 lint。
- 啟動本機開發伺服器並實際檢查上傳、錯誤提示與下載流程。
- 沒有 FISH_API_KEY 時不要虛構成功結果，改顯示設定指引。
```

Fish Audio 官方另提供給 Claude Code、Codex 等程式代理使用的 skills，可先安裝以降低 API 名稱與參數被猜錯的機率：[Coding Assistant Quickstart](https://docs.fish.audio/developer-guide/resources/agent-quickstart)

```powershell
npx skills add https://docs.fish.audio -a claude-code
```

### 3. 建立並安全保存 API Key

1. 不必像影片一樣從 Google 點第一個結果；直接開官方 [API Keys 頁面](https://fish.audio/app/api-keys/)。
2. 建立用途清楚、有效期較短的 Key，例如 `voice-lab-dev`、7 或 30 天。
3. 在專案根目錄建立 `.env.local`：

```dotenv
FISH_API_KEY=在本機填入你的金鑰
```

4. 確認 `.env.local` 已被 Git 忽略，再啟動開發伺服器。

官方要求 Key 應以環境變數保存，且不可提交版本控制或公開分享：[Get Your API Key](https://docs.fish.audio/developer-guide/getting-started/api-key)

### 4. 建立自己的聲音模型

1. 錄一段乾淨、單一說話者、沒有背景音樂與回音的聲音。
2. 影片使用約 10 秒；官方也把每段至少 10 秒列為目標下限，但一至兩分鐘清楚語音通常有更好的相似度。
3. 上傳後以 `POST /model` 建立模型，將 `visibility` 設成 `private`。
4. 保存 API 回傳的 `_id`；之後把它當作 TTS 的 `reference_id` 重複使用。

完整格式與品質建議見：[Voice Cloning](https://docs.fish.audio/features/voice-cloning)

### 5. 生成、調整與下載

1. 輸入要朗讀的台詞。
2. 呼叫 `POST /v1/tts`，並明確指定 `model: s2.1-pro-free`，避免未識別或漏填時回退到付費的 `s2.1-pro`。
3. 傳入聲音模型的 `reference_id`。
4. 預聽結果；需要時調整：
   - `prosody.speed`：0.5–2.0。
   - `prosody.volume`：分貝調整。官方未公布上下限，介面暫用 -20–20（未查證）。
   - `temperature`：表現變化程度，0–1。
   - `top_p`：生成多樣性，0–1。
   - S2 情緒標記：例如 `[happy]`、`[sad]`、`[excited]`、`[whispering]`。
5. 重新生成，最後下載 MP3 或 WAV。

參數與模型回退規則見：[Text to Speech API](https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech)；情緒標記見：[Emotion Control](https://docs.fish.audio/developer-guide/core-features/emotions)

## 查證結果

| 影片說法 | 結論 | 查證與補充 |
|---|---|---|
| Claude Desktop 可切到 Code 建立本機專案 | 已證實 | Claude 官方文件確認 Code 分頁可操作本機檔案、執行終端與預覽 App。 |
| Fish Audio 有 `s2.1-pro-free` | 已證實 | 2026-08-26 官方定價列為每百萬 UTF-8 bytes 0 美元；官方 API 參考也列為免費開發者層。 |
| 「完全免費」 | 部分正確 | `s2.1-pro-free` 的 TTS 目前為零費率，但不代表整個 Fish Audio API 都免費。`s2.1-pro`、`s2-pro`、ASR、Voice Design 等另有價格。 |
| 10 秒可以複製聲音 | 已證實，但只是下限 | 官方建議每段至少 10 秒；一至兩分鐘乾淨單人語音可提高相似度。 |
| 可跨語言保留聲音身分 | 已證實 | 官方把跨語言配音與在地化列為聲音克隆用途；實際自然度仍受語言、樣本與文本影響。 |
| 情緒與速度可以調整 | 已證實 | API 有 speed、volume、temperature、top_p；S2 系列也支援方括號情緒與表演標記。影片畫面的中文情緒按鈕是自製介面，不是官方欄位原名。 |
| 官網可挑已訓練聲線 | 已證實 | Fish Audio 有聲音庫；官方 MCP 也能搜尋聲音並生成語音。 |
| 「效果幾乎一模一樣／最像」 | 無法客觀證實 | 這是影片作者的主觀評價；短片無法排除錄音條件、後製或挑選最佳結果的影響。 |

官方現行價格：[Pricing & Rate Limits](https://docs.fish.audio/developer-guide/models-pricing/pricing-and-rate-limits)

## 重要安全補充

- 只複製自己的聲音，或保留聲音本人明確同意的紀錄；不要拿學生、同事、名人或網路影片的聲音直接建模。
- 聲音模型設為 `private`。若選 `unlist` 或 `public`，可見範圍會擴大。
- API Key 不得貼在 Claude 對話、前端程式、截圖或 Git；若曾曝光，立即撤銷並重建。
- 對外發布時清楚標示為 AI 合成聲音。Fish Audio 條款禁止以誤導方式散布內容，並鼓勵主動揭露 AI 來源：[Terms of Service](https://fish.audio/terms/)
- 不要把含個資、學生聲音或未公開研究素材的錄音上傳到第三方服務。

## 更簡單的替代方案

若目的只是讓 Claude 搜尋既有聲音、生成語音或轉錄音訊，不需要影片中的自製網頁，可直接使用 Fish Audio 官方 MCP：

```powershell
claude mcp add --transport http fish-audio https://api.fish.audio/mcp
```

接著在 Claude Code 內執行 `/mcp` 登入。要注意：MCP 用量扣 Fish Audio 方案內的 package credits，不是 developer API credits；建立自己的持久聲音模型仍以網頁或 API 流程較明確。[Fish Audio MCP Server](https://docs.fish.audio/overview/mcp)

## 2026-08-26 修正紀錄

本節記錄對照官方文件後改掉的地方，原始影片內容未更動。

| # | 原本寫法 | 問題 | 已改成 | 依據 |
|---|---|---|---|---|
| 1 | prompt 要 Claude 先讀 `https://api.fish.audio/openapi.json` | 該 spec 實際涵蓋的是 Agent（語音客服）端點，查不到 TTS 與建模端點，容易讓代理猜錯參數 | 改指向 Voice Cloning 與 Text to Speech 兩份官方文件 | 2026-08-26 實際抓取 openapi.json 比對 |
| 2 | `POST /model` 只列 type、train_mode、visibility | 官方必填為 type、title、voices。少了 title 會回 422 | 補上 title 與 voices，並註明缺 title 會 422 | [Voice Cloning](https://docs.fish.audio/features/voice-cloning) |
| 3 | `prosody.volume`：-20–20 | 官方只寫「分貝調整」，未公布上下限 | 標示為未查證，介面暫用該範圍 | [Text to Speech API](https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech) |
| 4 | temperature／top_p 未寫範圍 | 官方明確為 0–1 | 補上 0–1 | 同上 |

### 已複查無誤，不需更動的部分

- `POST https://api.fish.audio/model` 與 `POST https://api.fish.audio/v1/tts` 路徑正確。
- 模型名稱放在 header（不是 body），且省略或填錯會退回付費的 `s2.1-pro`——這條警告正確且關鍵。
- `s2.1-pro-free` 於官方價目表為每百萬 UTF-8 bytes 0 美元。
- 建模音檔每段至少 10 秒。
- 建模回傳的識別碼欄位為 `_id`。
- `prosody.speed` 範圍 0.5–2.0。

### 仍未查證

- 免費模型的並發上限。官方將最低的 Starter 層列為 5 個並發，但未明說 `s2.1-pro-free` 歸屬哪一層。

實作專案：`C:\Project\配音實驗室 VoiceLab`
