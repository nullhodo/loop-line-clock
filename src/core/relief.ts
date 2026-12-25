import terrainData from "../data/terrain.json";
import type { SketchParameters } from "../types/sketch";
import { DIAL_UNITS, type Point, type Rect } from "./geometry";
import {
  type DialBase,
  RELIEF_DIAL,
  getBounds,
  getOutwardNormals,
  getTrackIndex,
} from "./railway";
import { type StationMark, placeStationLabels } from "./stationLabels";

/** 地形より線路を高くする量と、台の厚み (文字盤の単位) */
export const TRACK_RISE = 1;
export const PLATE_THICKNESS = 2.4;
/** 水面の高さ (m)。0mの陸より低くして、岸を見せる */
export const WATER_ELEVATION = -2;
const MARGIN_RATIO = 0.04;

/** 見る向きを決めるパラメータ */
type ViewParameters = Pick<
  SketchParameters,
  "reliefYaw" | "reliefTilt" | "reliefHeight" | "stationStyle"
>;

/** 斜め上から平行に見下ろす投影 */
export interface Projection {
  yaw: number;
  /** 地面の奥行きと、高さが画面に出る割合 */
  depthScale: number;
  heightScale: number;
  /** 標高 (m) を文字盤の単位の高さにする */
  toHeight: (elevation: number) => number;
  project: (point: Point, height: number) => Point;
}

/** 見る向きと高さの強調から、投影を作る */
export function createProjection({
  reliefYaw,
  reliefTilt,
  reliefHeight,
}: Pick<
  ViewParameters,
  "reliefYaw" | "reliefTilt" | "reliefHeight"
>): Projection {
  const yaw = (reliefYaw * Math.PI) / 180;
  const tilt = (reliefTilt * Math.PI) / 180;
  const cosine = Math.cos(yaw);
  const sine = Math.sin(yaw);
  const depthScale = Math.sin(tilt);
  const heightScale = Math.cos(tilt);
  return {
    yaw,
    depthScale,
    heightScale,
    toHeight: (elevation) => elevation * RELIEF_DIAL.scale * reliefHeight,
    project: ([x, y], height) => [
      x * cosine - y * sine,
      (x * sine + y * cosine) * depthScale - height * heightScale,
    ],
  };
}

/** 路線の中央からの距離 (m) の輪を、文字盤の単位にする */
const toDialRing = (ring: number[][]): Point[] =>
  ring.map(([x, y]) => [
    (x - RELIEF_DIAL.pivot[0]) * RELIEF_DIAL.scale,
    (y - RELIEF_DIAL.pivot[1]) * RELIEF_DIAL.scale,
  ]);

export const PLATE_RING = toDialRing(terrainData.plate);
/** 低い順に並ぶ、等高線で切った地形の層 */
export const TERRAIN_LAYERS = terrainData.layers.map(
  ({ elevation, rings }) => ({ elevation, rings: rings.map(toDialRing) }),
);

const PROFILE = terrainData.track;

/** 線路の点の番号 (小数) から、標高 (m) を求める */
function getElevationAtIndex(index: number): number {
  const position =
    (index / RELIEF_DIAL.centerline.length) * PROFILE.length;
  const base = Math.floor(position);
  const start = PROFILE[base % PROFILE.length];
  const end = PROFILE[(base + 1) % PROFILE.length];
  return start + (end - start) * (position - base);
}

/** 線路の各点の標高 (m) */
export const TRACK_ELEVATIONS = RELIEF_DIAL.centerline.map((_, index) =>
  getElevationAtIndex(index),
);
export const MEAN_ELEVATION =
  TRACK_ELEVATIONS.reduce((total, value) => total + value, 0) /
  TRACK_ELEVATIONS.length;

/** 線路上の道のりから、標高 (m) を求める */
export const getElevationAtDistance = (
  track: DialBase["outerTrack"],
  distance: number,
): number => getElevationAtIndex(getTrackIndex(track, distance));

interface ReliefView {
  projection: Projection;
  stations: StationMark[];
  bounds: Rect;
}

