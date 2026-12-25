import { FRAME_RATE } from "../constants/parameters";

const FRAME_MS = 1000 / FRAME_RATE;
/** フレーム数と周期を比べるときの、浮動小数の誤差の許容幅 */
const EPSILON_MS = 1e-6;
/** タブが裏にあった後などに、一度に進める時間の上限 */
const MAX_STEP_MS = 100;

/** 周期ms×ループ数を、録画するフレーム数にする */
export function getLoopFrameCount(cycleMs: number, loops: number): number {
  return Math.round((cycleMs * loops * FRAME_RATE) / 1000);
}

/**
 * 絵の時刻を進める時計。普段は実時間、録画中は録画したフレーム数で進む。
 * 周期の終わりに達したかどうかも、この時刻で決める
 */
export class SketchClock {
  isPaused = false;
  private timeMs = 0;
  private cycleStartMs = 0;
  private cycleMs: number;
  private recordStartMs = 0;

  constructor(cycleMs: number) {
    this.cycleMs = cycleMs;
  }

  /** 周期の先頭からの経過時刻 */
  get cycleTimeMs(): number {
    return this.timeMs - this.cycleStartMs;
  }

  /** 周期内の位置 (0以上1未満) */
  get phase(): number {
    const ratio = this.cycleTimeMs / this.cycleMs;
    return Math.max(0, ratio - Math.floor(ratio));
  }

  /** 周期の長さを変える。絵が飛ばないように、周期内の位置は保つ */
  setCycleMs(cycleMs: number): void {
    if (cycleMs === this.cycleMs) return;
    const phase = this.phase;
    this.cycleMs = cycleMs;
    this.cycleStartMs = this.timeMs - phase * cycleMs;
  }

  /** 周期内の経過時刻を直接指定する */
  seek(cycleTimeMs: number): void {
    this.cycleStartMs = this.timeMs - cycleTimeMs;
  }

  /** 周期内の位置 (0〜1) を直接指定する */
  seekPhase(phase: number): void {
    this.seek(phase * this.cycleMs);
  }

  /** 録画の1フレーム目を、今の時刻に合わせる */
  beginRecording(): void {
    this.recordStartMs = this.timeMs;
    this.isPaused = false;
  }

  /** 実時間で進める。終えた周期の数を返す */
  advance(deltaMs: number): number {
    if (this.isPaused) return 0;
    this.timeMs += Math.min(MAX_STEP_MS, Math.max(0, deltaMs));
    return this.completeCycles();
  }

  /** 録画したフレーム数から時刻を決める。終えた周期の数を返す */
  advanceToFrame(frameIndex: number): number {
    this.timeMs = this.recordStartMs + frameIndex * FRAME_MS;
    return this.completeCycles();
  }

  /** 終えた周期の分だけ、周期の先頭を進める */
  private completeCycles(): number {
    const completed = Math.floor(
      (this.cycleTimeMs + EPSILON_MS) / this.cycleMs,
    );
    if (completed <= 0) return 0;
    this.cycleStartMs += completed * this.cycleMs;
    return completed;
  }
}
