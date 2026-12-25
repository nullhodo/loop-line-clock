import { RANDOM_RANGES } from "../constants/parameters";
import type {
  ColorPalette,
  RandomTargets,
  SketchParameters,
} from "../types/sketch";
import { createSeededRandom } from "../utils/random";
import { assignPalette } from "./palette";

const SEED_RANGE = 1_000_000;

/** 乱数のシードを新しく決める */
export function createRandomSeed(): number {
  return Math.floor(Math.random() * SEED_RANGE);
}

/**
 * 対象に選ばれた項目だけを変える。結果はシードだけで決まり、
 * 次に使うシードも結果に含まれるので、続けて呼んでも同じ順に再現できる
 */
export function randomizeParameters(
  parameters: SketchParameters,
  targets: RandomTargets,
  palettes: readonly ColorPalette[],
  seed: number,
): SketchParameters {
  const random = createSeededRandom(seed);
  let next = {
    ...parameters,
    randomSeedValue: Math.floor(random() * SEED_RANGE),
  };
  for (const key of Object.keys(
    RANDOM_RANGES,
  ) as (keyof typeof RANDOM_RANGES)[]) {
    // 対象から外しても、ほかの項目の結果が変わらないように、乱数は必ず使う
    const amount = random();
    if (!targets[key]) continue;
    const { min, max, step } = RANDOM_RANGES[key];
    const stepCount = Math.round((max - min) / step);
    const value = min + Math.floor(amount * (stepCount + 1)) * step;
    next[key] = Number(value.toFixed(4));
  }
  if (targets.palette) {
    const paletteIndex = Math.floor(random() * palettes.length);
    const { colors } = palettes[paletteIndex];
    next = assignPalette(next, palettes, paletteIndex, {
      backgroundHex: colors[Math.floor(random() * colors.length)].hex,
      random,
    });
  }
  return next;
}
