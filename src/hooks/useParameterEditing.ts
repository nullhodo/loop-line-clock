import { useStore } from "jotai";
import { type MutableRefObject, useEffect, useMemo, useRef } from "react";
import { MAX_HISTORY_DEPTH } from "../constants/parameters";
import { recordHistory, redoHistory, undoHistory } from "../core/history";
import {
  assignPalette,
  generatePalette,
  upsertCustomPalette,
} from "../core/palette";
import { createRandomSeed, randomizeParameters } from "../core/randomizer";
import {
  historyAtom,
  palettesAtom,
  randomTargetsAtom,
  sketchParametersAtom,
} from "../state/sketchStore";
import type { SketchParameters } from "../types/sketch";
import { createSeededRandom } from "../utils/random";
import { useToast } from "./useToast";

/** ホイールやキーでの変更は、この間隔以内なら1つの履歴にまとめる */
const EDIT_GROUP_MS = 600;

export interface ParameterEditing {
  /** パラメータを置き換える。isUndoableなら、直前の状態を履歴に残す */
  commit: (next: SketchParameters, isUndoable: boolean) => void;
  /** 一部を変える。ポインターを押してから離すまでを、1つの履歴にする */
  edit: (patch: Partial<SketchParameters>) => void;
  applyPalette: (index: number, backgroundHex?: string) => void;
  shufflePalette: () => void;
  applyGeneratedPalette: (seedHex: string, hueSpread: number) => void;
  randomize: () => void;
  /** 周期の終わりに呼ぶランダム実行。シードを引き継ぎ、履歴に残さない */
  randomizeNext: () => void;
  undo: () => void;
  redo: () => void;
}

/** パラメータの変更と、履歴の管理をまとめる */
export function useParameterEditing(
  parametersRef: MutableRefObject<SketchParameters>,
): ParameterEditing {
  const store = useStore();
  const toast = useToast();
  const gestureRef = useRef({
    isPressed: false,
    isRecorded: false,
    lastEditAt: 0,
  });

  useEffect(() => {
    const gesture = gestureRef.current;
    const press = () => {
      gesture.isPressed = true;
      gesture.isRecorded = false;
    };
    const release = () => {
      gesture.isPressed = false;
      gesture.lastEditAt = 0;
    };
    window.addEventListener("pointerdown", press, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
    return () => {
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("pointerup", release, true);
      window.removeEventListener("pointercancel", release, true);
    };
  }, []);

  return useMemo<ParameterEditing>(() => {
    const commit: ParameterEditing["commit"] = (next, isUndoable) => {
      if (isUndoable) {
        store.set(
          historyAtom,
          recordHistory(
            store.get(historyAtom),
            parametersRef.current,
            MAX_HISTORY_DEPTH,
          ),
        );
      }
      parametersRef.current = next;
      store.set(sketchParametersAtom, next);
    };

    const randomizeWith = (seed: number, isUndoable: boolean) =>
      commit(
        randomizeParameters(
          parametersRef.current,
          store.get(randomTargetsAtom),
          store.get(palettesAtom),
          seed,
        ),
        isUndoable,
      );

    /** 履歴を1つ移動する */
    const moveHistory = (move: typeof undoHistory, emptyText: string) => {
      const result = move(store.get(historyAtom), parametersRef.current);
      if (!result) {
        toast(emptyText);
        return;
      }
      store.set(historyAtom, result.history);
      commit(result.state, false);
    };

    return {
      commit,
      edit: (patch) => {
        const gesture = gestureRef.current;
        const now = performance.now();
        const isNewEdit = gesture.isPressed
          ? !gesture.isRecorded
          : now - gesture.lastEditAt > EDIT_GROUP_MS;
        gesture.isRecorded = true;
        gesture.lastEditAt = now;
        commit({ ...parametersRef.current, ...patch }, isNewEdit);
      },
      applyPalette: (index, backgroundHex) =>
        commit(
          assignPalette(
            parametersRef.current,
            store.get(palettesAtom),
            index,
            { backgroundHex },
          ),
          true,
        ),
      shufflePalette: () => {
        const { paletteIndex, backgroundColorHex } = parametersRef.current;
        commit(
          assignPalette(
            parametersRef.current,
            store.get(palettesAtom),
            paletteIndex,
            {
              backgroundHex: backgroundColorHex,
              random: createSeededRandom(createRandomSeed()),
            },
          ),
          true,
        );
      },
      applyGeneratedPalette: (seedHex, hueSpread) => {
        const { palettes, index } = upsertCustomPalette(
          store.get(palettesAtom),
          generatePalette(seedHex, hueSpread),
        );
        store.set(palettesAtom, palettes);
        commit(
          assignPalette(parametersRef.current, palettes, index),
          true,
        );
      },
      randomize: () => randomizeWith(createRandomSeed(), true),
      randomizeNext: () =>
        randomizeWith(parametersRef.current.randomSeedValue, false),
      undo: () => moveHistory(undoHistory, "これ以上は元に戻せません"),
      redo: () => moveHistory(redoHistory, "やり直せる操作がありません"),
    };
  }, [parametersRef, store, toast]);
}
