import { buildAccessCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const response = Response.json({ authenticated: false });
  response.headers.set("Set-Cookie", buildAccessCookie("", req.url.startsWith("https://"), 0));
  return response;
}
