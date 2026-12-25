import type { RouteId, SketchParameters } from "../types/sketch";
import { createSeededRandom } from "../utils/random";
import { toNightColors } from "./appearance";
import { getHandAngles } from "./dialTime";
import {
  DIAL_UNITS,
  type Dial,
  type Point,
  getDistanceAtAngle,
  getInnerPoint,
  getPointAtDistance,
  placeDials,
} from "./railway";
import {
  type Train,
  drawCar,
  drawHeadlightBeam,
  drawTrain,
  drawYamanoteCar,
  fillCircle,
} from "./trainPainter";

const FONT_FAMILY = '"Zen Maru Gothic", sans-serif';
const GRAIN_TILE_SIZE = 256;
/** 文字盤の中心から先頭車までのうち、針の線を引く割合 */
const MINUTE_HAND_REACH = 0.78;
const HOUR_HAND_REACH = 0.5;
/** 短針の線の先と数字の中心との間隔。数字の大きさに対する割合 */
const HOUR_HAND_MARGIN = 0.5;
const HOUR_COUNT = 12;
/** 数字の縁取りの太さ */
const NUMBER_OUTLINE = 1.8;

/** 路線ごとの線の色 */
const getLineColor = (id: RouteId, parameters: SketchParameters) =>
  parameters[`${id}ColorHex`];

/** 文字盤と電車を描く。結果は引数だけで決まる */
export class DialRenderer {
  private grainTile: HTMLCanvasElement | null = null;
  private grainSeed = -1;

  /** 背景から順に、1枚の絵を描く */
  render(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    baseParameters: SketchParameters,
    dialMs: number,
  ): void {
    const parameters =
      baseParameters.appearance === "dark"
        ? toNightColors(baseParameters)
        : baseParameters;
    context.save();
    context.fillStyle = parameters.backgroundColorHex;
    context.fillRect(0, 0, width, height);
    for (const { dial, originX, originY, scale } of placeDials(
      width,
      height,
      parameters.routeMode,
    )) {
      context.save();
      context.translate(originX, originY);
      context.scale(scale, scale);
      drawDial(context, dial, parameters, dialMs);
      context.restore();
    }
    if (parameters.grainIntensity > 0) {
      this.drawGrain(context, width, height, parameters);
    }
    context.restore();
  }

  /** 動かない粒を重ねる */
  private drawGrain(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    { grainIntensity, randomSeedValue }: SketchParameters,
  ): void {
    if (!this.grainTile || this.grainSeed !== randomSeedValue) {
      this.grainTile = createGrainTile(randomSeedValue);
      this.grainSeed = randomSeedValue;
    }
    const pattern = context.createPattern(this.grainTile, "repeat");
    if (!pattern) return;
    context.globalAlpha = grainIntensity * 0.35;
    context.fillStyle = pattern;
    context.fillRect(0, 0, width, height);
    context.globalAlpha = 1;
  }
}

/** 白と黒の粒を散らした、繰り返し用の画像を作る */
function createGrainTile(seed: number): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = GRAIN_TILE_SIZE;
  tile.height = GRAIN_TILE_SIZE;
  const context = tile.getContext("2d");
  if (!context) return tile;
  const image = context.createImageData(GRAIN_TILE_SIZE, GRAIN_TILE_SIZE);
  const random = createSeededRandom(seed);
  for (let index = 0; index < image.data.length; index += 4) {
    image.data.fill(random() < 0.5 ? 0 : 255, index, index + 3);
    image.data[index + 3] = random() * 255;
  }
  context.putImageData(image, 0, 0);
  return tile;
}

