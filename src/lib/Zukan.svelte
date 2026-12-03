<script lang="ts">
	// 図鑑：持っているカード（「全部」で未入手のシルエットも）。検索・レア度・並び・お気に入りで絞る
	import MiniCard from './MiniCard.svelte';
	import Heart from '@lucide/svelte/icons/heart';
	import Search from '@lucide/svelte/icons/search';
	import { RARITIES, RARITY_CONF, usersDelta, type App, type Rarity } from './data';
	import { t } from './i18n.svelte';
	import { save } from './save.svelte';
	import { sfx } from './sound';

	let { apps, onopen }: { apps: App[]; onopen: (a: App, revealed: boolean) => void } = $props();

	type Sort = 'no' | 'users' | 'growth' | 'usersAsc' | 'name' | 'count' | 'new';
	const STATE_KEY = 'gotcha.zukan';
	function loadState() {
		try {
			return JSON.parse(sessionStorage.getItem(STATE_KEY) ?? '{}');
		} catch {
			return {};
		}
	}
	const init = loadState();
	let mode = $state<'own' | 'all'>(init.mode ?? 'own');
	let rarity = $state<Rarity | 'all'>(init.rarity ?? 'all');
	let sort = $state<Sort>(init.sort ?? 'no');
	let favOnly = $state<boolean>(init.favOnly ?? false);
	let q = $state('');
	let shown = $state(60);

	$effect(() => {
		try {
			sessionStorage.setItem(STATE_KEY, JSON.stringify({ mode, rarity, sort, favOnly }));
		} catch {
			/* noop */
		}
	});

	const norm = (s: string) => s.normalize('NFKC').toLowerCase();
	const index = $derived(
		new Map(apps.map((a) => [a.id, norm([a.name, a.host, a.description, a.category, ...a.tags].join(' '))]))
	);

	const counts = $derived(
		Object.fromEntries(
			RARITIES.map((r) => {
				const list = apps.filter((a) => a.rarity === r);
				return [r, { have: list.filter((a) => save.owned[a.id]).length, total: list.length }];
			})
		) as Record<Rarity, { have: number; total: number }>
	);
	const haveAll = $derived(apps.filter((a) => save.owned[a.id]).length);

	const list = $derived.by(() => {
		const query = norm(q.trim());
		let l = apps.filter((a) => {
			const owned = !!save.owned[a.id];
			if (mode === 'own' && !owned) return false;
			if (rarity !== 'all' && a.rarity !== rarity) return false;
			if (favOnly && !save.fav.includes(a.id)) return false;
			// 「全部」では未入手のカードも検索で当てる（グレーで名前を出す。自分のアプリが載っているかを確かめられる）
			if (query && !index.get(a.id)?.includes(query)) return false;
			return true;
		});
		const cmp: Record<Sort, (a: App, b: App) => number> = {
			no: (a, b) => a.no - b.no,
			users: (a, b) => b.users - a.users || a.no - b.no,
			growth: (a, b) => (usersDelta(b) ?? -Infinity) - (usersDelta(a) ?? -Infinity) || b.users - a.users,
			usersAsc: (a, b) => a.users - b.users || b.no - a.no,
			name: (a, b) => a.name.localeCompare(b.name),
			count: (a, b) => (save.owned[b.id]?.c ?? 0) - (save.owned[a.id]?.c ?? 0) || a.no - b.no,
			new: (a, b) => (save.owned[b.id]?.t ?? 0) - (save.owned[a.id]?.t ?? 0) || a.no - b.no
		};
		l = [...l].sort(cmp[sort]);
		return l;
	});

	$effect(() => {
		void list;
		shown = 60;
	});

	let sentinel = $state<HTMLDivElement>();
	$effect(() => {
		if (!sentinel) return;
		const io = new IntersectionObserver(
			(es) => {
				if (es.some((e) => e.isIntersecting)) shown += 60;
			},
			{ rootMargin: '600px' }
		);
		io.observe(sentinel);
		return () => io.disconnect();
	});

	const searching = $derived(q.trim().length > 0);
	const pct = (h: number, n: number) => (n ? Math.floor((h / n) * 1000) / 10 : 0);
</script>

