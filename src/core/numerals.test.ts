import { describe, expect, it } from "vitest";
import { NUMERAL_STYLES } from "../constants/parameters";
import { getNumeralLabels } from "./numerals";
import { getDials } from "./railway";

describe("numerals", () => {
  it("どの路線のどの表記でも、重ならない12個の文字になる", () => {
    for (const dial of getDials("ja")) {
      for (const { value } of NUMERAL_STYLES) {
        const labels = getNumeralLabels(dial, value);
        expect(labels.every((label) => label.length > 0)).toBe(true);
        expect(new Set(labels).size).toBe(12);
      }
    }
  });

  it("12時は子、6時は午になる", () => {
    const labels = getNumeralLabels(getDials("ja")[0], "zodiac");
    expect([labels[11], labels[5]]).toEqual(["子", "午"]);
  });

  it("山手線の6時は、大崎から字を取る", () => {
    const labels = getNumeralLabels(getDials("ja")[0], "station");
    expect("大崎").toContain(labels[5]);
  });
});
