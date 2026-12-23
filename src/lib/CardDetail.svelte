<script lang="ts">
	// カードの詳細（図鑑・10 連の結果から開く）。アプリのサイト・開発者・共有へ飛べる
	import Card from './Card.svelte';
	import MiniCard from './MiniCard.svelte';
	import { devUrl, formatDelta, usersDelta, type App } from './data';
	import { i18n, t } from './i18n.svelte';
	import { save, toggleFav } from './save.svelte';
	import { sfx, vibrate } from './sound';
	import { shareUrl } from './share';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import Heart from '@lucide/svelte/icons/heart';

	let {
		app,
		total,
		isNew = false,
		preview = false,
		revealed = false,
		onclose,
		children
	}: {
		app: App;
		total: number;
		isNew?: boolean;
		preview?: boolean; // 共有リンクから来たとき：持っていなくても表を見せる
		revealed?: boolean; // 図鑑の検索で当たった未入手カード：グレーで中身を見せる
		onclose: () => void;
		children?: import('svelte').Snippet;
	} = $props();

	const owned = $derived(save.owned[app.id]);
	const fav = $derived(save.fav.includes(app.id));
	const dev = $derived(devUrl(app));
	const delta = $derived(usersDelta(app));

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') onclose();
	}
	const SOURCE_NAME = { courier: 'Courier', profile: 'app.profile', atstore: 'ATStore', semble: 'Semble' };
</script>

<svelte:window onkeydown={key} />

<div class="ov" role="dialog" aria-modal="true" aria-label={owned || preview || revealed ? app.name : t('unknown')}>
	<button class="bg" type="button" aria-label={t('close')} onclick={onclose}></button>
	<div class="box">
		{#if owned || preview || revealed}
			<div class="cardw" class:dim={!owned && revealed}>
				<Card {app} {total} {isNew} sway={!!owned || preview} />
			</div>
			<div class="info">
				<div class="row">
					<span class="own">{owned ? `${t('owned')} ×${owned.c}` : t('notOwnedPreview')}</span>
					{#if owned}<button
							type="button"
							class="fav"
							class:on={fav}
							aria-pressed={fav}
							onclick={() => {
								toggleFav(app.id);
								sfx.soft();
								vibrate(8);
							}}
							><Heart size={16} strokeWidth={1.5} fill={fav ? 'currentColor' : 'none'} aria-hidden="true" />{t('fav')}</button
						>{/if}
				</div>
				<div class="acts">
					{#if app.url}
						<a class="btn primary" href={app.url} target="_blank" rel="noopener"
							>{t('openApp')}<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a
						>
					{/if}
					<div class="pair">
						{#if dev}
							<a class="btn" href={dev} target="_blank" rel="noopener"
								><span class="tx">{t('developer')}{app.devHandle ? ` @${app.devHandle}` : ''}</span><ArrowUpRight
									size={16}
									strokeWidth={1.5}
									aria-hidden="true"
								/></a
							>
						{/if}
						{#if owned}
							<a class="btn" href={shareUrl(app)} target="_blank" rel="noopener"
								>{t('share')}<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a
							>
						{/if}
					</div>
				</div>
				{#if app.links.filter((l) => l.url !== app.url).length}
					<div class="links">
						{#each app.links.filter((l) => l.url !== app.url) as l (l.url)}
							<a href={l.url} target="_blank" rel="noopener">{l.label}</a>
						{/each}
					</div>
				{/if}
				<dl class="meta">
					<dt>{t('usersLong')}</dt>
					<dd class="n">
						{app.users ? app.users.toLocaleString(i18n.locale === 'ja' ? 'ja-JP' : 'en-US') : t('noUsersData')}
						{#if delta !== null}<span class="d" class:up={delta > 0} class:down={delta < 0}
								>{t('vsYesterday')} {formatDelta(delta, i18n.locale)}</span
							>{/if}
					</dd>
					{#if app.prefix}<dt>{t('lexicon')}</dt>
						<dd><code>{app.prefix}.*</code></dd>{/if}
					<dt>{t('sources')}</dt>
					<dd>{app.sources.map((s) => SOURCE_NAME[s]).join(' · ')}</dd>
				</dl>
			</div>
		{:else}
			<div class="silw"><MiniCard {app} {total} sil /></div>
			<p class="not">{t('notOwnedYet')}</p>
		{/if}
		{@render children?.()}
		<button type="button" class="btn close" onclick={onclose}>{t('close')}</button>
	</div>
</div>

<style>
	.ov {
		position: fixed;
		inset: 0;
		z-index: 120;
		display: grid;
		place-items: center;
		overflow-y: auto;
		padding: 24px 16px calc(24px + env(safe-area-inset-bottom));
	}
	.bg {
		all: unset;
		position: fixed;
		inset: 0;
		background: rgb(7 8 13 / 0.92);
		backdrop-filter: blur(4px);
		transition: opacity 0.2s var(--ease);
	}
	@starting-style {
		.bg {
			opacity: 0;
		}
		.box {
			opacity: 0;
			transform: translateY(12px);
		}
	}
	.box {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 16px;
		width: min(100%, 380px);
		transition:
			opacity 0.3s var(--ease),
			transform 0.3s var(--ease);
	}
	.cardw.dim {
		filter: grayscale(1) brightness(0.7);
	}
	.info {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: 32px;
	}
	.own {
		font-family: var(--mono);
		font-size: 13px;
		color: var(--sub);
	}
	.fav {
		all: unset;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 32px;
		padding: 0 12px;
		border-radius: 8px;
		background: var(--raised);
		border: 1px solid var(--line);
		color: var(--sub);
		font-size: 13px;
		transition: color 0.15s var(--ease);
	}
	.fav.on {
		color: #ff8a8f;
	}
	.acts {
		display: grid;
		gap: 8px;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
		gap: 8px;
	}
	.btn {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		height: 44px;
		padding: 0 16px;
		border-radius: 10px;
		background: var(--raised);
		border: 1px solid var(--line);
		color: var(--fg);
		font-size: 14px;
		min-width: 0;
		transition: background-color 0.15s var(--ease);
	}
	.btn .tx {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.btn:hover {
		background: #222735;
	}
	.btn:active {
		transform: scale(0.98);
	}
	.btn.primary {
		background: var(--accent);
		border-color: transparent;
		color: var(--accent-ink);
	}
	.btn.primary:hover {
		background: #6aeab2;
	}
	.btn.close {
		width: 100%;
		background: transparent;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.links a {
		color: var(--sub);
		font-size: 13px;
		height: 28px;
		display: inline-flex;
		align-items: center;
		padding: 0 10px;
		border: 1px solid var(--line);
		border-radius: 6px;
		text-decoration: none;
	}
	.links a:hover {
		color: var(--fg);
	}
	.meta {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 4px 12px;
		margin: 0;
		font-size: 13px;
		color: var(--muted);
	}
	.meta dd {
		margin: 0;
		color: var(--sub);
		overflow-wrap: anywhere;
	}
	.meta .n,
	code {
		font-family: var(--mono);
		font-size: 12px;
	}
	.d {
		margin-left: 8px;
		color: var(--muted);
	}
	.d.up {
		color: #4cc38a;
	}
	.d.down {
		color: #e5484d;
	}
	.silw {
		width: min(52vw, 200px);
	}
	.not {
		color: var(--sub);
		margin: 0;
	}
</style>
