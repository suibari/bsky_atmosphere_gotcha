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
	requestPersistentStorage();
}

// 別のタブで引いたら、こちらの記録も最新にする（後から保存したタブがもう一方の結果を上書きしないように）
if (typeof window !== 'undefined') {
	window.addEventListener('storage', (e) => {
		if (e.key !== KEY || !e.newValue) return;
		try {
			Object.assign(save, empty(), JSON.parse(e.newValue));
		} catch {
			/* 壊れた値は無視 */
		}
	});
}

/** ブラウザに「この記録は消さないで」と頼む（Safari などが空き容量や期間で消すのを防ぐ。許可されるかはブラウザ次第） */
let persistAsked = false;
function requestPersistentStorage() {
	if (persistAsked) return;
	persistAsked = true;
	try {
		void navigator.storage?.persist?.();
	} catch {
		/* 非対応 */
	}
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
		// 置き換えではなく合わせる（古いコードを読み込んでも、いまの記録が消えないように）
		const cur = $state.snapshot(save) as SaveData;
		const owned: Record<string, OwnedEntry> = { ...cur.owned };
		for (const [id, e] of Object.entries(d.owned)) {
			const c = owned[id];
			owned[id] = c ? { c: Math.max(c.c, e.c), t: Math.min(c.t, e.t) } : e;
		}
		const seen = new Set<string>();
		const history = [...cur.history, ...(d.history ?? [])]
			.sort((a, b) => b.t - a.t)
			.filter((h) => {
				const k = `${h.id}:${h.t}`;
				if (seen.has(k)) return false;
				seen.add(k);
				return true;
			})
			.slice(0, 200);
		Object.assign(save, {
			v: 1,
			owned,
			draws: Math.max(cur.draws, d.draws ?? 0),
			pulls: Math.max(cur.pulls, d.pulls ?? 0),
			history,
			fav: [...new Set([...cur.fav, ...(d.fav ?? [])])]
		});
		persist();
		return true;
	} catch {
		return false;
	}
}

// ---------- バックアップの案内 ----------
// Safari などは、しばらく開かないサイトの記録を消すことがある。
// ある程度集めたら、引き継ぎコードの保存（とホーム画面への追加）をすすめる

const BACKUP_KEY = 'gotcha.backup.v1';
const DAY = 86400_000;
export const backup = $state<{ at: number; dismissedAt: number }>(read(BACKUP_KEY, { at: 0, dismissedAt: 0 }));

export function markBackedUp() {
	backup.at = Date.now();
	write(BACKUP_KEY, $state.snapshot(backup));
}
export function dismissBackup() {
	backup.dismissedAt = Date.now();
	write(BACKUP_KEY, $state.snapshot(backup));
}
/** 20 枚以上集めていて、7 日以上コードを保存していない（閉じたら 3 日は出さない） */
export function needsBackup(have: number, now = Date.now()): boolean {
	return have >= 20 && now - backup.at > 7 * DAY && now - backup.dismissedAt > 3 * DAY;
}
/** iPhone / iPad の Safari で、ホーム画面から開いていない */
export function isIosBrowser(): boolean {
	if (typeof navigator === 'undefined') return false;
	const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
	return ios && !(navigator as unknown as { standalone?: boolean }).standalone;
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
