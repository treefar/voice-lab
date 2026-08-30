import { isRequestAuthorized } from "@/lib/auth";
import { getKey } from "@/lib/fish";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 先確認登入，再回報伺服器端有沒有讀到 FISH_API_KEY。
 * 永遠不回傳金鑰內容或長度。
 */
export async function GET(req: Request) {
  const accessPassword = (process.env.VOICELAB_ACCESS_PASSWORD ?? "").trim();
  const accessConfigured = Boolean(accessPassword);

  if (!isRequestAuthorized(req, accessPassword)) {
    return Response.json(
      { authenticated: false, accessConfigured },
      { status: accessConfigured ? 401 : 503 },
    );
  }

  return Response.json({
    authenticated: true,
    accessConfigured,
    fishConfigured: Boolean(getKey()),
  });
}
