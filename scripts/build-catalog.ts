/**
 * アプリカタログを作るスクリプト（ビルド時・定期実行用）
 *
 * 3 つの情報源を集めて 1 つの static/data/apps.json にまとめる。
 *   1. Courier のアプリカタログ（https://courier.social/app_catalog.json）
 *   2. community.lexicon.app.profile レコード（アプリ自身が書く自己紹介）
 *   3. ATStore の fyi.atstore.listing.detail レコード
 * 利用者数は UFOs API（https://ufos-api.microcosm.blue）の dids_estimate を使い、レアリティを決める。
 *
 * 中央サーバー・DB は持たない。GitHub Actions などで定期的にこのスクリプトを回し、
 * 生成された JSON を静的ファイルとして配信する。
 */
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'static/data/apps.json');

const RELAY = 'https://relay1.us-east.bsky.network';
const UFOS = 'https://ufos-api.microcosm.blue';
const COURIER = 'https://courier.social/app_catalog.json';
const BSKY_PUBLIC = 'https://public.api.bsky.app';
const UA = 'atmosphere-gotcha-catalog/0.1';

// ---------- 型 ----------

type Source = 'courier' | 'profile' | 'atstore';

interface RawApp {
	source: Source;
	name: string;
	description?: string;
	url?: string;
	icon?: string;
	banner?: string;
	category?: string;
	tags?: string[];
	prefixes: string[]; // 利用者数を数える NSID の接頭辞の候補
	devDid?: string; // アプリ／開発者のアカウント
	links?: { label: string; url: string }[];
	alternativeFor?: string;
	createdAt?: string;
}

export interface CatalogApp {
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
	usersPrev: number | null; // 前日（前回の更新）の利用者数。前日比の表示に使う
	rarity: string;
	devDid: string | null;
	devHandle: string | null;
	links: { label: string; url: string }[];
	sources: Source[];
	alternativeFor: string | null;
}

/** 突き合わせ用の前回のアプリ（gone は一時的に見つからなかったアプリ） */
interface GoneApp {
	id: string;
	no: number;
	name: string;
	host: string | null;
	devDid: string | null;
	users?: number;
	usersPrev?: number | null;
	prefix?: string | null;
	goneAt?: string;
}

interface PrevCatalog {
	generatedAt?: string;
	baselineAt?: string | null;
	nextNo?: number;
	sourceCounts?: Partial<Record<Source, number>>;
	apps: CatalogApp[];
	gone?: GoneApp[];
}

// ---------- 小道具 ----------

async function getJson<T>(url: string, tries = 3): Promise<T | null> {
	for (let i = 0; i < tries; i++) {
		try {
			const res = await fetch(url, {
				headers: { 'user-agent': UA, accept: 'application/json' },
				signal: AbortSignal.timeout(20000)
			});
			if (res.status === 404 || res.status === 400) return null;
			if (!res.ok) throw new Error(`${res.status}`);
			return (await res.json()) as T;
		} catch (e) {
			if (i === tries - 1) {
				console.warn(`  ! fetch failed: ${url} (${(e as Error).message})`);
				return null;
			}
			await new Promise((r) => setTimeout(r, 800 * (i + 1)));
		}
	}
	return null;
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
	const out: R[] = new Array(items.length);
	let idx = 0;
	await Promise.all(
		Array.from({ length: Math.min(n, items.length) }, async () => {
			while (idx < items.length) {
				const i = idx++;
				out[i] = await fn(items[i]);
			}
		})
	);
	return out;
}

function normHost(url?: string): string | null {
	if (!url) return null;
	try {
		const u = new URL(url.trim());
		if (!/^https?:$/.test(u.protocol)) return null;
		return u.hostname.toLowerCase().replace(/^www\./, '');
	} catch {
		return null;
	}
}

function cleanUrl(url?: string): string | undefined {
	if (!url) return undefined;
	try {
		const u = new URL(url.trim());
		if (!/^https?:$/.test(u.protocol)) return undefined;
		return u.toString();
	} catch {
		return undefined;
	}
}