/** 投影した線路と駅に合わせて、駅名を重ならないように置く */
function placeReliefLabels(
  { project, toHeight }: Projection,
  style: ViewParameters["stationStyle"],
): StationMark[] {
  const { centerline, sites, id } = RELIEF_DIAL;
  const ring = centerline.map((point, index) =>
    project(point, toHeight(TRACK_ELEVATIONS[index]) + TRACK_RISE),
  );
  const normals = getOutwardNormals(ring);
  return placeStationLabels(
    id,
    sites.map(({ name, index }) => ({
      name,
      index,
      position: ring[index],
      normal: normals[index],
    })),
    ring,
    style,
  );
}

/** 前に置いた駅名を、駅からの位置関係を保ったまま新しい向きに移す */
function moveLabels(
  { project, toHeight }: Projection,
  stations: readonly StationMark[],
): StationMark[] {
  const positions = new Map(
    RELIEF_DIAL.sites.map(({ name, position, index }) => [
      name,
      project(position, toHeight(TRACK_ELEVATIONS[index]) + TRACK_RISE),
    ]),
  );
  return stations.map((station) => {
    const position = positions.get(station.name) ?? station.position;
    const deltaX = position[0] - station.position[0];
    const deltaY = position[1] - station.position[1];
    return {
      ...station,
      position,
      label: [station.label[0] + deltaX, station.label[1] + deltaY],
      rect: {
        ...station.rect,
        x: station.rect.x + deltaX,
        y: station.rect.y + deltaY,
      },
    };
  });
}

let settled: {
  key: string;
  style: ViewParameters["stationStyle"];
  stations: StationMark[];
} | null = null;

/** 向きに合わせた見え方を求める。isMovingの間は、重い駅名の配置をやり直さない */
export function getReliefView(
  parameters: ViewParameters,
  isMoving: boolean,
): ReliefView {
  const { reliefYaw, reliefTilt, reliefHeight, stationStyle } = parameters;
  const projection = createProjection(parameters);
  const key = [reliefYaw, reliefTilt, reliefHeight, stationStyle].join();
  let stations: StationMark[];
  if (isMoving && settled?.style === stationStyle && settled.key !== key) {
    stations = moveLabels(projection, settled.stations);
  } else {
    if (settled?.key !== key) {
      settled = {
        key,
        style: stationStyle,
        stations: placeReliefLabels(projection, stationStyle),
      };
    }
    stations = settled.stations;
  }
  const { project, toHeight } = projection;
  const outline = [
    ...PLATE_RING.map((point) =>
      project(point, toHeight(WATER_ELEVATION) - PLATE_THICKNESS),
    ),
    ...TERRAIN_LAYERS.flatMap(({ elevation, rings }) =>
      rings.flatMap((ring) =>
        ring.map((point) => project(point, toHeight(elevation))),
      ),
    ),
  ];
  return { projection, stations, bounds: getBounds(outline, 0, stations) };
}

/** 画面の中央に、収まる最大の大きさで置く */
export function placeRelief(
  width: number,
  height: number,
  { bounds }: ReliefView,
): { originX: number; originY: number; scale: number } {
  const margin = Math.min(width, height) * MARGIN_RATIO;
  const scale = Math.min(
    (width - margin * 2) / bounds.width,
    (height - margin * 2) / bounds.height,
  );
  return {
    scale,
    originX: width / 2 - (bounds.x + bounds.width / 2) * scale,
    originY: height / 2 - (bounds.y + bounds.height / 2) * scale,
  };
}

/** 線路の帯の、外側の縁と内側の縁 */
export const BAND_EDGES: readonly [Point[], Point[]] = [1, -1].map(
  (side) =>
    RELIEF_DIAL.centerline.map(([x, y], index): Point => {
      const [outerX, outerY] = RELIEF_DIAL.outerTrack.points[index];
      const amount = (DIAL_UNITS.bandWidth / DIAL_UNITS.laneWidth) * side;
      return [x + (outerX - x) * amount, y + (outerY - y) * amount];
    }),
) as [Point[], Point[]];
