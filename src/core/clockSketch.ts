import p5 from "p5";
import initializeSvg from "p5.js-svg";
import { FRAME_RATE, SKETCH_NAME } from "../constants/parameters";
import type { SketchParameters } from "../types/sketch";
import { type ResolvedAppearance, resolveAppearance } from "./appearance";
import { DialRenderer } from "./dialRenderer";
import { DialTime } from "./dialTime";
import { VideoRecorder } from "./recorder";

initializeSvg(p5);

interface SketchCallbacks {
  getParameters: () => SketchParameters;
  /** 周期を1つ終えるたびに呼ぶ */
  onCycleEnd: () => void;
  onRecordProgress: (frameCount: number) => void;
  /** 指定したフレーム数を録画し終えたときに呼ぶ */
  onRecordTargetReached: () => void;
}

/** p5.js-svgが、canvas要素の代わりに使うもの */
interface SvgCanvas {
  svg: SVGElement;
  parentNode: { removeChild: (canvas: SvgCanvas) => void };
}

const MAX_PIXEL_DENSITY = 2;
/** 録画の経過を画面に伝える間隔 (フレーム) */
const PROGRESS_INTERVAL = 6;
const JPEG_QUALITY = 0.95;
/** 立体の向きが変わってから、駅名を置き直すまでの時間 */
const VIEW_SETTLE_MS = 250;

