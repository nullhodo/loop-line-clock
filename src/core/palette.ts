import type {
  ColorPalette,
  PaletteColor,
  SketchParameters,
} from "../types/sketch";
import { hexToRgb, hslToHex, rgbToHsl } from "../utils/color";
import { clamp } from "../utils/math";
import { type RandomSource, shuffle } from "../utils/random";

/** 線路の色に求める、背景とのコントラスト比 */
const MIN_LINE_CONTRAST = 1.6;
/** 文字の色に求めるコントラスト比。足りないパレットでは、黒か白で補う */
const MIN_TEXT_CONTRAST = 3;
const FALLBACK_TEXT_HEXES = ["#1A1A1A", "#FAFAFA"];

/** WCAGの相対輝度を求める */
function getLuminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex).map((byte) => {
    const channel = byte / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

/** 2色のコントラスト比を求める */
export function getContrast(first: string, second: string): number {
  const luminances = [getLuminance(first), getLuminance(second)];
  return (
    (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05)
  );
}

/** パレットの中で最も明るい色 */
function getLightestHex(hexes: readonly string[]): string {
  return hexes.reduce((lightest, hex) =>
    getLuminance(hex) > getLuminance(lightest) ? hex : lightest,
  );
}

interface AssignOptions {
  /** 省略すると、最も明るい色を背景にする */
  backgroundHex?: string;
  /** 指定すると、線路の色の順番を混ぜる */
  random?: RandomSource;
}

/**
 * パレットの色を割り当てる。背景色は、ほかのどこにも使わない。
 * 文字と電車は最も読みやすい色、線路は背景から見分けられる残りの色から選ぶ
 */
export function assignPalette(
  parameters: SketchParameters,
  palettes: readonly ColorPalette[],
  paletteIndex: number,
  { backgroundHex, random }: AssignOptions = {},
): SketchParameters {
  const index = clamp(paletteIndex, 0, palettes.length - 1);
  const hexes = [
    ...new Set(palettes[index].colors.map(({ hex }) => hex.toUpperCase())),
  ];
  const requested = backgroundHex?.toUpperCase();
  const background =
    requested && hexes.includes(requested)
      ? requested
      : getLightestHex(hexes);
  const objects = hexes.filter((hex) => hex !== background);
  if (objects.length === 0) return parameters;

  const byContrast = [...objects].sort(
    (first, second) =>
      getContrast(second, background) - getContrast(first, background),
  );
  // 線路の上を走る電車が見えるように、文字と電車の色は線路に使わない
  const candidates = objects.filter((hex) => hex !== byContrast[0]);
  const readable = candidates.filter(
    (hex) => getContrast(hex, background) >= MIN_LINE_CONTRAST,
  );
  const separated = readable.filter(
    (hex) => getContrast(hex, byContrast[0]) >= MIN_LINE_CONTRAST,
  );
  const linePool =
    [separated, readable, candidates, objects].find(
      (pool) => pool.length > 0,
    ) ?? objects;
  const lines = random ? shuffle(linePool, random) : linePool;

  const textHex = [byContrast[0], ...FALLBACK_TEXT_HEXES].find(
    (hex) => getContrast(hex, background) >= MIN_TEXT_CONTRAST,
  );

  return {
    ...parameters,
    paletteIndex: index,
    backgroundColorHex: background,
    textColorHex: textHex ?? byContrast[0],
    yamanoteColorHex: lines[0],
    osakaColorHex: lines[1 % lines.length],
    meijoColorHex: lines[2 % lines.length],
  };
}

/** 1色の色相・彩度・明度を少しずつ変えて、背景を含む6色のパレットを作る */
export function generatePalette(
  seedHex: string,
  hueSpread: number,
): ColorPalette {
  const [hue, saturation, lightness] = rgbToHsl(...hexToRgb(seedHex));
  const variations: [number, number, number][] = [
    [hue + hueSpread * 0.3, saturation * 0.4, 95],
    [hue, saturation, lightness],
    [hue + hueSpread * 0.5, saturation * 0.85, 66],
    [hue - hueSpread * 0.5, saturation * 0.95, 44],
    [hue + hueSpread, saturation * 0.75, 32],
    [hue - hueSpread, saturation * 0.6, 18],
  ];
  const colors: PaletteColor[] = variations.map((variation, index) => {
    const hex =
      index === 1 ? seedHex.toUpperCase() : hslToHex(...variation);
    return { name: hex, hex, rgb: hexToRgb(hex) };
  });
  return {
    title: `1色から生成 ${seedHex.toUpperCase()}`,
    comment: "選んだ1色の色相・彩度・明度を変えた配色",
    isCustom: true,
    colors,
  };
}

/** 自作のパレットを加える。すでにあれば置き換える */
export function upsertCustomPalette(
  palettes: readonly ColorPalette[],
  palette: ColorPalette,
): { palettes: ColorPalette[]; index: number } {
  const next = palettes.filter(({ isCustom }) => !isCustom);
  next.push({ ...palette, isCustom: true });
  return { palettes: next, index: next.length - 1 };
}

/** パレットの色を等幅の帯で並べた、CSSのグラデーション */
export function getPaletteGradient(palette: ColorPalette): string {
  const count = palette.colors.length;
  const stops = palette.colors.map(
    ({ hex }, index) =>
      `${hex} ${((index / count) * 100).toFixed(1)}% ${(((index + 1) / count) * 100).toFixed(1)}%`,
  );
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}
