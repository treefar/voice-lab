import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/auth/login", () => {
  it("密碼正確時簽發 HttpOnly 登入 Cookie", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    const route = await import("./route");

    const response = await route.POST(
      new Request("https://voice.example/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "測試密碼" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("voicelab_access=");
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("set-cookie")).toContain("SameSite=Strict");
  });

  it("密碼錯誤時拒絕登入且不簽發 Cookie", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "正確密碼");
    const route = await import("./route");
    const response = await route.POST(
      new Request("https://voice.example/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "錯誤密碼" }),
      }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("伺服器未設定存取密碼時停止服務", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "");
    const route = await import("./route");
    const response = await route.POST(
      new Request("https://voice.example/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: "任意內容" }),
      }),
    );

    expect(response.status).toBe(503);
  });

  it("表單格式錯誤時回傳 400", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    const route = await import("./route");
    const responsePromise = route.POST(
      new Request("https://voice.example/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "不是 JSON",
      }),
    );

    await expect(responsePromise).resolves.toMatchObject({ status: 400 });
  });
});
