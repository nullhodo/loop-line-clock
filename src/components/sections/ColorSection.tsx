import { useAtomValue } from "jotai";
import { PaletteIcon, ShuffleIcon, WandSparklesIcon } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { GRAIN_SLIDER } from "../../constants/sliders";
import type { SketchController } from "../../hooks/useSketchController";
import {
  palettesAtom,
  sketchParametersAtom,
} from "../../state/sketchStore";
import type { ColorParameterKey } from "../../types/sketch";
import { PaletteSelect } from "../ui/PaletteSelect";
import { ParameterSliders } from "../ui/ParameterSliders";
import { RangeSlider } from "../ui/RangeSlider";
import { Section, buttonSecondary } from "../ui/Section";

const COLOR_PICKERS: {
  key: ColorParameterKey;
  label: string;
  tooltip: string;
}[] = [
  { key: "backgroundColorHex", label: "背景", tooltip: "昼の背景の色" },
  { key: "yamanoteColorHex", label: "山手線", tooltip: "山手線の色" },
  { key: "osakaColorHex", label: "環状線", tooltip: "大阪環状線の色" },
  { key: "meijoColorHex", label: "名城線", tooltip: "名城線の色" },
  {
    key: "textColorHex",
    label: "針と文字",
    tooltip:
      "昼の針と文字の色。大阪環状線と名城線では、電車の色にもなります",
  },
];

const colorInput = "w-6 h-6 rounded cursor-pointer bg-transparent";

/** パレットと、部分ごとの色 */
export const ColorSection: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const parameters = useAtomValue(sketchParametersAtom);
  const palettes = useAtomValue(palettesAtom);
  const [seedHex, setSeedHex] = useState("#E8583B");
  const [hueSpread, setHueSpread] = useState(30);
  const palette = palettes[parameters.paletteIndex] ?? palettes[0];

  return (
    <Section
      icon={<PaletteIcon className="w-4 h-4 text-gray-700" />}
      title="配色"
      action={
        <button
          type="button"
          onClick={controller.shufflePalette}
          title="路線の色の割り当てを、パレットの中で混ぜます"
          className={`${buttonSecondary} px-2 py-1`}
        >
          <ShuffleIcon className="w-3.5 h-3.5" /> シャッフル
        </button>
      }
    >
      <PaletteSelect
        palettes={palettes}
        selectedIndex={parameters.paletteIndex}
        onSelect={(index) => controller.applyPalette(index)}
      />

      <div className="flex items-start gap-3">
        <span className="text-[11px] text-gray-600 font-medium pt-1 flex-shrink-0">
          背景に使う色
        </span>
        <div className="flex flex-wrap gap-1.5">
          {palette.colors.map(({ hex, name }) => {
            const isBackground =
              hex.toUpperCase() ===
              parameters.backgroundColorHex.toUpperCase();
            return (
              <button
                type="button"
                key={hex}
                title={`${name} を背景にします`}
                aria-pressed={isBackground}
                onClick={() =>
                  controller.applyPalette(parameters.paletteIndex, hex)
                }
                style={{ backgroundColor: hex }}
                className={`w-6 h-6 rounded border border-black/20 cursor-pointer transition ${
                  isBackground ? "ring-2 ring-gray-900 ring-offset-1" : ""
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
        {COLOR_PICKERS.map(({ key, label, tooltip }) => (
          <label
            key={key}
            title={tooltip}
            className="flex items-center gap-1.5 cursor-pointer"
          >
            <input
              type="color"
              value={parameters[key]}
              onChange={(event) =>
                controller.edit({
                  [key]: event.target.value.toUpperCase(),
                })
              }
              className={colorInput}
            />
            {label}
          </label>
        ))}
      </div>

      <div className="pt-2 border-t border-gray-300/50 flex items-end gap-3">
        <input
          type="color"
          title="もとにする1色"
          value={seedHex}
          onChange={(event) => setSeedHex(event.target.value)}
          className="w-8 h-8 rounded cursor-pointer bg-transparent flex-shrink-0"
        />
        <div className="flex-1">
          <RangeSlider
            label="色相の広がり"
            value={hueSpread}
            display={`${hueSpread}°`}
            min={0}
            max={120}
            step={1}
            tooltip="1色から作るときに、色相をどれだけ広げるか"
            onChange={setHueSpread}
          />
        </div>
        <button
          type="button"
          onClick={() =>
            controller.applyGeneratedPalette(seedHex, hueSpread)
          }
          title="選んだ1色の色相・彩度・明度を変えて、パレットを作ります"
          className={`${buttonSecondary} px-2 py-1.5 flex-shrink-0`}
        >
          <WandSparklesIcon className="w-3.5 h-3.5" /> 1色から作る
        </button>
      </div>

      <ParameterSliders sliders={[GRAIN_SLIDER]} controller={controller} />
    </Section>
  );
};
