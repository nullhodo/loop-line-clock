import type { RouteId, SketchParameters } from "../types/sketch";
import { createSeededRandom } from "../utils/random";
import { toNightColors } from "./appearance";
import {
  HAND_WIDTHS,
  MINUTE_HAND_REACH,
  drawHand,
  drawNumbers,
  getHourHandReach,
  getNumberPoints,
} from "./clockFace";
import { getHandAngles } from "./dialTime";
import { DIAL_UNITS } from "./geometry";
import {
  type Dial,
  getDistanceAtAngle,
  getPointAtDistance,
  placeDials,
} from "./railway";
import { drawRelief } from "./reliefRenderer";
import { drawStations } from "./stationPainter";
import {
  type Train,
  drawCar,
  drawHeadlightBeam,
  drawTrain,
  drawYamanoteCar,
  fillCircle,
} from "./trainPainter";

const GRAIN_TILE_SIZE = 256;
/** 路線ごとの線の色 */
const getLineColor = (id: RouteId, parameters: SketchParameters) =>
  parameters[`${id}ColorHex`];

/** 文字盤と電車を描く。結果は引数だけで決まる */
export class DialRenderer {
  private grainTile: HTMLCanvasElement | null = null;
  private grainSeed = -1;

  /** 背景から順に、1枚の絵を描く。isMovingは、立体の向きを変えている途中か */
  render(
    context: CanvasRenderingContext2D,
    width: number,
    height: number,
    baseParameters: SketchParameters,
    dialMs: number,
    isMoving = false,
  ): void {
    const parameters =
      baseParameters.appearance === "dark"
        ? toNightColors(baseParameters)
        : baseParameters;
    context.save();
    context.fillStyle = parameters.backgroundColorHex;
    context.fillRect(0, 0, width, height);
    if (parameters.viewMode === "relief") {
      drawRelief(context, width, height, parameters, dialMs, isMoving);
    } else {
      for (const { dial, originX, originY, scale } of placeDials(
        width,
        height,
        parameters.routeMode,
        parameters.stationStyle,
      )) {
        context.save();
        context.translate(originX, originY);
        context.scale(scale, scale);
        drawDial(context, dial, parameters, dialMs);
        context.restore();
      }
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
    drawStations(context, dial.id, dial.stations, parameters, lineColor);
  }

  if (parameters.showHands) {
    context.strokeStyle = textColorHex;
    context.lineCap = "round";
    drawHand(
      context,
      [0, 0],
      getPointAtDistance(hourTrain.track, hourTrain.head),
      getHourHandReach(dial, hourTrain, angles.hour, parameters),
      HAND_WIDTHS.hour,
    );
    drawHand(
      context,
      [0, 0],
      getPointAtDistance(minuteTrain.track, minuteTrain.head),
      MINUTE_HAND_REACH,
      HAND_WIDTHS.minute,
    );
    context.fillStyle = textColorHex;
    fillCircle(context, 0, 0, HAND_WIDTHS.center);
  }
  drawNumbers(
    context,
    dial,
    getNumberPoints(dial, parameters.numberInset),
    parameters,
    lineColor,
  );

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
