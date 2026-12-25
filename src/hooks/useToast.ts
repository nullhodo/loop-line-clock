import { useSetAtom } from "jotai";
import { useCallback } from "react";
import { toastAtom } from "../state/sketchStore";

let toastCounter = 0;

/**
 * Returns a function that shows a short non-blocking status toast.
 */
export function useToast(): (message: string) => void {
  const setToast = useSetAtom(toastAtom);
  return useCallback(
    (message: string) => {
      toastCounter++;
      setToast({ id: toastCounter, message });
      console.log(`[loop-line-clock] ${message}`);
    },
    [setToast],
  );
}
