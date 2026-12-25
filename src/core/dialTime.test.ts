import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMETERS } from "../constants/parameters";
import {
  DialTime,
  HALF_DAY_MS,
  formatDialTime,
  getHandAngles,
  toDialMs,
} from "./dialTime";

const HOUR_MS = HALF_DAY_MS / 12;
const now = new Date(2026, 11, 25, 15, 30, 0);
const live = { ...DEFAULT_PARAMETERS, timeMode: "now" as const };
const run = { ...DEFAULT_PARAMETERS, timeMode: "run" as const };

describe("dialTime", () => {
  it("15時30分は、短針が105°、長針が180°を指す", () => {
    const dialMs = toDialMs(now);
    expect(dialMs).toBe(3.5 * HOUR_MS);
    const { hour, minute } = getHandAngles(dialMs);
    expect((hour * 180) / Math.PI).toBeCloseTo(105);
    expect((minute * 180) / Math.PI).toBeCloseTo(180);
  });

  it("12時台は0時ではなく12時と表す", () => {
    expect(formatDialTime(0)).toBe("12:00");
    expect(formatDialTime(3.5 * HOUR_MS)).toBe("3:30");
  });

  it("現在時刻では、右回りに走ってから実際の時刻に合う", () => {
    const time = new DialTime(live, () => now);
    let previous = time.current;
    for (let frame = 0; frame < 300; frame++) {
      time.advance(1000 / 60, live);
      expect(time.current).toBeGreaterThanOrEqual(previous);
      previous = time.current;
    }
    expect(time.current).toBe(toDialMs(now));
  });

  it("早回しは、1周期で12時間進んで12時に戻る", () => {
    const time = new DialTime(run);
    time.seek(0);
    time.beginRecording();
    const frames = (run.cycleMs * 60) / 1000;
    time.advanceToFrame(frames / 4, run);
    expect(time.current).toBeCloseTo(3 * HOUR_MS, 0);
    time.advanceToFrame(frames, run);
    expect(time.current).toBeCloseTo(0, 0);
  });

  it("現在時刻の録画は、フレーム数だけで進む", () => {
    const time = new DialTime(live, () => now);
    time.seek(HOUR_MS);
    time.beginRecording();
    time.advanceToFrame(600, live);
    expect(time.current).toBeCloseTo(HOUR_MS + 10_000);
  });

  it("早回しに切り替えても、時刻は飛ばない", () => {
    const time = new DialTime(live, () => now);
    time.seek(5 * HOUR_MS);
    time.advance(0, run);
    expect(time.current).toBeCloseTo(5 * HOUR_MS, 0);
  });
});
