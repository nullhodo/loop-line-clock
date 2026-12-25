import { useAtomValue } from "jotai";
import type React from "react";
import { NUMERAL_STYLES } from "../../constants/parameters";
import type { SketchController } from "../../hooks/useSketchController";
import { sketchParametersAtom } from "../../state/sketchStore";
import { Choice } from "../ui/Choice";

const COLUMNS = 3;

/** 文字盤の1〜12の表記の切り替え */
export const NumeralChoice: React.FC<{ controller: SketchController }> = ({
  controller,
}) => {
  const { numeralStyle } = useAtomValue(sketchParametersAtom);
  return (
    <Choice
      options={NUMERAL_STYLES}
      selected={numeralStyle}
      columns={COLUMNS}
      onSelect={(value) => controller.edit({ numeralStyle: value })}
    />
  );
};
