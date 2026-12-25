import { AnimatePresence, motion } from "framer-motion";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import {
  BugIcon,
  ClockIcon,
  DicesIcon,
  Redo2Icon,
  SettingsIcon,
  SlidersHorizontalIcon,
  TrainFrontIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef } from "react";
import { SLIDER_GROUPS } from "../constants/sliders";
import type { SketchController } from "../hooks/useSketchController";
import {
  historyAtom,
  isDebugModeAtom,
  isIdleCollapsedAtom,
  isPanelOpenAtom,
  isRandomTargetsDrawerOpenAtom,
} from "../state/sketchStore";
import { RandomTargetsDrawer } from "./drawers/RandomTargetsDrawer";
import { ColorSection } from "./sections/ColorSection";
import { CycleSection } from "./sections/CycleSection";
import { ExportSection } from "./sections/ExportSection";
import { NumeralChoice } from "./sections/NumeralChoice";
import { ShortcutsSection } from "./sections/ShortcutsSection";
import { TimeSection } from "./sections/TimeSection";
import { VisibilitySection } from "./sections/VisibilitySection";
import { ParameterSliders } from "./ui/ParameterSliders";
import { Section } from "./ui/Section";

const GROUP_ICONS = { train: TrainFrontIcon, number: ClockIcon };

interface Props {
  controller: SketchController;
}

const iconButton =
  "bg-white/70 hover:bg-white/95 disabled:opacity-40 text-gray-800 border border-gray-300/80 px-2 py-1.5 rounded transition flex items-center justify-center cursor-pointer disabled:cursor-not-allowed text-xs font-medium shadow-xs";

/** 左側の操作パネル */
export const ControlPanel: React.FC<Props> = ({ controller }) => {
  const [isOpen, setIsOpen] = useAtom(isPanelOpenAtom);
  const setIdleCollapsed = useSetAtom(isIdleCollapsedAtom);
  const [isDrawerOpen, setIsDrawerOpen] = useAtom(
    isRandomTargetsDrawerOpenAtom,
  );
  const [isDebug] = useAtom(isDebugModeAtom);
  const history = useAtomValue(historyAtom);
  const panelRef = useRef<HTMLDivElement>(null);

  const canUndo = history.undo.length > 0;
  const canRedo = history.redo.length > 0;

  const closePanel = () => {
    setIsOpen(false);
    setIsDrawerOpen(false);
    setIdleCollapsed(false);
  };

  // パネルの外を押したら閉じる
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (panelRef.current?.contains(e.target as Node)) return;
      setIsOpen(false);
      setIsDrawerOpen(false);
    };
    window.addEventListener("pointerdown", handleOutside);
    return () => window.removeEventListener("pointerdown", handleOutside);
  }, [isOpen, setIsOpen, setIsDrawerOpen]);

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="パネルを開く (H)"
          aria-label="パネルを開く"
          className="absolute top-4 left-4 z-50 bg-white/70 hover:bg-white/90 text-gray-800 hover:text-gray-950 p-2.5 rounded-md shadow-lg backdrop-blur-md border border-white/50 transition-all flex items-center justify-center cursor-pointer active:scale-95"
        >
          <SettingsIcon className="w-5 h-5" />
        </button>
      )}

      <AnimatePresence>
        {isOpen && (
          <div
            ref={panelRef}
            className="absolute top-4 left-4 bottom-4 flex items-start gap-3 z-40 pointer-events-none"
          >
            <motion.div
              initial={{ x: -400, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -400, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="w-96 max-w-[calc(100vw-2rem)] h-full bg-white/65 backdrop-blur-xl text-gray-900 rounded-md shadow-2xl border border-white/50 flex flex-col overflow-hidden pointer-events-auto"
            >
              {/* スクロールしても見える操作 */}
              <div className="p-3 bg-white/40 backdrop-blur-md border-b border-gray-200/50 space-y-2 flex-shrink-0">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={controller.randomize}
                    title="選んだ対象をランダムに変えます (Space)"
                    className="flex-1 bg-gray-900/90 hover:bg-gray-900 active:scale-[0.99] text-white py-2 px-3 rounded font-bold transition flex items-center justify-center gap-2 cursor-pointer text-xs shadow-sm"
                  >
                    <DicesIcon className="w-4 h-4" />
                    <span>ランダム</span>
                  </button>
                  <div className="flex gap-1 flex-shrink-0">
                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={controller.undo}
                      title="元に戻す (Ctrl+Z)"
                      aria-label="元に戻す"
                      className={iconButton}
                    >
                      <Undo2Icon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canRedo}
                      onClick={controller.redo}
                      title="やり直す (Ctrl+Y)"
                      aria-label="やり直す"
                      className={iconButton}
                    >
                      <Redo2Icon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={controller.toggleDebug}
                      title="デバッグ表示 (D)"
                      aria-label="デバッグ表示"
                      className={`${iconButton} ${isDebug ? "!bg-emerald-100 !border-emerald-500" : ""}`}
                    >
                      <BugIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={closePanel}
                      title="パネルを閉じる (H)"
                      aria-label="パネルを閉じる"
                      className={iconButton}
                    >
                      <XIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen((prev) => !prev)}
                  className={`w-full py-1.5 rounded border transition flex items-center justify-center gap-1.5 cursor-pointer text-xs ${
                    isDrawerOpen
                      ? "bg-gray-200/80 border-gray-400 text-gray-900 font-semibold shadow-inner"
                      : "bg-white/70 hover:bg-white/95 text-gray-700 border-gray-300/80 shadow-xs font-medium"
                  }`}
                >
                  <SlidersHorizontalIcon className="w-3.5 h-3.5" />
                  <span>ランダム対象</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar text-xs">
                <TimeSection controller={controller} />
                <ColorSection controller={controller} />
                {SLIDER_GROUPS.map(({ id, title, sliders }) => {
                  const Icon = GROUP_ICONS[id];
                  return (
                    <Section
                      key={id}
                      title={title}
                      icon={<Icon className="w-4 h-4 text-gray-700" />}
                    >
                      {id === "number" && (
                        <NumeralChoice controller={controller} />
                      )}
                      <ParameterSliders
                        sliders={sliders}
                        controller={controller}
                      />
                    </Section>
                  );
                })}
                <VisibilitySection controller={controller} />
                <CycleSection controller={controller} />
                <ExportSection controller={controller} />
                <ShortcutsSection />
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center text-[11px] text-gray-600 hover:underline"
                >
                  © OpenStreetMap contributors
                </a>
                <a
                  href="https://maps.gsi.go.jp/development/ichiran.html"
                  target="_blank"
                  rel="noreferrer"
                  className="block text-center text-[11px] text-gray-600 hover:underline"
                >
                  標高: 国土地理院
                </a>
              </div>
            </motion.div>

            <RandomTargetsDrawer />
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
