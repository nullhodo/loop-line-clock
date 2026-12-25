import type {
  Appearance,
  NumeralStyle,
  RandomTargetKey,
  RandomTargets,
  RouteMode,
  SketchParameters,
  StationFont,
  StationStyle,
  TimeMode,
  ViewMode,
} from "../types/sketch";

/** 書き出すファイル名とJSONに使うスケッチ名 */
export const SKETCH_NAME = "loop-line-clock";

/** この時間だけ操作がないと、パネルを閉じる */
export const UI_IDLE_TIMEOUT_MS = 12000;
export const MAX_HISTORY_DEPTH = 40;

export const FRAME_RATE = 60;
/** 書き出す画像の短辺 */
export const EXPORT_SHORT_SIDE = 2160;

export const RELIEF_TILT_RANGE = { min: 20, max: 90 };

export const DEFAULT_PARAMETERS: SketchParameters = {
  paletteIndex: 0,
  backgroundColorHex: "#FFFFFF",
  yamanoteColorHex: "#80C241",
  osakaColorHex: "#EB3B2E",
  meijoColorHex: "#B074D6",
  textColorHex: "#1D2124",

  viewMode: "flat",
  routeMode: "all",
  timeMode: "now",
  appearance: "auto",
  cycleMs: 60000,

  minuteCarCount: 4,
  hourCarCount: 2,
  carSize: 1,
  numeralStyle: "arabic",
  numberSize: 8.5,
  numberInset: 9.5,

  reliefYaw: 0,
  reliefTilt: 42,
  reliefHeight: 30,

  showHands: true,
  showStationNames: true,
  stationStyle: "sign",
  stationFont: "gothic",

  grainIntensity: 0,
  randomSeedValue: 104729,
};

export const VIEW_MODES: {
  value: ViewMode;
  label: string;
  tooltip: string;
}[] = [
  { value: "flat", label: "平面", tooltip: "真上から見た文字盤にします" },
  {
    value: "relief",
    label: "立体",
    tooltip:
      "山手線を標高のある地形に載せます。ドラッグで向きが変わります",
  },
];

export const ROUTE_MODES: { value: RouteMode; label: string }[] = [
  { value: "all", label: "すべて" },
  { value: "yamanote", label: "山手線" },
  { value: "osaka", label: "大阪環状線" },
  { value: "meijo", label: "名城線" },
];

export const TIME_MODES: {
  value: TimeMode;
  label: string;
  tooltip: string;
}[] = [
  { value: "now", label: "現在時刻", tooltip: "今の時刻を指します" },
  {
    value: "run",
    label: "早回し",
    tooltip: "1周期で12時間進み、継ぎ目なく繰り返します",
  },
];

export const APPEARANCES: {
  value: Appearance;
  label: string;
  tooltip: string;
}[] = [
  { value: "auto", label: "自動", tooltip: "18時から6時まで夜にします" },
  { value: "light", label: "昼", tooltip: "いつも昼の見た目にします" },
  { value: "dark", label: "夜", tooltip: "いつも夜の見た目にします" },
];

export const STATION_STYLES: {
  value: StationStyle;
  label: string;
  tooltip: string;
}[] = [
  {
    value: "sign",
    label: "駅名標",
    tooltip: "駅番号と4言語の駅名を、ホームの看板のように見せます",
  },
  {
    value: "multi",
    label: "4言語",
    tooltip: "日本語、英語、中国語、韓国語を並べます",
  },
  { value: "ja", label: "日本語", tooltip: "日本語だけにします" },
];

export const NUMERAL_STYLES: {
  value: NumeralStyle;
  label: string;
  tooltip: string;
}[] = [
  { value: "arabic", label: "1 2 3", tooltip: "算用数字" },
  { value: "roman", label: "I II III", tooltip: "ローマ数字" },
  { value: "kanji", label: "一 二 三", tooltip: "漢数字" },
  {
    value: "zodiac",
    label: "子 丑 寅",
    tooltip: "十二支。12時が子、6時が午です",
  },
  {
    value: "platform",
    label: "番線",
    tooltip: "ホームの番線標のような、路線の色の丸に入れます",
  },
  {
    value: "frame",
    label: "四角い枠",
    tooltip: "駅番号のような、路線の色の四角い枠に入れます",
  },
  {
    value: "station",
    label: "駅の字",
    tooltip: "その方向に一番近い駅の名前から、1字ずつ取ります",
  },
];

export const STATION_FONTS: {
  value: StationFont;
  label: string;
  tooltip: string;
}[] = [
  {
    value: "gothic",
    label: "角ゴシック",
    tooltip: "駅名と1〜12を、角ゴシックにします",
  },
  {
    value: "round",
    label: "丸ゴシック",
    tooltip: "駅名と1〜12を、丸ゴシックにします",
  },
];

/** ランダム実行で使う範囲 */
export const RANDOM_RANGES: Record<
  Exclude<RandomTargetKey, "palette">,
  { min: number; max: number; step: number }
> = {
  minuteCarCount: { min: 4, max: 8, step: 1 },
  hourCarCount: { min: 1, max: 3, step: 1 },
  carSize: { min: 0.7, max: 1.3, step: 0.05 },
  numberSize: { min: 6, max: 11, step: 0.5 },
  numberInset: { min: 9, max: 12, step: 0.5 },
};

export const DEFAULT_RANDOM_TARGETS: RandomTargets = {
  palette: true,
  minuteCarCount: true,
  hourCarCount: true,
  carSize: true,
  numberSize: true,
  numberInset: true,
};
