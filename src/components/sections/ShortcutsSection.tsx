import { KeyboardIcon } from "lucide-react";
import type React from "react";
import { Section } from "../ui/Section";

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["Space"], label: "ランダム" },
  { keys: ["H"], label: "パネル" },
  { keys: ["R"], label: "録画を開始" },
  { keys: ["S"], label: "録画を停止" },
  { keys: ["P"], label: "画像を保存" },
  { keys: ["D"], label: "デバッグ" },
  { keys: ["Ctrl", "Z"], label: "元に戻す" },
  { keys: ["Ctrl", "Y"], label: "やり直す" },
];

/** ショートカットを、キーの形で示す */
export const ShortcutsSection: React.FC = () => (
  <Section
    icon={<KeyboardIcon className="w-4 h-4 text-gray-700" />}
    title="ショートカット"
  >
    <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-[11px] text-gray-700">
      {SHORTCUTS.map(({ keys, label }) => (
        <div key={label} className="flex items-center justify-between">
          {label}
          <span className="flex gap-1">
            {keys.map((key) => (
              <kbd
                key={key}
                className="px-1.5 py-0.5 rounded border border-b-2 border-gray-400/80 bg-white/90 font-mono text-[10px] text-gray-800"
              >
                {key}
              </kbd>
            ))}
          </span>
        </div>
      ))}
    </div>
  </Section>
);
