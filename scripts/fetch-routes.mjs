// OpenStreetMapから路線の線形と駅の位置を取得し、src/data/routes.jsonに保存する
import { writeFile } from "node:fs/promises";

const API_URL = "https://api.openstreetmap.org/api/0.6/relation";
const TIMEOUT_MS = 30000;
const OUTPUT = new URL("../src/data/routes.json", import.meta.url);
/** どれも右回りの経路 */
const ROUTES = [
  { id: "yamanote", relationId: 1972920 },
  { id: "osaka", relationId: 10073682 },
  { id: "meijo", relationId: 1905460 },
];
/** 線形を間引くときに許すずれ (m) */
const TOLERANCE_METERS = 8;
const METERS_PER_DEGREE = 111320;

/** 点と線分の距離 */
function distanceToSegment([x, y], [startX, startY], [endX, endY]) {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const lengthSquared = deltaX ** 2 + deltaY ** 2;
  const amount = lengthSquared
    ? Math.max(
        0,
        Math.min(
          1,
          ((x - startX) * deltaX + (y - startY) * deltaY) / lengthSquared,
        ),
      )
    : 0;
  return Math.hypot(x - startX - deltaX * amount, y - startY - deltaY * amount);
}

/** Douglas-Peucker法で折れ線を間引く */
function simplify(points) {
  if (points.length < 3) return points;
  const last = points.length - 1;
  let farthest = 0;
  let farthestDistance = 0;
  for (let index = 1; index < last; index++) {
    const distance = distanceToSegment(points[index], points[0], points[last]);
    if (distance > farthestDistance) {
      farthest = index;
      farthestDistance = distance;
    }
  }
  if (farthestDistance <= TOLERANCE_METERS) return [points[0], points[last]];
  return [
    ...simplify(points.slice(0, farthest + 1)).slice(0, -1),
    ...simplify(points.slice(farthest)),
  ];
}

/** 端点が同じwayをつないで、1周する節点の列にする */
function joinWays(ways) {
  const remaining = ways.map(({ nodes }) => [...nodes]);
  const ring = remaining.shift();
  while (remaining.length > 0 && ring[0] !== ring[ring.length - 1]) {
    const tail = ring[ring.length - 1];
    const index = remaining.findIndex(
      (nodes) => nodes[0] === tail || nodes[nodes.length - 1] === tail,
    );
    if (index < 0) throw new Error(`線路が途切れています (node ${tail})`);
    const [nodes] = remaining.splice(index, 1);
    if (nodes[0] !== tail) nodes.reverse();
    ring.push(...nodes.slice(1));
  }
  if (ring[0] !== ring[ring.length - 1]) throw new Error("1周していません");
  if (remaining.length > 0) {
    console.warn(`使わなかったway: ${remaining.length}`);
  }
  return ring.slice(0, -1);
}

/** 経路と、それに含まれる線路と節点を取得する */
async function fetchElements(relationId) {
  const response = await fetch(`${API_URL}/${relationId}/full.json`, {
    headers: { "User-Agent": "route-shape-fetch/1.0" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`relation ${relationId}: HTTP ${response.status}`);
  }
  return (await response.json()).elements;
}

const elements = (
  await Promise.all(
    ROUTES.map(({ relationId }) => fetchElements(relationId)),
  )
).flat();
const byKey = new Map(
  elements.map((element) => [`${element.type}/${element.id}`, element]),
);

const routes = ROUTES.map(({ id, relationId }) => {
  const { members } = byKey.get(`relation/${relationId}`);
  const ring = joinWays(
    members
      .filter(({ type, role }) => type === "way" && role === "")
      .map(({ ref }) => byKey.get(`way/${ref}`)),
  ).map((ref) => byKey.get(`node/${ref}`));

  const latitudes = ring.map(({ lat }) => lat);
  const longitudes = ring.map(({ lon }) => lon);
  const centerLat = (Math.min(...latitudes) + Math.max(...latitudes)) / 2;
  const centerLon = (Math.min(...longitudes) + Math.max(...longitudes)) / 2;
  const eastScale =
    METERS_PER_DEGREE * Math.cos((centerLat * Math.PI) / 180);
  /** 緯度経度を、範囲の中央からの距離 (m) にする。yは下向き */
  const project = ({ lat, lon }) => [
    Math.round((lon - centerLon) * eastScale),
    Math.round((centerLat - lat) * METERS_PER_DEGREE),
  ];

  let points = ring.map(project);
  const signedArea = points.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  // yが下向きなので、面積が正なら右回り
  if (signedArea < 0) points = points.reverse();
  const half = Math.floor(points.length / 2);
  points = [
    ...simplify(points.slice(0, half + 1)).slice(0, -1),
    ...simplify([...points.slice(half), points[0]]).slice(0, -1),
  ];

  const stations = new Map();
  for (const { type, role, ref } of members) {
    if (type !== "node" || !role.startsWith("stop")) continue;
    const node = byKey.get(`node/${ref}`);
    const name = (node.tags["name:ja"] ?? node.tags.name).replace(/駅$/, "");
    if (!stations.has(name)) stations.set(name, project(node));
  }
  console.log(id, points.length, stations.size, [...stations.keys()].join(" "));
  return {
    id,
    center: { lat: centerLat, lon: centerLon },
    points,
    stations: [...stations].map(([name, [x, y]]) => ({ name, x, y })),
  };
});

await writeFile(
  OUTPUT,
  `${JSON.stringify({
    source: "© OpenStreetMap contributors (ODbL)",
    routes,
  })}\n`,
);
