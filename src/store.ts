import { POSITIONS } from './data/positions';
import type { Card, Level } from './types';

export interface Settings {
  names: { m: string; f: string };
  level: Level;
  size: 30 | 45 | 60;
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

export const settings = load<Settings>('settings', { names: { m: '', f: '' }, level: 1, size: 45, sound: true });
export const saveSettings = () => save('settings', settings);

export let positions = load<string[]>('positions', POSITIONS);
export function setPositions(next: string[]) {
  save('positions', next);
  positions = next;
}

export let overrides = load<Record<string, Card | null>>('cards', {});
export function setOverrides(next: Record<string, Card | null>) {
  save('cards', next); // 保存に失敗したら例外を投げ、画面側で知らせる
  overrides = next;
}
