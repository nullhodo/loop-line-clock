export type Point = [number, number];

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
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
