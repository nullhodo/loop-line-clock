import { atom } from "jotai";
import { PALETTES } from "../constants/palettes";
import {
  DEFAULT_PARAMETERS,
  DEFAULT_RANDOM_TARGETS,
} from "../constants/parameters";
import { type HistoryState, createHistory } from "../core/history";
import type {
  ColorPalette,
  RandomTargets,
  SketchParameters,
} from "../types/sketch";

export const sketchParametersAtom =
  atom<SketchParameters>(DEFAULT_PARAMETERS);
/** 用意したパレットと、自作のパレット */
export const palettesAtom = atom<ColorPalette[]>([...PALETTES]);
export const historyAtom = atom<HistoryState<SketchParameters>>(
  createHistory<SketchParameters>(),
);
export const randomTargetsAtom = atom<RandomTargets>(
  DEFAULT_RANDOM_TARGETS,
);

export const isPanelOpenAtom = atom<boolean>(true);
/** 操作がなくて自動で閉じたときに真になる */
export const isIdleCollapsedAtom = atom<boolean>(false);
export const isRandomTargetsDrawerOpenAtom = atom<boolean>(false);
export const isDebugModeAtom = atom<boolean>(false);

export const isPausedAtom = atom<boolean>(false);
export const isAutoRandomAtom = atom<boolean>(false);
export const loopCountAtom = atom<number>(1);

interface RecordingState {
  isRecording: boolean;
  frameCount: number;
  /** ループ数を指定した録画で、録画するフレーム数。手動の録画ではnull */
  targetFrames: number | null;
}

export const recordingStateAtom = atom<RecordingState>({
  isRecording: false,
  frameCount: 0,
  targetFrames: null,
});

interface ToastMessage {
  id: number;
  message: string;
}
export const toastAtom = atom<ToastMessage | null>(null);
