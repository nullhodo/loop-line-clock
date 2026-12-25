import { ChevronDownIcon } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { getPaletteGradient } from "../../core/palette";
import type { ColorPalette } from "../../types/sketch";

interface Props {
  palettes: ColorPalette[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}

/** 各項目に色の帯を表示するパレットの選択欄 */
export const PaletteSelect: React.FC<Props> = ({
  palettes,
  selectedIndex,
  onSelect,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = palettes[selectedIndex] ?? palettes[0];

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-expanded={isOpen}
        title="パレットを選びます"
        onClick={() => setIsOpen((previous) => !previous)}
        className="w-full bg-white/70 hover:bg-white/95 border border-gray-300/80 rounded p-2 cursor-pointer flex items-center gap-2 transition"
      >
        <span
          className="w-20 h-4 rounded-sm border border-black/10 flex-shrink-0"
          style={{ background: getPaletteGradient(selected) }}
        />
        <span className="flex-1 text-left font-medium truncate">
          {selected.title}
        </span>
        <ChevronDownIcon
          className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="absolute z-50 inset-x-0 top-full mt-1 bg-white/95 backdrop-blur-xl border border-gray-300/80 rounded-md shadow-2xl max-h-72 overflow-y-auto custom-scrollbar p-1">
          {palettes.map((palette, index) => (
            <button
              type="button"
              key={palette.title}
              title={palette.comment}
              onClick={() => {
                onSelect(index);
                setIsOpen(false);
              }}
              className={`w-full p-1.5 rounded flex items-center gap-2 cursor-pointer transition ${
                index === selectedIndex
                  ? "bg-gray-900 text-white"
                  : "hover:bg-gray-200/70"
              }`}
            >
              <span
                className="w-20 h-4 rounded-sm border border-black/10 flex-shrink-0"
                style={{ background: getPaletteGradient(palette) }}
              />
              <span className="truncate">{palette.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
