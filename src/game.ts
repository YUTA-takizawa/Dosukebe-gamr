import { BIND, WISHES } from './data/extra';
import { NG_TAGS, type Card, type Gender, type Kind, type Level, type Tag } from './types';

export type Tile = 'start' | 'odai' | 'batsu' | 'fwd' | 'back' | 'ladder' | 'snake' | 'bind' | 'mini' | 'roulette' | 'chance' | 'strip' | 'check' | 'fork' | 'secret' | 'bstrip' | 'goal';
export const TILE_MARK: Record<Tile, string> = { start: '▶', odai: '♥', batsu: '✕', fwd: '»', back: '«', roulette: '◎', chance: '？', strip: '脱', check: '駅', goal: '★', ladder: '🪜', snake: '🐍', bind: '縛', mini: '闘', fork: '分', secret: '秘', bstrip: '脱' };
export const STAGES: Record<Level, string> = { 1: '序盤', 2: '中盤', 3: '終盤' };
export const PASSES = 3;
export const NG_LIMIT = 3;

const shuffle = <T>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

/** 盤面を3等分した段階。 */
export const stageOf = (pos: number, size: number) => Math.min(3, 1 + Math.floor((pos * 3) / (size - 1))) as Level;

export interface Fork {
  at: number;
  end: number;
}

export interface Board {
  tiles: Tile[];
  /** 大胆な道のマス(分岐区間の位置ごと) */
  alt: Record<number, Tile>;
  forks: Fork[];
  /** 通過でも発動するマスの位置(昇順) */
  strips: number[];
  checks: number[];
  secrets: number[];
}

/** startとgoalを含めてsizeマス。脱衣マスはclothes個を、終盤に入る前までに均等に置く。 */
export function makeBoard(size: number, clothes: number, bind: boolean): Board {
  const n = size - 2;
  const count = (r: number) => Math.round(n * r);
  const special: Tile[] = [
    ...Array<Tile>(count(0.12)).fill('batsu'),
    ...Array<Tile>(count(0.03)).fill('fwd'),
    ...Array<Tile>(count(0.03)).fill('back'),
    ...Array<Tile>(count(0.04)).fill('ladder'),
    ...Array<Tile>(count(0.04)).fill('snake'),
    ...Array<Tile>(bind ? count(0.05) : 0).fill('bind'),
    ...Array<Tile>(count(0.08)).fill('mini'),
    ...Array<Tile>(count(0.06)).fill('roulette'),
    ...Array<Tile>(count(0.08)).fill('chance'),
  ];
  const tiles: Tile[] = ['start', ...shuffle([...special, ...Array<Tile>(n - special.length).fill('odai')]), 'goal'];
  const checks = [1, 2].map((k) => Math.ceil(((size - 1) * k) / 3));
  checks.forEach((i) => (tiles[i] = 'check'));

  // 中盤と終盤の分岐。甘い道は1マスずつ、大胆な道は2マスずつ進む
  const length = size <= 30 ? 4 : 6;
  const forks = [checks[0] + 2, checks[1] + 1].map((at) => ({ at, end: at + length }));
  const alt: Record<number, Tile> = {};
  for (const { at, end } of forks) {
    tiles[at] = 'fork';
    for (let i = at + 1; i <= end; i++) {
      tiles[i] = i % 3 === 0 ? 'roulette' : 'odai';
      alt[i] = (i - at) % 4 === 2 ? 'batsu' : 'bstrip';
    }
  }
  const inFork = (i: number) => forks.some((f) => i >= f.at && i <= f.end);

  const free = Array.from({ length: checks[1] - 1 }, (_, i) => i + 1).filter((i) => i > 1 && !checks.includes(i) && !inFork(i));
  const total = Math.min(clothes, free.length);
  const strips = Array.from({ length: total }, (_, k) => free[Math.floor(((k + 0.5) * free.length) / total)]);
  strips.forEach((i) => (tiles[i] = 'strip'));

  // 秘密の一致は終盤の通過イベント
  const late = Array.from({ length: size - 2 - checks[1] }, (_, i) => checks[1] + 1 + i).filter((i) => !inFork(i));
  const secrets = [...new Set([late[Math.floor(late.length / 3)], late[Math.floor((late.length * 2) / 3)]])].filter((i) => i !== undefined);
  secrets.forEach((i) => (tiles[i] = 'secret'));
  return { tiles, alt, forks, strips, checks, secrets };
}

