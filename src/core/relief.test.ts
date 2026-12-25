import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMETERS } from "../constants/parameters";
import { RELIEF_DIAL, getDistanceAtAngle } from "./railway";
import {
  TERRAIN_LAYERS,
  TRACK_ELEVATIONS,
  createProjection,
  getElevationAtDistance,
  getReliefView,
  placeRelief,
} from "./relief";

/** 駅のある地点の標高 */
const getStationElevation = (name: string) => {
  const site = RELIEF_DIAL.sites.find((other) => other.name === name);
  return TRACK_ELEVATIONS[site?.index ?? 0];
};

describe("relief", () => {
  it("真上から見て回転しなければ、平面の文字盤と同じ位置になる", () => {
    const { project } = createProjection({
      reliefYaw: 0,
      reliefTilt: 90,
      reliefHeight: 30,
    });
    const [x, y] = project([12, -34], 5);
    expect(x).toBeCloseTo(12);
    expect(y).toBeCloseTo(-34);
  });

  it("高い場所ほど、画面の上に来る", () => {
    const { project } = createProjection(DEFAULT_PARAMETERS);
    expect(project([0, 0], 10)[1]).toBeLessThan(project([0, 0], 0)[1]);
  });

  it("新宿は台地の上、品川と東京は低地にある", () => {
    expect(getStationElevation("新宿")).toBeGreaterThan(30);
    expect(getStationElevation("品川")).toBeLessThan(8);
    expect(getStationElevation("東京")).toBeLessThan(8);
  });

  it("線路の標高は、1周しても途切れない", () => {
    const { outerTrack } = RELIEF_DIAL;
    const start = getElevationAtDistance(outerTrack, 0);
    expect(
      getElevationAtDistance(outerTrack, outerTrack.length - 1e-6),
    ).toBeCloseTo(start, 2);
    for (let step = 0; step < 720; step++) {
      const distance = getDistanceAtAngle(
        outerTrack,
        (step / 360) * Math.PI,
      );
      const elevation = getElevationAtDistance(outerTrack, distance);
      expect(elevation).toBeGreaterThan(0);
      expect(elevation).toBeLessThan(45);
    }
  });

  it("地形の層は、低い順に並ぶ", () => {
    TERRAIN_LAYERS.slice(1).forEach(({ elevation }, index) => {
      expect(elevation).toBeGreaterThan(TERRAIN_LAYERS[index].elevation);
    });
  });

  it("どの向きでも、画面に収まり、駅名が重ならない", () => {
    for (const reliefYaw of [0, 60, -135]) {
      for (const reliefTilt of [30, 60]) {
        const view = getReliefView(
          { ...DEFAULT_PARAMETERS, reliefYaw, reliefTilt },
          false,
        );
        const { originX, originY, scale } = placeRelief(390, 844, view);
        const { x, y, width, height } = view.bounds;
        expect(originX + x * scale).toBeGreaterThanOrEqual(0);
        expect(originY + y * scale).toBeGreaterThanOrEqual(0);
        expect(originX + (x + width) * scale).toBeLessThanOrEqual(390);
        expect(originY + (y + height) * scale).toBeLessThanOrEqual(844);
        view.stations.forEach(({ rect: a }, index) => {
          for (const { rect: b } of view.stations.slice(index + 1)) {
            expect(
              a.x + a.width <= b.x ||
                b.x + b.width <= a.x ||
                a.y + a.height <= b.y ||
                b.y + b.height <= a.y,
            ).toBe(true);
          }
        });
      }
    }
  });
});
