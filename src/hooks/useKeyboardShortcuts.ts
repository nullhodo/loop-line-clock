import { useSetAtom } from "jotai";
import { useEffect } from "react";
import { isPanelOpenAtom } from "../state/sketchStore";
import type { SketchController } from "./useSketchController";

const TEXT_INPUT_TYPES = ["text", "number", "search"];

/** 文字を入力する欄にいるか。スライダーなどでは、ショートカットを使えるようにする */
function isTyping(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.includes(target.type);
  }
  return (
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

/** 画面全体で効くショートカットを登録する */
export function useKeyboardShortcuts(controller: SketchController): void {
  const setIsPanelOpen = useSetAtom(isPanelOpenAtom);

  useEffect(() => {
    const actions: Record<string, () => void> = {
      " ": controller.randomize,
      h: () => setIsPanelOpen((isOpen) => !isOpen),
      d: controller.toggleDebug,
      r: () => void controller.startRecording(),
      s: () => void controller.stopRecording(),
      p: () => void controller.exportImage(),
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key === "z") {
          event.preventDefault();
          if (event.shiftKey) controller.redo();
          else controller.undo();
        } else if (key === "y") {
          event.preventDefault();
          controller.redo();
        }
        return;
      }
      const action = actions[key];
      if (!action) return;
      event.preventDefault();
      if (!event.repeat) action();
    };
    // Spaceを離したときに、直前に押したボタンまで動くのを防ぐ
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key === " " && !isTyping(event.target)) {
        event.preventDefault();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [controller, setIsPanelOpen]);
}
