import { useAtom, useAtomValue } from "jotai";
import { RepeatIcon, VideoIcon } from "lucide-react";
import type React from "react";
import type { SketchController } from "../../hooks/useSketchController";
import {
  isAutoRandomAtom,
  loopCountAtom,
  recordingStateAtom,
  sketchParametersAtom,
} from "../../state/sketchStore";
import { RangeSlider } from "../ui/RangeSlider";
import { Section, buttonSecondary } from "../ui/Section";

const MAX_LOOPS = 10;

/** 周期の長さ、自動ランダム、ループ数を指定した録画 */
export const CycleSection: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const { cycleMs } = useAtomValue(sketchParametersAtom);
  const [isAutoRandom, setIsAutoRandom] = useAtom(isAutoRandomAtom);
  const [loopCount, setLoopCount] = useAtom(loopCountAtom);
  const { isRecording } = useAtomValue(recordingStateAtom);

  return (
    <Section
      icon={<RepeatIcon className="w-4 h-4 text-gray-700" />}
      title="周期"
    >
      <RangeSlider
        label="長さ"
        value={cycleMs}
        display={`${cycleMs / 1000}秒`}
        min={5000}
        max={180000}
        step={1000}
        disabled={isRecording}
        tooltip="早回しで12時間が過ぎるまでの時間"
        onChange={(value) => controller.edit({ cycleMs: value })}
      />
      <label
        className="flex items-center justify-between text-[11px] font-medium cursor-pointer"
        title="1周期ごとに、選んだ対象をランダムに変えます"
      >
        周期ごとにランダム
        <input
          type="checkbox"
          checked={isAutoRandom}
          disabled={isRecording}
          onChange={(event) => setIsAutoRandom(event.target.checked)}
          className="w-4 h-4 accent-emerald-600 cursor-pointer"
        />
      </label>
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <RangeSlider
            label="ループ数"
            value={loopCount}
            display={`${loopCount}回`}
            min={1}
            max={MAX_LOOPS}
            step={1}
            disabled={isRecording}
            tooltip="自動で止まるまでに録画する周期の数"
            onChange={setLoopCount}
          />
        </div>
        <button
          type="button"
          disabled={isRecording}
          onClick={() => void controller.startLoopRecording()}
          title="周期の先頭から指定した回数だけ録画し、自動で止めて保存します"
          className={`${buttonSecondary} px-2.5 py-1.5`}
        >
          <VideoIcon className="w-3.5 h-3.5" /> ループを録画
        </button>
      </div>
    </Section>
  );
};
