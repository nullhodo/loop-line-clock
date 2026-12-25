import { describe, expect, it } from "vitest";
import { hexToRgb, hslToHex, lerpRgb, rgbToHex, rgbToHsl } from "./color";

describe("color utils", () => {
  it("converts hex to rgb and back", () => {
    expect(hexToRgb("#F5C222")).toEqual([245, 194, 34]);
    expect(rgbToHex(245, 194, 34)).toBe("#F5C222");
  });

  it("clamps channels when converting to hex", () => {
    expect(rgbToHex(-10, 300, 127.6)).toBe("#00FF80");
  });

  it("treats invalid hex channels as 0", () => {
    expect(hexToRgb("#zz")).toEqual([0, 0, 0]);
  });

  it("round-trips through HSL", () => {
    const [h, s, l] = rgbToHsl(200, 100, 50);
    expect(hslToHex(h, s, l)).toBe("#C86432");
  });

  it("returns gray for zero saturation and wraps hue", () => {
    expect(hslToHex(0, 0, 50)).toBe("#808080");
    expect(hslToHex(-120, 100, 50)).toBe(hslToHex(240, 100, 50));
  });

  it("interpolates and clamps the blend factor", () => {
    expect(lerpRgb([0, 0, 0], [100, 200, 50], 0.5)).toEqual([50, 100, 25]);
    expect(lerpRgb([0, 0, 0], [10, 10, 10], 5)).toEqual([10, 10, 10]);
  });
});
