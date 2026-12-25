import type { Rgb, SketchParameters } from "../types/sketch";
import { hexToRgb, lerpRgb, rgbToHex } from "../utils/color";
import {
  HAND_WIDTHS,
  HOUR_COUNT,
  MINUTE_HAND_REACH,
  drawHand,
  drawNumbers,
  getHourHandReach,
  getNumberPoints,
} from "./clockFace";
import { getHandAngles } from "./dialTime";
import { DIAL_UNITS, type Point } from "./geometry";
import {
  RELIEF_DIAL,
  getDistanceAtAngle,
  getPointAtDistance,
} from "./railway";
import {
  BAND_EDGES,
  MEAN_ELEVATION,
  PLATE_RING,
  PLATE_THICKNESS,
  type Projection,
  TERRAIN_LAYERS,
  TRACK_ELEVATIONS,
  TRACK_RISE,
  WATER_ELEVATION,
  getElevationAtDistance,
  getReliefView,
  placeRelief,
} from "./relief";
import { drawStations } from "./stationPainter";
import {
  type Train,
  drawHeadlightBeam,
  drawYamanoteCar,
  drawYamanoteSlice,
  fillCircle,
} from "./trainPainter";

/** 側面を塗りつぶすために重ねる、輪の間隔 (文字盤の単位) */
const WALL_STEP = 0.3;
/** 向きを変えている途中の間隔。粗くして、動きをなめらかにする */
const MOVING_WALL_STEP = 0.9;
/** 途中の地形を描く解像度の割合 */
const MOVING_RESOLUTION = 0.5;
/** 車体の高さと、重ねる断面の数 */
const CAR_HEIGHT = 2.5;
const CAR_SLICES = 14;

/** 昼と夜の地形の色。背景から文字の色へ近づける割合 */
const TERRAIN_TONES = {
  light: { lowest: 0.27, highest: 0, wall: 0.17, water: "#A9CBDC" },
  dark: { lowest: 0.07, highest: 0.42, wall: -0.07, water: "#0B2440" },
};

/** 色を黒に近づける */
const darken = (hex: string, amount: number) =>
  rgbToHex(...lerpRgb(hexToRgb(hex), [0, 0, 0], amount));

