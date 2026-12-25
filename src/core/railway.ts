import routeData from "../data/routes.json";
import type { RouteId, RouteMode } from "../types/sketch";

export type Point = [number, number];

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 1本の線路。点は右回りに並び、最後の点は最初の点と同じ位置になる */
interface Track {
  points: Point[];
  /** 最初の点からの道のり */
  distances: number[];
  /** 中心から見た角度。12時から右回りで、必ず増えていく */
  angles: number[];
  length: number;
}

export interface StationMark {
  name: string;
  position: Point;
  label: Point;
  align: "left" | "center" | "right";
}

/** 1路線ぶんの文字盤。中心が原点で、路線の縦横の相乗平均を100とする */
export interface Dial {
  id: RouteId;
  centerline: Point[];
  /** 長針の電車が走る、外側の線路 */
  outerTrack: Track;
  /** 短針の電車が走る、内側の線路 */
  innerTrack: Track;
  stations: StationMark[];
  bounds: Rect;
}

/** 文字盤の単位での寸法 */
export const DIAL_UNITS = {
  laneWidth: 2.9,
  bandWidth: 6.6,
  carLength: 6.2,
  carGap: 0.55,
  carWidth: 2.3,
  carOutline: 0.5,
  stationRadius: 0.75,
  stationFont: 2.35,
  labelGap: 1.4,
};

