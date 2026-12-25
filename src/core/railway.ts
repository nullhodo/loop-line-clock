import routeData from "../data/routes.json";
import type { RouteId, RouteMode, StationStyle } from "../types/sketch";
import { DIAL_UNITS, type Point, type Rect } from "./geometry";
import {
  type StationMark,
  type StationSite,
  placeStationLabels,
} from "./stationLabels";

/** 1本の線路。点は右回りに並び、最後の点は最初の点と同じ位置になる */
interface Track {
  points: Point[];
  /** 最初の点からの道のり */
  distances: number[];
  /** 中心から見た角度。12時から右回りで、必ず増えていく */
  angles: number[];
  length: number;
}

/** 駅名を置く前の文字盤。中心が原点で、路線の縦横の相乗平均を100とする */
export interface DialBase {
  id: RouteId;
  /** 路線の中央から見た、文字盤の中心の位置 (m) */
  pivot: Point;
  /** 1mの長さ */
  scale: number;
  centerline: Point[];
  /** 長針の電車が走る、外側の線路 */
  outerTrack: Track;
  /** 短針の電車が走る、内側の線路 */
  innerTrack: Track;
  sites: StationSite[];
}

/** 1路線ぶんの文字盤 */
export interface Dial extends DialBase {
  stations: StationMark[];
  bounds: Rect;
}

const DIAL_SIZE = 100;
const SAMPLE_COUNT = 1440;
const SMOOTHING_RADIUS = 4;
/** 線路の向きを求めるときに、前後に見る点の数 */
const NORMAL_REACH = 6;
const PIVOT_STEP_METERS = 100;
const PIVOT_RANGE_METERS = 2000;
const TURN = Math.PI * 2;

/** 12時から右回りの角度 */
const toClockAngle = (x: number, y: number) => Math.atan2(x, -y);

/** 角度の差を-π〜πに折り返す */
const wrapAngle = (angle: number) =>
  angle - Math.round(angle / TURN) * TURN;

/** 閉じた折れ線を、等間隔の点に置き直す */
function resampleRing(ring: readonly Point[], count: number): Point[] {
  const distances = [0];
  ring.forEach(([x, y], index) => {
    const [nextX, nextY] = ring[(index + 1) % ring.length];
    distances.push(distances[index] + Math.hypot(nextX - x, nextY - y));
  });
  const total = distances[ring.length];
  const result: Point[] = [];
  let segment = 0;
  for (let index = 0; index < count; index++) {
    const target = (index / count) * total;
    while (distances[segment + 1] < target) segment++;
    const amount =
      (target - distances[segment]) /
      (distances[segment + 1] - distances[segment]);
    const [startX, startY] = ring[segment];
    const [endX, endY] = ring[(segment + 1) % ring.length];
    result.push([
      startX + (endX - startX) * amount,
      startY + (endY - startY) * amount,
    ]);
  }
  return result;
}

/** 近くの点と平均して、折れ線の角をなめらかにする */
function smoothRing(ring: readonly Point[]): Point[] {
  const count = ring.length;
  return ring.map((_, index) => {
    let sumX = 0;
    let sumY = 0;
    for (
      let offset = -SMOOTHING_RADIUS;
      offset <= SMOOTHING_RADIUS;
      offset++
    ) {
      const [x, y] = ring[(index + offset + count) % count];
      sumX += x;
      sumY += y;
    }
    const size = SMOOTHING_RADIUS * 2 + 1;
    return [sumX / size, sumY / size];
  });
}

/** 中心から見て、線路が逆向きに戻る角度の合計 */
export function getBacktrack(
  ring: readonly Point[],
  [pivotX, pivotY]: Point,
): number {
  let total = 0;
  ring.forEach(([x, y], index) => {
    const [nextX, nextY] = ring[(index + 1) % ring.length];
    const delta = wrapAngle(
      toClockAngle(nextX - pivotX, nextY - pivotY) -
        toClockAngle(x - pivotX, y - pivotY),
    );
    if (delta < 0) total -= delta;
  });
  return total;
}

