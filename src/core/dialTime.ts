import type { SketchParameters } from "../types/sketch";
import { SketchClock } from "./clock";

export const HALF_DAY_MS = 12 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const FRAME_MS = 1000 / 60;
/** 現在時刻へ合わせるときに、電車が走る時間 */
const CATCH_UP_MS = 3500;

/** 0以上periodMs未満に折り返す */
const wrap = (value: number, periodMs: number) =>
  ((value % periodMs) + periodMs) % periodMs;

/** 日時を、文字盤の12時からの経過時間 (ms) にする */
export function toDialMs(date: Date): number {
  return wrap(
    date.getTime() - date.getTimezoneOffset() * 60_000,
    HALF_DAY_MS,
  );
}

/** 文字盤の時刻から、短針と長針の角度 (12時から右回りのラジアン) を求める */
export function getHandAngles(dialMs: number): {
  hour: number;
  minute: number;
} {
  return {
    hour: (wrap(dialMs, HALF_DAY_MS) / HALF_DAY_MS) * Math.PI * 2,
    minute: (wrap(dialMs, HOUR_MS) / HOUR_MS) * Math.PI * 2,
  };
}

/** 文字盤の時刻を「10:08」の形にする */
export function formatDialTime(dialMs: number): string {
  const minutes = Math.floor(wrap(dialMs, HALF_DAY_MS) / 60_000);
  const hour = Math.floor(minutes / 60) || 12;
  return `${hour}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * 文字盤が指す時刻を決める。早回しでは1周期で12時間進み、
 * 現在時刻では実際の時刻に合わせる。ずれているときは、右回りに走って追いつく
 */
export class DialTime {
  readonly cycle: SketchClock;
  private dialMs: number;
  private timeMode: SketchParameters["timeMode"];
  /** 追いつくまでに走る残りの時間。文字盤の時刻で数える */
  private catchUpGapMs = HOUR_MS;
  private catchUpElapsedMs = 0;
  private recordStartDialMs = 0;

  constructor(
    parameters: SketchParameters,
    private readonly getNow: () => Date = () => new Date(),
  ) {
    this.cycle = new SketchClock(parameters.cycleMs);
    this.timeMode = parameters.timeMode;
    this.dialMs =
      this.timeMode === "now"
        ? wrap(toDialMs(getNow()) - HOUR_MS, HALF_DAY_MS)
        : 0;
  }

  /** 文字盤が指す時刻。12時からの経過時間で表す */
  get current(): number {
    return this.dialMs;
  }

  get isPaused(): boolean {
    return this.cycle.isPaused;
  }

  /** 止める、または動かす。現在時刻では、動かすと今の時刻まで走る */
  setPaused(isPaused: boolean): void {
    if (this.cycle.isPaused && !isPaused) this.beginCatchUp();
    this.cycle.isPaused = isPaused;
  }

  /** 指定した時刻に移る */
  seek(dialMs: number): void {
    this.dialMs = wrap(dialMs, HALF_DAY_MS);
    this.catchUpGapMs = 0;
    this.alignCycle();
  }

  /** 録画の1フレーム目を、今の時刻に合わせる */
  beginRecording(): void {
    this.catchUpGapMs = 0;
    this.recordStartDialMs = this.dialMs;
    this.cycle.beginRecording();
  }

  /** 録画の後、実際の時刻に合わせ直す */
  endRecording(): void {
    this.beginCatchUp();
  }

  /** 実時間で進める。終えた周期の数を返す */
  advance(deltaMs: number, parameters: SketchParameters): number {
    this.syncParameters(parameters);
    if (this.isPaused) return 0;
    const completedCycles = this.cycle.advance(deltaMs);
    if (this.timeMode === "run") {
      this.dialMs = this.cycle.phase * HALF_DAY_MS;
      return completedCycles;
    }
    this.catchUpElapsedMs += deltaMs;
    const progress = Math.min(1, this.catchUpElapsedMs / CATCH_UP_MS);
    if (progress >= 1) this.catchUpGapMs = 0;
    const eased = progress * progress * (3 - 2 * progress);
    this.dialMs = wrap(
      toDialMs(this.getNow()) - this.catchUpGapMs * (1 - eased),
      HALF_DAY_MS,
    );
    return completedCycles;
  }

  /** 録画したフレーム数から時刻を決める。終えた周期の数を返す */
  advanceToFrame(
    frameIndex: number,
    parameters: SketchParameters,
  ): number {
    this.syncParameters(parameters);
    const completedCycles = this.cycle.advanceToFrame(frameIndex);
    this.dialMs =
      this.timeMode === "run"
        ? this.cycle.phase * HALF_DAY_MS
        : wrap(
            this.recordStartDialMs + frameIndex * FRAME_MS,
            HALF_DAY_MS,
          );
    return completedCycles;
  }

  /** 進み方や周期が変わっていたら、今の時刻から続ける */
  private syncParameters({ timeMode, cycleMs }: SketchParameters): void {
    this.cycle.setCycleMs(cycleMs);
    if (timeMode === this.timeMode) return;
    this.timeMode = timeMode;
    this.beginCatchUp();
    this.alignCycle();
    this.recordStartDialMs = this.dialMs;
  }

  /** 早回しの周期を、今の時刻に合わせる */
  private alignCycle(): void {
    if (this.timeMode !== "run") return;
    this.cycle.seekPhase(this.dialMs / HALF_DAY_MS);
  }

  /** 今の時刻から、実際の時刻に向けて走り始める */
  private beginCatchUp(): void {
    this.catchUpGapMs = wrap(
      toDialMs(this.getNow()) - this.dialMs,
      HALF_DAY_MS,
    );
    this.catchUpElapsedMs = 0;
  }
}
