import { useStore } from "jotai";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import { SKETCH_NAME } from "../constants/parameters";
import { getLoopFrameCount } from "../core/clock";
import { ClockSketch } from "../core/clockSketch";
import {
  type SketchSnapshot,
  buildConfigFile,
  buildFilenameBase,
  parseConfigFile,
  resolveExportSize,
} from "../core/config";
import {
  isAutoRandomAtom,
  isDebugModeAtom,
  isPausedAtom,
  loopCountAtom,
  palettesAtom,
  randomTargetsAtom,
  recordingStateAtom,
  sketchParametersAtom,
} from "../state/sketchStore";
import type { SketchParameters } from "../types/sketch";
import { downloadBlob } from "../utils/download";
import {
  type ParameterEditing,
  useParameterEditing,
} from "./useParameterEditing";
import { useToast } from "./useToast";

export interface SketchController
  extends Omit<ParameterEditing, "commit" | "randomizeNext"> {
  getSketch: () => ClockSketch | null;
  toggleDebug: () => void;
  setPaused: (isPaused: boolean) => void;
  /** 指定した時刻へ移り、そこで止める */
  seekDial: (dialMs: number) => void;
  startRecording: () => Promise<void>;
  startLoopRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  exportImage: () => Promise<void>;
  exportSvg: () => void;
  importConfig: (file: File) => Promise<void>;
}

