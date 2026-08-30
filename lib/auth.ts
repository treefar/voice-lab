import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE_NAME = "voicelab_access";
export const ACCESS_COOKIE_MAX_AGE = 60 * 60 * 8;

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** 固定時間比較，避免從回應時間推測密碼內容。 */
export function verifyAccessPassword(submitted: string, expected: string): boolean {
  if (!submitted || !expected) return false;
  return timingSafeEqual(digest(submitted), digest(expected));
}

/** 以伺服器密碼簽章固定訊息，Cookie 本身不含原始密碼。 */
export function createSessionToken(secret: string): string {
  if (!secret) return "";
  return createHmac("sha256", secret).update("voicelab-access-v1", "utf8").digest("hex");
}

function readCookie(request: Request, name: string): string {
  const raw = request.headers.get("cookie") ?? "";
  for (const item of raw.split(";")) {
    const [key, ...rest] = item.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

export function isRequestAuthorized(request: Request, secret: string): boolean {
  if (!secret) return false;
  const supplied = readCookie(request, ACCESS_COOKIE_NAME);
  return verifyAccessPassword(supplied, createSessionToken(secret));
}

export function buildAccessCookie(token: string, secure: boolean, maxAge = ACCESS_COOKIE_MAX_AGE): string {
  const parts = [
    `${ACCESS_COOKIE_NAME}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

/** 通過時回傳 null；否則回傳可直接交給 Route Handler 的拒絕回應。 */
export function requireAuthorizedRequest(request: Request): Response | null {
  const secret = (process.env.VOICELAB_ACCESS_PASSWORD ?? "").trim();
  if (!secret) {
    return Response.json({ error: "伺服器尚未設定配音實驗室存取密碼。" }, { status: 503 });
  }
  if (!isRequestAuthorized(request, secret)) {
    return Response.json({ error: "請先登入配音實驗室。" }, { status: 401 });
  }
  return null;
}
