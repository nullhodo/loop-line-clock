import type { SketchParameters } from "../types/sketch";
import { DIAL_UNITS } from "./geometry";
import { type Dial, getPointAtDistance } from "./railway";

/** 山手線を走るE235系の色。ドアと帯には路線の色を使う */
const E235_COLORS = {
  body: "#D3D8DA",
  roofUnit: "#959DA1",
  outline: "#3C4347",
  face: "#17191B",
  headlight: "#FFFFFF",
  taillight: "#F0402F",
  side: "#B4BBBE",
  window: "#3A4146",
};

/** 片側4つのドアの位置。車両の長さに対する割合 */
const DOOR_POSITIONS = [-0.33, -0.11, 0.11, 0.33];

/** 前照灯の光が届く長さと、片側への広がり (ラジアン) */
const BEAM_LENGTH = 21;
const BEAM_SPREAD = 0.3;
/** 重ねる扇形の数と、1枚ぶんの色 */
const BEAM_LAYERS = 80;
const BEAM_COLOR = "rgba(255, 242, 198, 0.024)";
/** 光の向きを決めるときに見る、先頭から後ろへの長さ */
const BEAM_AIM_LENGTH = 3;

/** 線路の上の1編成。headは先頭の、線路に沿った位置 */
export interface Train {
  track: Dial["outerTrack"];
  head: number;
  carCount: number;
}

/** 円を塗る */
export function fillCircle(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}

/** 先頭車の前に、だんだん弱くなる光を描く */
export function drawHeadlightBeam(
  context: CanvasRenderingContext2D,
  { track, head }: Train,
): void {
  const [frontX, frontY] = getPointAtDistance(track, head);
  const [backX, backY] = getPointAtDistance(track, head - BEAM_AIM_LENGTH);
  const halfWidth = DIAL_UNITS.carWidth * 0.3;
  context.save();
  context.translate(frontX, frontY);
  context.rotate(Math.atan2(frontY - backY, frontX - backX));
  // p5.js-svgは座標変換の中のグラデーションを正しく書き出せないので、薄い扇形を重ねる
  context.fillStyle = BEAM_COLOR;
  for (let layer = 1; layer <= BEAM_LAYERS; layer++) {
    const reach = BEAM_LENGTH * (layer / BEAM_LAYERS) ** 1.5;
    context.beginPath();
    context.moveTo(-0.4, -halfWidth);
    context.arc(0, 0, reach, -BEAM_SPREAD, BEAM_SPREAD);
    context.lineTo(-0.4, halfWidth);
    context.closePath();
    context.fill();
  }
  context.restore();
}

/** 右を向いた車両を、上から見た形で描く関数 */
type CarPainter = (
  context: CanvasRenderingContext2D,
  length: number,
  isHead: boolean,
  isTail: boolean,
  parameters: SketchParameters,
  lineColor: string,
) => void;

/** 先頭がheadの位置に来るように、車両をつなげて描く */
export function drawTrain(
  context: CanvasRenderingContext2D,
  { track, head, carCount }: Train,
  parameters: SketchParameters,
  lineColor: string,
  paintCar: CarPainter,
): void {
  const length = DIAL_UNITS.carLength * parameters.carSize;
  const pitch = length + DIAL_UNITS.carGap;
  for (let index = carCount - 1; index >= 0; index--) {
    const front = getPointAtDistance(track, head - index * pitch);
    const back = getPointAtDistance(track, head - index * pitch - length);
    context.save();
    context.translate((front[0] + back[0]) / 2, (front[1] + back[1]) / 2);
    context.rotate(Math.atan2(front[1] - back[1], front[0] - back[0]));
    paintCar(
      context,
      length,
      index === 0,
      index === carCount - 1,
      parameters,
      lineColor,
    );
    context.restore();
  }
}

/** 左端と右端で角の丸みが違う、車幅いっぱいの四角形をパスにする */
function traceBlock(
  context: CanvasRenderingContext2D,
  left: number,
  right: number,
  leftRadius: number,
  rightRadius: number,
): void {
  const top = -DIAL_UNITS.carWidth / 2;
  context.beginPath();
  context.moveTo(left + leftRadius, top);
  context.lineTo(right - rightRadius, top);
  context.quadraticCurveTo(right, top, right, top + rightRadius);
  context.lineTo(right, -top - rightRadius);
  context.quadraticCurveTo(right, -top, right - rightRadius, -top);
  context.lineTo(left + leftRadius, -top);
  context.quadraticCurveTo(left, -top, left, -top - leftRadius);
  context.lineTo(left, top + leftRadius);
  context.quadraticCurveTo(left, top, left + leftRadius, top);
  context.closePath();
}

/** 編成の両端と、車両どうしのつなぎ目の角の丸み */
const END_RADIUS = DIAL_UNITS.carWidth * 0.45;
const JOINT_RADIUS = DIAL_UNITS.carWidth * 0.12;

/** 車体の輪郭をパスにする。編成の両端だけ、角を大きく丸める */
const traceCarBody = (
  context: CanvasRenderingContext2D,
  length: number,
  isHead: boolean,
  isTail: boolean,
) =>
  traceBlock(
    context,
    -length / 2,
    length / 2,
    isTail ? END_RADIUS : JOINT_RADIUS,
    isHead ? END_RADIUS : JOINT_RADIUS,
  );

