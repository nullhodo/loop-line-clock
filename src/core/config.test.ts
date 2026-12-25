import { describe, expect, it } from "vitest";
import { PALETTES } from "../constants/palettes";
import {
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
  RANDOM_RANGES,
} from "../constants/parameters";
import {
  buildConfigFile,
  buildFilenameBase,
  parseConfigFile,
  resolveExportSize,
} from "./config";
import { generatePalette, upsertCustomPalette } from "./palette";
import { randomizeParameters } from "./randomizer";

const canvasSize = { width: 1600, height: 900 };

describe("export", () => {
  it("縦横比を保ち、短辺が1980px以上になる", () => {
    for (const [canvasWidth, canvasHeight] of [
      [1920, 1080],
      [390, 844],
      [1000, 1000],
      [3000, 2500],
    ]) {
      const { width, height } = resolveExportSize(
        canvasWidth,
        canvasHeight,
      );
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(1980);
      expect(width / height).toBeCloseTo(canvasWidth / canvasHeight, 2);
    }
  });

  it("ファイル名は、スケッチ名・日時・解像度の順に並ぶ", () => {
    expect(
      buildFilenameBase(3840, 2160, new Date(2025, 11, 30, 10, 24, 9)),
    ).toBe("loop-line-clock_2025_1230_102409_3840x2160");
  });
});

describe("config", () => {
  it("保存して読み込むと、自作のパレットも含めて元に戻る", () => {
    const custom = upsertCustomPalette(
      PALETTES,
      generatePalette("#3377CC", 40),
    );
    const parameters = {
      ...randomizeParameters(
        DEFAULT_PARAMETERS,
        DEFAULT_RANDOM_TARGETS,
        PALETTES,
        7,
      ),
      paletteIndex: custom.index,
    };
    const json = JSON.stringify(
      buildConfigFile(
        {
          parameters,
          dialMs: 1234.5,
          canvasSize,
          isAutoRandom: true,
          randomTargets: { ...DEFAULT_RANDOM_TARGETS, palette: false },
          palette: custom.palettes[custom.index],
        },
        3840,
        2160,
      ),
    );
    const result = parseConfigFile(json, PALETTES);
    if (!result.isValid) throw new Error(result.error);
    expect(result.parameters).toEqual(parameters);
    expect(result.dialMs).toBe(1234.5);
    expect(result.isAutoRandom).toBe(true);
    expect(result.randomTargets.palette).toBe(false);
    expect(result.palettes[result.parameters.paletteIndex].colors).toEqual(
      custom.palettes[custom.index].colors,
    );
  });

  it("足りない項目や壊れた値は、初期値で補う", () => {
    const result = parseConfigFile(
      JSON.stringify({
        parameters: {
          numberSize: 5,
          carSize: "long",
          osakaColorHex: "blue",
          viewMode: "unknown",
          numeralStyle: "unknown",
          routeMode: "unknown",
          timeMode: "unknown",
          appearance: "unknown",
          stationStyle: "unknown",
          stationFont: "unknown",
        },
      }),
      PALETTES,
    );
    if (!result.isValid) throw new Error(result.error);
    expect(result.parameters).toEqual({
      ...DEFAULT_PARAMETERS,
      numberSize: 5,
    });
  });

  it("別のファイルは、エラーとして返す", () => {
    expect(parseConfigFile("{", PALETTES).isValid).toBe(false);
    expect(parseConfigFile("null", PALETTES).isValid).toBe(false);
    expect(parseConfigFile("{}", PALETTES).isValid).toBe(false);
  });
});

describe("randomizer", () => {
  const allTargets = Object.fromEntries(
    Object.keys(DEFAULT_RANDOM_TARGETS).map((key) => [key, true]),
  ) as typeof DEFAULT_RANDOM_TARGETS;

  it("同じシードなら同じ結果になり、範囲に収まる", () => {
    for (let seed = 0; seed < 50; seed++) {
      const run = () =>
        randomizeParameters(
          DEFAULT_PARAMETERS,
          allTargets,
          PALETTES,
          seed,
        );
      const result = run();
      expect(run()).toEqual(result);
      for (const [key, { min, max }] of Object.entries(RANDOM_RANGES)) {
        const value = result[key as keyof typeof RANDOM_RANGES];
        expect(value).toBeGreaterThanOrEqual(min);
        expect(value).toBeLessThanOrEqual(max);
      }
    }
  });

  it("対象から外した項目は変えない", () => {
    const none = Object.fromEntries(
      Object.keys(DEFAULT_RANDOM_TARGETS).map((key) => [key, false]),
    ) as typeof DEFAULT_RANDOM_TARGETS;
    const result = randomizeParameters(
      DEFAULT_PARAMETERS,
      none,
      PALETTES,
      3,
    );
    expect(result).toEqual({
      ...DEFAULT_PARAMETERS,
      randomSeedValue: result.randomSeedValue,
    });
  });
});
