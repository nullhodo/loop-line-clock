import type { RouteId } from "../types/sketch";

/** 駅ナンバリングと、日本語以外の駅名 */
export interface StationTranslation {
  number: string;
  en: string;
  zh: string;
  ko: string;
}

/** 1駅ぶん。日本語、番号、英語、中国語 (簡体字)、韓国語の順 */
type StationRow = [string, string, string, string, string];

const YAMANOTE: StationRow[] = [
  ["東京", "01", "Tōkyō", "东京", "도쿄"],
  ["神田", "02", "Kanda", "神田", "간다"],
  ["秋葉原", "03", "Akihabara", "秋叶原", "아키하바라"],
  ["御徒町", "04", "Okachimachi", "御徒町", "오카치마치"],
  ["上野", "05", "Ueno", "上野", "우에노"],
  ["鶯谷", "06", "Uguisudani", "莺谷", "우구이스다니"],
  ["日暮里", "07", "Nippori", "日暮里", "닛포리"],
  ["西日暮里", "08", "Nishi-Nippori", "西日暮里", "니시닛포리"],
  ["田端", "09", "Tabata", "田端", "다바타"],
  ["駒込", "10", "Komagome", "驹込", "고마고메"],
  ["巣鴨", "11", "Sugamo", "巢鸭", "스가모"],
  ["大塚", "12", "Ōtsuka", "大冢", "오쓰카"],
  ["池袋", "13", "Ikebukuro", "池袋", "이케부쿠로"],
  ["目白", "14", "Mejiro", "目白", "메지로"],
  ["高田馬場", "15", "Takadanobaba", "高田马场", "다카다노바바"],
  ["新大久保", "16", "Shin-Ōkubo", "新大久保", "신오쿠보"],
  ["新宿", "17", "Shinjuku", "新宿", "신주쿠"],
  ["代々木", "18", "Yoyogi", "代代木", "요요기"],
  ["原宿", "19", "Harajuku", "原宿", "하라주쿠"],
  ["渋谷", "20", "Shibuya", "涩谷", "시부야"],
  ["恵比寿", "21", "Ebisu", "惠比寿", "에비스"],
  ["目黒", "22", "Meguro", "目黑", "메구로"],
  ["五反田", "23", "Gotanda", "五反田", "고탄다"],
  ["大崎", "24", "Ōsaki", "大崎", "오사키"],
  ["品川", "25", "Shinagawa", "品川", "시나가와"],
  [
    "高輪ゲートウェイ",
    "26",
    "Takanawa Gateway",
    "高轮Gateway",
    "다카나와게이트웨이",
  ],
  ["田町", "27", "Tamachi", "田町", "다마치"],
  ["浜松町", "28", "Hamamatsuchō", "滨松町", "하마마쓰초"],
  ["新橋", "29", "Shimbashi", "新桥", "신바시"],
  ["有楽町", "30", "Yūrakuchō", "有乐町", "유라쿠초"],
];

const OSAKA: StationRow[] = [
  ["天王寺", "01", "Tennōji", "天王寺", "덴노지"],
  ["寺田町", "02", "Teradachō", "寺田町", "데라다초"],
  ["桃谷", "03", "Momodani", "桃谷", "모모다니"],
  ["鶴橋", "04", "Tsuruhashi", "鹤桥", "쓰루하시"],
  ["玉造", "05", "Tamatsukuri", "玉造", "다마쓰쿠리"],
  ["森ノ宮", "06", "Morinomiya", "森之宫", "모리노미야"],
  ["大阪城公園", "07", "Ōsakajōkōen", "大阪城公园", "오사카조코엔"],
  ["京橋", "08", "Kyōbashi", "京桥", "교바시"],
  ["桜ノ宮", "09", "Sakuranomiya", "樱之宫", "사쿠라노미야"],
  ["天満", "10", "Temma", "天满", "덴마"],
  ["大阪", "11", "Ōsaka", "大阪", "오사카"],
  ["福島", "12", "Fukushima", "福岛", "후쿠시마"],
  ["野田", "13", "Noda", "野田", "노다"],
  ["西九条", "14", "Nishikujō", "西九条", "니시쿠조"],
  ["弁天町", "15", "Bentenchō", "弁天町", "벤텐초"],
  ["大正", "16", "Taishō", "大正", "다이쇼"],
  ["芦原橋", "17", "Ashiharabashi", "芦原桥", "아시하라바시"],
  ["今宮", "18", "Imamiya", "今宫", "이마미야"],
  ["新今宮", "19", "Shin-Imamiya", "新今宫", "신이마미야"],
];

