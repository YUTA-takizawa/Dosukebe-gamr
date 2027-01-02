export type Level = 1 | 2 | 3;
export type Kind = 'odai' | 'batsu';
export type Gender = 'm' | 'f';
export type Who = Gender | 'a';

export const NG_TAGS = {
  k: 'キス',
  h: 'ハグ・密着',
  m: 'マッサージ',
  t: 'くすぐり',
  u: '脱衣',
  s: '恥ずかしいセリフ',
  e: '目隠し',
  c: 'コスプレ',
  x: 'セックス',
  b: '拘束',
} as const;
export type Tag = keyof typeof NG_TAGS;

export const LEVELS: Record<Level, string> = { 1: '甘め', 2: 'ドキドキ', 3: '大胆' };
export const KINDS: Record<Kind, string> = { odai: 'お題', batsu: '罰' };
export const WHO: Record<Who, string> = { a: 'どちらでも', m: '彼氏', f: '彼女' };

export interface Card {
  id: string;
  kind: Kind;
  level: Level;
  text: string;
  tags: Tag[];
  by: Who;
  sec: number;
  custom?: boolean;
  /** 指定があれば、その舞台でだけ出る */
  theme?: 'home' | 'onsen' | 'hotel';
}
