export type Rgb = [number, number, number];

export interface PaletteColor {
  name: string;
  hex: string;
  rgb: Rgb;
}

export interface ColorPalette {
  title: string;
  comment: string;
  colors: PaletteColor[];
  /** 1色から生成した、またはJSONから復元したパレット */
  isCustom?: boolean;
}

export type RouteId = "yamanote" | "osaka" | "meijo";
/** 真上から見た文字盤か、地形を付けた立体か */
export type ViewMode = "flat" | "relief";
/** どの路線の文字盤を出すか */
export type RouteMode = "all" | RouteId;
/** 現在時刻を指すか、1周期で12時間を早回しするか */
export type TimeMode = "now" | "run";
/** 昼と夜のどちらの見た目にするか。autoは実際の時刻に合わせる */
export type Appearance = "auto" | "light" | "dark";
/** 駅名の見せ方。日本語だけ、4言語の併記、駅名標 */
export type StationStyle = "ja" | "multi" | "sign";
/** 文字盤の書体。丸ゴシックか角ゴシック */
export type StationFont = "round" | "gothic";
/** 文字盤の1〜12の表記 */
export type NumeralStyle =
  | "arabic"
  | "roman"
  | "kanji"
  | "zodiac"
  | "platform"
  | "frame"
  | "station";

/** 絵を決めるすべてのパラメータ。JSONと履歴の対象 */
export interface SketchParameters {
  paletteIndex: number;
  backgroundColorHex: string;
  yamanoteColorHex: string;
  osakaColorHex: string;
  meijoColorHex: string;
  textColorHex: string;

  viewMode: ViewMode;
  routeMode: RouteMode;
  timeMode: TimeMode;
  appearance: Appearance;
  cycleMs: number;

  minuteCarCount: number;
  hourCarCount: number;
  carSize: number;
  numeralStyle: NumeralStyle;
  numberSize: number;
  numberInset: number;

  /** 立体を見る向き (度)。傾きは90で真上 */
  reliefYaw: number;
  reliefTilt: number;
  /** 標高を何倍に強調するか */
  reliefHeight: number;

  showHands: boolean;
  showStationNames: boolean;
  stationStyle: StationStyle;
  stationFont: StationFont;

  grainIntensity: number;
  randomSeedValue: number;
}

type KeysOfType<ValueType> = {
  [Key in keyof SketchParameters]: SketchParameters[Key] extends ValueType
    ? Key
    : never;
}[keyof SketchParameters];

export type NumericParameterKey = KeysOfType<number>;
export type ToggleParameterKey = KeysOfType<boolean>;
export type ColorParameterKey =
  | "backgroundColorHex"
  | "yamanoteColorHex"
  | "osakaColorHex"
  | "meijoColorHex"
  | "textColorHex";

/** ランダム実行で変えられる項目 */
export type RandomTargetKey =
  | "palette"
  | "minuteCarCount"
  | "hourCarCount"
  | "carSize"
  | "numberSize"
  | "numberInset";

export type RandomTargets = Record<RandomTargetKey, boolean>;

/** 書き出した画像・動画と同じ名前で保存するJSON */
export interface SketchConfigFile {
  sketchName: string;
  exportedAt: string;
  resolution: { width: number; height: number };
  /** 論理ピクセルでの画面サイズ */
  canvasSize: { width: number; height: number };
  /** 文字盤が指していた時刻。12時からの経過時間 */
  dialMs: number;
  randomSeed: number;
  isAutoRandom: boolean;
  palette: ColorPalette;
  parameters: SketchParameters;
  randomTargets: RandomTargets;
}
