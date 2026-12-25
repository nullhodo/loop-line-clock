import type { SketchParameters } from "../types/sketch";
import { getFonts } from "./fonts";
import type { Point } from "./geometry";
import { NUMERAL_SCALES, getNumeralLabels } from "./numerals";
import {
  type DialBase,
  getInnerPoint,
  getPointAtDistance,
} from "./railway";
import { type Train, fillCircle } from "./trainPainter";

/** 文字盤の中心から先頭車までのうち、針の線を引く割合 */
export const MINUTE_HAND_REACH = 0.78;
const HOUR_HAND_REACH = 0.5;
export const HAND_WIDTHS = { hour: 1.7, minute: 0.8, center: 1.7 };
/** 短針の線の先と数字の中心との間隔。数字の大きさに対する割合 */
const HOUR_HAND_MARGIN = 0.5;
export const HOUR_COUNT = 12;
/** 数字の縁取りの太さ */
const NUMBER_OUTLINE = 1.8;
/** 番線標の丸の半径。数字の大きさに対する割合 */
const PLATFORM_RADIUS = 0.47;

/** 文字盤ごとに、最後に求めた1〜12の位置 */
const numberPointsCache = new WeakMap<
  object,
  { inset: number; points: Point[] }
>();

/** 1〜12の位置を求める。距離が同じ間は、前の結果を使い回す */
export function getNumberPoints(dial: DialBase, inset: number): Point[] {
  const cached = numberPointsCache.get(dial);
  if (cached?.inset === inset) return cached.points;
  const points = Array.from({ length: HOUR_COUNT }, (_, index) =>
    getInnerPoint(dial, ((index + 1) / HOUR_COUNT) * Math.PI * 2, inset),
  );
  numberPointsCache.set(dial, { inset, points });
  return points;
}

/** 渡した位置に、1時から順に、選んだ表記で書く */
export function drawNumbers(
  context: CanvasRenderingContext2D,
  dial: DialBase,
  points: readonly Point[],
  {
    numeralStyle,
    numberSize,
    stationFont,
    textColorHex,
    backgroundColorHex,
  }: SketchParameters,
  lineColor: string,
): void {
  const isPlatform = numeralStyle === "platform";
  const labels = getNumeralLabels(dial, numeralStyle);
  context.font = `700 ${numberSize * NUMERAL_SCALES[numeralStyle]}px ${getFonts(stationFont).ja}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  // 針と重なっても読めるように、背景の色で縁取る
  context.strokeStyle = backgroundColorHex;
  context.lineWidth = NUMBER_OUTLINE;
  context.lineJoin = "round";
  points.forEach((point, index) => {
    if (isPlatform) {
      const radius = numberSize * PLATFORM_RADIUS;
      context.fillStyle = backgroundColorHex;
      fillCircle(context, ...point, radius + NUMBER_OUTLINE / 2);
      context.fillStyle = lineColor;
      fillCircle(context, ...point, radius);
      context.fillStyle = backgroundColorHex;
    } else {
      context.strokeText(labels[index], ...point);
      context.fillStyle = textColorHex;
    }
    context.fillText(labels[index], ...point);
  });
}

/** 中心から先頭車までのうち、短針の線を引く割合。太いので、数字の手前で止める */
export function getHourHandReach(
  dial: DialBase,
  { track, head }: Train,
  angle: number,
  { numberInset, numberSize }: SketchParameters,
): number {
  const limit = getInnerPoint(
    dial,
    angle,
    numberInset + numberSize * HOUR_HAND_MARGIN,
  );
  return Math.min(
    HOUR_HAND_REACH,
    Math.hypot(...limit) / Math.hypot(...getPointAtDistance(track, head)),
  );
}

/** 針の線を引く */
export function drawHand(
  context: CanvasRenderingContext2D,
  [startX, startY]: Point,
  [endX, endY]: Point,
  reach: number,
  width: number,
): void {
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(
    startX + (endX - startX) * reach,
    startY + (endY - startY) * reach,
  );
  context.stroke();
}