<section class="zk">
	<header class="prog">
		<div class="big">
			<span class="lbl">{t('collected')}</span>
			<span class="num">{haveAll}<small> / {apps.length}</small></span>
			<span class="pc">{pct(haveAll, apps.length)}%</span>
		</div>
		<div class="bar"><span style:width="{pct(haveAll, apps.length)}%"></span></div>
		<div class="chips" role="group" aria-label={t('rates')}>
			<button type="button" class="chip all" class:on={rarity === 'all'} onclick={() => ((rarity = 'all'), sfx.soft())}>
				{t('allRarity')}
			</button>
			{#each RARITIES as r (r)}
				{#if counts[r].total}
					<button
						type="button"
						class="chip"
						class:on={rarity === r}
						class:done={counts[r].have === counts[r].total}
						style:--rc={RARITY_CONF[r].color}
						onclick={() => ((rarity = rarity === r ? 'all' : r), sfx.soft())}
					>
						<b>{r}</b>
						{counts[r].have}/{counts[r].total}
					</button>
				{/if}
			{/each}
		</div>
	</header>

	<div class="ctl">
		<div class="seg" role="group">
			<button type="button" class:on={mode === 'own'} onclick={() => ((mode = 'own'), sfx.soft())}>{t('zukanOwned')}</button>
			<button type="button" class:on={mode === 'all'} onclick={() => ((mode = 'all'), sfx.soft())}>{t('zukanAll')}</button>
		</div>
		<button type="button" class="favbtn" class:on={favOnly} aria-pressed={favOnly} onclick={() => ((favOnly = !favOnly), sfx.soft())}
			><Heart size={16} strokeWidth={1.5} fill={favOnly ? 'currentColor' : 'none'} aria-hidden="true" />{t('favOnly')}</button
		>
		<select bind:value={sort} aria-label="sort">
			<option value="no">{t('sortNo')}</option>
			<option value="users">{t('sortUsers')}</option>
			<option value="growth">{t('sortGrowth')}</option>
			<option value="usersAsc">{t('sortUsersAsc')}</option>
			<option value="name">{t('sortName')}</option>
			<option value="count">{t('sortCount')}</option>
			<option value="new">{t('sortNew')}</option>
		</select>
		<label class="search">
			<Search size={16} strokeWidth={1.5} aria-hidden="true" />
			<input type="search" placeholder={mode === 'all' ? t('searchAll') : t('search')} bind:value={q} aria-label={t('search')} />
		</label>
	</div>

	{#if list.length}
		<div class="grid">
			{#each list.slice(0, shown) as a (a.id)}
				<MiniCard
					app={a}
					total={apps.length}
					sil={!save.owned[a.id] && !searching}
					dim={!save.owned[a.id] && searching}
					count={save.owned[a.id]?.c ?? 0}
					fav={save.fav.includes(a.id)}
					onclick={() => {
						sfx.soft();
						onopen(a, searching);
					}}
				/>
			{/each}
		</div>
		{#if shown < list.length}<div bind:this={sentinel} class="sentinel"></div>{/if}
	{:else}
		<p class="empty">{haveAll === 0 && mode === 'own' ? t('historyEmpty') : t('noResults')}</p>
	{/if}
</section>

<style>
	.zk {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.prog {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 16px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.big {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.lbl {
		color: var(--sub);
		font-size: 14px;
	}
	.num {
		font-family: var(--mono);
		font-size: 28px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}
	.num small {
		font-size: 14px;
		color: var(--muted);
	}
	.pc {
		margin-left: auto;
		font-family: var(--mono);
		font-size: 14px;
		color: var(--sub);
	}
	.bar {
		height: 4px;
		border-radius: 2px;
		background: var(--raised);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.4s var(--ease);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 12px;
		border-radius: 8px;
		font-size: 13px;
		font-family: var(--mono);
		color: var(--sub);
		background: var(--raised);
		border: 1px solid transparent;
		transition: background-color 0.15s var(--ease), border-color 0.15s var(--ease);
	}
	.chip b {
		font-weight: 500;
		color: var(--fg);
	}
	.chip:not(.all)::before {
		content: '';
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--rc);
	}
	.chip.on {
		border-color: rgb(238 240 245 / 0.35);
		color: var(--fg);
	}
	.chip.done b::after {
		content: ' ✓';
		color: var(--accent);
	}
	.ctl {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.seg {
		display: inline-flex;
		background: var(--raised);
		border-radius: 10px;
		padding: 2px;
	}
	.seg button,
	.favbtn {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 12px;
		border-radius: 8px;
		font-size: 13px;
		color: var(--sub);
		transition: background-color 0.15s var(--ease), color 0.15s var(--ease);
	}
	.seg button.on {
		background: var(--fg);
		color: var(--bg);
	}
	.favbtn {
		height: 36px;
		background: var(--raised);
		border-radius: 10px;
	}
	.favbtn.on {
		color: #ff8a8f;
	}
	select {
		height: 36px;
	}
	select,
	.search {
		font: inherit;
		font-size: 16px;
		color: var(--fg);
		background: var(--raised);
		border: 1px solid var(--line);
		border-radius: 10px;
		padding: 0 12px;
	}
	select option {
		color: #111827;
	}
	.search {
		flex: 1 1 220px;
		min-width: 0;
		height: 36px;
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--muted);
	}
	.search input {
		all: unset;
		font-size: 16px;
		flex: 1;
		min-width: 0;
		color: var(--fg);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(30%, 112px), 1fr));
		gap: 12px;
	}
	.sentinel {
		height: 1px;
	}
	.empty {
		text-align: center;
		color: var(--sub);
		padding: 40px 0;
	}
</style>
