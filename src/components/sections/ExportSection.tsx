import { useAtomValue } from "jotai";
import {
  DownloadIcon,
  FileUpIcon,
  ImageDownIcon,
  PenToolIcon,
  SquareIcon,
  VideoIcon,
} from "lucide-react";
import type React from "react";
import type { SketchController } from "../../hooks/useSketchController";
import { recordingStateAtom } from "../../state/sketchStore";
import { Section, buttonPrimary, buttonSecondary } from "../ui/Section";

/** 画像・動画の書き出しと、JSONの読み込み */
export const ExportSection: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const { isRecording } = useAtomValue(recordingStateAtom);
  return (
    <Section
      icon={<DownloadIcon className="w-4 h-4 text-gray-700" />}
      title="書き出し"
    >
      <button
        type="button"
        onClick={() => void controller.exportImage()}
        title="今の瞬間の絵を、短辺2160pxのJPGと、同じ名前のJSONで保存します (P)"
        className={`${buttonPrimary} w-full py-2`}
      >
        <ImageDownIcon className="w-4 h-4" /> 画像を保存
      </button>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={controller.exportSvg}
          title="今の瞬間の絵を、SVGと同じ名前のJSONで保存します。ざらつきは含みません"
          className={`${buttonSecondary} py-2`}
        >
          <PenToolIcon className="w-4 h-4" /> SVG
        </button>
        <button
          type="button"
          onClick={() =>
            void (isRecording
              ? controller.stopRecording()
              : controller.startRecording())
          }
          title={
            isRecording
              ? "録画を止めて、MP4とJSONを保存します (S)"
              : "60fpsのMP4の録画を始めます (R)"
          }
          className={`${buttonSecondary} py-2`}
        >
          {isRecording ? (
            <SquareIcon className="w-4 h-4" />
          ) : (
            <VideoIcon className="w-4 h-4" />
          )}
          {isRecording ? "停止" : "録画"}
        </button>
        <label
          title="保存したJSONを読み込み、書き出した瞬間の絵で止めます"
          className={`${buttonSecondary} py-2 ${isRecording ? "opacity-40 pointer-events-none" : ""}`}
        >
          <FileUpIcon className="w-4 h-4" /> 読み込み
          <input
            type="file"
            accept=".json,application/json"
            disabled={isRecording}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void controller.importConfig(file);
              event.target.value = "";
            }}
            className="sr-only"
          />
        </label>
      </div>
    </Section>
  );
};