/** p5.js-svgは文字の縁の太さに拡大率を2重にかけるので、1回ぶんを打ち消す */
function fixTextOutlines(svg: SVGElement): void {
  for (const text of svg.querySelectorAll("text[stroke-width]")) {
    const scale = Number(
      /matrix\(([\d.e-]+)/.exec(
        text.getAttribute("transform") ?? "",
      )?.[1] ?? 1,
    );
    const width = Number(text.getAttribute("stroke-width"));
    text.setAttribute("stroke-width", String(width / scale));
  }
}

/** p5のインスタンスを持ち、時刻の管理と書き出しを受け持つ */
export class ClockSketch {
  readonly dialTime: DialTime;
  readonly recorder: VideoRecorder;
  private readonly instance: p5;
  private readonly renderer = new DialRenderer();
  /** 録画を始めたときの、昼か夜の見た目 */
  private recordedAppearance: ResolvedAppearance = "light";
  private viewKey = "";
  private viewChangedAt = Number.NEGATIVE_INFINITY;
  private canvas: HTMLCanvasElement | null = null;
  private recordTargetFrames: number | null = null;

  constructor(
    container: HTMLElement,
    private readonly callbacks: SketchCallbacks,
  ) {
    this.dialTime = new DialTime(callbacks.getParameters());
    this.recorder = new VideoRecorder(() => this.getCanvas());
    this.instance = new p5(this.define, container);
  }

  /** p5のsetupとdrawを定義する */
  private define = (p: p5) => {
    p.setup = () => {
      p.pixelDensity(
        Math.min(MAX_PIXEL_DENSITY, window.devicePixelRatio || 1),
      );
      const renderer = p.createCanvas(p.windowWidth, p.windowHeight);
      this.canvas = renderer.elt as HTMLCanvasElement;
      p.frameRate(FRAME_RATE);
      console.log(
        `[${SKETCH_NAME}] canvas ${p.width}x${p.height} density ${p.pixelDensity()}`,
      );
    };
    p.draw = () => this.drawFrame(p);
    p.windowResized = () => {
      // 録画中は、動画の解像度を保つ
      if (!this.recorder.isRecording) {
        p.resizeCanvas(p.windowWidth, p.windowHeight);
      }
    };
  };

  /** 時刻を進めて1フレーム描き、録画中ならそのまま記録する */
  private drawFrame(p: p5): void {
    const { recorder, dialTime } = this;
    const isRecording = recorder.isRecording;
    if (isRecording && recorder.isBusy) return;
    if (
      isRecording &&
      this.recordTargetFrames !== null &&
      recorder.capturedFrames >= this.recordTargetFrames
    ) {
      return;
    }

    const parameters = this.callbacks.getParameters();
    const completedCycles = isRecording
      ? dialTime.advanceToFrame(recorder.capturedFrames, parameters)
      : dialTime.advance(p.deltaTime, parameters);
    if (completedCycles > 0) this.callbacks.onCycleEnd();

    this.renderer.render(
      p.drawingContext as CanvasRenderingContext2D,
      p.width,
      p.height,
      this.getDrawnParameters(),
      dialTime.current,
      !isRecording && this.isViewMoving(parameters),
    );
    if (!isRecording) return;

    recorder.captureFrame();
    const frameCount = recorder.capturedFrames;
    if (frameCount % PROGRESS_INTERVAL === 0) {
      this.callbacks.onRecordProgress(frameCount);
    }
    if (frameCount === this.recordTargetFrames) {
      this.callbacks.onRecordTargetReached();
    }
  }

  /** 立体の向きや高さを、変えている途中か */
  private isViewMoving({
    reliefYaw,
    reliefTilt,
    reliefHeight,
  }: SketchParameters): boolean {
    const key = [reliefYaw, reliefTilt, reliefHeight].join();
    if (key !== this.viewKey) {
      this.viewKey = key;
      this.viewChangedAt = performance.now();
    }
    return performance.now() - this.viewChangedAt < VIEW_SETTLE_MS;
  }

  /** 今の、昼か夜の見た目。録画中は途中で変えない */
  get appearance(): ResolvedAppearance {
    return this.recorder.isRecording
      ? this.recordedAppearance
      : resolveAppearance(
          this.callbacks.getParameters().appearance,
          new Date(),
        );
  }

  /** 昼か夜かを決めたうえで、描画に渡すパラメータ */
  private getDrawnParameters(): SketchParameters {
    return {
      ...this.callbacks.getParameters(),
      appearance: this.appearance,
    };
  }

  /** canvas要素を返す */
  private getCanvas(): HTMLCanvasElement {
    if (!this.canvas) throw new Error("Canvas is not ready yet");
    return this.canvas;
  }

  /** 論理ピクセルでの画面サイズ */
  getCanvasSize(): { width: number; height: number } {
    return { width: this.instance.width, height: this.instance.height };
  }

  /** 実際のフレームレート */
  getFrameRate(): number {
    return this.instance.frameRate();
  }

  /** 録画を始める。targetFramesを渡すと、その数だけ録画する */
  async startRecording(targetFrames: number | null): Promise<boolean> {
    this.recordedAppearance = this.appearance;
    if (!(await this.recorder.start())) return false;
    this.recordTargetFrames = targetFrames;
    // 早回しのループは、12時ちょうどから始める
    if (
      targetFrames !== null &&
      this.callbacks.getParameters().timeMode === "run"
    ) {
      this.dialTime.seek(0);
    }
    this.dialTime.beginRecording();
    return true;
  }

  /** 録画を止めて動画を保存する。保存したファイル名か、失敗ならnullを返す */
  async stopRecording(filenameBase: string): Promise<string | null> {
    const saving = this.recorder.stop(filenameBase);
    this.dialTime.endRecording();
    return saving;
  }

  /** 今の瞬間の絵を、scale倍の解像度のJPEGにする */
  async renderImage(
    width: number,
    height: number,
    scale: number,
  ): Promise<Blob> {
    const target = document.createElement("canvas");
    target.width = width;
    target.height = height;
    const context = target.getContext("2d");
    if (!context) throw new Error("書き出し用のcanvasを作れませんでした");
    context.scale(scale, scale);
    this.renderer.render(
      context,
      width / scale,
      height / scale,
      this.getDrawnParameters(),
      this.dialTime.current,
    );
    return new Promise<Blob>((resolve, reject) =>
      target.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error("JPEGに変換できませんでした")),
        "image/jpeg",
        JPEG_QUALITY,
      ),
    );
  }

  /** 今の瞬間の絵をSVGにする。画素で描くざらつきは含めない */
  renderSvg(): Blob {
    const { width, height } = this.getCanvasSize();
    const p = this.instance as p5 & { SVG: p5.RENDERER };
    const graphics = p.createGraphics(width, height, p.SVG);
    this.renderer.render(
      graphics.drawingContext as CanvasRenderingContext2D,
      width,
      height,
      { ...this.getDrawnParameters(), grainIntensity: 0 },
      this.dialTime.current,
    );
    const { elt } = graphics as unknown as { elt: SvgCanvas };
    fixTextOutlines(elt.svg);
    const text = new XMLSerializer().serializeToString(elt.svg);
    // graphics.remove()はp5.js-svgで例外になるので、要素を直接取り除く
    elt.parentNode.removeChild(elt);
    return new Blob([text], { type: "image/svg+xml" });
  }

  /** p5を片付ける */
  remove(): void {
    this.instance.remove();
  }
}
