import { useAtomValue } from "jotai";
import { PauseIcon, PlayIcon, TrainTrackIcon } from "lucide-react";
import type React from "react";
import { useEffect, useRef } from "react";
import {
  APPEARANCES,
  ROUTE_MODES,
  TIME_MODES,
} from "../../constants/parameters";
import { HALF_DAY_MS, formatDialTime } from "../../core/dialTime";
import type { SketchController } from "../../hooks/useSketchController";
import {
  isPausedAtom,
  recordingStateAtom,
  sketchParametersAtom,
} from "../../state/sketchStore";
import { Section, buttonSecondary } from "../ui/Section";

interface ChoiceProps<Value extends string> {
  options: { value: Value; label: string; tooltip?: string }[];
  selected: Value;
  isDisabled?: boolean;
  onSelect: (value: Value) => void;
}

/** 1つだけ選べる、横並びの切り替え */
function Choice<Value extends string>({
  options,
  selected,
  isDisabled,
  onSelect,
}: ChoiceProps<Value>) {
  return (
    <div className="flex gap-1">
      {options.map(({ value, label, tooltip }) => (
        <button
          type="button"
          key={value}
          title={tooltip ?? `${label}を表示します`}
          aria-pressed={selected === value}
          disabled={isDisabled}
          onClick={() => onSelect(value)}
          className={`flex-1 py-1.5 rounded border text-[11px] font-medium cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed ${
            selected === value
              ? "bg-gray-900 border-gray-900 text-white"
              : "bg-white/70 hover:bg-white/95 border-gray-300/80 text-gray-800"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** 再生の切り替えと、時刻を動かすスライダー */
const Playback: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const isPaused = useAtomValue(isPausedAtom);
  const { isRecording } = useAtomValue(recordingStateAtom);
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let requestId = 0;
    // 毎フレーム変わる値なので、Reactの再描画を通さずに書き込む
    const follow = () => {
      const dialMs = controller.getSketch()?.dialTime.current;
      if (dialMs !== undefined) {
        if (inputRef.current) inputRef.current.value = String(dialMs);
        if (textRef.current) {
          textRef.current.textContent = formatDialTime(dialMs);
        }
      }
      requestId = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(requestId);
  }, [controller]);

  const label = isPaused ? "再生" : "一時停止";
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        title={label}
        aria-label={label}
        disabled={isRecording}
        onClick={() => controller.setPaused(!isPaused)}
        className={`${buttonSecondary} p-1.5`}
      >
        {isPaused ? (
          <PlayIcon className="w-3.5 h-3.5" />
        ) : (
          <PauseIcon className="w-3.5 h-3.5" />
        )}
      </button>
      <input
        ref={inputRef}
        type="range"
        min={0}
        max={HALF_DAY_MS - 1}
        step={1000}
        defaultValue={0}
        disabled={isRecording}
        title="文字盤の時刻。動かすと、そこで止まります"
        aria-label="文字盤の時刻"
        onInput={(event) =>
          controller.seekDial(Number(event.currentTarget.value))
        }
        className="flex-1 accent-emerald-600 bg-gray-200 rounded h-1.5 cursor-pointer"
      />
      <span ref={textRef} className="w-10 text-right font-mono" />
    </div>
  );
};

/** 表示する路線と、時刻の進み方 */
export const TimeSection: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const { routeMode, timeMode, appearance } = useAtomValue(
    sketchParametersAtom,
  );
  const { isRecording } = useAtomValue(recordingStateAtom);
  return (
    <Section
      icon={<TrainTrackIcon className="w-4 h-4 text-gray-700" />}
      title="路線と時刻"
    >
      <Choice
        options={ROUTE_MODES}
        selected={routeMode}
        onSelect={(value) => controller.edit({ routeMode: value })}
      />
      <Choice
        options={TIME_MODES}
        selected={timeMode}
        isDisabled={isRecording}
        onSelect={(value) => {
          controller.edit({ timeMode: value });
          controller.setPaused(false);
        }}
      />
      <Playback controller={controller} />
      <Choice
        options={APPEARANCES}
        selected={appearance}
        isDisabled={isRecording}
        onSelect={(value) => controller.edit({ appearance: value })}
      />
    </Section>
  );
};