/** 1路線ぶんの文字盤を描く */
function drawDial(
  context: CanvasRenderingContext2D,
  dial: Dial,
  parameters: SketchParameters,
  dialMs: number,
): void {
  const { textColorHex, backgroundColorHex } = parameters;
  const lineColor = getLineColor(dial.id, parameters);
  const angles = getHandAngles(dialMs);
  const hourTrain: Train = {
    track: dial.innerTrack,
    head: getDistanceAtAngle(dial.innerTrack, angles.hour),
    carCount: parameters.hourCarCount,
  };
  const minuteTrain: Train = {
    track: dial.outerTrack,
    head: getDistanceAtAngle(dial.outerTrack, angles.minute),
    carCount: parameters.minuteCarCount,
  };

  drawRailway(context, dial, lineColor, backgroundColorHex);
  if (parameters.appearance === "dark") {
    drawHeadlightBeam(context, hourTrain);
    drawHeadlightBeam(context, minuteTrain);
  }
  if (parameters.showStationNames) {
    drawStationNames(context, dial, textColorHex);
  }

  if (parameters.showHands) {
    context.strokeStyle = textColorHex;
    context.lineCap = "round";
    drawHand(
      context,
      getHourHandTip(dial, hourTrain, angles.hour, parameters),
      1,
      1.7,
    );
    drawHand(
      context,
      getPointAtDistance(minuteTrain.track, minuteTrain.head),
      MINUTE_HAND_REACH,
      0.8,
    );
    context.fillStyle = textColorHex;
    fillCircle(context, 0, 0, 1.7);
  }
  drawNumbers(context, dial, parameters);

  const paintCar = dial.id === "yamanote" ? drawYamanoteCar : drawCar;
  drawTrain(context, hourTrain, parameters, lineColor, paintCar);
  drawTrain(context, minuteTrain, parameters, lineColor, paintCar);
}

/** 線路の帯と駅の印を描く */
function drawRailway(
  context: CanvasRenderingContext2D,
  dial: Dial,
  lineColor: string,
  backgroundColor: string,
): void {
  context.beginPath();
  dial.centerline.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
  context.lineJoin = "round";
  context.strokeStyle = lineColor;
  context.lineWidth = DIAL_UNITS.bandWidth;
  context.stroke();

  context.fillStyle = backgroundColor;
  for (const { position } of dial.stations) {
    fillCircle(context, ...position, DIAL_UNITS.stationRadius);
  }
}

/** 線路の外側に駅名を並べる */
function drawStationNames(
  context: CanvasRenderingContext2D,
  dial: Dial,
  color: string,
): void {
  context.fillStyle = color;
  context.font = `500 ${DIAL_UNITS.stationFont}px ${FONT_FAMILY}`;
  context.textBaseline = "middle";
  for (const { name, label, align } of dial.stations) {
    context.textAlign = align;
    context.fillText(name, ...label);
  }
}

/** 文字盤ごとに、最後に求めた1〜12の位置 */
const numberPointsCache = new WeakMap<
  Dial,
  { inset: number; points: Point[] }
>();

/** 1〜12の位置を求める。距離が同じ間は、前の結果を使い回す */
function getNumberPoints(dial: Dial, inset: number): Point[] {
  const cached = numberPointsCache.get(dial);
  if (cached?.inset === inset) return cached.points;
  const points = Array.from({ length: HOUR_COUNT }, (_, index) =>
    getInnerPoint(dial, ((index + 1) / HOUR_COUNT) * Math.PI * 2, inset),
  );
  numberPointsCache.set(dial, { inset, points });
  return points;
}

/** 中心から見た正しい角度で、線路の内側に1〜12を並べる */
function drawNumbers(
  context: CanvasRenderingContext2D,
  dial: Dial,
  {
    numberSize,
    numberInset,
    textColorHex,
    backgroundColorHex,
  }: SketchParameters,
): void {
  context.fillStyle = textColorHex;
  context.font = `700 ${numberSize}px ${FONT_FAMILY}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  // 針と重なっても読めるように、背景の色で縁取る
  context.strokeStyle = backgroundColorHex;
  context.lineWidth = NUMBER_OUTLINE;
  context.lineJoin = "round";
  getNumberPoints(dial, numberInset).forEach((point, index) => {
    context.strokeText(String(index + 1), ...point);
    context.fillText(String(index + 1), ...point);
  });
}

/** 短針の線の先。太いので、数字を隠さない長さで止める */
function getHourHandTip(
  dial: Dial,
  { track, head }: Train,
  angle: number,
  { numberInset, numberSize }: SketchParameters,
): Point {
  const [x, y] = getPointAtDistance(track, head);
  const tip: Point = [x * HOUR_HAND_REACH, y * HOUR_HAND_REACH];
  const limit = getInnerPoint(
    dial,
    angle,
    numberInset + numberSize * HOUR_HAND_MARGIN,
  );
  return Math.hypot(...tip) < Math.hypot(...limit) ? tip : limit;
}

/** 中心から先頭車に向かう針の線を引く */
function drawHand(
  context: CanvasRenderingContext2D,
  [x, y]: Point,
  reach: number,
  width: number,
): void {
  context.lineWidth = width;
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(x * reach, y * reach);
  context.stroke();
}
