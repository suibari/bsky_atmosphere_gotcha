// カタログ（scripts/build-catalog.ts が作る static/data/apps.json）の型と読み込み

export type Rarity = 'ATR' | 'UR' | 'SSR' | 'SR' | 'R' | 'N';

export interface App {
	id: string;
	no: number;
	name: string;
	description: string;
	url: string | null;
	host: string | null;
	icon: string | null;
	banner: string | null;
	category: string | null;
	tags: string[];
	prefix: string | null;
	users: number;
	rarity: Rarity;
	devDid: string | null;
	devHandle: string | null;
	links: { label: string; url: string }[];
	sources: ('courier' | 'profile' | 'atstore')[];
	alternativeFor: string | null;
}

export interface Catalog {
	generatedAt: string;
	activeDays?: number;
	rarity: { key: Rarity; min: number }[];
	added: string[];
	apps: App[];
}

/** 大物から順 */
export const RARITIES: Rarity[] = ['ATR', 'UR', 'SSR', 'SR', 'R', 'N'];

/**
 * レア度ごとの設定
 * rate = 排出率（%）。まずレア度をこの確率で決め、その中から等確率で 1 枚。
 * カタログにいないレア度は外して割り直す。
 */
export const RARITY_CONF: Record<Rarity, { rate: number; color: string; label: string }> = {
	ATR: { rate: 0.6, color: '#fff4c9', label: 'ATR' },
	UR: { rate: 2.4, color: '#ff6b7f', label: 'UR' },
	SSR: { rate: 7, color: '#ffc542', label: 'SSR' },
	SR: { rate: 15, color: '#3ed69a', label: 'SR' },
	R: { rate: 30, color: '#5cb8ff', label: 'R' },
	N: { rate: 45, color: '#a3adbd', label: 'N' }
};

export const rarityIndex = (r: Rarity) => RARITIES.indexOf(r);
/** 0（N）〜5（ATR）。数字が大きいほどレア */
export const rarityLevel = (r: Rarity) => RARITIES.length - 1 - RARITIES.indexOf(r);

let cache: Promise<Catalog> | null = null;
export function loadCatalog(): Promise<Catalog> {
	cache ??= fetch('/data/apps.json').then((r) => {
		if (!r.ok) throw new Error(`catalog ${r.status}`);
		return r.json() as Promise<Catalog>;
	});
	return cache;
}

/** アイコンが無い・読めないときの代わり（ファビコン） */
export function faviconFor(app: App): string | null {
	return app.host ? `https://icons.duckduckgo.com/ip3/${app.host}.ico` : null;
}

export function devUrl(app: App): string | null {
	if (app.devHandle) return `https://bsky.app/profile/${app.devHandle}`;
	if (app.devDid) return `https://bsky.app/profile/${app.devDid}`;
	return null;
}

export function formatUsers(n: number, locale: string): string {
	return new Intl.NumberFormat(locale === 'ja' ? 'ja-JP' : 'en-US', {
		notation: n >= 10000 ? 'compact' : 'standard',
		maximumFractionDigits: 1
	}).format(n);
}

/** 図鑑番号の桁（件数に合わせる） */
export const padNo = (no: number, total: number) => String(no).padStart(String(total).length, '0');
