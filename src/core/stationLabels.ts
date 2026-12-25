import {
  STATION_TRANSLATIONS,
  type StationTranslation,
} from "../data/stationNames";
import type { RouteId, StationStyle } from "../types/sketch";
import {
  DIAL_UNITS,
  type Point,
  type Rect,
  getRectClearance,
} from "./geometry";

/** 駅の位置と、そこでの線路の外側の向き */
export interface StationSite {
  name: string;
  /** 線路の点の番号 */
  index: number;
  position: Point;
  normal: Point;
}

export interface StationMark extends StationTranslation {
  name: string;
  position: Point;
  /** 駅名の、揃える側の端と上下の中央 */
  label: Point;
  align: "left" | "center" | "right";
  /** 駅名が占める範囲 */
  rect: Rect;
}

/** 4言語で書くときの、文字の大きさと行の中央の高さ。上端を0とする */
export const TEXT_BLOCK = {
  jaSize: DIAL_UNITS.stationFont,
  enSize: 1.3,
  subSize: 1.15,
  jaY: 1.3,
  enY: 3.2,
  subY: 4.6,
  height: 5.3,
  /** 中国語と韓国語の間隔 */
  subGap: 0.7,
};

/** 駅名標の寸法 */
export const SIGN_PLATE = {
  paddingX: 0.7,
  paddingY: 0.35,
  symbolSize: 3.7,
  symbolGap: 0.7,
  bandHeight: 0.75,
};

/** 駅名を線路の横に置くか、上下に置くかの境目 */
const SIDE_LABEL_THRESHOLD = 0.35;
/** 高さのある見せ方での境目。横に置くと隣の駅の前をふさぐので、上下を増やす */
const SIDE_BLOCK_THRESHOLD = 0.6;
/** 駅名どうしの横の間隔 */
const LABEL_SPACING = 0.6;
/** 駅名をずらす刻みと、外側へ・線路に沿ってずらす回数の上限 */
const SIMPLE_GRID = { step: 0.25, outward: 60, slide: 20 };
const BLOCK_GRID = { step: 0.5, outward: 60, slide: 24 };
const SLIDE_COST = 0.5;
const ALIGN_COST = 0.8;
const UPRIGHT_COST = 0.4;
/** 駅名と線路の中央の間に空ける距離 */
const LABEL_CLEARANCE = 4;
/** 置けない駅名があったときに、置き直す回数の上限 */
const MAX_RETRIES = 4;
/** 線路との距離を調べるときに飛ばす点の数。0.3単位ほどの間隔になる */
const RING_STRIDE = 4;
/** 置ける場所がなかったときのコスト */
const FAILURE_COST = 1000;
/** 線の交差を許して置いたときに足すコスト */
const CROSSING_COST = 500;
/** 交差する場所が見つかってから、交差しない場所を探し続けるコストの幅 */
const CROSSING_SEARCH = 8;

/** 1文字の幅の見積もり。文字の大きさに対する割合 */
function getCharacterWidth(character: string): number {
  if (character > "\u2e7f") return 1;
  if (/[MWmw]/.test(character)) return 0.92;
  if (/[ijlftrI\s-]/.test(character)) return 0.4;
  return /[A-ZŌ]/.test(character) ? 0.74 : 0.6;
}

/** 文字列の幅の見積もり。書体の読み込みを待たずに配置を決めるために使う */
export const estimateTextWidth = (text: string, size: number): number =>
  [...text].reduce(
    (total, character) => total + getCharacterWidth(character) * size,
    0,
  );

/** 4言語の駅名の、最も長い行の幅 */
function getTextBlockWidth(
  name: string,
  { en, zh, ko }: StationTranslation,
): number {
  const { jaSize, enSize, subSize, subGap } = TEXT_BLOCK;
  return Math.max(
    estimateTextWidth(name, jaSize),
    estimateTextWidth(en, enSize),
    estimateTextWidth(zh, subSize) +
      subGap +
      estimateTextWidth(ko, subSize),
  );
}

/** 駅名が占める幅と高さ */
function measureLabel(
  name: string,
  translation: StationTranslation,
  style: StationStyle,
): { width: number; height: number } {
  const { stationFont } = DIAL_UNITS;
  if (style === "ja") {
    return {
      width: name.length * stationFont,
      height: stationFont * 1.2,
    };
  }
  const width = getTextBlockWidth(name, translation);
  if (style === "multi") return { width, height: TEXT_BLOCK.height };
  const { paddingX, paddingY, symbolSize, symbolGap, bandHeight } =
    SIGN_PLATE;
  return {
    width: width + paddingX * 2 + symbolSize + symbolGap,
    height: TEXT_BLOCK.height + paddingY * 2 + bandHeight,
  };
}

/** 揃え方と位置から、駅名が占める範囲を求める */
function toRect(
  [x, y]: Point,
  align: StationMark["align"],
  { width, height }: { width: number; height: number },
): Rect {
  const start = { left: 0, center: -width / 2, right: -width }[align];
  return { x: x + start, y: y - height / 2, width, height };
}

