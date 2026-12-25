import {
  APPEARANCES,
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
  EXPORT_SHORT_SIDE,
  NUMERAL_STYLES,
  RELIEF_TILT_RANGE,
  ROUTE_MODES,
  SKETCH_NAME,
  STATION_FONTS,
  STATION_STYLES,
  TIME_MODES,
  VIEW_MODES,
} from "../constants/parameters";
import type {
  ColorPalette,
  RandomTargets,
  SketchConfigFile,
  SketchParameters,
} from "../types/sketch";
import { hexToRgb } from "../utils/color";
import { getFormattedDate } from "../utils/date";
import { clamp } from "../utils/math";
import { HALF_DAY_MS } from "./dialTime";
import { upsertCustomPalette } from "./palette";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
/** 車両の数に使える最大の値 */
const MAX_CAR_COUNT = 16;

/** 画面の縦横比を保ち、短辺がEXPORT_SHORT_SIDE以上になる書き出しサイズ */
export function resolveExportSize(
  canvasWidth: number,
  canvasHeight: number,
): { width: number; height: number; scale: number } {
  const scale = Math.max(
    1,
    EXPORT_SHORT_SIDE / Math.max(1, Math.min(canvasWidth, canvasHeight)),
  );
  return {
    width: Math.round(canvasWidth * scale),
    height: Math.round(canvasHeight * scale),
    scale,
  };
}

/** 拡張子を除いたファイル名を作る */
export function buildFilenameBase(
  width: number,
  height: number,
  date = new Date(),
): string {
  return `${SKETCH_NAME}_${getFormattedDate(date)}_${width}x${height}`;
}

/** 書き出した瞬間の状態 */
export interface SketchSnapshot {
  parameters: SketchParameters;
  dialMs: number;
  canvasSize: { width: number; height: number };
  isAutoRandom: boolean;
  randomTargets: RandomTargets;
  palette: ColorPalette;
}

/** 保存するJSONの中身を作る */
export function buildConfigFile(
  snapshot: SketchSnapshot,
  width: number,
  height: number,
): SketchConfigFile {
  return {
    sketchName: SKETCH_NAME,
    exportedAt: getFormattedDate(),
    resolution: { width, height },
    canvasSize: snapshot.canvasSize,
    dialMs: snapshot.dialMs,
    randomSeed: snapshot.parameters.randomSeedValue,
    isAutoRandom: snapshot.isAutoRandom,
    palette: snapshot.palette,
    parameters: snapshot.parameters,
    randomTargets: snapshot.randomTargets,
  };
}

/** 初期値と同じ型の値だけを取り込み、足りない項目や壊れた項目は初期値で補う */
function mergeKnownValues<Values extends object>(
  defaults: Values,
  source: unknown,
): Values {
  const result = { ...defaults };
  if (!source || typeof source !== "object") return result;
  for (const key of Object.keys(defaults) as (keyof Values & string)[]) {
    const value = (source as Record<string, unknown>)[key];
    const fallback = defaults[key];
    if (typeof value !== typeof fallback) continue;
    if (typeof value === "number" && !Number.isFinite(value)) continue;
    if (key.endsWith("ColorHex") && !HEX_COLOR.test(String(value)))
      continue;
    result[key] = value as Values[typeof key];
  }
  return result;
}

/** JSONのパレットを読む。形が合わなければnullを返す */
function readPalette(source: unknown): ColorPalette | null {
  if (!source || typeof source !== "object") return null;
  const { title, comment, colors } = source as Partial<ColorPalette>;
  if (!Array.isArray(colors)) return null;
  const valid = colors.filter((color) =>
    HEX_COLOR.test(String(color?.hex)),
  );
  if (valid.length < 2) return null;
  return {
    title: String(title ?? ""),
    comment: String(comment ?? ""),
    colors: valid.map(({ name, hex }) => ({
      name: String(name ?? hex),
      hex,
      rgb: hexToRgb(hex),
    })),
  };
}

type ParsedConfig =
  | {
      isValid: true;
      parameters: SketchParameters;
      palettes: ColorPalette[];
      randomTargets: RandomTargets;
      dialMs: number;
      isAutoRandom: boolean;
    }
  | { isValid: false; error: string };

/** 保存したJSONを読む。パレットが手元になければ、自作のパレットとして加える */
export function parseConfigFile(
  jsonText: string,
  palettes: readonly ColorPalette[],
): ParsedConfig {
  let file: Partial<SketchConfigFile>;
  try {
    file = JSON.parse(jsonText);
  } catch {
    return { isValid: false, error: "JSONを読み取れませんでした" };
  }
  if (!file?.parameters || typeof file.parameters !== "object") {
    return { isValid: false, error: "この作品のJSONではありません" };
  }

  const parameters = mergeKnownValues(DEFAULT_PARAMETERS, file.parameters);
  if (!VIEW_MODES.some(({ value }) => value === parameters.viewMode)) {
    parameters.viewMode = DEFAULT_PARAMETERS.viewMode;
  }
  parameters.reliefTilt = clamp(
    parameters.reliefTilt,
    RELIEF_TILT_RANGE.min,
    RELIEF_TILT_RANGE.max,
  );
  if (
    !NUMERAL_STYLES.some(({ value }) => value === parameters.numeralStyle)
  ) {
    parameters.numeralStyle = DEFAULT_PARAMETERS.numeralStyle;
  }
  if (!ROUTE_MODES.some(({ value }) => value === parameters.routeMode)) {
    parameters.routeMode = DEFAULT_PARAMETERS.routeMode;
  }
  if (!TIME_MODES.some(({ value }) => value === parameters.timeMode)) {
    parameters.timeMode = DEFAULT_PARAMETERS.timeMode;
  }
  if (!APPEARANCES.some(({ value }) => value === parameters.appearance)) {
    parameters.appearance = DEFAULT_PARAMETERS.appearance;
  }
  if (
    !STATION_STYLES.some(({ value }) => value === parameters.stationStyle)
  ) {
    parameters.stationStyle = DEFAULT_PARAMETERS.stationStyle;
  }
  if (
    !STATION_FONTS.some(({ value }) => value === parameters.stationFont)
  ) {
    parameters.stationFont = DEFAULT_PARAMETERS.stationFont;
  }
  parameters.cycleMs = Math.max(500, parameters.cycleMs);
  for (const key of ["minuteCarCount", "hourCarCount"] as const) {
    parameters[key] = clamp(Math.round(parameters[key]), 1, MAX_CAR_COUNT);
  }

  let nextPalettes = [...palettes];
  const palette = readPalette(file.palette);
  if (palette) {
    const getKey = ({ colors }: ColorPalette) =>
      colors.map(({ hex }) => hex.toUpperCase()).join();
    const existing = palettes.findIndex(
      (candidate) => getKey(candidate) === getKey(palette),
    );
    if (existing >= 0) {
      parameters.paletteIndex = existing;
    } else {
      const added = upsertCustomPalette(palettes, palette);
      nextPalettes = added.palettes;
      parameters.paletteIndex = added.index;
    }
  }
  parameters.paletteIndex = clamp(
    Math.round(parameters.paletteIndex),
    0,
    nextPalettes.length - 1,
  );

  const dialMs = Number(file.dialMs);
  return {
    isValid: true,
    parameters,
    palettes: nextPalettes,
    randomTargets: mergeKnownValues(
      DEFAULT_RANDOM_TARGETS,
      file.randomTargets,
    ),
    dialMs: Number.isFinite(dialMs) ? clamp(dialMs, 0, HALF_DAY_MS) : 0,
    isAutoRandom: file.isAutoRandom === true,
  };
}
