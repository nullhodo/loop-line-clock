// 国土地理院の標高タイルから、山手線の線路の標高と周りの地形を求め、src/data/terrain.jsonに保存する
// 先にfetch-routes.mjsを実行しておく
import { readFile, writeFile } from "node:fs/promises";

const TILE_URL = "https://cyberjapandata.gsi.go.jp/xyz";
const TIMEOUT_MS = 30000;
const CONCURRENCY = 6;
const ROUTES = new URL("../src/data/routes.json", import.meta.url);
const OUTPUT = new URL("../src/data/terrain.json", import.meta.url);
const METERS_PER_DEGREE = 111320;
const TILE_SIZE = 256;

/** 地形に使う10mメッシュと、線路に使う5mメッシュ */
const TERRAIN_SOURCE = { layer: "dem", zoom: 13 };
const TRACK_SOURCE = { layer: "dem5a", zoom: 15 };

/** 地形の格子の間隔、線路の外側に広げる幅、台の角の丸み (m) */
const GRID_METERS = 60;
const MARGIN_METERS = 1500;
const CORNER_METERS = 2000;
/** 等高線の間隔と、標高のならし幅 (格子の数) */
const LEVEL_METERS = 5;
const SMOOTHING_PASSES = 3;
/** 間引くときに許すずれ (m) と、省く小さな輪の面積 (m²) */
const TOLERANCE_METERS = 14;
const MIN_AREA = 60000;
/** 線路の標高を調べる点の数。文字盤の線路の点の数の約数にする */
const TRACK_SAMPLES = 480;
/** 橋や切り通しの細かい段差をならす、前後の点の数 */
const TRACK_SMOOTHING = 5;

const { routes } = JSON.parse(await readFile(ROUTES, "utf8"));
const { center, points } = routes.find(({ id }) => id === "yamanote");
const eastScale =
  METERS_PER_DEGREE * Math.cos((center.lat * Math.PI) / 180);

/** 路線の中央からの距離 (m) を、タイル座標にする */
function toTilePosition([x, y], zoom) {
  const latitude =
    ((center.lat - y / METERS_PER_DEGREE) * Math.PI) / 180;
  const longitude = center.lon + x / eastScale;
  const count = 2 ** zoom;
  return [
    ((longitude + 180) / 360) * count,
    ((1 - Math.asinh(Math.tan(latitude)) / Math.PI) / 2) * count,
  ];
}

