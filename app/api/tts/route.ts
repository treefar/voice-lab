import {
  FISH_BASE,
  TTS_MODEL,
  getKey,
  keyMissingResponse,
  describeFishError,
  clamp,
  AUDIO_MIME,
} from "@/lib/fish";
import { requireAuthorizedRequest } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * 生成語音。
 * 官方端點：POST https://api.fish.audio/v1/tts
 * 模型放在 header，不是 body。
 * 參考：https://docs.fish.audio/api-reference/endpoint/openapi-v1/text-to-speech
 */
export async function POST(req: Request) {
  const denied = requireAuthorizedRequest(req);
  if (denied) return denied;

  const key = getKey();
  if (!key) return keyMissingResponse();

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return Response.json({ error: "請求內容不是合法的 JSON。" }, { status: 400 });
  }

  const text = String(input.text ?? "").trim();
  if (!text) return Response.json({ error: "台詞不可空白。" }, { status: 400 });
  if (text.length > 8000) {
    return Response.json({ error: "台詞太長，請控制在 8000 字以內。" }, { status: 400 });
  }

  const format = ["mp3", "wav", "opus", "pcm"].includes(String(input.format))
    ? String(input.format)
    : "mp3";

  const payload: Record<string, unknown> = {
    text,
    format,
    temperature: clamp(input.temperature, 0, 1, 0.7),
    top_p: clamp(input.top_p, 0, 1, 0.7),
  };

  const referenceId = String(input.reference_id ?? "").trim();
  if (referenceId) payload.reference_id = referenceId;

  const prosody: Record<string, number> = {
    // 官方明定 0.5–2.0
    speed: clamp(input.speed, 0.5, 2, 1),
    // 官方只說是分貝調整，未公布上下限。這裡自行收斂到 -20~20 以免送出離譜值。
    volume: clamp(input.volume, -20, 20, 0),
  };
  payload.prosody = prosody;

  let res: Response;
  try {
    res = await fetch(`${FISH_BASE}/v1/tts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        // 這裡一定要明確給值，漏了會退回付費的 s2.1-pro
        model: TTS_MODEL,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return Response.json({ error: "連不上 Fish Audio。請檢查網路。" }, { status: 502 });
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return Response.json({ error: describeFishError(res.status, body) }, { status: res.status });
  }

  const buf = await res.arrayBuffer();
  if (buf.byteLength === 0) {
    return Response.json({ error: "Fish Audio 回傳了空的音訊。" }, { status: 502 });
  }

  return new Response(buf, {
    status: 200,
    headers: {
      "Content-Type": AUDIO_MIME[format] ?? "application/octet-stream",
      "Content-Length": String(buf.byteLength),
      "Cache-Control": "no-store",
      "X-Fish-Model": TTS_MODEL,
    },
  });
}