/** ドメインを逆にした NSID 接頭辞の候補（plyr.fm → fm.plyr、app.foo.com → com.foo.app と com.foo） */
function prefixesFromHost(host: string | null): string[] {
	if (!host) return [];
	const parts = host.split('.').filter(Boolean).reverse();
	if (parts.length < 2) return [];
	const out = [parts.join('.')];
	if (parts.length > 2) out.push(parts.slice(0, 2).join('.'));
	return out.map((p) => p.replace(/[^a-zA-Z0-9.-]/g, ''));
}

/** みんなで共有している名前空間。ここだけで数えるとそのアプリの利用者数にならない */
const SHARED_NS = [
	'app.bsky',
	'chat.bsky',
	'com.atproto',
	'community.lexicon',
	'site.standard',
	'tools.ozone',
	'blue.moji',
	'social.psky',
	'fyi.unravel'
];
const isShared = (p: string) => SHARED_NS.some((s) => p === s || p.startsWith(s + '.'));

/** NSID から接頭辞（authority の部分＝最後の名前を除いた最初の 2 段）を取る */
function nsidAuthority(nsid: string): string | null {
	const parts = nsid.split('.');
	if (parts.length < 3) return null;
	return parts.slice(0, 2).join('.');
}

function blobUrl(did: string, blob: unknown, kind: 'avatar' | 'banner' = 'avatar'): string | undefined {
	const b = blob as { ref?: { $link?: string }; cid?: string; mimeType?: string } | undefined;
	const cid = b?.ref?.$link ?? b?.cid;
	if (!cid) return undefined;
	return `https://cdn.bsky.app/img/${kind === 'avatar' ? 'avatar' : 'feed_fullsize'}/plain/${did}/${cid}@jpeg`;
}

// ---------- DID → PDS ----------

const pdsCache = new Map<string, string | null>();
async function resolvePds(did: string): Promise<string | null> {
	if (pdsCache.has(did)) return pdsCache.get(did)!;
	let doc: { service?: { id: string; serviceEndpoint: string }[] } | null = null;
	if (did.startsWith('did:plc:')) doc = await getJson(`https://plc.directory/${did}`);
	else if (did.startsWith('did:web:'))
		doc = await getJson(`https://${did.slice(8).replace(/:/g, '/')}/.well-known/did.json`);
	const svc = doc?.service?.find((s) => s.id === '#atproto_pds' || s.id.endsWith('#atproto_pds'));
	const ep = svc?.serviceEndpoint ?? null;
	pdsCache.set(did, ep);
	return ep;
}

async function listReposByCollection(collection: string): Promise<string[]> {
	const dids: string[] = [];
	let cursor: string | undefined;
	do {
		const q = new URLSearchParams({ collection, limit: '1000' });
		if (cursor) q.set('cursor', cursor);
		const res = await getJson<{ repos: { did: string }[]; cursor?: string }>(
			`${RELAY}/xrpc/com.atproto.sync.listReposByCollection?${q}`
		);
		if (!res) break;
		dids.push(...res.repos.map((r) => r.did));
		cursor = res.repos.length ? res.cursor : undefined;
	} while (cursor);
	return [...new Set(dids)];
}

interface RepoRecord {
	uri: string;
	value: Record<string, unknown>;
}

async function listRecords(did: string, collection: string): Promise<RepoRecord[]> {
	const pds = await resolvePds(did);
	if (!pds) return [];
	const out: RepoRecord[] = [];
	let cursor: string | undefined;
	do {
		const q = new URLSearchParams({ repo: did, collection, limit: '100' });
		if (cursor) q.set('cursor', cursor);
		const res = await getJson<{ records: RepoRecord[]; cursor?: string }>(
			`${pds.replace(/\/$/, '')}/xrpc/com.atproto.repo.listRecords?${q}`
		);
		if (!res) break;
		out.push(...res.records);
		cursor = res.records.length === 100 ? res.cursor : undefined;
	} while (cursor);
	return out;
}

// ---------- 1. Courier ----------

interface CourierApp {
	collectionPrefix: string;
	appName: string;
	appUrl: string;
	category: string;
	description: string;
	faviconUrl: string;
	alternativeFor?: string;
}

