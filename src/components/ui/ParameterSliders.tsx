import { useAtomValue } from "jotai";
import type React from "react";
import type { SliderSpec } from "../../constants/sliders";
import type { SketchController } from "../../hooks/useSketchController";
import { sketchParametersAtom } from "../../state/sketchStore";
import { RangeSlider } from "./RangeSlider";

interface Props {
  sliders: SliderSpec[];
  controller: SketchController;
}

/** パラメータのスライダーを並べる */
export const ParameterSliders: React.FC<Props> = ({
  sliders,
  controller,
}) => {
  const parameters = useAtomValue(sketchParametersAtom);
  return (
    <div className="space-y-2">
      {sliders.map(({ key, label, min, max, step, tooltip, format }) => (
        <RangeSlider
          key={key}
          label={label}
          value={parameters[key]}
          display={format(parameters[key])}
          min={min}
          max={max}
          step={step}
          tooltip={tooltip}
          onChange={(value) => controller.edit({ [key]: value })}
        />
      ))}
    </div>
  );
};
