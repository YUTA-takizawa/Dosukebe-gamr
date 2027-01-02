import { BATSU, ODAI } from './data/cards';
import { THEME_ODAI, type Theme } from './data/extra';
import { NG_TAGS, type Card, type Kind, type Level, type Tag, type Who } from './types';

const hash = (s: string) => {
  let h = 5381;
  for (const ch of s) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0;
  return h.toString(36);
};

function parse(kind: Kind, src: Record<Level, string>, theme?: Theme): Card[] {
  return ([1, 2, 3] as const).flatMap((level) =>
    src[level]
      .trim()
      .split('\n')
      .map((line) => {
        const [head, text] = line.split('|');
        const [tags, by, sec] = head.split('/');
        return { theme, id: hash(`${theme ?? ''}${kind}${level}${text}`), kind, level, text, tags: [...tags] as Tag[], by: by as Who, sec: Number(sec ?? 0) };
      }),
  );
}

export const BUILTIN: Card[] = [
  ...parse('odai', ODAI),
  ...parse('batsu', BATSU),
  ...(Object.keys(THEME_ODAI) as Theme[]).flatMap((t) => parse('odai', THEME_ODAI[t], t)),
];

/** 初期カードに、編集(上書き)・削除(null)を反映する。自作カードもoverridesに入る。 */
export function allCards(overrides: Record<string, Card | null>): Card[] {
  const ids = new Set(BUILTIN.map((c) => c.id));
  const base = BUILTIN.flatMap((c) => {
    const o = overrides[c.id];
    return o === null ? [] : [o ?? c];
  });
  const added = Object.entries(overrides).flatMap(([id, c]) => (c && !ids.has(id) ? [c] : []));
  return [...base, ...added];
}

export const newId = () => `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** 読み込んだJSONを検証する。壊れたデータは例外にする。 */
export function validateOverrides(data: unknown): Record<string, Card | null> {
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  if (!isObj(data) || data.app !== 'night-dice' || !isObj(data.overrides)) throw new Error('形式が違います');
  for (const c of Object.values(data.overrides)) {
    if (c === null) continue;
    const ok =
      isObj(c) &&
      typeof c.id === 'string' &&
      typeof c.text === 'string' &&
      (c.kind === 'odai' || c.kind === 'batsu') &&
      [1, 2, 3].includes(c.level as number) &&
      ['a', 'm', 'f'].includes(c.by as string) &&
      typeof c.sec === 'number' &&
      Array.isArray(c.tags) &&
      c.tags.every((t) => typeof t === 'string' && t in NG_TAGS);
    if (!ok) throw new Error('壊れたカードが含まれています');
  }
  return data.overrides as Record<string, Card | null>;
}