/** 最も近い線路までの距離 */
function getClearance(ring: readonly Point[], [x, y]: Point): number {
  let clearance = Number.POSITIVE_INFINITY;
  for (const [ringX, ringY] of ring) {
    clearance = Math.min(clearance, Math.hypot(ringX - x, ringY - y));
  }
  return clearance;
}

/** 6時の方向に置く駅。書いていない路線は、中心を自動で決める */
const SIX_OCLOCK_STATIONS: Partial<Record<RouteId, string>> = {
  yamanote: "大崎",
};

/** 指定した駅が真下に来て、上下は路線の中央になる中心 */
function getPivotAbove(
  ring: readonly Point[],
  { x, y }: { x: number; y: number },
): Point {
  const vertical = ring.map(([, ringY]) => ringY);
  return [
    ring[findNearestIndex(ring, [x, y])][0],
    (Math.min(...vertical) + Math.max(...vertical)) / 2,
  ];
}

/** どの角度でも線路が1か所だけになる点のうち、線路から最も離れたものを探す */
function findPivot(ring: readonly Point[]): Point {
  let best: Point = [0, 0];
  let bestClearance = 0;
  for (
    let x = -PIVOT_RANGE_METERS;
    x <= PIVOT_RANGE_METERS;
    x += PIVOT_STEP_METERS
  ) {
    for (
      let y = -PIVOT_RANGE_METERS;
      y <= PIVOT_RANGE_METERS;
      y += PIVOT_STEP_METERS
    ) {
      const clearance = getClearance(ring, [x, y]);
      if (clearance <= bestClearance || getBacktrack(ring, [x, y]) > 1e-9)
        continue;
      best = [x, y];
      bestClearance = clearance;
    }
  }
  return best;
}

/** 指定した角度で、線路からinsetだけ離れた内側の位置 */
export function getInnerPoint(
  { innerTrack, centerline }: DialBase,
  angle: number,
  inset: number,
): Point {
  const [edgeX, edgeY] = getPointAtDistance(
    innerTrack,
    getDistanceAtAngle(innerTrack, angle),
  );
  let radius = Math.hypot(edgeX, edgeY);
  let point: Point = [0, 0];
  while (radius > 0) {
    point = [Math.sin(angle) * radius, -Math.cos(angle) * radius];
    const shortage = inset - getClearance(centerline, point);
    if (shortage < 0.01) break;
    // 不足分だけ中心に寄せても、線路に近づきすぎることはない
    radius -= shortage;
  }
  return point;
}

/** 各点での、線路の外側を向く長さ1の向き */
export function getOutwardNormals(ring: readonly Point[]): Point[] {
  const count = ring.length;
  return ring.map((_, index) => {
    const [backX, backY] = ring[(index - NORMAL_REACH + count) % count];
    const [aheadX, aheadY] = ring[(index + NORMAL_REACH) % count];
    const length = Math.hypot(aheadX - backX, aheadY - backY);
    return [(aheadY - backY) / length, -(aheadX - backX) / length];
  });
}

/** 中央の線からoffsetだけ外側にずらした線路を作る */
function createTrack(
  ring: readonly Point[],
  normals: readonly Point[],
  offset: number,
): Track {
  const points = ring.map(
    ([x, y], index): Point => [
      x + normals[index][0] * offset,
      y + normals[index][1] * offset,
    ],
  );
  points.push(points[0]);
  const distances = [0];
  const angles = [toClockAngle(...points[0])];
  for (let index = 1; index < points.length; index++) {
    const [x, y] = points[index];
    const [previousX, previousY] = points[index - 1];
    distances.push(
      distances[index - 1] + Math.hypot(x - previousX, y - previousY),
    );
    const delta = wrapAngle(toClockAngle(x, y) - angles[index - 1]);
    angles.push(angles[index - 1] + Math.max(1e-9, delta));
  }
  return { points, distances, angles, length: distances[ring.length] };
}

