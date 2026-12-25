import type { StationFont } from "../types/sketch";

interface FontSet {
  ja: string;
  en: string;
  zh: string;
  ko: string;
}

/** 言語ごとの書体。字形が混ざらないように、言語別に指定する */
const FONT_SETS: Record<StationFont, FontSet> = {
  round: {
    ja: '"Zen Maru Gothic", sans-serif',
    en: '"Zen Maru Gothic", sans-serif',
    zh: '"Noto Sans SC", sans-serif',
    ko: '"Nanum Gothic", sans-serif',
  },
  gothic: {
    ja: '"Noto Sans JP", sans-serif',
    en: '"Inter", sans-serif',
    zh: '"Noto Sans SC", sans-serif',
    ko: '"Noto Sans KR", sans-serif',
  },
};

/** 選んだ書体の、言語ごとのCSSのフォント名を返す */
export const getFonts = (font: StationFont): FontSet => FONT_SETS[font];
