import { NG_TAGS, type Card, type Gender, type Kind, type Level, type Tag } from './types';

export type Tile = 'start' | 'odai' | 'batsu' | 'fwd' | 'back' | 'roulette' | 'goal';
export const TILE_MARK: Record<Tile, string> = { start: '▶', odai: '♥', batsu: '✕', fwd: '»', back: '«', roulette: '◎', goal: '★' };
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

/** startとgoalを含めてsizeマスの盤面を作る。 */
export function makeBoard(size: number): Tile[] {
  const n = size - 2;
  const count = (r: number) => Math.round(n * r);
  const special: Tile[] = [
    ...Array<Tile>(count(0.18)).fill('batsu'),
    ...Array<Tile>(count(0.08)).fill('fwd'),
    ...Array<Tile>(count(0.07)).fill('back'),
    ...Array<Tile>(count(0.1)).fill('roulette'),
  ];
  const mid = shuffle([...special, ...Array<Tile>(n - special.length).fill('odai')]);
  return ['start', ...mid, 'goal'];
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
    const card = pick(fresh);
    used.add(card.id);
    return card;
  }
  return { id: 'fallback', kind, level, by: 'a', sec: 0, tags: [], text: '{you}の好きなところを1つ伝える' };
}

const PARTS: Record<Level, string[]> = {
  1: ['手', 'ほっぺ', '頭', '肩', 'おでこ'],
  2: ['唇', '首筋', '背中', '太もも', '鎖骨'],
  3: ['胸元', '内もも', 'お尻', '腰', 'お腹'],
};
const ACTIONS: [string, Tag?][] = [['優しく撫でる'], ['指先でなぞる'], ['じっと見つめて褒める'], ['キスする', 'k'], ['マッサージする', 'm'], ['くすぐる', 't']];

export function roulette(level: Level, banned: Set<Tag>) {
  return {
    who: ['m', 'f'] as Gender[],
    where: PARTS[level],
    what: ACTIONS.filter(([, t]) => !t || !banned.has(t)).map(([a]) => a),
  };
}

export const tagLabels = (tags: Tag[]) => tags.map((t) => NG_TAGS[t]).join('・');