/** 針と同じ色の車両を描く */
export const drawCar: CarPainter = (
  context,
  length,
  isHead,
  isTail,
  { textColorHex, backgroundColorHex },
  lineColor,
) => {
  const width = DIAL_UNITS.carWidth;
  traceCarBody(context, length, isHead, isTail);
  // 線路と似た色の配色でも、車両の形が見えるように縁を付ける
  context.strokeStyle = backgroundColorHex;
  context.lineWidth = DIAL_UNITS.carOutline;
  context.stroke();
  context.fillStyle = textColorHex;
  context.fill();

  // 屋根の冷房装置
  context.fillStyle = lineColor;
  const unitLength = length * 0.2;
  for (const x of [-length * 0.22, length * 0.12]) {
    context.fillRect(
      x - unitLength / 2,
      -width * 0.2,
      unitLength,
      width * 0.4,
    );
  }
  if (!isHead) return;
  // 進む向きがわかるように、前面の窓を明るくする
  context.fillStyle = backgroundColorHex;
  context.fillRect(
    length / 2 - width * 0.5,
    -width * 0.32,
    width * 0.26,
    width * 0.64,
  );
};

/** 山手線のE235系に寄せた車両を描く。銀色の車体に、黄緑のドアと黒い前面 */
export const drawYamanoteCar: CarPainter = (
  context,
  length,
  isHead,
  isTail,
  _parameters,
  lineColor,
) => {
  const width = DIAL_UNITS.carWidth;
  traceCarBody(context, length, isHead, isTail);
  context.strokeStyle = E235_COLORS.outline;
  context.lineWidth = DIAL_UNITS.carOutline;
  context.stroke();
  context.fillStyle = E235_COLORS.body;
  context.fill();

  // 片側4つのドア
  context.fillStyle = lineColor;
  const doorLength = length * 0.09;
  const doorDepth = width * 0.2;
  for (const position of DOOR_POSITIONS) {
    const x = length * position - doorLength / 2;
    context.fillRect(x, -width / 2, doorLength, doorDepth);
    context.fillRect(x, width / 2 - doorDepth, doorLength, doorDepth);
  }
  // 屋根の冷房装置
  context.fillStyle = E235_COLORS.roofUnit;
  context.fillRect(
    -length * 0.15,
    -width * 0.2,
    length * 0.3,
    width * 0.4,
  );
  if (isHead) drawE235Face(context, length, 1, lineColor);
  if (isTail) drawE235Face(context, length, -1, lineColor);
};

/** 山手線の車両の、指定した高さの断面を塗る。積み重ねると側面になる */
export function drawYamanoteSlice(
  context: CanvasRenderingContext2D,
  length: number,
  isHead: boolean,
  isTail: boolean,
  /** 床を0、屋根を1とする高さ */
  amount: number,
  lineColor: string,
): void {
  const width = DIAL_UNITS.carWidth;
  const isWindow = amount > 0.45 && amount < 0.8;
  traceCarBody(context, length, isHead, isTail);
  context.fillStyle =
    amount < 0.1
      ? E235_COLORS.outline
      : isWindow
        ? E235_COLORS.window
        : E235_COLORS.side;
  context.fill();
  if (amount >= 0.1 && amount < 0.92) {
    context.fillStyle = lineColor;
    const doorLength = length * 0.1;
    for (const position of DOOR_POSITIONS) {
      context.fillRect(
        length * position - doorLength / 2,
        -width / 2,
        doorLength,
        width,
      );
    }
  }
  if (isHead)
    fillCarEnd(context, length, 1, E235_COLORS.face, width * 0.46);
  if (isTail) {
    fillCarEnd(context, length, -1, E235_COLORS.face, width * 0.46);
  }
}

/** 車両の端から、指定した長さまでを塗る。directionは1が前、-1が後ろ */
function fillCarEnd(
  context: CanvasRenderingContext2D,
  length: number,
  direction: 1 | -1,
  color: string,
  depth: number,
): void {
  const end = length / 2;
  context.fillStyle = color;
  if (direction === 1) {
    traceBlock(context, end - depth, end, 0, END_RADIUS);
  } else {
    traceBlock(context, -end, depth - end, END_RADIUS, 0);
  }
  context.fill();
}

/** 黒い前面と、その後ろの黄緑の帯、灯火を描く。directionは1が前、-1が後ろ */
function drawE235Face(
  context: CanvasRenderingContext2D,
  length: number,
  direction: 1 | -1,
  lineColor: string,
): void {
  const width = DIAL_UNITS.carWidth;
  fillCarEnd(context, length, direction, lineColor, width * 0.66);
  fillCarEnd(context, length, direction, E235_COLORS.face, width * 0.46);
  context.fillStyle =
    direction === 1 ? E235_COLORS.headlight : E235_COLORS.taillight;
  for (const side of [-1, 1]) {
    fillCircle(
      context,
      direction * (length / 2 - width * 0.2),
      side * width * 0.24,
      width * 0.1,
    );
  }
}
