<script lang="ts">
	import { onMount } from 'svelte';
	import AppIcon from '../lib/AppIcon.svelte';
	import CardDetail from '../lib/CardDetail.svelte';
	import DrawStage from '../lib/DrawStage.svelte';
	import More from '../lib/More.svelte';
	import Pack from '../lib/Pack.svelte';
	import Zukan from '../lib/Zukan.svelte';
	import { loadCatalog, RARITIES, RARITY_CONF, type App, type Catalog } from '../lib/data';
	import { actualRates, debugQueue, drawOne, drawTen, groupByRarity, type Groups } from '../lib/gacha';
	import { i18n, t } from '../lib/i18n.svelte';
	import { dismissBackup, exportCode, isIosBrowser, markBackedUp, needsBackup, recordDraws, save } from '../lib/save.svelte';
	import { sfx, unlockAudio, vibrate } from '../lib/sound';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Layers from '@lucide/svelte/icons/layers';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import X from '@lucide/svelte/icons/x';

	type Tab = 'gacha' | 'zukan' | 'more';
	let tab = $state<Tab>('gacha');
	let catalog = $state<Catalog | null>(null);
	let error = $state(false);
	let groups = $state.raw<Groups | null>(null);
	let draw = $state<{ apps: App[]; news: boolean[]; key: number } | null>(null);
	let detail = $state<{ app: App; preview: boolean; revealed?: boolean } | null>(null);
	let showRates = $state(false);
	let newsDismissed = $state(false);
	let dbg: string[] = [];
	let backupMsg = $state('');

	async function copyBackup() {
		try {
			await navigator.clipboard.writeText(exportCode());
			markBackedUp();
			sfx.tap();
		} catch {
			// クリップボードが使えないときは「その他」の引き継ぎ欄へ
			setTab('more');
		}
	}

	const byId = $derived(new Map((catalog?.apps ?? []).map((a) => [a.id, a])));
	const total = $derived(catalog?.apps.length ?? 0);
	const have = $derived(catalog ? catalog.apps.filter((a) => save.owned[a.id]).length : 0);
	// needsBackup の中で backup を読むので、コピー・閉じるで自動で消える
	const showBackup = $derived(!!catalog && needsBackup(have));
	const rates = $derived(catalog && groups ? actualRates(groups) : null);
	const added = $derived((catalog?.added ?? []).map((id) => byId.get(id)).filter(Boolean) as App[]);

	onMount(async () => {
		try {
			const c = await loadCatalog();
			groups = groupByRarity(c.apps);
			catalog = c;
			dbg = debugQueue();
			const id = new URLSearchParams(location.search).get('card');
			const a = id ? c.apps.find((x) => x.id === id) : undefined;
			if (a) detail = { app: a, preview: true };
			try {
				newsDismissed = localStorage.getItem('gotcha.newsSeen') === c.generatedAt;
			} catch {
				/* noop */
			}
			const h = location.hash.slice(1) as Tab;
			if (h === 'zukan' || h === 'more') tab = h;
		} catch {
			error = true;
		}
	});

	function setTab(next: Tab) {
		if (tab === next) return;
		tab = next;
		history.replaceState(null, '', next === 'gacha' ? location.pathname + location.search : `#${next}`);
		sfx.soft();
		vibrate(6);
		window.scrollTo({ top: 0 });
	}

	function pull(n: number) {
		if (!catalog || !groups) return;
		unlockAudio();
		sfx.tap();
		vibrate(15);
		let apps = n === 1 ? [drawOne(groups)] : drawTen(groups);
		// 確認用（localhost で ?debug-rarity=ATR,SR）
		apps = apps.map((a) => {
			const r = dbg.shift() as keyof Groups | undefined;
			return r && groups![r].length ? groups![r][Math.floor(Math.random() * groups![r].length)] : a;
		});
		// アイコンを先に読み始める（溜めのあいだに間に合うように）
		for (const a of apps) if (a.icon) new Image().src = a.icon;
		const news = recordDraws(apps);
		draw = { apps, news, key: Date.now() };
	}

	function dismissNews() {
		newsDismissed = true;
		try {
			localStorage.setItem('gotcha.newsSeen', catalog!.generatedAt);
		} catch {
			/* noop */
		}
	}

	// パックの後ろを流れるカードの帯（未入手はシルエット）
	const stream = $derived.by(() => {
		if (!catalog) return [[], []] as App[][];
		const pool = catalog.apps.filter((a) => a.icon);
		const pick = (seed: number) =>
			Array.from({ length: 16 }, (_, i) => pool[(i * 37 + seed * 101) % pool.length]);
		return [pick(1), pick(7)];
	});

	const pct = $derived(total ? Math.floor((have / total) * 1000) / 10 : 0);
