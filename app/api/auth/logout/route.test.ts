import { describe, expect, it } from "vitest";
import { POST } from "./route";

describe("POST /api/auth/logout", () => {
  it("清除登入 Cookie", async () => {
    const response = await POST(new Request("https://voice.example/api/auth/logout"));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("voicelab_access=");
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