const DIAL_SIZE = 100;
const SAMPLE_COUNT = 1440;
const SMOOTHING_RADIUS = 4;
/** 線路の向きを求めるときに、前後に見る点の数 */
const NORMAL_REACH = 6;
const PIVOT_STEP_METERS = 100;
const PIVOT_RANGE_METERS = 2000;
/** 駅名を線路の横に置くか、上下に置くかの境目 */
const SIDE_LABEL_THRESHOLD = 0.35;
/** 駅名どうしの横の間隔 */
const LABEL_SPACING = 0.6;
/** 駅名をずらす刻みと、外側へ・線路に沿ってずらす回数の上限 */
const LABEL_STEP = 0.25;
const LABEL_MAX_OUTWARD = 60;
const LABEL_MAX_SLIDE = 20;
const SLIDE_COST = 0.5;
const ALIGN_COST = 0.8;
/** 駅名と線路の中央の間に空ける距離 */
const LABEL_CLEARANCE = 4;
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
  { innerTrack, centerline }: Dial,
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
function getOutwardNormals(ring: readonly Point[]): Point[] {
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

/** 線路上の道のりから位置を求める。1周を超えても、負でもよい */
export function getPointAtDistance(track: Track, distance: number): Point {
  const wrapped =
    ((distance % track.length) + track.length) % track.length;
  const index = findFractionalIndex(track.distances, wrapped);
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

/** 駅名の文字が占める範囲 */
export function getLabelRect({ name, label, align }: StationMark): Rect {
  const { stationFont } = DIAL_UNITS;
  const width = name.length * stationFont;
  const start = { left: 0, center: -width / 2, right: -width }[align];
  return {
    x: label[0] + start,
    y: label[1] - stationFont * 0.6,
    width,
    height: stationFont * 1.2,
  };
}

/** 2つの範囲が、spacingより近いか */
const isTooClose = (first: Rect, second: Rect, spacing: number) =>
  first.x < second.x + second.width + spacing &&
  second.x < first.x + first.width + spacing &&
  first.y < second.y + second.height &&
  second.y < first.y + first.height;

/** 範囲から、最も近い線路の中央までの距離 */
export function getRectClearance(
  ring: readonly Point[],
  { x, y, width, height }: Rect,
): number {
  let clearance = Number.POSITIVE_INFINITY;
  for (const [ringX, ringY] of ring) {
    const deltaX = Math.max(x - ringX, 0, ringX - x - width);
    const deltaY = Math.max(y - ringY, 0, ringY - y - height);
    clearance = Math.min(clearance, Math.hypot(deltaX, deltaY));
  }
  return clearance;
}

interface LabelCandidate {
  outward: number;
  slide: number;
  /** 線路の向きから決めた揃え方を使うか。使わないときは、駅から横へ伸ばす */
  isPreferredAlign: boolean;
  cost: number;
}

/** 駅名の置き方の候補を、元の位置に近い順に並べる */
function listLabelCandidates(): LabelCandidate[] {
  const candidates: LabelCandidate[] = [];
  for (let step = 0; step <= LABEL_MAX_OUTWARD; step++) {
    for (let side = -LABEL_MAX_SLIDE; side <= LABEL_MAX_SLIDE; side++) {
      for (const isPreferredAlign of [true, false]) {
        const outward = step * LABEL_STEP;
        const slide = side * LABEL_STEP;
        candidates.push({
          outward,
          slide,
          isPreferredAlign,
          // 縦に積まれないように、線路に沿ってずらすほうを優先する
          cost:
            outward +
            Math.abs(slide) * SLIDE_COST +
            (isPreferredAlign ? 0 : ALIGN_COST),
        });
      }
    }
  }
  return candidates.sort((first, second) => first.cost - second.cost);
}

const LABEL_CANDIDATES = listLabelCandidates();

/** 線路にもほかの駅名にも当たらない、最も近い場所へ駅名を移す */
function settleLabel(
  station: StationMark,
  [normalX, normalY]: Point,
  ring: readonly Point[],
  placed: readonly Rect[],
): Rect {
  const [baseX, baseY] = station.label;
  const preferredAlign = station.align;
  const sideAlign = normalX > 0 ? "left" : "right";
  for (const { outward, slide, isPreferredAlign } of LABEL_CANDIDATES) {
    station.align = isPreferredAlign ? preferredAlign : sideAlign;
    station.label = [
      baseX + normalX * outward - normalY * slide,
      baseY + normalY * outward + normalX * slide,
    ];
    const rect = getLabelRect(station);
    if (
      !placed.some((other) => isTooClose(rect, other, LABEL_SPACING)) &&
      getRectClearance(ring, rect) >= LABEL_CLEARANCE
    ) {
      return rect;
    }
  }
  station.align = preferredAlign;
  station.label = [baseX, baseY];
  return getLabelRect(station);
}

/** 点と文字をすべて囲む範囲 */
function getBounds(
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
  for (const station of stations) {
    const { x, y, width, height } = getLabelRect(station);
    include(x, y);
    include(x + width, y + height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** 路線のデータから文字盤を作る */
function createDial(route: (typeof routeData.routes)[number]): Dial {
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
  const { bandWidth, laneWidth, labelGap, stationFont } = DIAL_UNITS;

  const placedLabels: Rect[] = [];
  const stations = route.stations.map(({ name, x, y }): StationMark => {
    const index = findNearestIndex(centerline, toDial(x, y));
    const [positionX, positionY] = centerline[index];
    const [normalX, normalY] = normals[index];
    const align =
      normalX > SIDE_LABEL_THRESHOLD
        ? "left"
        : normalX < -SIDE_LABEL_THRESHOLD
          ? "right"
          : "center";
    const reach = bandWidth / 2 + labelGap;
    const station: StationMark = {
      name,
      position: centerline[index],
      align,
      label: [
        positionX + normalX * reach,
        positionY + normalY * (reach + stationFont / 2),
      ],
    };
    placedLabels.push(
      settleLabel(station, normals[index], centerline, placedLabels),
    );
    return station;
  });

  return {
    id: route.id as RouteId,
    centerline,
    outerTrack: createTrack(centerline, normals, laneWidth / 2),
    innerTrack: createTrack(centerline, normals, -laneWidth / 2),
    stations,
    bounds: getBounds(centerline, bandWidth / 2, stations),
  };
}

export const DIALS: readonly Dial[] = routeData.routes.map(createDial);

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
): PlacedDial[] {
  const dials = DIALS.filter(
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
