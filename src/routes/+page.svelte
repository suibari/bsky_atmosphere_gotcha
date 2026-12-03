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
	import { recordDraws, save } from '../lib/save.svelte';
	import { sfx, unlockAudio, vibrate } from '../lib/sound';

	type Tab = 'gacha' | 'zukan' | 'more';
	let tab = $state<Tab>('gacha');
	let catalog = $state<Catalog | null>(null);
	let error = $state(false);
	let groups = $state.raw<Groups | null>(null);
	let draw = $state<{ apps: App[]; news: boolean[]; key: number } | null>(null);
	let detail = $state<{ app: App; preview: boolean } | null>(null);
	let showRates = $state(false);
	let newsDismissed = $state(false);
	let dbg: string[] = [];

	const byId = $derived(new Map((catalog?.apps ?? []).map((a) => [a.id, a])));
	const total = $derived(catalog?.apps.length ?? 0);
	const have = $derived(catalog ? catalog.apps.filter((a) => save.owned[a.id]).length : 0);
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
		// 確認用（localhost で ?debug-rarity=LR,SR）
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
			Array.from({ length: 14 }, (_, i) => pool[(i * 37 + seed * 101) % pool.length]);
		return [pick(1), pick(7)];
	});

	const pct = $derived(total ? Math.floor((have / total) * 1000) / 10 : 0);
</script>

<svelte:head>
	<title>Atmosphere Gotcha!</title>
</svelte:head>