async function fromCourier(): Promise<RawApp[]> {
	const list = await getJson<CourierApp[]>(COURIER);
	if (!list) return [];
	return list
		.filter((a) => a.appName && a.appName.trim())
		.map((a) => ({
			source: 'courier' as const,
			name: a.appName.trim(),
			description: a.description?.trim(),
			url: cleanUrl(a.appUrl),
			icon: cleanUrl(a.faviconUrl),
			category: a.category || undefined,
			prefixes: a.collectionPrefix ? [a.collectionPrefix] : [],
			alternativeFor: a.alternativeFor
		}));
}

// ---------- 2. community.lexicon.app.profile ----------

const ROLE_LABEL: Record<string, string> = {
	linkRoleWebsite: 'Website',
	linkRoleAppStore: 'App Store',
	linkRolePlayStore: 'Google Play',
	linkRoleSourceCode: 'Source',
	linkRoleSupport: 'Support',
	linkRoleDocs: 'Docs',
	linkRolePrivacy: 'Privacy',
	linkRoleTerms: 'Terms'
};

async function fromProfiles(): Promise<RawApp[]> {
	const col = 'community.lexicon.app.profile';
	const dids = await listReposByCollection(col);
	console.log(`  app.profile repos: ${dids.length}`);
	const lists = await pool(dids, 8, async (did) => {
		const recs = await listRecords(did, col);
		return recs.map((r) => ({ did, v: r.value }));
	});
	const out: RawApp[] = [];
	for (const { did, v } of lists.flat()) {
		const name = typeof v.name === 'string' ? v.name.trim() : '';
		if (!name) continue;
		const images = (v.images as { image: unknown; purpose?: string }[] | undefined) ?? [];
		const iconImg = images.find((i) => i.purpose?.endsWith('#purposeIcon'));
		const heroImg = images.find((i) => i.purpose?.endsWith('#purposeHero'));
		const links = ((v.links as { label?: string; uri?: string; role?: string }[] | undefined) ?? [])
			.map((l) => {
				const role = l.role?.split('#')[1] ?? '';
				return { label: (l.label || ROLE_LABEL[role] || 'Link').trim(), url: cleanUrl(l.uri) ?? '', role };
			})
			.filter((l) => l.url);
		const website = links.find((l) => l.role === 'linkRoleWebsite') ?? links[0];
		const lex = v.lexicons as { produces?: string[]; consumes?: string[] } | undefined;
		const produced = (lex?.produces ?? [])
			.map(nsidAuthority)
			.filter((p): p is string => !!p && !isShared(p));
		out.push({
			source: 'profile',
			name,
			description: typeof v.description === 'string' ? v.description.trim() : undefined,
			url: website?.url,
			icon: iconImg ? blobUrl(did, iconImg.image) : undefined,
			banner: heroImg ? blobUrl(did, heroImg.image, 'banner') : undefined,
			tags: Array.isArray(v.tags) ? (v.tags as string[]).slice(0, 6) : undefined,
			prefixes: [...new Set(produced)],
			devDid: did,
			links: links.map(({ label, url }) => ({ label, url })),
			createdAt: typeof v.createdAt === 'string' ? v.createdAt : undefined
		});
	}
	return out;
}

// ---------- 3. ATStore ----------

const JUNK = /\b(test(ing)?\d*|my app|asdf|example|lorem|dummy|todo)\b/i;

