import { describe, expect, it } from "vitest";
import {
  DIALS,
  DIAL_UNITS,
  getBacktrack,
  getDistanceAtAngle,
  getInnerPoint,
  getLabelRect,
  getPointAtDistance,
  getRectClearance,
  placeDials,
} from "./railway";

const TURN = Math.PI * 2;

describe("railway", () => {
  it("山手線は30駅、大阪環状線は19駅、名城線は28駅ある", () => {
    expect(DIALS.map(({ id, stations }) => [id, stations.length])).toEqual(
      [
        ["yamanote", 30],
        ["osaka", 19],
        ["meijo", 28],
      ],
    );
  });

  it("中心から見て、線路が逆向きに戻らない", () => {
    for (const { centerline } of DIALS) {
      expect(getBacktrack(centerline, [0, 0])).toBeLessThan(1e-6);
    }
  });

  it("山手線では、大崎が6時の方向にある", () => {
    const osaki = DIALS[0].stations.find(({ name }) => name === "大崎");
    expect(osaki?.position[0]).toBeCloseTo(0);
    expect(osaki?.position[1]).toBeGreaterThan(0);
  });

  it("先頭車は、どの時刻でも中心から見て正しい角度にいる", () => {
    for (const { innerTrack, outerTrack } of DIALS) {
      for (const track of [innerTrack, outerTrack]) {
        for (let step = 0; step < 720; step++) {
          const angle = (step / 720) * TURN;
          const [x, y] = getPointAtDistance(
            track,
            getDistanceAtAngle(track, angle),
          );
          const difference = Math.atan2(x, -y) - angle;
          const wrapped =
            difference - Math.round(difference / TURN) * TURN;
          // 1分は6°。その1/20未満のずれなら読み違えない
          expect((Math.abs(wrapped) * 180) / Math.PI).toBeLessThan(0.3);
        }
      }
    }
  });

  it("駅名は、ほかの駅名にも線路にも重ならない", () => {
    for (const { stations, centerline } of DIALS) {
      const rects = stations.map(getLabelRect);
      rects.forEach((a, index) => {
        expect(getRectClearance(centerline, a)).toBeGreaterThan(
          DIAL_UNITS.bandWidth / 2,
        );
        for (const b of rects.slice(index + 1)) {
          expect(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
          ).toBe(true);
        }
      });
    }
  });

  it("数字は正しい角度のまま、線路から指定した距離を空ける", () => {
    for (const dial of DIALS) {
      for (let hour = 1; hour <= 12; hour++) {
        const angle = (hour / 12) * TURN;
        const [x, y] = getInnerPoint(dial, angle, 9.5);
        expect(Math.sin(Math.atan2(x, -y) - angle)).toBeCloseTo(0);
        expect(Math.cos(Math.atan2(x, -y) - angle)).toBeCloseTo(1);
        const clearance = Math.min(
          ...dial.centerline.map(([lineX, lineY]) =>
            Math.hypot(lineX - x, lineY - y),
          ),
        );
        expect(clearance).toBeGreaterThan(9.4);
      }
    }
  });

  it("縦長・横長・正方形の画面で、線路も駅名も画面に収まる", () => {
    for (const [width, height] of [
      [390, 844],
      [1920, 1080],
      [1000, 1000],
      [844, 390],
    ]) {
      for (const mode of ["all", "yamanote", "osaka", "meijo"] as const) {
        const placed = placeDials(width, height, mode);
        expect(placed).toHaveLength(mode === "all" ? 3 : 1);
        for (const { area, dial, originX, originY, scale } of placed) {
          expect(area.x).toBeGreaterThanOrEqual(0);
          expect(area.y).toBeGreaterThanOrEqual(0);
          expect(area.x + area.width).toBeLessThanOrEqual(width + 0.01);
          expect(area.y + area.height).toBeLessThanOrEqual(height + 0.01);
          const half = DIAL_UNITS.bandWidth / 2;
          for (const [x, y] of dial.centerline) {
            expect(originX + (x - half) * scale).toBeGreaterThanOrEqual(0);
            expect(originY + (y - half) * scale).toBeGreaterThanOrEqual(0);
          }
        }
        placed.forEach(({ area: first }, index) => {
          for (const { area: second } of placed.slice(index + 1)) {
            expect(
              first.x + first.width <= second.x ||
                first.y + first.height <= second.y,
            ).toBe(true);
          }
        });
      }
    }
  });
});
