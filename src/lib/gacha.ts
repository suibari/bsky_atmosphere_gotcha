// 抽選：まずレア度を RARITY_CONF の rate で決め、その中から等確率で 1 枚
import { RARITIES, RARITY_CONF, type App, type Rarity } from './data';

export type Groups = Record<Rarity, App[]>;

export function groupByRarity(apps: App[]): Groups {
	const g = Object.fromEntries(RARITIES.map((r) => [r, [] as App[]])) as Groups;
	for (const a of apps) g[a.rarity]?.push(a);
	return g;
}

/** カタログにいるレア度だけで割り直した実際の排出率（%） */
export function actualRates(groups: Groups): Record<Rarity, number> {
	const present = RARITIES.filter((r) => groups[r].length);
	const sum = present.reduce((s, r) => s + RARITY_CONF[r].rate, 0);
	return Object.fromEntries(
		RARITIES.map((r) => [r, groups[r].length ? (RARITY_CONF[r].rate / sum) * 100 : 0])
	) as Record<Rarity, number>;
}

function pickRarity(groups: Groups, minLevel = 0, rnd = Math.random): Rarity {
	const cands = RARITIES.filter((r, i) => groups[r].length && RARITIES.length - 1 - i >= minLevel);
	const sum = cands.reduce((s, r) => s + RARITY_CONF[r].rate, 0);
	let x = rnd() * sum;
	for (const r of cands) {
		x -= RARITY_CONF[r].rate;
		if (x < 0) return r;
	}
	return cands[cands.length - 1];
}

export function drawOne(groups: Groups, minLevel = 0, rnd = Math.random): App {
	const r = pickRarity(groups, minLevel, rnd);
	const list = groups[r];
	return list[Math.floor(rnd() * list.length)];
}

/** 10 連：最後の 1 枚は SR 以上確定（引いた気持ちよさのため） */
export function drawTen(groups: Groups, rnd = Math.random): App[] {
	const out: App[] = [];
	for (let i = 0; i < 9; i++) out.push(drawOne(groups, 0, rnd));
	out.push(drawOne(groups, 2, rnd));
	return out;
}

/** 確認用：URL に ?debug-rarity=ATR,SR を付けると順にそのレア度が出る（localhost のみ） */
export function debugQueue(): Rarity[] {
	if (typeof location === 'undefined') return [];
	if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return [];
	const q = new URLSearchParams(location.search).get('debug-rarity');
	return (q?.split(',').filter((r) => (RARITIES as string[]).includes(r)) as Rarity[]) ?? [];
}
