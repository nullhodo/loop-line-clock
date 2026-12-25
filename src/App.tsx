import type React from "react";
import { useRef } from "react";
import { ControlPanel } from "./components/ControlPanel";
import { DebugOverlay } from "./components/DebugOverlay";
import { RecordingOverlay } from "./components/RecordingOverlay";
import { Toast } from "./components/Toast";
import { useIdleCollapse } from "./hooks/useIdleCollapse";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useReliefDrag } from "./hooks/useReliefDrag";
import { useSketchController } from "./hooks/useSketchController";
import { useWheelRangeSlider } from "./hooks/useWheelRangeSlider";

/** 描画領域と、その上に重ねるパネル類 */
export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const controller = useSketchController(containerRef);
  useReliefDrag(containerRef, controller);
  useKeyboardShortcuts(controller);
  useWheelRangeSlider();
  useIdleCollapse();

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      <div ref={containerRef} className="absolute inset-0 touch-none" />
      <DebugOverlay controller={controller} />
      <ControlPanel controller={controller} />
      <RecordingOverlay onStop={() => void controller.stopRecording()} />
      <Toast />
    </div>
  );
};