/** NGを除き、手番の人が実行できるカードを、なるべく重複なく引く。無ければ下の段階から探す。 */
export function draw(cards: Card[], kind: Kind, level: Level, by: Gender, banned: Set<Tag>, used: Set<string>): Card {
  for (let l = level; l >= 1; l--) {
    const pool = cards.filter((c) => c.kind === kind && c.level === l && (c.by === 'a' || c.by === by) && !c.tags.some((t) => banned.has(t)));
    if (!pool.length) continue;
    let fresh = pool.filter((c) => !used.has(c.id));
    if (!fresh.length) {
      pool.forEach((c) => used.delete(c.id));
      fresh = pool;
    }
    const themed = fresh.filter((c) => c.theme);
    const card = pick(themed.length && Math.random() < 0.35 ? themed : fresh);
    used.add(card.id);
    return card;
  }
  return { id: 'fallback', kind, level, by: 'a', sec: 0, tags: [], text: '{you}の好きなところを1つ伝える' };
}

type Tagged = [string, Tag?];
const allowed = (list: Tagged[], banned: Set<Tag>) => list.filter(([, t]) => !t || !banned.has(t)).map(([a]) => a);

/** 脱ぐ服がないときの代わり(30秒)。 */
export const skinship = (banned: Set<Tag>) =>
  pick(allowed([['{you}の素肌を30秒やさしく撫でる'], ['{you}に30秒ぴったり密着する', 'h'], ['{you}の好きな場所に30秒キスする', 'k'], ['{you}の体を30秒マッサージする', 'm']], banned));

const STRIP_TEXT: Record<Level, Tagged[]> = {
  1: [['靴下や上着など、軽いものを1枚脱ぐ'], ['好きなものを1枚、自分で脱ぐ'], ['{you}が選んだ小物か上着を1枚脱ぐ']],
  2: [['色っぽい仕草で1枚脱ぐ'], ['{you}に1枚脱がせてもらう'], ['{you}の目を見たまま、ゆっくり1枚脱ぐ']],
  3: [['焦らしながら1枚脱ぐ'], ['{you}に時間をかけて1枚脱がせてもらう'], ['{you}に密着したまま1枚脱ぐ', 'h']],
};
export const stripText = (stage: Level, banned: Set<Tag>) => pick(allowed(STRIP_TEXT[stage], banned));

export const bindText = (stage: Level, banned: Set<Tag>) => pick(allowed(BIND[stage], banned));
export const matchWishes = (a: Set<string>, b: Set<string>, banned: Set<Tag>) => allowed(WISHES, banned).filter((w) => a.has(w) && b.has(w));

/** おじゃま神のいたずら。段階が進むと大胆になる。 */
const MISCHIEF: Record<Level, Tagged[]> = {
  1: [['次の手番まで語尾に「にゃ」をつける', 's'], ['{you}に脇腹を10秒くすぐられる', 't'], ['{you}におでこを軽くつつかれて、かわいい声を出す'], ['次の手番まで{you}を「様」づけで呼ぶ']],
  2: [['{you}に耳元で息を吹きかけられる'], ['{you}に首筋を10秒くすぐられる', 't'], ['両手を後ろにして、{you}のいたずらに15秒耐える'], ['{you}に太ももを10秒撫でられる']],
  3: [['{you}に20秒、好きな場所を触られる。手出し禁止'], ['{you}に20秒焦らされる'], ['目を閉じて、{you}のいたずらに20秒耐える'], ['{you}に20秒、首筋にキスされる', 'k']],
};
export const mischief = (stage: Level, banned: Set<Tag>) => pick(allowed(MISCHIEF[stage], banned));

export type Chance = 'swap' | 'pass' | 'order' | 'punish' | 'forward' | 'again' | 'jama' | 'strip';
export const CHANCE_TEXT: Record<Chance, string> = {
  swap: '位置を入れ替え! 二人の駒の場所が交換されます',
  pass: 'パスが1回増える!',
  order: '王様の権利! {you}にお願いを1つできる',
  punish: '{you}が罰カードを引く',
  forward: '追い風! 4マス進む',
  again: 'もう一回サイコロを振れる',
  jama: 'おじゃま神が{you}に取り付く',
  strip: '{you}の服を1枚脱がせる',
};

const PARTS: Record<Level, string[]> = {
  1: ['手', 'ほっぺ', '頭', '肩', 'おでこ'],
  2: ['唇', '首筋', '背中', '太もも', '鎖骨'],
  3: ['胸元', '内もも', 'お尻', '腰', 'お腹'],
};
const ACTIONS: Tagged[] = [['優しく撫でる'], ['指先でなぞる'], ['じっと見つめて褒める'], ['キスする', 'k'], ['マッサージする', 'm'], ['くすぐる', 't']];

export function roulette(level: Level, banned: Set<Tag>) {
  return { who: ['m', 'f'] as Gender[], where: PARTS[level], what: allowed(ACTIONS, banned) };
}

export const tagLabels = (tags: Tag[]) => tags.map((t) => NG_TAGS[t]).join('・');
