import type { NumeralStyle } from "../types/sketch";
import type { DialBase } from "./railway";

type FixedStyle = Exclude<NumeralStyle, "station">;

const ARABIC = Array.from({ length: 12 }, (_, index) => String(index + 1));

/** 1時から12時までの表記 */
const FIXED_LABELS: Record<FixedStyle, readonly string[]> = {
  arabic: ARABIC,
  platform: ARABIC,
  frame: ARABIC,
  // 時計の文字盤の慣習に合わせて、4はIVではなくIIIIにする
  roman: "I II III IIII V VI VII VIII IX X XI XII".split(" "),
  kanji: "一 二 三 四 五 六 七 八 九 十 十一 十二".split(" "),
  // 12時を子として、右回りに並べる
  zodiac: [..."丑寅卯辰巳午未申酉戌亥子"],
};

/** 表記ごとの文字の大きさ。算用数字に対する割合 */
export const NUMERAL_SCALES: Record<NumeralStyle, number> = {
  arabic: 1,
  roman: 0.75,
  kanji: 0.68,
  zodiac: 0.85,
  platform: 0.62,
  frame: 0.5,
  station: 0.85,
};

const TURN = Math.PI * 2;
/** 1字で見せても駅名とわからない文字 */
const SKIPPED_CHARACTERS = /[々ヶノー]/;

/** 各時刻の方向に最も近い駅から、まだ使っていない字を1つずつ取る */
function pickStationCharacters({ sites }: DialBase): string[] {
  const used = new Set<string>();
  return ARABIC.map((_, index) => {
    const angle = ((index + 1) / 12) * TURN;
    const getOffset = ([x, y]: [number, number]) =>
      Math.abs(Math.sin((Math.atan2(x, -y) - angle) / 2));
    const { name } = sites.reduce((nearest, site) =>
      getOffset(site.position) < getOffset(nearest.position)
        ? site
        : nearest,
    );
    const characters = [...name].filter(
      (character) => !SKIPPED_CHARACTERS.test(character),
    );
    const picked =
      characters.find((character) => !used.has(character)) ??
      characters[0];
    used.add(picked);
    return picked;
  });
}

const stationLabels = new WeakMap<DialBase["sites"], string[]>();

/** 1時から12時までに書く文字を返す */
export function getNumeralLabels(
  dial: DialBase,
  style: NumeralStyle,
): readonly string[] {
  if (style !== "station") return FIXED_LABELS[style];
  const cached = stationLabels.get(dial.sites);
  if (cached) return cached;
  const labels = pickStationCharacters(dial);
  stationLabels.set(dial.sites, labels);
  return labels;
}