</script>

<svelte:head>
	<title>Atmosphere Gotcha!</title>
</svelte:head>

<div class="app">
	<header class="top">
		<button type="button" class="logo" onclick={() => setTab('gacha')}>
			<span class="arc" aria-hidden="true"></span>
			Atmosphere Gotcha!
		</button>
		{#if catalog}
			<button type="button" class="prog" onclick={() => setTab('zukan')}>
				<span>{t('collected')}</span>
				<span class="pn"><b>{have}</b> / {total}</span>
			</button>
		{/if}
	</header>

	<main>
		{#if error}
			<p class="center">{t('loadError')}</p>
		{:else if !catalog}
			<div class="center loading">
				<div class="spinner" aria-hidden="true"></div>
				<p>{t('loading')}</p>
			</div>
		{:else if tab === 'gacha'}
			<section class="gacha">
				{#if added.length && !newsDismissed}
					<div class="news">
						<span class="nb">NEW</span>
						<span class="nt">{t('newApps', { n: added.length })}</span>
						<span class="nicons">
							{#each added.slice(0, 5) as a (a.id)}<span class="ni" class:own={!!save.owned[a.id]}><AppIcon app={a} /></span>{/each}
						</span>
						<button type="button" class="nx" onclick={dismissNews} aria-label={t('close')}><X size={16} strokeWidth={1.5} /></button>
					</div>
				{/if}

				{#if showBackup}
					<div class="backup" role="status">
						<div class="bt">
							<b>{t('backupTitle')}</b>
							<span>{t('backupBody')}</span>
							{#if isIosBrowser()}<span class="ios">{t('backupIos')}</span>{/if}
						</div>
						<button type="button" class="bc" onclick={copyBackup}>{t('backupCopy')}</button>
						<button type="button" class="nx" onclick={dismissBackup} aria-label={t('close')}><X size={16} strokeWidth={1.5} /></button>
					</div>
				{/if}

				<div class="stage">
				<div class="scene" aria-hidden="true">
					<div class="stream" aria-hidden="true">
						{#each stream as row, ri (ri)}
							<div class="row" class:rev={ri === 1}>
								{#each [...row, ...row] as a, i (i)}
									<!-- どのアプリが入っているか見えるよう全部カラー。持っているカードはくっきり、持っていないカードは半透明 -->
									<span class="tile" class:own={!!save.owned[a.id]} style:--rc={RARITY_CONF[a.rarity].color}>
										<AppIcon app={a} />
									</span>
								{/each}
							</div>
						{/each}
					</div>
					<div class="earth" aria-hidden="true"></div>
				</div>
					<button type="button" class="packbtn" onclick={() => pull(1)} aria-label={t('pull1')}>
						<Pack count={total} />
					</button>
				</div>

				<div class="side">
				<p class="tagline">{t('tagline')}</p>

				<div class="dock">
					<button type="button" class="pull one" onclick={() => pull(1)}>
						<span class="pl">{t('pull1')}</span>
						<span class="pf">{t('free')}</span>
					</button>
					<button type="button" class="pull ten" onclick={() => pull(10)}>
						<span class="pl">{t('pull10')}</span>
						<span class="pf">{t('pull10Note')}</span>
					</button>
				</div>

				<div class="stats">
					<div class="st"><span>{t('collected')}</span><b>{pct}%</b></div>
					<div class="st"><span>{t('draws')}</span><b>{save.draws.toLocaleString()}</b></div>
					<button type="button" class="rbtn" onclick={() => ((showRates = !showRates), sfx.soft())} aria-expanded={showRates}>
						{t('rates')}
						<span class="chev" class:open={showRates}><ChevronDown size={16} strokeWidth={1.5} /></span>
					</button>
				</div>
				{#if showRates && rates && groups}
					<div class="rates">
						{#each RARITIES as r (r)}
							{#if groups[r].length}
								<div class="rr" style:--rc={RARITY_CONF[r].color}>
									<span class="rk"><i></i>{r}</span>
									<span class="rp">{rates[r].toFixed(1)}%</span>
									<span class="rn">{groups[r].length} apps</span>
									<span class="rm">≥ {catalog.rarity.find((x) => x.key === r)?.min.toLocaleString()}</span>
								</div>
							{/if}
						{/each}
						<p class="rnote">{t('usersNote')}</p>
					</div>
				{/if}
				</div>
			</section>
		{:else if tab === 'zukan'}
			<Zukan apps={catalog.apps} onopen={(a, revealed) => (detail = { app: a, preview: false, revealed })} />
		{:else}
			<More {catalog} {byId} onopen={(a) => (detail = { app: a, preview: false })} />
		{/if}
	</main>

	<nav class="nav" aria-label="menu">
		<button type="button" class:on={tab === 'gacha'} onclick={() => setTab('gacha')}>
			<Layers size={18} strokeWidth={1.5} aria-hidden="true" />
			{t('tabGacha')}
		</button>
		<button type="button" class:on={tab === 'zukan'} onclick={() => setTab('zukan')}>
			<LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true" />
			{t('tabZukan')}
		</button>
		<button type="button" class:on={tab === 'more'} onclick={() => setTab('more')}>
			<Ellipsis size={18} strokeWidth={1.5} aria-hidden="true" />
			{t('tabMore')}
		</button>
	</nav>
</div>

{#if draw && catalog}
	{#key draw.key}
		<DrawStage
			apps={draw.apps}
			news={draw.news}
			{total}
			onclose={() => {
				sfx.soft();
				draw = null;
			}}
			onagain={(n) => pull(n)}
		/>
	{/key}
{/if}

{#if detail && catalog}
	<CardDetail app={detail.app} {total} preview={detail.preview} revealed={detail.revealed} onclose={() => (detail = null)} />
{/if}

<style>
	.app {
		max-width: 1200px;
		margin: 0 auto;
		padding: 0 16px calc(96px + env(safe-area-inset-bottom));
		min-height: 100dvh;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 56px;
		gap: 12px;
	}
	.logo {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 17px;
		font-weight: 700;
		color: var(--fg);
	}
	/* 大気の弧（サイン） */
	.arc {
		width: 20px;
		height: 10px;
		border: 2px solid var(--atmo);
		border-bottom: 0;
		border-radius: 10px 10px 0 0;
		box-shadow: 0 -2px 0 -0.5px rgb(82 227 164 / 0.6);
	}
	.prog {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 32px;
		padding: 0 12px;
		border-radius: 8px;
		border: 1px solid var(--line);
		font-size: 13px;
		color: var(--sub);
		transition: background-color 0.15s var(--ease);
	}
	.prog:hover {
		background: var(--raised);
	}
	.pn {
		font-family: var(--mono);
		font-variant-numeric: tabular-nums;
		color: var(--muted);
	}
	.pn b {
		font-weight: 500;
		color: var(--fg);
	}
	main {
		padding-top: 8px;
	}
	.center {
		display: grid;
		place-items: center;
		min-height: 60vh;
		color: var(--sub);
		text-align: center;
	}
	.loading {
		gap: 16px;
		align-content: center;
	}
	.spinner {
		width: 40px;
		height: 20px;
		border: 2px solid var(--atmo);
		border-bottom: 0;
		border-radius: 20px 20px 0 0;
		animation: breathe 1.2s var(--ease) infinite alternate;
	}
	@keyframes breathe {
		from {
			opacity: 0.3;
		}
	}
	.gacha {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
	}
	.news {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		height: 44px;
		padding: 0 4px 0 12px;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 12px;
		font-size: 13px;
		color: var(--sub);
	}
	.nb {
		font-family: var(--mono);
		font-size: 12px;
		color: #ff8a8f;
	}
	.nt {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.backup {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 12px 4px 12px 16px;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 12px;
		font-size: 13px;
		color: var(--sub);
	}
	.backup {
		flex-wrap: wrap;
	}
	.bt {
		flex: 1 1 200px;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.bt b {
		font-weight: 500;
		color: var(--fg);
	}
	.bt .ios {
		color: var(--muted);
		font-size: 12px;
	}
	.bc {
		all: unset;
		cursor: pointer;
		flex: none;
		height: 36px;
		padding: 0 12px;
		border-radius: 8px;
		background: var(--fg);
		color: var(--bg);
		font-size: 13px;
		transition: background-color 0.15s var(--ease);
	}
	.bc:hover {
		background: #fff;
	}
	.nicons {
		display: flex;
	}
	.ni {
		width: 24px;
		height: 24px;
		border-radius: 6px;
		overflow: hidden;
		margin-left: -6px;
		border: 2px solid var(--card);
		font-size: 6px;
		/* TOP 背景の帯と同じく、未入手もカラーで出して半透明にする */
		opacity: 0.55;
	}
	.ni.own {
		opacity: 0.95;
	}
	.nx {
		all: unset;
		cursor: pointer;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 8px;
		color: var(--muted);
	}
	.nx:hover {
		color: var(--fg);
	}
	/* 情景：軌道から見た地球の縁。パックはその上に浮かぶ */
	.stage {
		position: relative;
		width: calc(100% + 32px);
		margin: 0 -16px;
		display: grid;
		place-items: center;
		padding: 24px 0 48px;
		overflow: clip;
	}
	.scene {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		background:
			radial-gradient(1px 1px at 8% 12%, #fff 50%, transparent 51%),
			radial-gradient(1px 1px at 22% 40%, rgb(255 255 255 / 0.6) 50%, transparent 51%),
			radial-gradient(1px 1px at 64% 10%, rgb(255 255 255 / 0.8) 50%, transparent 51%),
			radial-gradient(1px 1px at 90% 28%, #fff 50%, transparent 51%),
			radial-gradient(1px 1px at 78% 52%, rgb(255 255 255 / 0.5) 50%, transparent 51%),
			radial-gradient(1px 1px at 36% 6%, rgb(255 255 255 / 0.7) 50%, transparent 51%),
			var(--deep);
		-webkit-mask: linear-gradient(180deg, transparent, #000 10%, #000 90%, transparent);
		mask: linear-gradient(180deg, transparent, #000 10%, #000 90%, transparent);
	}
	.side {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
	}
	.earth {
		position: absolute;
		left: 50%;
		top: 72%;
		width: max(900px, 180%);
		aspect-ratio: 1;
		translate: -50% 0;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 8%, #0f2b40 0%, #091725 18%, #060b12 40%);
		box-shadow:
			0 0 0 1.5px rgb(170 222 255 / 0.85),
			0 -6px 16px 2px rgb(108 196 255 / 0.4),
			0 -28px 60px 10px rgb(82 227 164 / 0.14);
		pointer-events: none;
	}
	.stream {
		position: absolute;
		inset: 20% 0 auto;
		display: flex;
		flex-direction: column;
		gap: 12px;
		overflow: hidden;
		-webkit-mask: linear-gradient(90deg, transparent, #000 20%, #000 80%, transparent);
		mask: linear-gradient(90deg, transparent, #000 20%, #000 80%, transparent);
		pointer-events: none;
	}
	.row {
		display: flex;
		gap: 12px;
		width: max-content;
		animation: flow 120s linear infinite;
	}
	.row.rev {
		animation-direction: reverse;
		margin-left: -40px;
	}
	@keyframes flow {
		to {
			transform: translateX(-50%);
		}
	}
	.tile {
		width: 56px;
		height: 56px;
		border-radius: 12px;
		overflow: hidden;
		flex: none;
		box-shadow: 0 0 0 2px var(--rc);
		font-size: 10px;
		opacity: 0.4;
	}
	.tile.own {
		opacity: 0.95;
	}
	.packbtn {
		all: unset;
		cursor: pointer;
		position: relative;
		-webkit-tap-highlight-color: transparent;
		transition: transform 0.15s var(--ease);
	}
	.packbtn:active {
		transform: scale(0.97);
	}
	.packbtn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 8px;
		border-radius: 8px;
	}
	.tagline {
		white-space: pre-line;
		text-align: center;
		font-size: 14px;
		line-height: 1.7;
		color: var(--sub);
		margin: 0;
		max-width: 36rem;
		text-wrap: balance;
		word-break: auto-phrase;
	}
	/* スマホでは引くボタンを下に固定。下の文字が透けないよう、上に向かって背景色でぼかす */
	.dock {
		position: sticky;
		bottom: calc(76px + env(safe-area-inset-bottom));
		z-index: 5;
		width: calc(100% + 32px);
		margin: 0 -16px;
		padding: 16px 16px 4px;
		background: linear-gradient(180deg, transparent, var(--bg) 16px);
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.pull {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		height: 64px;
		border-radius: 12px;
		text-align: center;
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 0.15s var(--ease),
			transform 0.12s var(--ease);
	}
	.pull:active {
		transform: scale(0.98);
	}
	.pull.one {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.pull.one:hover {
		background: #6aeab2;
	}
	.pull.ten {
		background: var(--fg);
		color: var(--bg);
	}
	.pull.ten:hover {
		background: #ffffff;
	}
	.pl {
		font-size: 17px;
		font-weight: 700;
	}
	.pf {
		font-size: 12px;
		opacity: 0.75;
	}
	.stats {
		display: flex;
		gap: 8px;
		width: 100%;
	}
	.st {
		flex: 1;
		height: 40px;
		padding: 0 12px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		border: 1px solid var(--line);
		border-radius: 10px;
		font-size: 13px;
		color: var(--muted);
	}
	.st b {
		font-family: var(--mono);
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--fg);
		font-size: 14px;
	}
	.rbtn {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		height: 40px;
		padding: 0 12px;
		border: 1px solid var(--line);
		border-radius: 10px;
		font-size: 13px;
		color: var(--sub);
		transition: background-color 0.15s var(--ease);
	}
	.rbtn:hover {
		background: var(--raised);
	}
	.chev {
		display: inline-flex;
		transition: transform 0.15s var(--ease);
	}
	.chev.open {
		transform: rotate(180deg);
	}
	.rates {
		width: 100%;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 12px;
		padding: 12px 16px;
		display: grid;
		gap: 4px;
	}
	.rr {
		display: grid;
		grid-template-columns: 64px 64px 1fr auto;
		align-items: center;
		height: 28px;
		font-family: var(--mono);
		font-size: 13px;
		font-variant-numeric: tabular-nums;
		color: var(--sub);
	}
	.rk {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--fg);
	}
	.rk i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--rc);
	}
	.rp {
		color: var(--fg);
		text-align: right;
		padding-right: 16px;
	}
	.rm {
		color: var(--muted);
		font-size: 12px;
	}
	.rnote {
		margin: 8px 0 0;
		font-size: 12px;
		color: var(--muted);
	}
	.nav {
		position: fixed;
		left: 50%;
		bottom: calc(12px + env(safe-area-inset-bottom));
		translate: -50% 0;
		z-index: 50;
		display: flex;
		gap: 4px;
		padding: 4px;
		background: rgb(17 20 28 / 0.94);
		border: 1px solid var(--line);
		border-radius: 16px;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.4);
	}
	.nav button {
		all: unset;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		width: 80px;
		height: 48px;
		border-radius: 12px;
		font-size: 12px;
		color: var(--muted);
		-webkit-tap-highlight-color: transparent;
		transition:
			background-color 0.15s var(--ease),
			color 0.15s var(--ease);
	}
	.nav button:hover {
		color: var(--sub);
	}
	.nav button.on {
		background: var(--raised);
		color: var(--fg);
		box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.06);
	}
	/* PC：情景を画面いっぱいに敷き、左にパック・右に操作パネル */
	@media (min-width: 960px) {
		.app {
			padding: 0 32px calc(96px + env(safe-area-inset-bottom));
		}
		.gacha {
			position: relative;
			display: grid;
			grid-template-columns: minmax(0, 1fr) 400px;
			align-items: center;
			gap: 32px 48px;
			min-height: calc(100dvh - 56px - 120px);
			padding: 24px 0 64px;
		}
		.news,
		.backup {
			grid-column: 1 / -1;
			position: relative;
			z-index: 1;
		}
		.stage {
			display: contents;
		}
		.scene {
			/* 横は画面いっぱい、縦はガチャ画面の中に収める（下にはみ出すとページの高さが変わる） */
			inset: -64px calc(50% - 50vw) 0;
			z-index: 0;
			contain: layout paint;
			-webkit-mask: linear-gradient(180deg, transparent, #000 12%, #000 88%, transparent);
			mask: linear-gradient(180deg, transparent, #000 12%, #000 88%, transparent);
		}
		.earth {
			top: 74%;
			width: max(1800px, 140vw);
		}
		.stream {
			inset: 9% 0 auto;
		}
		.packbtn {
			--pack-w: 300px;
			justify-self: center;
			z-index: 1;
		}
		.side {
			position: relative;
			z-index: 1;
			align-items: stretch;
			padding: 24px;
			background: rgb(17 20 28 / 0.92);
			border: 1px solid var(--line);
			border-radius: 16px;
		}
		.tagline {
			text-align: left;
			font-size: 15px;
			white-space: normal;
			text-wrap: pretty;
		}
		.dock {
			position: static;
			width: 100%;
			margin: 0;
			padding: 0;
			background: none;
		}
		.stats {
			flex-wrap: wrap;
		}
		.st {
			flex: 1 1 140px;
		}
		.rbtn {
			flex: 1 1 100%;
			justify-content: center;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.row,
		.spinner {
			animation: none;
		}
	}
</style>
