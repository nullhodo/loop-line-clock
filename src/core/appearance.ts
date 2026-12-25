import type { Appearance, SketchParameters } from "../types/sketch";
import { hexToRgb, lerpRgb, rgbToHex } from "../utils/color";

/** 自動のときに、夜の見た目にする時間帯 (時) */
const NIGHT_START_HOUR = 18;
const NIGHT_END_HOUR = 6;

const NIGHT_BACKGROUND_HEX = "#10141B";
const NIGHT_TEXT_HEX = "#E6E9ED";
/** 夜の線路を、背景の色に近づける割合。前照灯の光が目立つ明るさにする */
const NIGHT_LINE_DIMMING = 0.42;

export type ResolvedAppearance = Exclude<Appearance, "auto">;

/** 自動なら実際の時刻から、昼と夜のどちらで描くかを決める */
export function resolveAppearance(
  appearance: Appearance,
  now: Date,
): ResolvedAppearance {
  if (appearance !== "auto") return appearance;
  const hour = now.getHours();
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR
    ? "dark"
    : "light";
}

/** 線路の色を暗くする */
const dimLine = (hex: string) =>
  rgbToHex(
    ...lerpRgb(
      hexToRgb(hex),
      hexToRgb(NIGHT_BACKGROUND_HEX),
      NIGHT_LINE_DIMMING,
    ),
  );

/** 背景、文字、線路の色を夜のものに置き換える */
export function toNightColors(
  parameters: SketchParameters,
): SketchParameters {
  return {
    ...parameters,
    backgroundColorHex: NIGHT_BACKGROUND_HEX,
    textColorHex: NIGHT_TEXT_HEX,
    yamanoteColorHex: dimLine(parameters.yamanoteColorHex),
    osakaColorHex: dimLine(parameters.osakaColorHex),
    meijoColorHex: dimLine(parameters.meijoColorHex),
  };
}
