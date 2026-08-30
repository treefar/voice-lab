import { describe, expect, it } from "vitest";
import { isVoiceFileTooLarge } from "./limits";

describe("網頁上傳限制", () => {
  it("拒絕超過雲端函式負載上限的錄音", () => {
    expect(isVoiceFileTooLarge(4_000_000)).toBe(false);
    expect(isVoiceFileTooLarge(4_000_001)).toBe(true);
  });
});
