import { useAtomValue } from "jotai";
import { SquareIcon } from "lucide-react";
import type React from "react";
import { FRAME_RATE } from "../constants/parameters";
import { recordingStateAtom } from "../state/sketchStore";

/** フレーム数を、動画の中での秒数にする */
const formatSeconds = (frameCount: number) =>
  (frameCount / FRAME_RATE).toFixed(1);

/** 録画中の経過秒数と停止ボタン。canvasの外にあるので動画には写らない */
export const RecordingOverlay: React.FC<{ onStop: () => void }> = ({
  onStop,
}) => {
  const { isRecording, frameCount, targetFrames } =
    useAtomValue(recordingStateAtom);
  if (!isRecording) return null;
  return (
    <div className="fixed top-4 right-4 z-50 bg-gray-950/80 backdrop-blur-xl text-white rounded-md shadow-2xl p-2 pl-3 flex items-center gap-3 text-xs">
      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
      <span className="font-mono tabular-nums">
        {formatSeconds(frameCount)}
        {targetFrames !== null && ` / ${formatSeconds(targetFrames)}`} s
      </span>
      <button
        type="button"
        onClick={onStop}
        title="録画を止めて保存します (S)"
        aria-label="録画を停止"
        className="bg-white/15 hover:bg-white/30 p-1.5 rounded cursor-pointer transition"
      >
        <SquareIcon className="w-3.5 h-3.5 fill-white" />
      </button>
    </div>
  );
};
