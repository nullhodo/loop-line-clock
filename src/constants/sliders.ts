import type {
  NumericParameterKey,
  ToggleParameterKey,
} from "../types/sketch";
import { RELIEF_TILT_RANGE } from "./parameters";

export interface SliderSpec {
  key: NumericParameterKey;
  label: string;
  min: number;
  max: number;
  step: number;
  tooltip: string;
  format: (value: number) => string;
}

interface ToggleSpec {
  key: ToggleParameterKey;
  label: string;
  tooltip: string;
}

interface SliderGroup {
  id: "train" | "number";
  title: string;
  sliders: SliderSpec[];
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
const cars = (value: number) => `${value}両`;
const decimal = (value: number) => value.toFixed(1);

export const SLIDER_GROUPS: SliderGroup[] = [
  {
    id: "train",
    title: "電車",
    sliders: [
      {
        key: "minuteCarCount",
        label: "長針の編成",
        min: 2,
        max: 16,
        step: 1,
        tooltip: "外側の線路を走る電車の両数。先頭が分を指します",
        format: cars,
      },
      {
        key: "hourCarCount",
        label: "短針の編成",
        min: 1,
        max: 4,
        step: 1,
        tooltip: "内側の線路を走る電車の両数。先頭が時を指します",
        format: cars,
      },
      {
        key: "carSize",
        label: "車両の長さ",
        min: 0.5,
        max: 1.5,
        step: 0.05,
        tooltip: "1両の長さ",
        format: percent,
      },
    ],
  },
  {
    id: "number",
    title: "数字",
    sliders: [
      {
        key: "numberSize",
        label: "大きさ",
        min: 4,
        max: 14,
        step: 0.5,
        tooltip: "1〜12の大きさ",
        format: decimal,
      },
      {
        key: "numberInset",
        label: "線路からの距離",
        min: 6,
        max: 16,
        step: 0.5,
        tooltip: "1〜12を線路からどれだけ内側に置くか",
        format: decimal,
      },
    ],
  },
];

const degrees = (value: number) => `${Math.round(value)}°`;

export const RELIEF_SLIDERS: SliderSpec[] = [
  {
    key: "reliefHeight",
    label: "高さの強調",
    min: 1,
    max: 60,
    step: 1,
    tooltip: "標高を何倍にして見せるか。1倍が実際の比率です",
    format: (value) => `${value}倍`,
  },
  {
    key: "reliefYaw",
    label: "回転",
    min: -180,
    max: 180,
    step: 1,
    tooltip: "0°で真北が上になり、ふつうの時計と同じ向きです",
    format: degrees,
  },
  {
    key: "reliefTilt",
    label: "見下ろす角度",
    ...RELIEF_TILT_RANGE,
    step: 1,
    tooltip: "90°で真上から見ます",
    format: degrees,
  },
];

export const GRAIN_SLIDER: SliderSpec = {
  key: "grainIntensity",
  label: "ざらつき",
  min: 0,
  max: 1,
  step: 0.05,
  tooltip: "紙のような粒を重ねます",
  format: percent,
};

export const TOGGLES: ToggleSpec[] = [
  {
    key: "showHands",
    label: "針の線",
    tooltip: "中心から先頭車に向かう線",
  },
  {
    key: "showStationNames",
    label: "駅名",
    tooltip: "線路の外側に並べる駅の名前",
  },
];
