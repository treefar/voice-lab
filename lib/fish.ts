export const FISH_BASE = "https://api.fish.audio";

/**
 * 模型名稱寫死成免費層，而且只放在伺服器端。
 *
 * 這一行是整個專案最重要的一行。官方規則：
 * 「If omitted or set to an unrecognized value, the request falls back to s2.1-pro.」
 * s2.1-pro 每百萬 UTF-8 bytes 15 美元，s2.1-pro-free 是 0 美元。
 * 漏填或填錯就會靜默轉成付費，所以不開放給前端傳。
 */
export const TTS_MODEL = "s2.1-pro-free";

/** 只從伺服器端環境變數讀取。永不回傳給瀏覽器。 */
export function getKey(): string | null {
  const key = (process.env.FISH_API_KEY ?? "").trim();
  if (!key || key.includes("在本機填入") || key.startsWith("<")) return null;
  return key;
}

export function keyMissingResponse(): Response {
  return Response.json(
    {
      error:
        "尚未設定 FISH_API_KEY。請在專案根目錄建立 .env.local，寫入 FISH_API_KEY=你的金鑰，然後重新啟動開發伺服器。",
      needsSetup: true,
    },
    { status: 503 },
  );
}

/** 把 Fish Audio 的狀態碼翻成看得懂的中文。 */
export function describeFishError(status: number, body: string): string {
  const tail = body ? `　伺服器原文：${body.slice(0, 400)}` : "";
  switch (status) {
    case 400:
      return `請求格式有問題（400）。${tail}`;
    case 401:
      return `金鑰無效或已過期（401）。請到 https://fish.audio/app/api-keys/ 重新建立，更新 .env.local 後重啟伺服器。${tail}`;
    case 402:
      return `額度不足（402）。免費模型 s2.1-pro-free 本身不計費，出現這個代表帳號層級有其他限制或欠費。${tail}`;
    case 403:
      return `沒有權限執行這個操作（403）。${tail}`;
    case 413:
      return `檔案太大（413）。請換一段較短的錄音。${tail}`;
    case 422:
      return `欄位不符合規格（422）。建模最常見的原因是漏了 title，或音檔格式不受支援。${tail}`;
    case 429:
      return `請求太頻繁（429）。等幾秒再試。${tail}`;
    default:
      if (status >= 500) return `Fish Audio 伺服器錯誤（${status}）。稍後再試。${tail}`;
      return `未預期的錯誤（${status}）。${tail}`;
  }
}

export function clamp(v: unknown, lo: number, hi: number, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(hi, Math.max(lo, n));
}

export const AUDIO_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  opus: "audio/opus",
  pcm: "application/octet-stream",
};