const MEIJO: StationRow[] = [
  ["金山", "01", "Kanayama", "金山", "가나야마"],
  ["東別院", "02", "Higashi Betsuin", "东别院", "히가시베쓰인"],
  ["上前津", "03", "Kamimaezu", "上前津", "가미마에즈"],
  ["矢場町", "04", "Yabacho", "矢场町", "야바초"],
  ["栄", "05", "Sakae", "荣", "사카에"],
  ["久屋大通", "06", "Hisaya-odori", "久屋大通", "히사야오도리"],
  ["名古屋城", "07", "Nagoyajo", "名古屋城", "나고야조"],
  ["名城公園", "08", "Meijo Koen", "名城公园", "메이조코엔"],
  ["黒川", "09", "Kurokawa", "黑川", "구로카와"],
  ["志賀本通", "10", "Shiga-hondori", "志贺本通", "시가혼도리"],
  ["平安通", "11", "Heian-dori", "平安通", "헤이안도리"],
  ["大曽根", "12", "Ozone", "大曾根", "오조네"],
  [
    "ナゴヤドーム前矢田",
    "13",
    "Nagoya Dome-mae Yada",
    "名古屋巨蛋前矢田",
    "나고야돔마에야다",
  ],
  ["砂田橋", "14", "Sunadabashi", "砂田桥", "스나다바시"],
  ["茶屋ヶ坂", "15", "Chayagasaka", "茶屋坂", "자야가사카"],
  ["自由ヶ丘", "16", "Jiyugaoka", "自由之丘", "지유가오카"],
  ["本山", "17", "Motoyama", "本山", "모토야마"],
  ["名古屋大学", "18", "Nagoya Daigaku", "名古屋大学", "나고야다이가쿠"],
  ["八事日赤", "19", "Yagoto Nisseki", "八事日赤", "야고토닛세키"],
  ["八事", "20", "Yagoto", "八事", "야고토"],
  [
    "総合リハビリセンター",
    "21",
    "Sogo Rihabiri Center",
    "综合复健中心",
    "소고리하비리센터",
  ],
  [
    "瑞穂運動場東",
    "22",
    "Mizuho Undojo Higashi",
    "瑞穗运动场东",
    "미즈호운도조히가시",
  ],
  ["新瑞橋", "23", "Aratama-bashi", "新瑞桥", "아라타마바시"],
  ["妙音通", "24", "Myoon-dori", "妙音通", "묘온도리"],
  ["堀田", "25", "Horita", "堀田", "호리타"],
  [
    "熱田神宮伝馬町",
    "26",
    "Atsuta Jingu Temma-cho",
    "热田神宫传马町",
    "아쓰타진구텐마초",
  ],
  [
    "熱田神宮西",
    "27",
    "Atsuta Jingu Nishi",
    "热田神宫西",
    "아쓰타진구니시",
  ],
  ["西高蔵", "28", "Nishi Takakura", "西高藏", "니시타카쿠라"],
];

/** 日本語の駅名から引けるようにする */
const toTranslations = (
  rows: readonly StationRow[],
): Map<string, StationTranslation> =>
  new Map(
    rows.map(([name, number, en, zh, ko]) => [
      name,
      { number, en, zh, ko },
    ]),
  );

export const STATION_TRANSLATIONS: Record<
  RouteId,
  Map<string, StationTranslation>
> = {
  yamanote: toTranslations(YAMANOTE),
  osaka: toTranslations(OSAKA),
  meijo: toTranslations(MEIJO),
};
