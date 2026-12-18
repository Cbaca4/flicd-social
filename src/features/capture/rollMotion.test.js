import { describe, expect, it } from "vitest";
import { getRollMotionStyle, normalizeRollStyle, validateRollFrameCount } from "./rollMotion.js";

describe("Roll Motion metadata", () => {
  it("accepts one to eight new frames only", () => {
    expect(validateRollFrameCount(1)).toBe(1);
    expect(validateRollFrameCount(8)).toBe(8);
    for (const count of [0, 9, 12, 24, 1.5, "8"]) {
      expect(() => validateRollFrameCount(count)).toThrow(/1 and 8/);
    }
  });
  it("defaults legacy and unknown styles to Classic without limiting old playback", () => {
    expect(getRollMotionStyle({ type: "roll", frameCount: 24 })).toBe("classic");
    expect(getRollMotionStyle({ type: "roll", rollStyle: "strange" })).toBe("classic");
    expect(getRollMotionStyle({ type: "dump", rollStyle: "echo" })).toBe("classic");
    expect(normalizeRollStyle("echo")).toBe("echo");
    expect(normalizeRollStyle("cinema")).toBe("cinema");
  });
});