/** 投影した輪をまとめてパスにする */
function traceRings(
  context: CanvasRenderingContext2D,
  rings: readonly Point[][],
  { project }: Projection,
  height: number,
): void {
  context.beginPath();
  for (const ring of rings) {
    ring.forEach((point, index) => {
      const [x, y] = project(point, height);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
  }
}

/** 下から上まで輪を積み重ね、側面と上面を塗る */
function drawSlab(
  context: CanvasRenderingContext2D,
  rings: readonly Point[][],
  projection: Projection,
  bottom: number,
  top: number,
  wallColor: string,
  topColor: string,
  wallStep: number,
): void {
  const steps = Math.ceil(
    ((top - bottom) * projection.heightScale) / wallStep,
  );
  context.fillStyle = wallColor;
  for (let step = 0; step < steps; step++) {
    traceRings(
      context,
      rings,
      projection,
      bottom + ((top - bottom) * step) / steps,
    );
    context.fill();
  }
  context.fillStyle = topColor;
  traceRings(context, rings, projection, top);
  context.fill();
}

/** 台と水面の上に、低い層から順に地形を積む */
function drawTerrain(
  context: CanvasRenderingContext2D,
  projection: Projection,
  { appearance, backgroundColorHex, textColorHex }: SketchParameters,
  wallStep: number,
): void {
  const tones = TERRAIN_TONES[appearance === "dark" ? "dark" : "light"];
  const background: Rgb = hexToRgb(backgroundColorHex);
  const text: Rgb = hexToRgb(textColorHex);
  const mix = (amount: number) =>
    rgbToHex(...lerpRgb(background, text, amount));
  const { toHeight } = projection;
  const water = toHeight(WATER_ELEVATION);
  drawSlab(
    context,
    [PLATE_RING],
    projection,
    water - PLATE_THICKNESS,
    water,
    mix(tones.lowest + Math.abs(tones.wall)),
    tones.water,
    wallStep,
  );
  let previous = water;
  TERRAIN_LAYERS.forEach(({ elevation, rings }, index) => {
    const tone =
      tones.lowest +
      ((tones.highest - tones.lowest) * index) /
        (TERRAIN_LAYERS.length - 1);
    const height = toHeight(elevation);
    drawSlab(
      context,
      rings,
      projection,
      previous,
      height,
      mix(tone + tones.wall),
      mix(tone),
      wallStep,
    );
    previous = height;
  });
}

/** 地形に沿って上り下りする、厚みのある線路と駅の印を描く */
function drawRailway(
  context: CanvasRenderingContext2D,
  { project, toHeight, heightScale, depthScale }: Projection,
  lineColor: string,
  dotColor: string,
): void {
  /** 帯を、上面からdropだけ下げて塗る */
  const fillBand = (drop: number) => {
    context.beginPath();
    // p5.js-svgは塗り方を指定できないので、内側の縁を逆に回って穴を抜く
    BAND_EDGES.forEach((edge, side) => {
      for (let step = 0; step < edge.length; step++) {
        const index = side === 0 ? step : edge.length - 1 - step;
        const height = toHeight(TRACK_ELEVATIONS[index]) + TRACK_RISE;
        const [x, y] = project(edge[index], height - drop);
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
    });
    context.fill();
  };
  // 段のある地形との間に隙間が出ないように、少し深くまで下ろす
  const depth = TRACK_RISE * 1.8;
  const steps = Math.ceil((depth * heightScale) / WALL_STEP);
  context.fillStyle = darken(lineColor, 0.3);
  for (let step = steps; step > 0; step--)
    fillBand((depth * step) / steps);
  context.fillStyle = lineColor;
  fillBand(0);

  context.fillStyle = dotColor;
  for (const { position, index } of RELIEF_DIAL.sites) {
    const height = toHeight(TRACK_ELEVATIONS[index]) + TRACK_RISE;
    context.save();
    context.translate(...project(position, height));
    context.scale(1, depthScale);
    fillCircle(context, 0, 0, DIAL_UNITS.stationRadius);
    context.restore();
  }
}

/** 前に描いた地形と線路 */
let groundCache: { key: string; canvas: HTMLCanvasElement } | null = null;

/** 地形と線路を描く。向きが変わらない間は、前に描いた絵を使い回す */
function drawGround(
  context: CanvasRenderingContext2D,
  projection: Projection,
  parameters: SketchParameters,
  isMoving: boolean,
): void {
  const paint = (target: CanvasRenderingContext2D) => {
    drawTerrain(
      target,
      projection,
      parameters,
      isMoving ? MOVING_WALL_STEP : WALL_STEP,
    );
    drawRailway(
      target,
      projection,
      parameters.yamanoteColorHex,
      parameters.backgroundColorHex,
    );
  };
  // SVGには、線のまま書き出す
  if (!(context instanceof CanvasRenderingContext2D)) {
    paint(context);
    return;
  }
  const { width, height } = context.canvas;
  const resolution = isMoving ? MOVING_RESOLUTION : 1;
  const matrix = context.getTransform();
  const key = [
    resolution,
    width,
    height,
    matrix.a,
    matrix.e,
    matrix.f,
    parameters.reliefYaw,
    parameters.reliefTilt,
    parameters.reliefHeight,
    parameters.appearance,
    parameters.backgroundColorHex,
    parameters.textColorHex,
    parameters.yamanoteColorHex,
  ].join();
  if (groundCache?.key !== key) {
    const canvas = groundCache?.canvas ?? document.createElement("canvas");
    // 大きさを入れ直すと、前の絵も消える
    canvas.width = Math.ceil(width * resolution);
    canvas.height = Math.ceil(height * resolution);
    const target = canvas.getContext("2d");
    if (!target) {
      paint(context);
      return;
    }
    target.scale(resolution, resolution);
    target.transform(
      matrix.a,
      matrix.b,
      matrix.c,
      matrix.d,
      matrix.e,
      matrix.f,
    );
    paint(target);
    groundCache = { key, canvas };
  }
  context.save();
  context.resetTransform();
  context.drawImage(
    groundCache.canvas,
    0,
    0,
    groundCache.canvas.width / resolution,
    groundCache.canvas.height / resolution,
  );
  context.restore();
}

/** 指定した高さの水平な面に、上から見た図を描けるようにする */
function withPlane(
  context: CanvasRenderingContext2D,
  { yaw, depthScale, heightScale }: Projection,
  height: number,
  paint: () => void,
): void {
  context.save();
  context.translate(0, -height * heightScale);
  context.scale(1, depthScale);
  context.rotate(yaw);
  paint();
  context.restore();
}

/** 編成を、奥の車両から順に、断面を積み重ねて描く */
function drawTrains(
  context: CanvasRenderingContext2D,
  projection: Projection,
  trains: readonly Train[],
  parameters: SketchParameters,
  lineColor: string,
): void {
  const length = DIAL_UNITS.carLength * parameters.carSize;
  const pitch = length + DIAL_UNITS.carGap;
  const cars = trains.flatMap(({ track, head, carCount }) =>
    Array.from({ length: carCount }, (_, index) => {
      const frontDistance = head - index * pitch;
      const front = getPointAtDistance(track, frontDistance);
      const back = getPointAtDistance(track, frontDistance - length);
      const center: Point = [
        (front[0] + back[0]) / 2,
        (front[1] + back[1]) / 2,
      ];
      return {
        center,
        depth: projection.project(center, 0)[1],
        angle: Math.atan2(front[1] - back[1], front[0] - back[0]),
        height:
          projection.toHeight(
            getElevationAtDistance(track, frontDistance - length / 2),
          ) + TRACK_RISE,
        isHead: index === 0,
        isTail: index === carCount - 1,
      };
    }),
  );
  cars.sort((first, second) => first.depth - second.depth);
  for (const { center, angle, height, isHead, isTail } of cars) {
    for (let slice = 0; slice <= CAR_SLICES; slice++) {
      const amount = slice / CAR_SLICES;
      withPlane(context, projection, height + CAR_HEIGHT * amount, () => {
        context.translate(...center);
        context.rotate(angle);
        if (slice === CAR_SLICES) {
          drawYamanoteCar(
            context,
            length,
            isHead,
            isTail,
            parameters,
            lineColor,
          );
        } else {
          drawYamanoteSlice(
            context,
            length,
            isHead,
            isTail,
            amount,
            lineColor,
          );
        }
      });
    }
  }
}

/** 山手線を、地形ごと斜め上から見た時計として描く */
export function drawRelief(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  parameters: SketchParameters,
  dialMs: number,
  isMoving: boolean,
): void {
  const view = getReliefView(parameters, isMoving);
  const { projection, stations } = view;
  const { project, toHeight } = projection;
  const { originX, originY, scale } = placeRelief(width, height, view);
  const { textColorHex, yamanoteColorHex: lineColor } = parameters;
  const angles = getHandAngles(dialMs);
  const { innerTrack, outerTrack } = RELIEF_DIAL;
  const hourTrain: Train = {
    track: innerTrack,
    head: getDistanceAtAngle(innerTrack, angles.hour),
    carCount: parameters.hourCarCount,
  };
  const minuteTrain: Train = {
    track: outerTrack,
    head: getDistanceAtAngle(outerTrack, angles.minute),
    carCount: parameters.minuteCarCount,
  };
  /** 線路の上のある位置の、線路の面の高さ */
  const getTrackHeight = ({ track, head }: Omit<Train, "carCount">) =>
    toHeight(getElevationAtDistance(track, head)) + TRACK_RISE;

  context.save();
  context.translate(originX, originY);
  context.scale(scale, scale);
  drawGround(context, projection, parameters, isMoving);
  if (parameters.appearance === "dark") {
    for (const train of [hourTrain, minuteTrain]) {
      withPlane(context, projection, getTrackHeight(train), () =>
        drawHeadlightBeam(context, train),
      );
    }
  }

  if (parameters.showHands) {
    const center = project([0, 0], toHeight(MEAN_ELEVATION) + TRACK_RISE);
    /** 先頭車の、線路の面での位置 */
    const getTip = (train: Train) =>
      project(
        getPointAtDistance(train.track, train.head),
        getTrackHeight(train),
      );
    context.strokeStyle = textColorHex;
    context.lineCap = "round";
    drawHand(
      context,
      center,
      getTip(hourTrain),
      getHourHandReach(RELIEF_DIAL, hourTrain, angles.hour, parameters),
      HAND_WIDTHS.hour,
    );
    drawHand(
      context,
      center,
      getTip(minuteTrain),
      MINUTE_HAND_REACH,
      HAND_WIDTHS.minute,
    );
    context.fillStyle = textColorHex;
    fillCircle(context, ...center, HAND_WIDTHS.center);
  }
  drawNumbers(
    context,
    RELIEF_DIAL,
    getNumberPoints(RELIEF_DIAL, parameters.numberInset).map(
      (point, index) => {
        const angle = ((index + 1) / HOUR_COUNT) * Math.PI * 2;
        const head = getDistanceAtAngle(innerTrack, angle);
        return project(point, getTrackHeight({ track: innerTrack, head }));
      },
    ),
    parameters,
    lineColor,
  );
  if (parameters.showStationNames) {
    drawStations(context, RELIEF_DIAL.id, stations, parameters, lineColor);
  }
  drawTrains(
    context,
    projection,
    [hourTrain, minuteTrain],
    parameters,
    lineColor,
  );
  context.restore();
}