/** 増えていく数列の中で、targetがある位置を小数の添字で返す */
function findFractionalIndex(
  values: readonly number[],
  target: number,
): number {
  let low = 0;
  let high = values.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (values[middle] <= target) low = middle;
    else high = middle;
  }
  return low + (target - values[low]) / (values[high] - values[low]);
}

/** 小数の添字で、数列の値を補間する */
function interpolate(values: readonly number[], index: number): number {
  const base = Math.min(Math.floor(index), values.length - 2);
  return values[base] + (values[base + 1] - values[base]) * (index - base);
}

/** 中心から見て指定した角度にある、線路上の道のり */
export function getDistanceAtAngle(track: Track, angle: number): number {
  const start = track.angles[0];
  const target = start + ((((angle - start) % TURN) + TURN) % TURN);
  return interpolate(
    track.distances,
    findFractionalIndex(track.angles, target),
  );
}

/** 線路上の道のりを、点の番号 (小数) にする。1周を超えても、負でもよい */
export const getTrackIndex = (track: Track, distance: number): number =>
  findFractionalIndex(
    track.distances,
    ((distance % track.length) + track.length) % track.length,
  );

/** 線路上の道のりから位置を求める。1周を超えても、負でもよい */
export function getPointAtDistance(track: Track, distance: number): Point {
  const index = getTrackIndex(track, distance);
  const base = Math.min(Math.floor(index), track.points.length - 2);
  const [startX, startY] = track.points[base];
  const [endX, endY] = track.points[base + 1];
  const amount = index - base;
  return [
    startX + (endX - startX) * amount,
    startY + (endY - startY) * amount,
  ];
}

/** 最も近い点の番号 */
function findNearestIndex(ring: readonly Point[], [x, y]: Point): number {
  let nearest = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  ring.forEach(([ringX, ringY], index) => {
    const distance = Math.hypot(ringX - x, ringY - y);
    if (distance < nearestDistance) {
      nearest = index;
      nearestDistance = distance;
    }
  });
  return nearest;
}