/** 標高タイルを1枚読む。海などでタイルがなければnull */
async function fetchTile(layer, zoom, x, y) {
  const response = await fetch(`${TILE_URL}/${layer}/${zoom}/${x}/${y}.txt`, {
    headers: { "User-Agent": "terrain-fetch/1.0" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${layer} ${x}/${y}: ${response.status}`);
  const text = await response.text();
  return text
    .trim()
    .split("\n")
    .map((line) =>
      line
        .split(",")
        .slice(0, TILE_SIZE)
        .map((value) => (value === "e" ? Number.NaN : Number(value))),
    );
}

/** 点の並びに必要なタイルを読み、各点の標高を返す。値がない点はNaN */
async function sampleElevations(positions, { layer, zoom }) {
  const located = positions.map((position) => toTilePosition(position, zoom));
  const keys = [
    ...new Set(
      located.map(([x, y]) => `${Math.floor(x)}/${Math.floor(y)}`),
    ),
  ];
  const tiles = new Map();
  const queue = [...keys];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let key = queue.shift(); key; key = queue.shift()) {
        const [x, y] = key.split("/").map(Number);
        tiles.set(key, await fetchTile(layer, zoom, x, y));
      }
    }),
  );
  console.log(layer, "tiles", keys.length);
  return located.map(([x, y]) => {
    const tile = tiles.get(`${Math.floor(x)}/${Math.floor(y)}`);
    const row = tile?.[Math.floor((y % 1) * TILE_SIZE)];
    return row?.[Math.floor((x % 1) * TILE_SIZE)] ?? Number.NaN;
  });
}

/** 閉じた折れ線を等間隔の点に置き直す */
function resampleRing(ring, count) {
  const distances = [0];
  ring.forEach(([x, y], index) => {
    const [nextX, nextY] = ring[(index + 1) % ring.length];
    distances.push(distances[index] + Math.hypot(nextX - x, nextY - y));
  });
  let segment = 0;
  return Array.from({ length: count }, (_, index) => {
    const target = (index / count) * distances[ring.length];
    while (distances[segment + 1] < target) segment++;
    const amount =
      (target - distances[segment]) /
      (distances[segment + 1] - distances[segment]);
    const [startX, startY] = ring[segment];
    const [endX, endY] = ring[(segment + 1) % ring.length];
    return [
      startX + (endX - startX) * amount,
      startY + (endY - startY) * amount,
    ];
  });
}

/** 前後の点の、値がある標高を平均する */
const smoothLoop = (values, radius) =>
  values.map((_, index) => {
    const near = [];
    for (let offset = -radius; offset <= radius; offset++) {
      near.push(values[(index + offset + values.length) % values.length]);
    }
    const valid = near.filter(Number.isFinite);
    return valid.reduce((sum, value) => sum + value, 0) / valid.length;
  });

/** 点と線分の距離 */
function distanceToSegment([x, y], [startX, startY], [endX, endY]) {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const lengthSquared = deltaX ** 2 + deltaY ** 2 || 1;
  const amount = Math.max(
    0,
    Math.min(1, ((x - startX) * deltaX + (y - startY) * deltaY) / lengthSquared),
  );
  return Math.hypot(x - startX - deltaX * amount, y - startY - deltaY * amount);
}

/** Douglas-Peucker法で折れ線を間引く */
function simplify(line) {
  let farthest = 0;
  let farthestDistance = 0;
  for (let index = 1; index < line.length - 1; index++) {
    const distance = distanceToSegment(line[index], line[0], line.at(-1));
    if (distance > farthestDistance) {
      farthest = index;
      farthestDistance = distance;
    }
  }
  if (farthestDistance <= TOLERANCE_METERS) return [line[0], line.at(-1)];
  return [
    ...simplify(line.slice(0, farthest + 1)).slice(0, -1),
    ...simplify(line.slice(farthest)),
  ];
}

/** 値が0より大きい範囲の輪郭を、マーチングスクエア法で輪にする */
function traceContours(field, columns, rows, toMeters) {
  const at = (column, row) => field[row * columns + column];
  /** 格子の辺を、つなぐときの目印にする */
  const next = new Map();
  const positions = new Map();
  const cross = (key, [columnA, rowA], [columnB, rowB]) => {
    const start = at(columnA, rowA);
    const amount = start / (start - at(columnB, rowB));
    positions.set(
      key,
      toMeters(
        columnA + (columnB - columnA) * amount,
        rowA + (rowB - rowA) * amount,
      ),
    );
    return key;
  };
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const corners = [
        [column, row],
        [column + 1, row],
        [column + 1, row + 1],
        [column, row + 1],
      ];
      const inside = corners.map(([x, y]) => at(x, y) > 0);
      const keys = [
        `h${column},${row}`,
        `v${column + 1},${row}`,
        `h${column},${row + 1}`,
        `v${column},${row}`,
      ];
      const starts = [];
      const ends = [];
      for (let side = 0; side < 4; side++) {
        const following = (side + 1) % 4;
        if (inside[side] === inside[following]) continue;
        const key = cross(keys[side], corners[side], corners[following]);
        if (inside[side]) starts.push([side, key]);
        else ends.push([side, key]);
      }
      // 内側を右に見て進むので、出た辺から次に入る辺へつなぐ
      for (const [side, key] of starts) {
        const [, target] = ends.reduce((best, candidate) =>
          (candidate[0] - side + 4) % 4 < (best[0] - side + 4) % 4
            ? candidate
            : best,
        );
        next.set(key, target);
      }
    }
  }
  const rings = [];
  while (next.size > 0) {
    const [first] = next.keys();
    const ring = [];
    for (let key = first; next.has(key); ) {
      const following = next.get(key);
      ring.push(positions.get(key));
      next.delete(key);
      key = following;
    }
    rings.push(ring);
  }
  return rings;
}

const getArea = (ring) =>
  Math.abs(
    ring.reduce((sum, [x, y], index) => {
      const [nextX, nextY] = ring[(index + 1) % ring.length];
      return sum + x * nextY - nextX * y;
    }, 0) / 2,
  );

/** 小さな輪を省き、残りを間引いて整数にする */
const cleanRings = (rings) =>
  rings
    .filter((ring) => getArea(ring) >= MIN_AREA)
    .map((ring) => {
      const half = Math.floor(ring.length / 2);
      return [
        ...simplify(ring.slice(0, half + 1)).slice(0, -1),
        ...simplify([...ring.slice(half), ring[0]]).slice(0, -1),
      ].map((position) => position.map(Math.round));
    });

const horizontal = points.map(([x]) => x);
const vertical = points.map(([, y]) => y);
const left = Math.min(...horizontal) - MARGIN_METERS;
const right = Math.max(...horizontal) + MARGIN_METERS;
const top = Math.min(...vertical) - MARGIN_METERS;
const bottom = Math.max(...vertical) + MARGIN_METERS;
// 輪郭が必ず閉じるように、台の外側に1周ぶんの格子を足す
const columns = Math.ceil((right - left) / GRID_METERS) + 3;
const rows = Math.ceil((bottom - top) / GRID_METERS) + 3;
const toMeters = (column, row) => [
  left + (column - 1) * GRID_METERS,
  top + (row - 1) * GRID_METERS,
];
const grid = Array.from({ length: columns * rows }, (_, index) =>
  toMeters(index % columns, Math.floor(index / columns)),
);

/** 角の丸い台の、縁から内側への距離。外側は負になる */
const plate = grid.map(([x, y]) => {
  const outX =
    Math.abs(x - (left + right) / 2) - (right - left) / 2 + CORNER_METERS;
  const outY =
    Math.abs(y - (top + bottom) / 2) - (bottom - top) / 2 + CORNER_METERS;
  return (
    CORNER_METERS -
    Math.hypot(Math.max(outX, 0), Math.max(outY, 0)) -
    Math.min(Math.max(outX, outY), 0)
  );
});

const trackPoints = resampleRing(points, TRACK_SAMPLES);
const [rawTerrain, fineTrack, coarseTrack] = await Promise.all([
  sampleElevations(grid, TERRAIN_SOURCE),
  sampleElevations(trackPoints, TRACK_SOURCE),
  sampleElevations(trackPoints, TERRAIN_SOURCE),
]);

/** 隣り合う格子の、値がある標高と平均する。水面は水面のまま残す */
function smoothGrid(values) {
  return values.map((value, index) => {
    if (!Number.isFinite(value)) return value;
    let sum = value * 2;
    let weight = 2;
    for (const offset of [-1, 1, -columns, columns]) {
      const near = values[index + offset];
      if (!Number.isFinite(near)) continue;
      sum += near;
      weight++;
    }
    return sum / weight;
  });
}
let terrain = rawTerrain;
for (let pass = 0; pass < SMOOTHING_PASSES; pass++) {
  terrain = smoothGrid(terrain);
}

/** 台の内側で、指定した値が正になる範囲の輪郭 */
const traceWithinPlate = (getValue) =>
  cleanRings(
    traceContours(
      // 縁までの距離 (m) は標高の差より大きいので、桁をそろえる
      plate.map((edge, index) => {
        const value = Math.min(edge * 0.05, getValue(index));
        return value === 0 ? 1e-6 : value;
      }),
      columns,
      rows,
      toMeters,
    ),
  );

const highest = Math.max(...terrain.filter(Number.isFinite));
const layers = [
  // 標高0m未満の低地も陸なので、値の有無で分ける
  {
    elevation: 0,
    rings: traceWithinPlate((index) =>
      Number.isFinite(terrain[index]) ? 1 : -1,
    ),
  },
];
for (
  let elevation = LEVEL_METERS;
  elevation < highest;
  elevation += LEVEL_METERS
) {
  const rings = traceWithinPlate((index) =>
    Number.isFinite(terrain[index]) ? terrain[index] - elevation : -elevation,
  );
  if (rings.length > 0) layers.push({ elevation, rings });
}

const track = smoothLoop(
  fineTrack.map((value, index) =>
    Number.isFinite(value) ? value : coarseTrack[index],
  ),
  TRACK_SMOOTHING,
).map((value) => Math.round(value * 10) / 10);

console.log(
  "terrain max",
  highest.toFixed(1),
  "track",
  Math.min(...track),
  "-",
  Math.max(...track),
  "missing",
  fineTrack.filter((value) => !Number.isFinite(value)).length,
);
for (const { elevation, rings } of layers) {
  console.log(
    `${elevation}m`,
    rings.length,
    rings.reduce((sum, ring) => sum + ring.length, 0),
  );
}

await writeFile(
  OUTPUT,
  `${JSON.stringify({
    source: "国土地理院 標高タイル",
    plate: cleanRings(traceContours(plate, columns, rows, toMeters))[0],
    layers,
    track,
  })}\n`,
);
