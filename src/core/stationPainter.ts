import type { RouteId, SketchParameters } from "../types/sketch";
import { getFonts } from "./fonts";
import type { Rect } from "./geometry";
import {
  SIGN_PLATE,
  type StationMark,
  TEXT_BLOCK,
  estimateTextWidth,
  getLeader,
} from "./stationLabels";
import { fillCircle } from "./trainPainter";

/** 駅名標の色。夜は内側から照らされた看板として、明るいままにする */
const SIGN_COLORS = {
  plate: "#FFFFFF",
  nightPlate: "#EEF0EA",
  edge: "#C3C8CB",
  text: "#1D2124",
  subText: "#4A5157",
};
const PLATE_RADIUS = 0.35;
const SYMBOL_BORDER = 0.5;
const LEADER_WIDTH = 0.35;

/** 路線ごとの駅番号の記号。路線の文字と形 */
const SYMBOLS: Record<
  RouteId,
  { letters: string; shape: "frame" | "solid" | "ring" }
> = {
  yamanote: { letters: "JY", shape: "frame" },
  osaka: { letters: "O", shape: "solid" },
  meijo: { letters: "M", shape: "ring" },
};

/** 角の丸い四角形をパスにする */
export function traceRoundedRect(
  context: CanvasRenderingContext2D,
  { x, y, width, height }: Rect,
  radius: number,
): void {
  const right = x + width;
  const bottom = y + height;
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(right - radius, y);
  context.quadraticCurveTo(right, y, right, y + radius);
  context.lineTo(right, bottom - radius);
  context.quadraticCurveTo(right, bottom, right - radius, bottom);
  context.lineTo(x + radius, bottom);
  context.quadraticCurveTo(x, bottom, x, bottom - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}

/** 日本語、英語、中国語と韓国語の3行を書く。xは揃える側の端 */
function drawTextBlock(
  context: CanvasRenderingContext2D,
  { name, en, zh, ko }: StationMark,
  x: number,
  top: number,
  align: StationMark["align"],
  { stationFont }: SketchParameters,
  color: string,
  subColor: string,
): void {
  const fonts = getFonts(stationFont);
  const { jaSize, enSize, subSize, jaY, enY, subY, subGap } = TEXT_BLOCK;
  context.textAlign = align;
  context.fillStyle = color;
  context.font = `700 ${jaSize}px ${fonts.ja}`;
  context.fillText(name, x, top + jaY);
  context.fillStyle = subColor;
  context.font = `500 ${enSize}px ${fonts.en}`;
  context.fillText(en, x, top + enY);

  // 書体が違うので、中国語と韓国語は別々に書く
  const zhWidth = estimateTextWidth(zh, subSize);
  const width = zhWidth + subGap + estimateTextWidth(ko, subSize);
  const left = x - { left: 0, center: width / 2, right: width }[align];
  context.textAlign = "left";
  context.font = `500 ${subSize}px ${fonts.zh}`;
  context.fillText(zh, left, top + subY);
  context.font = `500 ${subSize}px ${fonts.ko}`;
  context.fillText(ko, left + zhWidth + subGap, top + subY);
}

/** 路線の文字と番号を組み合わせた、駅番号の記号を描く */
function drawSymbol(
  context: CanvasRenderingContext2D,
  id: RouteId,
  number: string,
  { x, y, width }: Rect,
  { stationFont }: SketchParameters,
  lineColor: string,
): void {
  const { letters, shape } = SYMBOLS[id];
  const inset = SYMBOL_BORDER / 2;
  const centerX = x + width / 2;
  const centerY = y + width / 2;
  context.fillStyle = lineColor;
  if (shape === "ring") {
    fillCircle(context, centerX, centerY, width / 2);
    context.fillStyle = SIGN_COLORS.plate;
    fillCircle(context, centerX, centerY, width / 2 - SYMBOL_BORDER);
  } else {
    traceRoundedRect(
      context,
      {
        x: x + inset,
        y: y + inset,
        width: width - inset * 2,
        height: width - inset * 2,
      },
      width * 0.16,
    );
    if (shape === "solid") context.fill();
    context.strokeStyle = lineColor;
    context.lineWidth = SYMBOL_BORDER;
    context.stroke();
  }
  context.fillStyle = shape === "solid" ? "#FFFFFF" : SIGN_COLORS.text;
  context.textAlign = "center";
  const { en } = getFonts(stationFont);
  context.font = `700 ${width * 0.33}px ${en}`;
  context.fillText(letters, centerX, y + width * 0.32);
  context.font = `700 ${width * 0.42}px ${en}`;
  context.fillText(number, centerX, y + width * 0.68);
}

/** 白い板に、駅番号と4言語の駅名、路線の色の帯を入れた駅名標を描く */
function drawSign(
  context: CanvasRenderingContext2D,
  id: RouteId,
  station: StationMark,
  parameters: SketchParameters,
  lineColor: string,
): void {
  const { rect, number } = station;
  const { paddingX, paddingY, symbolSize, symbolGap, bandHeight } =
    SIGN_PLATE;
  traceRoundedRect(context, rect, PLATE_RADIUS);
  context.fillStyle =
    parameters.appearance === "dark"
      ? SIGN_COLORS.nightPlate
      : SIGN_COLORS.plate;
  context.fill();
  context.strokeStyle = SIGN_COLORS.edge;
  context.lineWidth = 0.16;
  context.stroke();

  const contentHeight = rect.height - bandHeight;
  context.fillStyle = lineColor;
  context.fillRect(rect.x, rect.y + contentHeight, rect.width, bandHeight);
  drawSymbol(
    context,
    id,
    number,
    {
      x: rect.x + paddingX,
      y: rect.y + (contentHeight - symbolSize) / 2,
      width: symbolSize,
      height: symbolSize,
    },
    parameters,
    lineColor,
  );
  drawTextBlock(
    context,
    station,
    rect.x + paddingX + symbolSize + symbolGap,
    rect.y + paddingY,
    "left",
    parameters,
    SIGN_COLORS.text,
    SIGN_COLORS.subText,
  );
}

/** ずらして置いた駅名を、駅と細い線で結ぶ */
function drawLeaders(
  context: CanvasRenderingContext2D,
  stations: readonly StationMark[],
  lineColor: string,
): void {
  context.strokeStyle = lineColor;
  context.lineWidth = LEADER_WIDTH;
  for (const { position, rect } of stations) {
    const leader = getLeader(position, rect);
    if (!leader) continue;
    context.beginPath();
    context.moveTo(...leader[0]);
    context.lineTo(...leader[1]);
    context.stroke();
  }
}

/** 選んだ見せ方で、線路の外側に駅名を並べる */
export function drawStations(
  context: CanvasRenderingContext2D,
  id: RouteId,
  stations: readonly StationMark[],
  parameters: SketchParameters,
  lineColor: string,
): void {
  const { stationStyle, stationFont, textColorHex } = parameters;
  if (stationStyle !== "ja") drawLeaders(context, stations, lineColor);
  context.textBaseline = "middle";
  for (const station of stations) {
    const { name, label, align, rect } = station;
    if (stationStyle === "sign") {
      drawSign(context, id, station, parameters, lineColor);
    } else if (stationStyle === "multi") {
      drawTextBlock(
        context,
        station,
        label[0],
        rect.y,
        align,
        parameters,
        textColorHex,
        textColorHex,
      );
    } else {
      context.fillStyle = textColorHex;
      context.textAlign = align;
      context.font = `500 ${TEXT_BLOCK.jaSize}px ${getFonts(stationFont).ja}`;
      context.fillText(name, ...label);
    }
  }
}