/** 点と文字をすべて囲む範囲 */
export function getBounds(
  points: readonly Point[],
  padding: number,
  stations: readonly StationMark[],
): Rect {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  const include = (x: number, y: number) => {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  };
  for (const [x, y] of points) {
    include(x - padding, y - padding);
    include(x + padding, y + padding);
  }
  for (const { rect } of stations) {
    const { x, y, width, height } = rect;
    include(x, y);
    include(x + width, y + height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** 路線のデータから、線路と駅の位置を作る */
function createDialBase(
  route: (typeof routeData.routes)[number],
): DialBase {
  const meters = route.points as Point[];
  const horizontal = meters.map(([x]) => x);
  const vertical = meters.map(([, y]) => y);
  const scale =
    DIAL_SIZE /
    Math.sqrt(
      (Math.max(...horizontal) - Math.min(...horizontal)) *
        (Math.max(...vertical) - Math.min(...vertical)),
    );
  const smoothed = smoothRing(resampleRing(meters, SAMPLE_COUNT));
  const bottomStation = route.stations.find(
    ({ name }) => name === SIX_OCLOCK_STATIONS[route.id as RouteId],
  );
  const [pivotX, pivotY] = bottomStation
    ? getPivotAbove(smoothed, bottomStation)
    : findPivot(smoothed);
  /** 中心からの距離 (m) を、文字盤の単位にする */
  const toDial = (x: number, y: number): Point => [
    (x - pivotX) * scale,
    (y - pivotY) * scale,
  ];
  const centerline = smoothed.map(([x, y]) => toDial(x, y));
  const normals = getOutwardNormals(centerline);
  const { laneWidth } = DIAL_UNITS;
  return {
    id: route.id as RouteId,
    pivot: [pivotX, pivotY],
    scale,
    centerline,
    outerTrack: createTrack(centerline, normals, laneWidth / 2),
    innerTrack: createTrack(centerline, normals, -laneWidth / 2),
    sites: route.stations.map(({ name, x, y }) => {
      const index = findNearestIndex(centerline, toDial(x, y));
      return {
        name,
        index,
        position: centerline[index],
        normal: normals[index],
      };
    }),
  };
}

const DIAL_BASES: readonly DialBase[] =
  routeData.routes.map(createDialBase);
/** 立体で見せる路線 */
export const RELIEF_DIAL = DIAL_BASES[0];
const dialsByStyle = new Map<StationStyle, readonly Dial[]>();

/** 駅名の見せ方に合わせて配置した文字盤。見せ方ごとに一度だけ計算する */
export function getDials(style: StationStyle): readonly Dial[] {
  const cached = dialsByStyle.get(style);
  if (cached) return cached;
  const dials = DIAL_BASES.map((base): Dial => {
    const { id, sites, centerline } = base;
    const stations = placeStationLabels(id, sites, centerline, style);
    return {
      ...base,
      stations,
      bounds: getBounds(centerline, DIAL_UNITS.bandWidth / 2, stations),
    };
  });
  dialsByStyle.set(style, dials);
  return dials;
}

interface PlacedDial {
  dial: Dial;
  /** 文字盤の中心の画面上の位置 */
  originX: number;
  originY: number;
  /** 文字盤の1単位の画素数 */
  scale: number;
  area: Rect;
}

/** 画面の端と、文字盤どうしの間の余白 */
const MARGIN_RATIO = 0.05;
const DIAL_GAP = 8;

/** 並び順を保ったまま、文字盤を縦の列に分ける方法をすべて挙げる */
function listColumns(dials: readonly Dial[]): Dial[][][] {
  if (dials.length === 0) return [[]];
  return dials.flatMap((_, index) =>
    listColumns(dials.slice(index + 1)).map((rest) => [
      dials.slice(0, index + 1),
      ...rest,
    ]),
  );
}

/** 間隔を挟んで並べたときの長さ */
const sumWithGaps = (lengths: readonly number[]) =>
  lengths.reduce(
    (total, length) => total + length,
    DIAL_GAP * (lengths.length - 1),
  );

/** 縦の列に分けた文字盤の、列ごとの幅と高さ */
const measureColumns = (columns: readonly Dial[][]) =>
  columns.map((dials) => ({
    dials,
    width: Math.max(...dials.map(({ bounds }) => bounds.width)),
    height: sumWithGaps(dials.map(({ bounds }) => bounds.height)),
  }));

/** 選んだ文字盤を、同じ縮尺で最も大きく見えるように並べる */
export function placeDials(
  width: number,
  height: number,
  routeMode: RouteMode,
  stationStyle: StationStyle,
): PlacedDial[] {
  const dials = getDials(stationStyle).filter(
    ({ id }) => routeMode === "all" || routeMode === id,
  );
  const margin = Math.min(width, height) * MARGIN_RATIO;
  const [{ columns, contentWidth, scale }] = listColumns(dials)
    .map((candidate) => {
      const columns = measureColumns(candidate);
      const contentWidth = sumWithGaps(
        columns.map((column) => column.width),
      );
      const contentHeight = Math.max(
        ...columns.map((column) => column.height),
      );
      const scale = Math.min(
        (width - margin * 2) / contentWidth,
        (height - margin * 2) / contentHeight,
      );
      return { columns, contentWidth, scale };
    })
    .sort((first, second) => second.scale - first.scale);

  let columnX = (width - contentWidth * scale) / 2;
  return columns.flatMap((column) => {
    const centerX = columnX + (column.width * scale) / 2;
    columnX += (column.width + DIAL_GAP) * scale;
    let y = (height - column.height * scale) / 2;
    return column.dials.map((dial) => {
      const { bounds } = dial;
      const area: Rect = {
        x: centerX - (bounds.width * scale) / 2,
        y,
        width: bounds.width * scale,
        height: bounds.height * scale,
      };
      y += area.height + DIAL_GAP * scale;
      return {
        dial,
        scale,
        originX: area.x - bounds.x * scale,
        originY: area.y - bounds.y * scale,
        area,
      };
    });
  });
}
