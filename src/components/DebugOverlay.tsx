import { useAtomValue } from "jotai";
import type React from "react";
import { useEffect, useState } from "react";
import { formatDialTime, getHandAngles } from "../core/dialTime";
import type { Rect } from "../core/geometry";
import { placeDials } from "../core/railway";
import type { SketchController } from "../hooks/useSketchController";
import {
  isDebugModeAtom,
  sketchParametersAtom,
} from "../state/sketchStore";

const REFRESH_MS = 100;

interface DebugInfo {
  width: number;
  height: number;
  areas: Rect[];
  lines: string[];
}

const toDegrees = (radians: number) =>
  ((radians * 180) / Math.PI).toFixed(1);

/** 今の値と配置の枠を、どの背景でも読める白に黒い縁取りで重ねる */
export const DebugOverlay: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const isDebug = useAtomValue(isDebugModeAtom);
  const parameters = useAtomValue(sketchParametersAtom);
  const [info, setInfo] = useState<DebugInfo | null>(null);

  useEffect(() => {
    if (!isDebug) return;
    const update = () => {
      const sketch = controller.getSketch();
      if (!sketch) return;
      const { width, height } = sketch.getCanvasSize();
      const dialMs = sketch.dialTime.current;
      const { hour, minute } = getHandAngles(dialMs);
      setInfo({
        width,
        height,
        areas:
          parameters.viewMode === "relief"
            ? []
            : placeDials(
                width,
                height,
                parameters.routeMode,
                parameters.stationStyle,
              ).map(({ area }) => area),
        lines: [
          `${sketch.getFrameRate().toFixed(0)} fps  ${width}x${height}`,
          `${formatDialTime(dialMs)}  seed ${parameters.randomSeedValue}`,
          `短針 ${toDegrees(hour)}°  長針 ${toDegrees(minute)}°`,
        ],
      });
    };
    update();
    const timerId = setInterval(update, REFRESH_MS);
    return () => clearInterval(timerId);
  }, [controller, isDebug, parameters]);

  if (!isDebug || !info) return null;
  return (
    <svg
      width={info.width}
      height={info.height}
      className="absolute inset-0 pointer-events-none"
      aria-hidden="true"
    >
      {info.areas.flatMap((area) =>
        [
          { color: "black", width: 4 },
          { color: "white", width: 1.5 },
        ].map((line) => (
          <rect
            key={`${area.x}-${area.y}-${line.color}`}
            {...area}
            fill="none"
            stroke={line.color}
            strokeWidth={line.width}
          />
        )),
      )}
      <g
        fill="white"
        stroke="black"
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
        fontFamily="monospace"
        fontSize={14}
        textAnchor="end"
      >
        {info.lines.map((line, index) => (
          <text
            key={line.slice(0, 5)}
            x={info.width - 24}
            y={info.height - 24 - (info.lines.length - 1 - index) * 20}
          >
            {line}
          </text>
        ))}
      </g>
    </svg>
  );
};
