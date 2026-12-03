<script lang="ts">
	// 図鑑：持っているカード（「全部」で未入手のシルエットも）。検索・レア度・並び・お気に入りで絞る
	import MiniCard from './MiniCard.svelte';
	import { RARITIES, RARITY_CONF, type App, type Rarity } from './data';
	import { t } from './i18n.svelte';
	import { save } from './save.svelte';
	import { sfx } from './sound';

	let { apps, onopen }: { apps: App[]; onopen: (a: App) => void } = $props();

	type Sort = 'no' | 'users' | 'usersAsc' | 'name' | 'count' | 'new';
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
			// 未入手のカードは名前を伏せているので、検索では当てない（ネタバレ防止）
			if (query && (!owned || !index.get(a.id)?.includes(query))) return false;
			return true;
		});
		const cmp: Record<Sort, (a: App, b: App) => number> = {
			no: (a, b) => a.no - b.no,
			users: (a, b) => b.users - a.users || a.no - b.no,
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
			<button type="button" class="chip" class:on={rarity === 'all'} onclick={() => ((rarity = 'all'), sfx.soft())}>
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
			>♥ {t('favOnly')}</button
		>
		<select bind:value={sort} aria-label="sort">
			<option value="no">{t('sortNo')}</option>
			<option value="users">{t('sortUsers')}</option>
			<option value="usersAsc">{t('sortUsersAsc')}</option>
			<option value="name">{t('sortName')}</option>
			<option value="count">{t('sortCount')}</option>
			<option value="new">{t('sortNew')}</option>
		</select>
		<input type="search" placeholder={t('search')} bind:value={q} aria-label={t('search')} />
	</div>

	{#if list.length}
		<div class="grid">
			{#each list.slice(0, shown) as a (a.id)}
				<MiniCard
					app={a}
					total={apps.length}
					sil={!save.owned[a.id]}
					count={save.owned[a.id]?.c ?? 0}
					fav={save.fav.includes(a.id)}
					onclick={() => {
						sfx.soft();
						onopen(a);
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
		gap: 14px;
	}
	.prog {
		background: rgb(255 255 255 / 0.06);
		border: 1px solid rgb(255 255 255 / 0.08);
		border-radius: 18px;
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.big {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	.lbl {
		font-weight: 700;
		color: var(--sub);
	}
	.num {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 28px;
	}
	.num small {
		font-size: 15px;
		color: var(--sub);
	}
	.pc {
		margin-left: auto;
		font-family: 'Dela Gothic One', sans-serif;
		color: #ffd25a;
	}
	.bar {
		height: 8px;
		border-radius: 99px;
		background: rgb(255 255 255 / 0.1);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, #4fb8ff, #b98bff, #ffc542, #ff5fa2);
		border-radius: inherit;
		transition: width 0.6s;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		all: unset;
		cursor: pointer;
		font-size: 12px;
		font-weight: 700;
		padding: 4px 10px;
		border-radius: 99px;
		background: rgb(255 255 255 / 0.07);
		color: var(--sub);
		border: 1px solid transparent;
	}
	.chip b {
		font-family: 'Dela Gothic One', sans-serif;
		font-weight: 400;
		color: var(--rc, #fff);
		margin-right: 2px;
	}
	.chip.on {
		border-color: var(--rc, #fff);
		color: #fff;
		background: color-mix(in oklab, var(--rc, #fff) 20%, transparent);
	}
	.chip.done::after {
		content: ' ★';
		color: #ffd25a;
	}
	.ctl {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.seg {
		display: inline-flex;
		background: rgb(255 255 255 / 0.07);
		border-radius: 12px;
		padding: 3px;
	}
	.seg button,
	.favbtn {
		all: unset;
		cursor: pointer;
		padding: 7px 12px;
		border-radius: 9px;
		font-weight: 700;
		font-size: 13px;
		color: var(--sub);
	}
	.seg button.on {
		background: #fff;
		color: #141a33;
	}
	.favbtn {
		background: rgb(255 255 255 / 0.07);
		border-radius: 12px;
	}
	.favbtn.on {
		background: #ff4d7a;
		color: #fff;
	}
	select,
	input {
		font: inherit;
		font-size: 14px;
		color: #fff;
		background: rgb(255 255 255 / 0.07);
		border: 1px solid rgb(255 255 255 / 0.12);
		border-radius: 12px;
		padding: 8px 10px;
	}
	select option {
		color: #141a33;
	}
	input {
		flex: 1 1 200px;
		min-width: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(30%, 112px), 1fr));
		gap: 10px;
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
