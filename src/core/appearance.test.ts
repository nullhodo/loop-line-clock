import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMETERS } from "../constants/parameters";
import { resolveAppearance, toNightColors } from "./appearance";

/** その日の指定した時刻 */
const at = (hour: number, minute = 0) =>
  new Date(2026, 0, 1, hour, minute);

describe("appearance", () => {
  it("自動では、18時から6時前までを夜にする", () => {
    expect(resolveAppearance("auto", at(17, 59))).toBe("light");
    expect(resolveAppearance("auto", at(18))).toBe("dark");
    expect(resolveAppearance("auto", at(5, 59))).toBe("dark");
    expect(resolveAppearance("auto", at(6))).toBe("light");
  });

  it("昼と夜を選んだときは、時刻に左右されない", () => {
    expect(resolveAppearance("light", at(23))).toBe("light");
    expect(resolveAppearance("dark", at(12))).toBe("dark");
  });

  it("夜の色は、色のほかのパラメータを変えない", () => {
    const night = toNightColors(DEFAULT_PARAMETERS);
    expect(night.backgroundColorHex).not.toBe(
      DEFAULT_PARAMETERS.backgroundColorHex,
    );
    expect(night.yamanoteColorHex).toMatch(/^#[0-9A-F]{6}$/i);
    expect(night.numberSize).toBe(DEFAULT_PARAMETERS.numberSize);
  });
});
