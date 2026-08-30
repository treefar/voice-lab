# 配音實驗室 VoiceLab：接續狀態

更新日期：2026-08-30  
目前分支：`main`  
已推送提交：`9c3bcfe 完成配音實驗室安全網頁版`

## 已完成

- 完成 Next.js 網頁版，保留錄音上傳、建立 private 聲音模型、情緒標籤、產生與下載語音等操作。
- Fish Audio 金鑰只保留於伺服器端；所有模型與語音 API 均要求登入。
- 加入獨立存取密碼、HttpOnly 工作階段 Cookie、8 小時有效期與登出功能。
- 加入 4 MB 上傳上限、手機版介面與錯誤提示。
- 公開原始碼已推送至 `https://github.com/treefar/voice-lab`。

## 已驗證

- `npm test`：7 個測試檔、14 項測試全數通過。
- `npm run build`：Next.js 正式版建置通過。
- `npm run lint -- --max-warnings=0`：0 錯誤、0 警告。
- Playwright：1440×900 與 390×844 登入、錯誤密碼、按鍵、情緒選擇、登出與橫向溢出檢查通過。

## 尚未完成

- Vercel 一次性登入授權尚未由使用者完成。
- Vercel 專案尚需由使用者親自填入 `FISH_API_KEY` 與 `VOICELAB_ACCESS_PASSWORD`；不得在對話、Git 或本檔保存實際值。
- 取得正式 Vercel 網址後，尚需建立 `treefar.link/voice-lab/` 入口、加入首頁卡片，並完成 Pages 與正式站驗證。

## 精確下一步

1. 完成已開啟的 Vercel 授權頁。
2. 建立並連結 Vercel 專案，填入兩個機密環境變數後重新部署正式版。
3. 驗證未登入時 API 回傳 401、登入頁正常顯示、手機與桌機頁面無溢出。
4. 在 `treefar.github.io` 新增 `voice-lab/` 入口與首頁卡片，推送 `main`。
5. 確認 GitHub Pages 最新建置成功、`https://treefar.link/voice-lab/` 回傳 200，首頁僅出現一次 `voice-lab`。
