import { buildAccessCookie, createSessionToken, verifyAccessPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = process.env.VOICELAB_ACCESS_PASSWORD ?? "";
  if (!expected) {
    return Response.json({ error: "伺服器尚未設定配音實驗室存取密碼。" }, { status: 503 });
  }
  let input: { password?: unknown };
  try {
    input = (await req.json()) as { password?: unknown };
  } catch {
    return Response.json({ error: "登入資料格式錯誤。" }, { status: 400 });
  }
  const submitted = typeof input.password === "string" ? input.password : "";
  if (!verifyAccessPassword(submitted, expected)) {
    return Response.json({ error: "密碼不正確。" }, { status: 401 });
  }
  const token = createSessionToken(expected);
  const response = Response.json({ authenticated: true });
  response.headers.set("Set-Cookie", buildAccessCookie(token, req.url.startsWith("https://")));
  return response;
}
