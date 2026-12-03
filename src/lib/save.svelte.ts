// 記録（ブラウザの localStorage に保存。サーバーには送らない）
import type { App } from './data';

const KEY = 'gotcha.save.v1';
const SETTINGS_KEY = 'gotcha.settings.v1';

export interface OwnedEntry {
	c: number; // 持っている枚数
	t: number; // 初めて引いた時刻（ms）
}

export interface SaveData {
	v: 1;
	owned: Record<string, OwnedEntry>;
	draws: number; // 引いた回数（枚数）
	pulls: number; // ボタンを押した回数
	history: { id: string; t: number; n?: 1 }[]; // 新しい順。n=NEW だった
	fav: string[];
}

const empty = (): SaveData => ({ v: 1, owned: {}, draws: 0, pulls: 0, history: [], fav: [] });

function read<T>(key: string, fallback: T): T {
	try {
		const s = localStorage.getItem(key);
		return s ? { ...fallback, ...JSON.parse(s) } : fallback;
	} catch {
		return fallback;
	}
}

function write(key: string, v: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(v));
	} catch {
		/* 保存できない環境（プライベートモードなど）でも遊べるようにする */
	}
}

export const save = $state<SaveData>(read(KEY, empty()));

export function persist() {
	write(KEY, $state.snapshot(save));
}

/** 引いた結果を記録し、それぞれが NEW だったかを返す */
export function recordDraws(apps: App[]): boolean[] {
	const now = Date.now();
	const news = apps.map((a) => {
		const e = save.owned[a.id];
		if (e) {
			e.c++;
			return false;
		}
		save.owned[a.id] = { c: 1, t: now };
		return true;
	});
	save.draws += apps.length;
	save.pulls++;
	const items = apps.map((a, i) => (news[i] ? { id: a.id, t: now, n: 1 as const } : { id: a.id, t: now }));
	save.history = [...items.reverse(), ...save.history].slice(0, 200);
	persist();
	return news;
}

export function toggleFav(id: string) {
	save.fav = save.fav.includes(id) ? save.fav.filter((x) => x !== id) : [...save.fav, id];
	persist();
}

export function resetSave() {
	Object.assign(save, empty());
	persist();
}

/** 引き継ぎ用の文字列（base64 の JSON） */
export function exportCode(): string {
	const json = JSON.stringify($state.snapshot(save));
	return btoa(String.fromCharCode(...new TextEncoder().encode(json)));
}

export function importCode(code: string): boolean {
	try {
		const bin = atob(code.trim());
		const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
		const d = JSON.parse(json) as SaveData;
		if (d.v !== 1 || typeof d.owned !== 'object') return false;
		Object.assign(save, empty(), d);
		persist();
		return true;
	} catch {
		return false;
	}
}

// ---------- 設定 ----------

export type FxMode = 'all' | 'rare' | 'skip';

export interface Settings {
	sound: boolean;
	volume: number;
	vibrate: boolean;
	fx: FxMode;
}

export const settings = $state<Settings>(
	read(SETTINGS_KEY, { sound: true, volume: 0.7, vibrate: true, fx: 'all' as FxMode })
);

export function persistSettings() {
	write(SETTINGS_KEY, $state.snapshot(settings));
}