async function fromAtstore(): Promise<RawApp[]> {
	const col = 'fyi.atstore.listing.detail';
	const dids = await listReposByCollection(col);
	console.log(`  atstore repos: ${dids.length}`);
	const lists = await pool(dids, 8, async (did) => {
		const recs = await listRecords(did, col);
		return recs.map((r) => ({ did, uri: r.uri, v: r.value }));
	});
	const all = lists.flat();
	// 別のリポジトリへ移った（claim された）元のレコードは捨てる
	const migrated = new Set(all.map((r) => r.v.migratedFromAtUri).filter(Boolean) as string[]);
	const out: RawApp[] = [];
	for (const { did, uri, v } of all) {
		if (migrated.has(uri)) continue;
		const name = typeof v.name === 'string' ? v.name.trim() : '';
		const tagline = typeof v.tagline === 'string' ? v.tagline.trim() : '';
		const url = cleanUrl(v.externalUrl as string);
		const host = normHost(url);
		if (!name || !v.icon) continue;
		if (JUNK.test(name) || /^test/i.test(tagline)) continue;
		if (!host || /(^|\.)example\.(com|org)$|localhost|127\.0\.0\.1/.test(host)) continue;
		const desc = typeof v.description === 'string' ? v.description.trim() : '';
		const cat = Array.isArray(v.categorySlug) ? String(v.categorySlug[0] ?? '') : '';
		out.push({
			source: 'atstore',
			name,
			description: tagline && desc ? `${tagline}\n\n${desc}` : tagline || desc,
			url,
			icon: blobUrl(did, v.icon),
			banner: v.heroImage ? blobUrl(did, v.heroImage, 'banner') : undefined,
			category: cat.split('/')[0] || undefined,
			tags: Array.isArray(v.appTags) ? (v.appTags as string[]).slice(0, 6) : undefined,
			prefixes: [],
			devDid: typeof v.productAccountDid === 'string' ? v.productAccountDid : undefined,
			createdAt: typeof v.createdAt === 'string' ? v.createdAt : undefined
		});
	}
	return out;
}

// ---------- 合体 ----------

const SOURCE_RANK: Record<Source, number> = { profile: 0, atstore: 1, courier: 2 };

function slugify(s: string): string {
	return (
		s
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 48) || 'app'
	);
}

const nameKeyOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * そのアプリ自身のホストか。tangled.org/xxx/yyy のように、ほかのアプリと同じホストの下の
 * パスを URL にしているもの（コードの置き場・ブログの記事など）は「自分のホスト」ではない。
 */
function computeOwnHosts(raw: RawApp[]) {
	const namesByHost = new Map<string, Set<string>>();
	for (const r of raw) {
		const h = normHost(r.url);
		if (!h) continue;
		if (!namesByHost.has(h)) namesByHost.set(h, new Set());
		namesByHost.get(h)!.add(nameKeyOf(r.name));
	}
	const own = new Map<RawApp, string | null>();
	for (const r of raw) {
		const h = normHost(r.url);
		if (!h) {
			own.set(r, null);
			continue;
		}
		const path = new URL(r.url!).pathname.replace(/\/+$/, '');
		const shared = (namesByHost.get(h)?.size ?? 0) > 1;
		own.set(r, !path || !shared ? h : null);
	}
	return own;
}

function mergeApps(raw: RawApp[], own: Map<RawApp, string | null>) {
	// 情報源の優先順（自己紹介 > ATStore > Courier）に並べ、自分のホスト名か名前で同じアプリをまとめる
	raw.sort((a, b) => SOURCE_RANK[a.source] - SOURCE_RANK[b.source]);
	const groups: RawApp[][] = [];
	const byHost = new Map<string, RawApp[]>();
	const byName = new Map<string, RawApp[]>();
	for (const r of raw) {
		const host = own.get(r) ?? null;
		const nameKey = nameKeyOf(r.name);
		let g = host ? byHost.get(host) : undefined;
		// 同じ情報源の中で同じホストを名乗る別名のアプリ（Bluesky のクライアント違いなど）は別扱い
		if (g && !g.some((x) => nameKeyOf(x.name) === nameKey) && g.every((x) => x.source === r.source)) g = undefined;
		if (!g && nameKey) g = byName.get(nameKey);
		if (!g) {
			g = [];
			groups.push(g);
		}
		g.push(r);
		if (host && !byHost.has(host)) byHost.set(host, g);
		if (nameKey && !byName.has(nameKey)) byName.set(nameKey, g);
	}
	return groups;
}

// ---------- 利用者数（UFOs） ----------

const usersCache = new Map<string, number | null>();
// 利用者数は「直近 ACTIVE_DAYS 日にそのアプリのレコードを書いた人の数」。累計だと昔流行ったアプリまでレアになるため
export const ACTIVE_DAYS = 90;
const SINCE = new Date(Date.now() - ACTIVE_DAYS * 86400_000).toISOString().replace(/\.\d+Z$/, 'Z');

