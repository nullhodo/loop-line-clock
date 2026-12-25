import { useAtomValue } from "jotai";
import { EyeIcon } from "lucide-react";
import type React from "react";
import { STATION_FONTS, STATION_STYLES } from "../../constants/parameters";
import { TOGGLES } from "../../constants/sliders";
import type { SketchController } from "../../hooks/useSketchController";
import { sketchParametersAtom } from "../../state/sketchStore";
import { Choice } from "../ui/Choice";
import { Section } from "../ui/Section";

/** 針の線や駅名の表示と、駅名の見せ方の切り替え */
export const VisibilitySection: React.FC<{
  controller: SketchController;
}> = ({ controller }) => {
  const parameters = useAtomValue(sketchParametersAtom);
  return (
    <Section
      icon={<EyeIcon className="w-4 h-4 text-gray-700" />}
      title="表示"
    >
      <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
        {TOGGLES.map(({ key, label, tooltip }) => (
          <label
            key={key}
            title={tooltip}
            className="flex items-center gap-2 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={parameters[key]}
              onChange={(event) =>
                controller.edit({ [key]: event.target.checked })
              }
              className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
            />
            {label}
          </label>
        ))}
      </div>
      <Choice
        options={STATION_STYLES}
        selected={parameters.stationStyle}
        isDisabled={!parameters.showStationNames}
        onSelect={(value) => controller.edit({ stationStyle: value })}
      />
      <Choice
        options={STATION_FONTS}
        selected={parameters.stationFont}
        onSelect={(value) => controller.edit({ stationFont: value })}
      />
    </Section>
  );
};
