import { useStore } from "jotai";
import { type RefObject, useEffect } from "react";
import { RELIEF_TILT_RANGE } from "../constants/parameters";
import { sketchParametersAtom } from "../state/sketchStore";
import { clamp } from "../utils/math";
import type { SketchController } from "./useSketchController";

/** ドラッグした1pxあたりの角度 (度) */
const DEGREES_PER_PIXEL = 0.35;

/** 立体のとき、描画領域のドラッグで見る向きを変える */
export function useReliefDrag(
  containerRef: RefObject<HTMLDivElement | null>,
  controller: SketchController,
): void {
  const store = useStore();
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const drag = (event: PointerEvent) => {
      const { viewMode, reliefYaw, reliefTilt } = store.get(
        sketchParametersAtom,
      );
      if (viewMode !== "relief" || !(event.buttons & 1)) return;
      const yaw = reliefYaw - event.movementX * DEGREES_PER_PIXEL;
      controller.edit({
        reliefYaw: yaw - Math.round(yaw / 360) * 360,
        reliefTilt: clamp(
          reliefTilt + event.movementY * DEGREES_PER_PIXEL,
          RELIEF_TILT_RANGE.min,
          RELIEF_TILT_RANGE.max,
        ),
      });
    };
    const capture = (event: PointerEvent) =>
      container.setPointerCapture(event.pointerId);
    container.addEventListener("pointerdown", capture);
    container.addEventListener("pointermove", drag);
    return () => {
      container.removeEventListener("pointerdown", capture);
      container.removeEventListener("pointermove", drag);
    };
  }, [containerRef, controller, store]);
}
