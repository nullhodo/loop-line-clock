import { describe, expect, it } from "vitest";
import { PALETTES } from "../constants/palettes";
import { DEFAULT_PARAMETERS } from "../constants/parameters";
import { createSeededRandom } from "../utils/random";
import {
  assignPalette,
  generatePalette,
  getContrast,
  upsertCustomPalette,
} from "./palette";

describe("palette", () => {
  it("どのパレットのどの色を背景にしても、ほかの部分には使わない", () => {
    PALETTES.forEach((palette, index) => {
      for (const { hex } of palette.colors) {
        for (const random of [undefined, createSeededRandom(index)]) {
          const result = assignPalette(
            DEFAULT_PARAMETERS,
            PALETTES,
            index,
            { backgroundHex: hex, random },
          );
          expect(result.backgroundColorHex).toBe(hex.toUpperCase());
          expect([
            result.yamanoteColorHex,
            result.osakaColorHex,
            result.meijoColorHex,
            result.textColorHex,
          ]).not.toContain(result.backgroundColorHex);
        }
      }
    });
  });

  it("どの色を背景にしても、文字は背景から見分けられる", () => {
    PALETTES.forEach((palette, index) => {
      for (const { hex } of palette.colors) {
        const result = assignPalette(DEFAULT_PARAMETERS, PALETTES, index, {
          backgroundHex: hex,
        });
        expect(
          getContrast(result.textColorHex, result.backgroundColorHex),
        ).toBeGreaterThanOrEqual(3);
      }
    });
  });

  it("初期値は、先頭のパレットを割り当てた結果と同じ", () => {
    const result = assignPalette(DEFAULT_PARAMETERS, PALETTES, 0);
    expect(result).toEqual(DEFAULT_PARAMETERS);
  });

  it("1色から作ると、その色を含む6色になり、1つだけ保たれる", () => {
    const palette = generatePalette("#E8583B", 30);
    expect(new Set(palette.colors.map(({ hex }) => hex)).size).toBe(6);
    expect(palette.colors.map(({ hex }) => hex)).toContain("#E8583B");
    const once = upsertCustomPalette(PALETTES, palette);
    const twice = upsertCustomPalette(once.palettes, palette);
    expect(twice.palettes).toHaveLength(PALETTES.length + 1);
  });
});