/** スケッチと状態をつなぎ、画面から呼ぶ操作をまとめる */
export function useSketchController(
  containerRef: RefObject<HTMLDivElement | null>,
): SketchController {
  const store = useStore();
  const toast = useToast();
  const sketchRef = useRef<ClockSketch | null>(null);
  const parametersRef = useRef<SketchParameters>(
    store.get(sketchParametersAtom),
  );
  const recordingRef = useRef<{
    snapshot: SketchSnapshot;
    width: number;
    height: number;
  } | null>(null);
  const editing = useParameterEditing(parametersRef);

  const controller = useMemo<SketchController>(() => {
    /** 今の状態を写し取る */
    const takeSnapshot = (sketch: ClockSketch): SketchSnapshot => ({
      parameters: {
        ...structuredClone(parametersRef.current),
        // 自動のままだと、読み込む時刻によって違う絵になる
        appearance: sketch.appearance,
      },
      dialMs: sketch.dialTime.current,
      canvasSize: sketch.getCanvasSize(),
      isAutoRandom: store.get(isAutoRandomAtom),
      randomTargets: { ...store.get(randomTargetsAtom) },
      palette:
        store.get(palettesAtom)[parametersRef.current.paletteIndex] ??
        store.get(palettesAtom)[0],
    });

    /** 絵や動画と同じ名前のJSONを保存する */
    const saveConfig = (
      base: string,
      snapshot: SketchSnapshot,
      width: number,
      height: number,
    ) =>
      downloadBlob(
        new Blob(
          [
            JSON.stringify(
              buildConfigFile(snapshot, width, height),
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
        `${base}.json`,
      );

    const setPaused = (isPaused: boolean) => {
      store.set(isPausedAtom, isPaused);
      sketchRef.current?.dialTime.setPaused(isPaused);
    };

    const beginRecording = async (targetFrames: number | null) => {
      const sketch = sketchRef.current;
      if (!sketch || sketch.recorder.isRecording) return;
      if (!(await sketch.startRecording(targetFrames))) {
        toast("録画を始められませんでした");
        return;
      }
      store.set(isPausedAtom, false);
      // JSONから動画を再現できるように、録画を始めた時点の状態を残す
      recordingRef.current = {
        snapshot: takeSnapshot(sketch),
        ...sketch.recorder.getRecordingSize(),
      };
      store.set(recordingStateAtom, {
        isRecording: true,
        frameCount: 0,
        targetFrames,
      });
    };

    return {
      ...editing,
      getSketch: () => sketchRef.current,
      toggleDebug: () =>
        store.set(isDebugModeAtom, !store.get(isDebugModeAtom)),
      setPaused,
      seekDial: (dialMs) => {
        const sketch = sketchRef.current;
        if (!sketch || sketch.recorder.isRecording) return;
        setPaused(true);
        sketch.dialTime.seek(dialMs);
      },
      startRecording: () => beginRecording(null),
      startLoopRecording: () =>
        beginRecording(
          getLoopFrameCount(
            parametersRef.current.cycleMs,
            store.get(loopCountAtom),
          ),
        ),
      stopRecording: async () => {
        const sketch = sketchRef.current;
        const recording = recordingRef.current;
        if (!sketch?.recorder.isRecording || !recording) return;
        recordingRef.current = null;
        const { snapshot, width, height } = recording;
        const frameCount = sketch.recorder.capturedFrames;
        const base = buildFilenameBase(width, height);
        store.set(recordingStateAtom, {
          isRecording: false,
          frameCount: 0,
          targetFrames: null,
        });
        const filename = await sketch.stopRecording(base);
        if (!filename) {
          toast("動画を保存できませんでした");
          return;
        }
        saveConfig(base, snapshot, width, height);
        toast(`${filename} を保存しました`);
        console.log(`[${SKETCH_NAME}] recorded ${frameCount} frames`);
      },
      exportImage: async () => {
        const sketch = sketchRef.current;
        if (!sketch) return;
        const canvasSize = sketch.getCanvasSize();
        const { width, height, scale } = resolveExportSize(
          canvasSize.width,
          canvasSize.height,
        );
        const base = buildFilenameBase(width, height);
        const snapshot = takeSnapshot(sketch);
        try {
          downloadBlob(
            await sketch.renderImage(width, height, scale),
            `${base}.jpg`,
          );
          saveConfig(base, snapshot, width, height);
          toast(`${base}.jpg を保存しました`);
        } catch (error) {
          console.error(`[${SKETCH_NAME}] export failed`, error);
          toast("画像を保存できませんでした");
        }
      },
      exportSvg: () => {
        const sketch = sketchRef.current;
        if (!sketch) return;
        const { width, height } = sketch.getCanvasSize();
        const base = buildFilenameBase(width, height);
        const snapshot = takeSnapshot(sketch);
        downloadBlob(sketch.renderSvg(), `${base}.svg`);
        saveConfig(base, snapshot, width, height);
        toast(`${base}.svg を保存しました`);
      },
      importConfig: async (file) => {
        const sketch = sketchRef.current;
        if (!sketch || sketch.recorder.isRecording) return;
        const result = parseConfigFile(
          await file.text(),
          store.get(palettesAtom),
        );
        if (!result.isValid) {
          toast(result.error);
          return;
        }
        store.set(palettesAtom, result.palettes);
        store.set(randomTargetsAtom, result.randomTargets);
        store.set(isAutoRandomAtom, result.isAutoRandom);
        editing.commit(result.parameters, true);
        // 書き出した瞬間の絵を見せるため、その時刻で止める
        setPaused(true);
        sketch.dialTime.seek(result.dialMs);
        toast(`${file.name} を読み込みました`);
      },
    };
  }, [editing, store, toast]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const sketch = new ClockSketch(container, {
      getParameters: () => parametersRef.current,
      onCycleEnd: () => {
        if (store.get(isAutoRandomAtom)) editing.randomizeNext();
      },
      onRecordProgress: (frameCount) =>
        store.set(recordingStateAtom, {
          ...store.get(recordingStateAtom),
          frameCount,
        }),
      onRecordTargetReached: () => void controller.stopRecording(),
    });
    sketch.dialTime.setPaused(store.get(isPausedAtom));
    sketchRef.current = sketch;
    return () => {
      sketch.remove();
      sketchRef.current = null;
    };
  }, [containerRef, controller, editing, store]);

  return controller;
}
