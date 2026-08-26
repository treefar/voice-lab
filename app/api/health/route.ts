export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 回報伺服器端有沒有讀到 FISH_API_KEY。
 * 只回 true/false 與長度，永遠不回傳金鑰本身。
 */
export async function GET() {
  const raw = process.env.FISH_API_KEY ?? "";
  const key = raw.trim();
  const isPlaceholder = key === "" || key.includes("在本機填入") || key.startsWith("<");

  return Response.json({
    configured: !isPlaceholder,
    keyLength: isPlaceholder ? 0 : key.length,
  });
}