/** 駅名が線路からこの距離より離れたら、線で結ぶ */
const LEADER_THRESHOLD = 2.2;

/** 線路の端から駅名までの、結ぶ線の両端。近ければ線は要らないのでnull */
export function getLeader(
  [x, y]: Point,
  rect: Rect,
): [Point, Point] | null {
  const endX = Math.min(Math.max(x, rect.x), rect.x + rect.width);
  const endY = Math.min(Math.max(y, rect.y), rect.y + rect.height);
  const length = Math.hypot(endX - x, endY - y);
  const inset = DIAL_UNITS.bandWidth / 2;
  if (length <= inset + LEADER_THRESHOLD) return null;
  const amount = inset / length;
  return [
    [x + (endX - x) * amount, y + (endY - y) * amount],
    [endX, endY],
  ];
}

/** 線分が範囲を横切るか */
export function crossesRect(
  [[startX, startY], [endX, endY]]: [Point, Point],
  { x, y, width, height }: Rect,
): boolean {
  let from = 0;
  let to = 1;
  for (const [start, delta, low, high] of [
    [startX, endX - startX, x, x + width],
    [startY, endY - startY, y, y + height],
  ]) {
    if (Math.abs(delta) < 1e-9) {
      if (start <= low || start >= high) return false;
      continue;
    }
    const first = (low - start) / delta;
    const second = (high - start) / delta;
    from = Math.max(from, Math.min(first, second));
    to = Math.min(to, Math.max(first, second));
  }
  return from < to;
}

/** 2つの範囲が、spacingより近いか */
const isTooClose = (first: Rect, second: Rect, spacing: number) =>
  first.x < second.x + second.width + spacing &&
  second.x < first.x + first.width + spacing &&
  first.y < second.y + second.height &&
  second.y < first.y + first.height;

interface LabelCandidate {
  outward: number;
  slide: number;
  /** 線路の向きから決めた揃え方を使うか。使わないときは、駅から横へ伸ばす */
  isPreferredAlign: boolean;
  /** 線路の傾きによらず、真上・真下・真横のどれかへずらすか */
  isUpright: boolean;
  cost: number;
}

/** 駅名の置き方の候補を、元の位置に近い順に並べる */
function listLabelCandidates(
  grid: typeof SIMPLE_GRID,
  uprightOptions: readonly boolean[],
): LabelCandidate[] {
  const candidates: LabelCandidate[] = [];
  for (let step = 0; step <= grid.outward; step++) {
    for (let side = -grid.slide; side <= grid.slide; side++) {
      for (const isPreferredAlign of [true, false]) {
        for (const isUpright of uprightOptions) {
          const outward = step * grid.step;
          const slide = side * grid.step;
          candidates.push({
            outward,
            slide,
            isPreferredAlign,
            isUpright,
            // 縦に積まれないように、線路に沿ってずらすほうを優先する
            cost:
              outward +
              Math.abs(slide) * SLIDE_COST +
              (isPreferredAlign ? 0 : ALIGN_COST) +
              (isUpright ? UPRIGHT_COST : 0),
          });
        }
      }
    }
  }
  return candidates.sort((first, second) => first.cost - second.cost);
}

const SIMPLE_CANDIDATES = listLabelCandidates(SIMPLE_GRID, [false]);
/** 看板は大きく、谷になった所で向かい合うので、ずらす向きを増やす */
const BLOCK_CANDIDATES = listLabelCandidates(BLOCK_GRID, [false, true]);

/** 上下左右のうち、最も近い向き */
const toUpright = ([x, y]: Point): Point =>
  Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)];

/** 範囲の中央 */
const getCenter = ({ x, y, width, height }: Rect): Point => [
  x + width / 2,
  y + height / 2,
];

/** 3点が右回りなら正、左回りなら負 */
const getTurn = ([ax, ay]: Point, [bx, by]: Point, [cx, cy]: Point) =>
  (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);

/** 2本の線分が交わるか */
export const doSegmentsCross = (
  [a, b]: [Point, Point],
  [c, d]: [Point, Point],
): boolean =>
  getTurn(a, b, c) * getTurn(a, b, d) < 0 &&
  getTurn(c, d, a) * getTurn(c, d, b) < 0;

/** 駅と駅名の中央を結ぶ線分。交わらなければ、駅名は駅と同じ順に並ぶ */
export const getLink = ({
  position,
  rect,
}: Pick<StationMark, "position" | "rect">): [Point, Point] => [
  position,
  getCenter(rect),
];

/** 駅と結ぶ線が、置いてあるほかの駅名や線と交わるか */
function hasLeaderCrossing(
  position: Point,
  rect: Rect,
  placed: readonly StationMark[],
): boolean {
  const leader = getLeader(position, rect);
  const link = getLink({ position, rect });
  return placed.some((other) => {
    if (doSegmentsCross(link, getLink(other))) return true;
    if (leader && crossesRect(leader, other.rect)) return true;
    const otherLeader = getLeader(other.position, other.rect);
    return otherLeader !== null && crossesRect(otherLeader, rect);
  });
}