<div class="app">
	<header class="top">
		<button type="button" class="logo" onclick={() => setTab('gacha')} aria-label="Atmosphere Gotcha!">
			<span class="lg1">Atmosphere</span>
			<span class="lg2">Gotcha!</span>
		</button>
		{#if catalog}
			<button type="button" class="prog" onclick={() => setTab('zukan')}>
				<span>{t('collected')}</span>
				<b>{have}</b>/<span>{total}</span>
			</button>
		{/if}
	</header>

	<main>
		{#if error}
			<p class="center">{t('loadError')}</p>
		{:else if !catalog}
			<div class="center loading">
				<div class="spinner"></div>
				<p>{t('loading')}</p>
			</div>
		{:else if tab === 'gacha'}
			<section class="gacha">
				{#if added.length && !newsDismissed}
					<div class="news">
						<span class="nb">NEW</span>
						<span class="nt">{t('newApps', { n: added.length })}</span>
						<span class="nicons">
							{#each added.slice(0, 5) as a (a.id)}<span class="ni"><AppIcon app={a} hidden={!save.owned[a.id]} /></span>{/each}
						</span>
						<button type="button" class="nx" onclick={dismissNews} aria-label={t('close')}>×</button>
					</div>
				{/if}

				<div class="stagearea">
					<div class="stream" aria-hidden="true">
						{#each stream as row, ri (ri)}
							<div class="row" class:rev={ri === 1}>
								{#each [...row, ...row] as a, i (i)}
									<span class="tile" style:--rc={RARITY_CONF[a.rarity].color}>
										<AppIcon app={a} hidden={!save.owned[a.id]} />
									</span>
								{/each}
							</div>
						{/each}
					</div>
					<button type="button" class="packbtn" onclick={() => pull(1)} aria-label={t('pull1')}>
						<Pack count={total} />
					</button>
				</div>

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
					<div><span>{t('collected')}</span><b>{pct}%</b></div>
					<div><span>{t('draws')}</span><b>{save.draws.toLocaleString()}</b></div>
					<button type="button" class="rbtn" onclick={() => ((showRates = !showRates), sfx.soft())} aria-expanded={showRates}>
						{t('rates')}
						{showRates ? '▴' : '▾'}
					</button>
				</div>
				{#if showRates && rates && groups}
					<div class="rates">
						{#each RARITIES as r (r)}
							{#if groups[r].length}
								<div class="rr" style:--rc={RARITY_CONF[r].color}>
									<b>{r}</b>
									<span class="rp">{rates[r].toFixed(1)}%</span>
									<span class="rn">{groups[r].length} apps</span>
									<span class="rm"
										>{t('users')} ≥ {catalog.rarity.find((x) => x.key === r)?.min.toLocaleString()}</span
									>
								</div>
							{/if}
						{/each}
						<p class="rnote">{t('usersNote')} · {t('pull10Note')}</p>
					</div>
				{/if}
			</section>
		{:else if tab === 'zukan'}
			<Zukan apps={catalog.apps} onopen={(a) => (detail = { app: a, preview: false })} />
		{:else}
			<More {catalog} {byId} onopen={(a) => (detail = { app: a, preview: false })} />
		{/if}
	</main>

	<nav class="nav" aria-label="menu">
		<button type="button" class:on={tab === 'gacha'} onclick={() => setTab('gacha')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="3" fill="none" stroke="currentColor" stroke-width="2" /><path d="M12 8l1.2 2.8 2.8 1.2-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2z" fill="currentColor" /></svg>
			{t('tabGacha')}
		</button>
		<button type="button" class:on={tab === 'zukan'} onclick={() => setTab('zukan')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="2" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="2" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="2" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" fill="currentColor" /></svg>
			{t('tabZukan')}
		</button>
		<button type="button" class:on={tab === 'more'} onclick={() => setTab('more')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor" /><circle cx="12" cy="12" r="2" fill="currentColor" /><circle cx="19" cy="12" r="2" fill="currentColor" /></svg>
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
	<CardDetail app={detail.app} {total} preview={detail.preview} onclose={() => (detail = null)} />
{/if}

<style>
	.app {
		max-width: 760px;
		margin: 0 auto;
		padding: 0 16px calc(96px + env(safe-area-inset-bottom));
		min-height: 100dvh;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 14px 0 8px;
		gap: 12px;
	}
	.logo {
		all: unset;
		cursor: pointer;
		display: flex;
		align-items: baseline;
		gap: 6px;
		transform: rotate(-3deg);
	}
	.lg1 {
		font-weight: 900;
		letter-spacing: 0.06em;
		font-size: 15px;
		color: #cfe3ff;
	}
	.lg2 {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 24px;
		background: linear-gradient(180deg, #fff 30%, #ffd8a8);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 2px 0 #ff5f7e);
	}
	.prog {
		all: unset;
		cursor: pointer;
		font-size: 13px;
		color: var(--sub);
		background: rgb(255 255 255 / 0.07);
		padding: 6px 12px;
		border-radius: 99px;
		display: flex;
		gap: 4px;
		align-items: baseline;
	}
	.prog b {
		font-family: 'Dela Gothic One', sans-serif;
		font-weight: 400;
		color: #fff;
		font-size: 16px;
	}
	main {
		padding-top: 6px;
	}
	.center {
		display: grid;
		place-items: center;
		min-height: 60vh;
		color: var(--sub);
		text-align: center;
	}
	.loading {
		gap: 12px;
		align-content: center;
	}
	.spinner {
		width: 46px;
		aspect-ratio: 63 / 88;
		border-radius: 6px;
		background: linear-gradient(160deg, #1b2a6b, #2a1640);
		border: 3px solid #e8ecf5;
		animation: flipsp 1s ease-in-out infinite;
	}
	@keyframes flipsp {
		to {
			transform: rotateY(360deg);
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
		gap: 10px;
		background: linear-gradient(90deg, rgb(255 61 90 / 0.25), rgb(255 255 255 / 0.06));
		border: 1px solid rgb(255 61 90 / 0.4);
		border-radius: 14px;
		padding: 8px 10px;
		font-size: 13px;
		font-weight: 700;
	}
	.nb {
		font-family: 'Dela Gothic One', sans-serif;
		background: #ff3d5a;
		padding: 0 6px;
		border-radius: 6px;
		font-size: 11px;
	}
	.nt {
		flex: 1;
		min-width: 0;
	}
	.nicons {
		display: flex;
	}
	.ni {
		width: 22px;
		height: 22px;
		border-radius: 6px;
		overflow: hidden;
		margin-left: -6px;
		border: 2px solid #1a1f44;
		font-size: 5px;
	}
	.nx {
		all: unset;
		cursor: pointer;
		font-size: 18px;
		color: var(--sub);
		padding: 0 4px;
	}
	.stagearea {
		position: relative;
		width: 100%;
		display: grid;
		place-items: center;
		padding: 18px 0 6px;
	}
	.stream {
		position: absolute;
		inset: 50% -16px auto;
		translate: 0 -50%;
		display: flex;
		flex-direction: column;
		gap: 14px;
		overflow: hidden;
		-webkit-mask: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
		mask: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
		opacity: 0.55;
		pointer-events: none;
	}
	.row {
		display: flex;
		gap: 12px;
		width: max-content;
		animation: flow 60s linear infinite;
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
		width: 64px;
		height: 64px;
		border-radius: 16px;
		overflow: hidden;
		flex: none;
		border: 3px solid var(--rc);
		font-size: 12px;
	}
	.packbtn {
		all: unset;
		cursor: pointer;
		position: relative;
		-webkit-tap-highlight-color: transparent;
		transition: transform 0.15s;
	}
	.packbtn:hover {
		transform: scale(1.03);
	}
	.packbtn:active {
		transform: scale(0.97);
	}
	.packbtn:focus-visible {
		outline: 3px solid #fff;
		outline-offset: 6px;
		border-radius: 8px;
	}
	.tagline {
		white-space: pre-line;
		text-align: center;
		font-size: 14px;
		line-height: 1.7;
		color: #d6def0;
		margin: 0;
	}
	.dock {
		position: sticky;
		bottom: calc(80px + env(safe-area-inset-bottom));
		z-index: 5;
		width: 100%;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
	.pull {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 14px 10px 12px;
		border-radius: 18px;
		color: #fff;
		text-align: center;
		-webkit-tap-highlight-color: transparent;
		transition: transform 0.08s;
	}
	.pull:active {
		transform: translateY(4px);
	}
	.pull.one {
		background: linear-gradient(180deg, #ff9a5c, #ff4f6d);
		box-shadow:
			0 5px 0 #b02a49,
			0 10px 24px rgb(255 79 109 / 0.35);
	}
	.pull.one:active {
		box-shadow: 0 1px 0 #b02a49;
	}
	.pull.ten {
		background: linear-gradient(180deg, #59c1ff, #2c6ff0);
		box-shadow:
			0 5px 0 #1b4aa8,
			0 10px 24px rgb(44 111 240 / 0.35);
	}
	.pull.ten:active {
		box-shadow: 0 1px 0 #1b4aa8;
	}
	.pl {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 21px;
	}
	.pf {
		font-size: 11px;
		font-weight: 700;
		opacity: 0.9;
	}
	.stats {
		display: flex;
		gap: 10px;
		width: 100%;
		align-items: stretch;
	}
	.stats > div {
		flex: 1;
		background: rgb(255 255 255 / 0.06);
		border-radius: 14px;
		padding: 8px 12px;
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		font-size: 12px;
		color: var(--sub);
	}
	.stats b {
		font-family: 'Dela Gothic One', sans-serif;
		font-weight: 400;
		color: #fff;
		font-size: 16px;
	}
	.rbtn {
		all: unset;
		cursor: pointer;
		font-size: 12px;
		font-weight: 700;
		color: var(--sub);
		background: rgb(255 255 255 / 0.06);
		border-radius: 14px;
		padding: 8px 12px;
	}
	.rates {
		width: 100%;
		background: rgb(255 255 255 / 0.05);
		border-radius: 14px;
		padding: 10px 12px;
		display: grid;
		gap: 6px;
	}
	.rr {
		display: grid;
		grid-template-columns: 44px 56px 1fr auto;
		align-items: baseline;
		font-size: 13px;
		gap: 8px;
	}
	.rr b {
		font-family: 'Dela Gothic One', sans-serif;
		font-weight: 400;
		color: var(--rc);
	}
	.rp {
		font-weight: 900;
	}
	.rn,
	.rm {
		color: var(--sub);
		font-size: 12px;
	}
	.rnote {
		margin: 4px 0 0;
		font-size: 11px;
		color: var(--sub);
	}
	.nav {
		position: fixed;
		left: 50%;
		bottom: calc(10px + env(safe-area-inset-bottom));
		translate: -50% 0;
		z-index: 50;
		display: flex;
		gap: 4px;
		padding: 5px;
		background: rgb(14 20 48 / 0.85);
		backdrop-filter: blur(12px);
		border: 1px solid rgb(255 255 255 / 0.1);
		border-radius: 22px;
		box-shadow: 0 10px 30px rgb(0 0 0 / 0.4);
	}
	.nav button {
		all: unset;
		cursor: pointer;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		min-width: 76px;
		padding: 6px 10px;
		border-radius: 17px;
		font-size: 11px;
		font-weight: 700;
		color: var(--sub);
		-webkit-tap-highlight-color: transparent;
	}
	.nav svg {
		width: 22px;
		height: 22px;
	}
	.nav button.on {
		background: rgb(255 255 255 / 0.12);
		color: #fff;
	}
	@media (prefers-reduced-motion: reduce) {
		.row {
			animation: none;
		}
	}
</style>