async function prefixUsers(prefix: string): Promise<number | null> {
	if (usersCache.has(prefix)) return usersCache.get(prefix)!;
	const res = await getJson<{ total?: { dids_estimate?: number } }>(
		`${UFOS}/prefix?prefix=${encodeURIComponent(prefix)}&since=${SINCE}`
	);
	// 取得に失敗したら null（0 人とは区別する。前回の値で埋める）
	const n = res ? (res.total?.dids_estimate ?? 0) : null;
	usersCache.set(prefix, n);
	return n;
}

// ---------- レアリティ ----------
// 直近 90 日の利用者数（UFOs の dids_estimate）の下限。上から順に判定する。
export const RARITY = [
	{ key: 'ATR', min: 4_000 },
	{ key: 'UR', min: 1_000 },
	{ key: 'SSR', min: 200 },
	{ key: 'SR', min: 30 },
	{ key: 'R', min: 3 },
	{ key: 'N', min: 0 }
];
const rarityOf = (users: number) => RARITY.find((r) => users >= r.min)!.key;

// ---------- ハンドル ----------

async function resolveHandles(dids: string[]): Promise<Map<string, string>> {
	const map = new Map<string, string>();
	const chunks: string[][] = [];
	for (let i = 0; i < dids.length; i += 25) chunks.push(dids.slice(i, i + 25));
	await pool(chunks, 4, async (chunk) => {
		const q = chunk.map((d) => `actors=${encodeURIComponent(d)}`).join('&');
		const res = await getJson<{ profiles: { did: string; handle: string }[] }>(
			`${BSKY_PUBLIC}/xrpc/app.bsky.actor.getProfiles?${q}`
		);
		for (const p of res?.profiles ?? []) if (p.handle && p.handle !== 'handle.invalid') map.set(p.did, p.handle);
	});
	return map;
}

// ---------- 件数の急減の承認 ----------

/**
 * `--accept-drop courier=138` を読む（複数可）。
 * 情報源が本当に減ったと人が確かめたときに、その情報源とその件数のときだけ件数ガードを通すためのもの。
 * 毎日の自動実行では渡さない（渡さなければ従来どおり止まる）
 */
function parseAcceptDrops(argv: string[]): Map<Source, number> {
	const out = new Map<Source, number>();
	for (let i = 0; i < argv.length; i++) {
		let v: string | undefined;
		if (argv[i] === '--accept-drop') v = argv[++i];
		else if (argv[i].startsWith('--accept-drop=')) v = argv[i].slice('--accept-drop='.length);
		else continue;
		const m = v?.match(/^(courier|profile|atstore)=(\d+)$/);
		if (!m) throw new Error(`invalid --accept-drop "${v ?? ''}" (expected e.g. courier=138)`);
		out.set(m[1] as Source, Number(m[2]));
	}
	return out;
}

// ---------- 本体 ----------

