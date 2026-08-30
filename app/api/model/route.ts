import { FISH_BASE, getKey, keyMissingResponse, describeFishError } from "@/lib/fish";
import { requireAuthorizedRequest } from "@/lib/auth";
import { isVoiceFileTooLarge } from "@/lib/limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * 建立持久聲音模型。
 * 官方端點：POST https://api.fish.audio/model
 * 必填：type、title、voices。缺 title 會回 422。
 * 參考：https://docs.fish.audio/features/voice-cloning
 */
export async function POST(req: Request) {
  const denied = requireAuthorizedRequest(req);
  if (denied) return denied;

  const key = getKey();
  if (!key) return keyMissingResponse();

  let inForm: FormData;
  try {
    inForm = await req.formData();
  } catch {
    return Response.json({ error: "表單格式讀取失敗。" }, { status: 400 });
  }

  const voice = inForm.get("voice");
  const title = String(inForm.get("title") ?? "").trim();

  if (!(voice instanceof File) || voice.size === 0) {
    return Response.json({ error: "沒有收到音檔。" }, { status: 400 });
  }
  if (isVoiceFileTooLarge(voice.size)) {
    return Response.json(
      { error: "音檔超過網頁版 4 MB 上限。請改用 MP3、M4A 或 OPUS，保留 60 到 120 秒內容。" },
      { status: 413 },
    );
  }
  if (!title) {
    return Response.json(
      { error: "模型名稱不可空白。Fish Audio 的 title 是必填欄位，缺了會回 422。" },
      { status: 400 },
    );
  }

  const out = new FormData();
  out.append("type", "tts");
  out.append("title", title);
  out.append("train_mode", "fast");
  // 一律 private。絕不建立公開模型。
  out.append("visibility", "private");
  out.append("voices", voice, voice.name || "sample.wav");

  let res: Response;
  try {
    res = await fetch(`${FISH_BASE}/model`, {
      method: "POST",
      // 不要手動設 Content-Type，讓 fetch 自己帶 multipart boundary
      headers: { Authorization: `Bearer ${key}` },
      body: out,
    });
  } catch {
    return Response.json({ error: "連不上 Fish Audio。請檢查網路。" }, { status: 502 });
  }

  const body = await res.text();

  if (!res.ok) {
    return Response.json({ error: describeFishError(res.status, body) }, { status: res.status });
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(body);
  } catch {
    return Response.json({ error: "Fish Audio 回傳了非 JSON 內容，無法解析。" }, { status: 502 });
  }

  const id = json._id ?? json.id;
  if (typeof id !== "string" || !id) {
    return Response.json({ error: "回應中找不到模型 ID（_id）。" }, { status: 502 });
  }

  return Response.json({ id, title });
}
