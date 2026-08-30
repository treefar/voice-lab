import { describe, expect, it } from "vitest";
import { createSessionToken, isRequestAuthorized, verifyAccessPassword } from "./auth";

describe("配音實驗室存取驗證", () => {
  it("只有密碼相符時才允許進入", () => {
    expect(verifyAccessPassword("正確密碼", "正確密碼")).toBe(true);
    expect(verifyAccessPassword("錯誤密碼", "正確密碼")).toBe(false);
    expect(verifyAccessPassword("", "正確密碼")).toBe(false);
  });

  it("只接受伺服器簽發的登入 Cookie", () => {
    const secret = "只存在伺服器的密碼";
    const token = createSessionToken(secret);
    const validRequest = new Request("https://voice.example/api/health", {
      headers: { Cookie: `voicelab_access=${token}` },
    });
    const forgedRequest = new Request("https://voice.example/api/health", {
      headers: { Cookie: "voicelab_access=forged-token" },
    });

    expect(isRequestAuthorized(validRequest, secret)).toBe(true);
    expect(isRequestAuthorized(forgedRequest, secret)).toBe(false);
    expect(isRequestAuthorized(validRequest, "")).toBe(false);
  });
});
