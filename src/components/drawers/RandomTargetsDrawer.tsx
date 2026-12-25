import { useAtom, useAtomValue } from "jotai";
import type React from "react";
import { RANDOM_RANGES } from "../../constants/parameters";
import { SLIDER_GROUPS } from "../../constants/sliders";
import {
  isRandomTargetsDrawerOpenAtom,
  randomTargetsAtom,
} from "../../state/sketchStore";
import type { RandomTargetKey, RandomTargets } from "../../types/sketch";

interface TargetGroup {
  title: string;
  items: { key: RandomTargetKey; label: string }[];
}

/** 元のパネルと同じ分類と並び順にした、ランダム対象の一覧 */
const TARGET_GROUPS: TargetGroup[] = [
  { title: "配色", items: [{ key: "palette", label: "パレット" }] },
  ...SLIDER_GROUPS.map(({ title, sliders }) => ({
    title,
    items: sliders
      .filter(({ key }) => key in RANDOM_RANGES)
      .map(({ key, label }) => ({ key: key as RandomTargetKey, label })),
  })),
];

const ALL_KEYS = TARGET_GROUPS.flatMap(({ items }) =>
  items.map(({ key }) => key),
);

/** ランダム実行で変える項目を選ぶ、パネルの右側の引き出し */
export const RandomTargetsDrawer: React.FC = () => {
  const isOpen = useAtomValue(isRandomTargetsDrawerOpenAtom);
  const [targets, setTargets] = useAtom(randomTargetsAtom);
  if (!isOpen) return null;

  /** 指定した項目をまとめて切り替える */
  const setAll = (keys: RandomTargetKey[], isEnabled: boolean) =>
    setTargets((previous) => {
      const next: RandomTargets = { ...previous };
      for (const key of keys) next[key] = isEnabled;
      return next;
    });
  const isAllEnabled = ALL_KEYS.every((key) => targets[key]);

  return (
    <div className="w-52 max-h-full overflow-y-auto custom-scrollbar bg-white/65 backdrop-blur-xl border border-white/50 rounded-md shadow-2xl p-3.5 space-y-4 text-xs text-gray-900 pointer-events-auto">
      <label className="flex items-center gap-2 font-bold cursor-pointer">
        <input
          type="checkbox"
          checked={isAllEnabled}
          onChange={() => setAll(ALL_KEYS, !isAllEnabled)}
          className="w-3.5 h-3.5 accent-emerald-600"
        />
        すべて
      </label>
      {TARGET_GROUPS.map(({ title, items }) => (
        <fieldset key={title} className="space-y-1.5">
          <legend className="font-bold mb-1.5">{title}</legend>
          {items.map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center gap-2 text-[11px] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={targets[key]}
                onChange={(event) => setAll([key], event.target.checked)}
                className="w-3.5 h-3.5 accent-emerald-600"
              />
              {label}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
};
