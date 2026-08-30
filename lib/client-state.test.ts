import { describe, expect, it } from "vitest";
import { resolveHealthState } from "./client-state";

describe("網頁啟動狀態", () => {
  it("把伺服器回應轉成登入、設定與可用狀態", () => {
    expect(resolveHealthState(401, { accessConfigured: true })).toBe("locked");
    expect(resolveHealthState(503, { accessConfigured: false })).toBe("server-setup");
    expect(resolveHealthState(200, { authenticated: true, fishConfigured: false })).toBe("missing-key");
    expect(resolveHealthState(200, { authenticated: true, fishConfigured: true })).toBe("ready");
    expect(resolveHealthState(500, {})).toBe("unavailable");
  });
});
