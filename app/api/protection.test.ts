import { afterEach, describe, expect, it, vi } from "vitest";
import { createSessionToken } from "@/lib/auth";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Fish Audio API 存取保護", () => {
  it("未登入不可呼叫語音生成", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    vi.stubEnv("FISH_API_KEY", "fish-secret-key");
    const { POST } = await import("./tts/route");
    const response = await POST(
      new Request("https://voice.example/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "" }),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("未登入不可建立聲音模型", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    vi.stubEnv("FISH_API_KEY", "fish-secret-key");
    const { POST } = await import("./model/route");
    const response = await POST(
      new Request("https://voice.example/api/model", {
        method: "POST",
        body: new FormData(),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("登入後仍拒絕超過 4 MB 的錄音", async () => {
    vi.stubEnv("VOICELAB_ACCESS_PASSWORD", "測試密碼");
    vi.stubEnv("FISH_API_KEY", "fish-secret-key");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ _id: "不應建立" }, { status: 201 }),
    );
    const token = createSessionToken("測試密碼");
    const form = new FormData();
    form.append("title", "大型錄音");
    form.append("voice", new File([new Uint8Array(4_000_001)], "large.wav"));
    const { POST } = await import("./model/route");
    const response = await POST(
      new Request("https://voice.example/api/model", {
        method: "POST",
        headers: { Cookie: `voicelab_access=${token}` },
        body: form,
      }),
    );

    expect(response.status).toBe(413);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});
