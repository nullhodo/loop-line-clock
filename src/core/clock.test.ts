import { describe, expect, it } from "vitest";
import { SketchClock, getLoopFrameCount } from "./clock";

describe("clock", () => {
  it("周期とループ数から、録画するフレーム数を求める", () => {
    expect(getLoopFrameCount(12000, 1)).toBe(720);
    expect(getLoopFrameCount(2500, 3)).toBe(450);
    expect(getLoopFrameCount(2010, 1)).toBe(121);
  });

  it("指定したループ数の録画中に、周期の境目をちょうど (回数 - 1) 回通る", () => {
    for (const cycleMs of [2000, 7500, 12000]) {
      const clock = new SketchClock(cycleMs);
      clock.advance(37);
      clock.seek(0);
      clock.beginRecording();
      let boundaries = 0;
      const frames = getLoopFrameCount(cycleMs, 4);
      for (let frame = 0; frame < frames; frame++) {
        boundaries += clock.advanceToFrame(frame);
      }
      expect(boundaries).toBe(3);
      expect(clock.advanceToFrame(frames)).toBe(1);
      expect(clock.phase).toBeCloseTo(0);
    }
  });

  it("周期の長さを変えても、周期内の位置は変わらない", () => {
    const clock = new SketchClock(10000);
    clock.seek(2500);
    clock.setCycleMs(4000);
    expect(clock.phase).toBeCloseTo(0.25);
  });

  it("止めている間は進まない", () => {
    const clock = new SketchClock(10000);
    clock.isPaused = true;
    clock.advance(50);
    expect(clock.phase).toBe(0);
  });
});
