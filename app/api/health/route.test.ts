import { afterEach, describe, expect, it, vi } from "vitest";
import { createSessionToken } from "@/lib/auth";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/health", () => {
  it("未登入時不揭露 Fish Audio 設定狀態", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    vi.stubEnv("FISH_API_KEY", "fish-secret-key");
    const { GET } = await import("./route");
    const response = await GET(new Request("https://voice.example/api/health"));
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ authenticated: false, accessConfigured: true });
    expect(body).not.toHaveProperty("keyLength");
  });

  it("登入後只回報金鑰是否已設定", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    vi.stubEnv("FISH_API_KEY", "fish-secret-key");
    const { GET } = await import("./route");
    const token = createSessionToken("測試密碼");
    const response = await GET(
      new Request("https://voice.example/api/health", {
        headers: { Cookie: `voicelab_access=${token}` },
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ authenticated: true, accessConfigured: true, fishConfigured: true });
    expect(body).not.toHaveProperty("keyLength");
  });
});