async function main() {
	console.log('Fetching sources...');
	const [courier, profiles, atstore] = await Promise.all([fromCourier(), fromProfiles(), fromAtstore()]);
	console.log(`  courier=${courier.length} profile=${profiles.length} atstore=${atstore.length}`);

	// 前回のカタログ
	let prev: PrevCatalog | null = null;
	try {
		prev = JSON.parse(await readFile(OUT, 'utf8'));
	} catch {
		/* 初回 */
	}

	// 情報源が一時的に落ちている日にカタログを作ると、そこにしか載っていないアプリが「消えた」扱いになる。
	// 件数が急に減ったら書き出さずに止める（GitHub Actions はここで失敗し、前日のカタログのまま配信が続く）
	const counts = { courier: courier.length, profile: profiles.length, atstore: atstore.length };
	const accepts = parseAcceptDrops(process.argv.slice(2));
	// 承認した減少で説明できる件数（まとめた件数のガードに使う）
	let acceptedLoss = 0;
	for (const [k, n] of Object.entries(counts) as [keyof typeof counts, number][]) {
		const before = prev?.sourceCounts?.[k];
		const dropped = !!before && n < before * 0.7;
		const ack = accepts.get(k);
		if (ack !== undefined && !dropped) {
			console.warn(`  ! --accept-drop ${k}=${ack} was given, but "${k}" did not drop (${n}, previous: ${before ?? '-'}). Ignored.`);
		}
		if (n === 0 || dropped) {
			// 情報源が本当に減ったときだけ、人が件数を確かめたうえで通す。件数が 1 件でも違えば止める
			if (n > 0 && ack === n) {
				console.warn(`  ! source "${k}" dropped ${before} -> ${n}; accepted by --accept-drop ${k}=${n}.`);
				acceptedLoss += before! - n;
				continue;
			}
			throw new Error(
				`source "${k}" returned ${n} entries (previous: ${before ?? '-'}). Aborting to protect IDs.` +
					(n > 0
						? ` If the source really shrank, verify it and re-run with --accept-drop ${k}=${n}.` +
							(ack !== undefined ? ` (--accept-drop ${k}=${ack} does not match.)` : '')
						: '')
			);
		}
	}

	const raw = [...profiles, ...atstore, ...courier];
	const own = computeOwnHosts(raw);
	const groups = mergeApps(raw, own);
	console.log(`  merged apps: ${groups.length}`);
	if (prev && groups.length < prev.apps.length * 0.85) {
		const lost = prev.apps.length - groups.length;
		// 承認した情報源の減少分を超えて減っていたら、別の何かが起きているので止める
		if (!acceptedLoss || lost > acceptedLoss) {
			throw new Error(
				`merged apps dropped from ${prev.apps.length} to ${groups.length}` +
					(acceptedLoss ? ` (more than the accepted source drop of ${acceptedLoss})` : '') +
					'. Aborting to protect IDs.'
			);
		}
		console.warn(`  ! merged apps dropped ${prev.apps.length} -> ${groups.length}; within the accepted source drop (${acceptedLoss}).`);
	}

	// 利用者数を数える接頭辞を決める
	const base = groups.map((g) => {
		const ownHost = g.map((r) => own.get(r)).find(Boolean) ?? null;
		const host = ownHost ?? g.map((r) => normHost(r.url)).find(Boolean) ?? null;
		return { g, host, ownHost };
	});
	// 接頭辞の持ち主：ドメインを逆にした接頭辞が一致するアプリ（bsky.app → app.bsky）。
	// 持ち主がいる接頭辞は、ほかのアプリ（サードパーティのクライアント・サブドメインの記事など）には数えない
	const owners = new Map<string, Set<number>>();
	base.forEach(({ ownHost }, i) => {
		const ps = prefixesFromHost(ownHost);
		if (!ps[0]) return;
		if (!owners.has(ps[0])) owners.set(ps[0], new Set());
		owners.get(ps[0])!.add(i);
	});
	const plans = base.map(({ g, host, ownHost }, i) => {
		const explicit = [...new Set(g.flatMap((r) => r.prefixes))];
		const alt = g.find((r) => r.alternativeFor)?.alternativeFor;
		const fromHost = prefixesFromHost(ownHost);
		const cands = [...new Set([...explicit.filter((p) => p !== alt), ...fromHost])].filter((p) => {
			const o = owners.get(p);
			if (o) return o.has(i);
			// 親ドメインの接頭辞（kaku.tokimeki.tech → tech.tokimeki）も、持ち主がいればその人のもの
			return !isShared(p);
		});
		return { g, host, ownHost, cands };
	});
	const allPrefixes = [...new Set(plans.flatMap((p) => p.cands))];
	console.log(`Fetching UFOs stats for ${allPrefixes.length} prefixes...`);
	await pool(allPrefixes, 6, prefixUsers);
	const failedPrefixes = allPrefixes.filter((p) => usersCache.get(p) === null);
	if (failedPrefixes.length) console.warn(`  ! UFOs failed for ${failedPrefixes.length} prefixes`);
	if (failedPrefixes.length > allPrefixes.length * 0.2) {
		throw new Error(`UFOs failed for ${failedPrefixes.length}/${allPrefixes.length} prefixes. Aborting.`);
	}

	const devDids = [...new Set(plans.flatMap((p) => p.g.map((r) => r.devDid).filter(Boolean) as string[]))];
	const handles = await resolveHandles(devDids);

	const apps: (Omit<CatalogApp, 'no' | 'usersPrev'> & { usersFailed?: boolean })[] = plans.map(({ g, host, ownHost, cands }) => {
		const pick = <K extends keyof RawApp>(k: K) => g.find((r) => r[k] && (!Array.isArray(r[k]) || (r[k] as unknown[]).length))?.[k];
		// いちばん細かい（段数の多い）接頭辞で、利用者がいるものを使う。
		// atsumeat.suibari.com なら com.suibari.atsumeat を使い、親の com.suibari（同じ作者の全アプリの合計）は
		// 細かい接頭辞が見つからないときだけの予備にする
		const counted = cands
			.map((p) => ({ p, n: usersCache.get(p) ?? 0 }))
			.filter((c) => c.n > 0)
			.sort((a, b) => b.p.split('.').length - a.p.split('.').length || b.n - a.n);
		const best: string | null = counted[0]?.p ?? null;
		const users = counted[0]?.n ?? 0;
		// 候補のどれかが取得に失敗していたら、前回の値で埋める目印
		const usersFailed = cands.some((p) => usersCache.get(p) === null);
		const devDid = (pick('devDid') as string | undefined) ?? null;
		const linkMap = new Map<string, { label: string; url: string }>();
		for (const r of g) for (const l of r.links ?? []) if (!linkMap.has(l.url)) linkMap.set(l.url, l);
		const name = pick('name') as string;
		return {
			id: slugify(ownHost ? ownHost.replace(/\./g, '-') : name),
			name,
			description: ((pick('description') as string | undefined) ?? '').slice(0, 600),
			url: (pick('url') as string | undefined) ?? null,
			host,
			icon: (pick('icon') as string | undefined) ?? null,
			banner: (pick('banner') as string | undefined) ?? null,
			category: (pick('category') as string | undefined) ?? null,
			tags: [...new Set(g.flatMap((r) => r.tags ?? []).map((t) => t.toLowerCase()))].slice(0, 6),
			prefix: best,
			users,
			rarity: rarityOf(users),
			usersFailed,
			devDid,
			devHandle: devDid ? (handles.get(devDid) ?? null) : null,
			links: [...linkMap.values()].slice(0, 8),
			sources: [...new Set(g.map((r) => r.source))],
			alternativeFor: g.find((r) => r.alternativeFor)?.alternativeFor ?? null
		};
	});

	// ---- 前回のカタログと突き合わせる ----
	// 同じアプリなら前回の ID と図鑑番号をそのまま使う（記録が外れない・番号が動かない）。
	// 新しいアプリは、利用者の多い順に末尾の番号をもらう。消えたアプリの番号は欠番のまま再利用しない
	const norm = (x: string | null | undefined) => (x ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
	const prevById = new Map<string, GoneApp>();
	const prevByHost = new Map<string, GoneApp>();
	const prevByName = new Map<string, GoneApp>();
	const prevByDev = new Map<string, GoneApp[]>();
	// 一時的に消えていたアプリ（gone）も突き合わせの相手にする。戻ってきたら前の ID と番号に戻る
	const pool_: GoneApp[] = [...(prev?.apps ?? []), ...(prev?.gone ?? [])];
	for (const p of pool_) {
		prevById.set(p.id, p);
		// tangled.org のように同じホストのアプリが複数あるものは、ホストでは突き合わせない
		if (p.host && p.id.replace(/-\d+$/, '') === slugify(p.host.replace(/\./g, '-'))) prevByHost.set(p.host, p);
		if (norm(p.name)) prevByName.set(norm(p.name), p);
		if (p.devDid) prevByDev.set(p.devDid, [...(prevByDev.get(p.devDid) ?? []), p]);
	}
	const used = new Set<string>();
	const matchPrev = (a: (typeof apps)[number]): GoneApp | undefined => {
		const byId = prevById.get(a.id);
		const byName = prevByName.get(norm(a.name));
		// 同じホストのアプリが複数ある（atproto.at の Taproot と AT Protocol Explorer など）ので、名前の一致を優先する
		const cands = [
			byId && norm(byId.name) === norm(a.name) ? byId : undefined,
			byName && (!byName.host || !a.host || byName.host === a.host) ? byName : undefined,
			byId,
			a.host ? prevByHost.get(a.host) : undefined,
			byName,
			// 開発者アカウントが同じで、そのアカウントのアプリが 1 つだけ（ドメインと名前の両方が変わった場合）
			a.devDid && prevByDev.get(a.devDid)?.length === 1 ? prevByDev.get(a.devDid)![0] : undefined
		];
		return cands.find((c) => c && !used.has(c.id));
	};

	// 前日比の基準：前回が 20 時間以上前ならその値、同じ日に作り直したときは前回の基準を引き継ぐ
	const now = Date.now();
	const prevAt = prev?.generatedAt ? Date.parse(prev.generatedAt) : 0;
	const rollBaseline = !prevAt || now - prevAt >= 20 * 3600_000;
	const baselineAt = rollBaseline ? (prev?.generatedAt ?? null) : (prev?.baselineAt ?? prev?.generatedAt ?? null);

	apps.sort((a, b) => b.users - a.users || a.name.localeCompare(b.name));
	let nextNo = prev?.nextNo ?? Math.max(0, ...pool_.map((p) => p.no)) + 1;
	const numbered: CatalogApp[] = [];
	const fresh: Omit<CatalogApp, 'no' | 'usersPrev'>[] = [];
	for (const a of apps) {
		const p = matchPrev(a);
		const { usersFailed, ...app } = a;
		if (p) {
			used.add(p.id);
			// UFOs の取得に失敗したアプリは前回の利用者数のまま（その日だけレア度が落ちるのを防ぐ）
			if (usersFailed && p.users != null) {
				app.users = p.users;
				app.prefix = p.prefix ?? app.prefix;
				app.rarity = rarityOf(p.users);
			}
			const base = rollBaseline ? (p.users ?? null) : (p.usersPrev ?? null);
			numbered.push({ ...app, id: p.id, no: p.no, usersPrev: base });
		} else fresh.push(app);
	}
	const ids = new Set([...numbered.map((a) => a.id), ...pool_.map((p) => p.id)]);
	const addedIds: string[] = [];
	for (const a of fresh) {
		let id = a.id;
		for (let n = 2; ids.has(id); n++) id = `${a.id}-${n}`;
		ids.add(id);
		addedIds.push(id);
		numbered.push({ ...a, id, no: nextNo++, usersPrev: null });
	}
	numbered.sort((a, b) => a.no - b.no);

	// 今回見つからなかったアプリは gone に移す（ID と番号を予約したまま、戻ってくるのを待つ）
	const nowIso = new Date(now).toISOString();
	const gone: GoneApp[] = pool_
		.filter((p) => !used.has(p.id))
		.map((p) => ({
			id: p.id,
			no: p.no,
			name: p.name,
			host: p.host,
			devDid: p.devDid,
			users: p.users,
			prefix: p.prefix,
			goneAt: p.goneAt ?? nowIso
		}));
	if (gone.length) console.log(`  gone (reserved): ${gone.length}`);

	// 前回から増えたアプリ（NEW 表示用）
	const added = prev ? addedIds : [];

	const dist = Object.fromEntries(RARITY.map((r) => [r.key, numbered.filter((a) => a.rarity === r.key).length]));
	console.log('Rarity distribution:', dist);

	await mkdir(dirname(OUT), { recursive: true });
	await writeFile(
		OUT,
		JSON.stringify({
			generatedAt: new Date(now).toISOString(),
			baselineAt,
			activeDays: ACTIVE_DAYS,
			nextNo,
			sourceCounts: counts,
			rarity: RARITY,
			added,
			apps: numbered,
			gone
		}) + '\n'
	);
	console.log(`Wrote ${numbered.length} apps → ${OUT}`);
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
