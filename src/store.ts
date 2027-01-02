import type { Theme } from './data/extra';
import { POSITIONS } from './data/positions';
import type { Card, Level } from './types';

export interface Settings {
  names: { m: string; f: string };
  level: Level;
  size: 30 | 45 | 60;
  clothes: { m: number; f: number };
  theme: Theme;
  sound: boolean;
}

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`nd.${key}`);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
const save = (key: string, v: unknown) => localStorage.setItem(`nd.${key}`, JSON.stringify(v));

export const settings = load<Settings>('settings', { names: { m: '', f: '' }, level: 1, size: 45, sound: true, clothes: { m: 4, f: 4 }, theme: 'home' });
settings.clothes ??= { m: 4, f: 4 };
settings.theme ??= 'home';
export const saveSettings = () => save('settings', settings);

const OLD_DEFAULTS = ['正常位', '騎乗位', '後背位', '側位', '対面座位', '背面座位', '立位', '寝バック'];
/** 四十八手が1つもない以前の一覧は、自分で追加した名前を残して四十八手に入れ替える。 */
export const upgradePositions = (list: string[]) => (list.some((p) => POSITIONS.includes(p)) ? list : [...POSITIONS, ...list.filter((p) => !OLD_DEFAULTS.includes(p))]);

export let positions = upgradePositions(load<string[]>('positions', POSITIONS));
export function setPositions(next: string[]) {
  save('positions', next);
  positions = next;
}

export let overrides = load<Record<string, Card | null>>('cards', {});
export function setOverrides(next: Record<string, Card | null>) {
  save('cards', next); // 保存に失敗したら例外を投げ、画面側で知らせる
  overrides = next;
}