/** 線路にもほかの駅名にも当たらない、最も近い場所に駅名を置く */
function settleLabel(
  { position, normal }: StationSite,
  size: { width: number; height: number },
  ring: readonly Point[],
  placed: readonly StationMark[],
  hasLeaders: boolean,
): Pick<StationMark, "label" | "align" | "rect"> & { cost: number } {
  const [normalX] = normal;
  const reach = DIAL_UNITS.bandWidth / 2 + DIAL_UNITS.labelGap;
  /** 駅から指定した向きに、線路を避けた位置 */
  const getBase = ([outX, outY]: Point): Point => [
    position[0] + outX * reach,
    position[1] + outY * (reach + size.height / 2.4),
  ];
  const base = getBase(normal);
  const upright = toUpright(normal);
  const uprightBase = getBase(upright);
  const sideAlign = normalX > 0 ? "left" : "right";
  const preferredAlign =
    Math.abs(normalX) >
    (hasLeaders ? SIDE_BLOCK_THRESHOLD : SIDE_LABEL_THRESHOLD)
      ? sideAlign
      : "center";
  // 線の交差が避けられないときは、重ならないことを優先する
  let crossing: ReturnType<typeof settleLabel> | null = null;
  for (const {
    outward,
    slide,
    isPreferredAlign,
    isUpright,
    cost,
  } of hasLeaders ? BLOCK_CANDIDATES : SIMPLE_CANDIDATES) {
    if (crossing && cost > crossing.cost - CROSSING_COST + CROSSING_SEARCH)
      break;
    const [outX, outY] = isUpright ? upright : normal;
    const [baseX, baseY] = isUpright ? uprightBase : base;
    const align = isPreferredAlign ? preferredAlign : sideAlign;
    const label: Point = [
      baseX + outX * outward - outY * slide,
      baseY + outY * outward + outX * slide,
    ];
    const rect = toRect(label, align, size);
    if (
      placed.some((other) => isTooClose(rect, other.rect, LABEL_SPACING))
    )
      continue;
    const isCrossing =
      hasLeaders && hasLeaderCrossing(position, rect, placed);
    if (isCrossing && crossing) continue;
    if (getRectClearance(ring, rect) < LABEL_CLEARANCE) continue;
    if (isCrossing) {
      crossing = { label, align, rect, cost: cost + CROSSING_COST };
      continue;
    }
    return { label, align, rect, cost };
  }
  if (crossing) return crossing;
  return {
    label: base,
    align: preferredAlign,
    rect: toRect(base, preferredAlign, size),
    cost: FAILURE_COST,
  };
}

interface Placement {
  marks: StationMark[];
  /** 重なりも線の交差もない場所がなかった駅 */
  failed: StationSite[];
  cost: number;
}

/** 渡した順に駅名を置き、ずらした量の合計も返す */
function placeInOrder(
  id: RouteId,
  sites: readonly StationSite[],
  ring: readonly Point[],
  style: StationStyle,
): Placement {
  const marks: StationMark[] = [];
  const failed: StationSite[] = [];
  let totalCost = 0;
  for (const site of sites) {
    const { name, position } = site;
    const translation = STATION_TRANSLATIONS[id].get(name);
    if (!translation) throw new Error(`駅名の訳がありません: ${name}`);
    const { cost, ...settled } = settleLabel(
      site,
      measureLabel(name, translation, style),
      ring,
      marks,
      style !== "ja",
    );
    totalCost += cost;
    if (cost >= CROSSING_COST) failed.push(site);
    marks.push({ name, position, ...translation, ...settled });
  }
  return { marks, failed, cost: totalCost };
}

/** 1路線ぶんの駅名の位置を決める。大きい見せ方では、置く順番も選ぶ */
export function placeStationLabels(
  id: RouteId,
  sites: readonly StationSite[],
  ring: readonly Point[],
  style: StationStyle,
): StationMark[] {
  if (style === "ja") return placeInOrder(id, sites, ring, style).marks;
  const sparseRing = ring.filter((_, index) => index % RING_STRIDE === 0);
  const placements = [sites, [...sites].reverse()].map((initial) => {
    let order = initial;
    let placement = placeInOrder(id, order, sparseRing, style);
    // 場所をふさがれた駅を先に置いて、やり直す
    for (
      let retry = 0;
      retry < MAX_RETRIES && placement.failed.length > 0;
      retry++
    ) {
      const { failed } = placement;
      order = [
        ...failed,
        ...order.filter((site) => !failed.includes(site)),
      ];
      placement = placeInOrder(id, order, sparseRing, style);
    }
    return placement;
  });
  return placements.reduce((best, other) =>
    other.cost < best.cost ? other : best,
  ).marks;
}
