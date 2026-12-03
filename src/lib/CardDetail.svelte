<script lang="ts">
	// カードの詳細（図鑑・10 連の結果から開く）。アプリのサイト・開発者・共有へ飛べる
	import Card from './Card.svelte';
	import MiniCard from './MiniCard.svelte';
	import { devUrl, formatUsers, type App } from './data';
	import { i18n, t } from './i18n.svelte';
	import { save, toggleFav } from './save.svelte';
	import { sfx, vibrate } from './sound';
	import { shareUrl } from './share';

	let {
		app,
		total,
		isNew = false,
		preview = false,
		onclose,
		children
	}: {
		app: App;
		total: number;
		isNew?: boolean;
		preview?: boolean; // 共有リンクから来たとき：持っていなくても表を見せる
		onclose: () => void;
		children?: import('svelte').Snippet;
	} = $props();

	const owned = $derived(save.owned[app.id]);
	const fav = $derived(save.fav.includes(app.id));
	const dev = $derived(devUrl(app));

	function key(e: KeyboardEvent) {
		if (e.key === 'Escape') onclose();
	}
	const SOURCE_NAME = { courier: 'Courier', profile: 'app.profile', atstore: 'ATStore' };
</script>

<svelte:window onkeydown={key} />

<div class="ov" role="dialog" aria-modal="true" aria-label={owned ? app.name : t('unknown')}>
	<button class="bg" type="button" aria-label={t('close')} onclick={onclose}></button>
	<div class="box">
		{#if owned || preview}
			<Card {app} {total} {isNew} sway />
			<div class="info">
				<div class="row">
					<span>{owned ? `${t('owned')} ×${owned.c}` : t('notOwnedYet')}</span>
					{#if owned}<button
						type="button"
						class="fav"
						class:on={fav}
						aria-pressed={fav}
						onclick={() => {
							toggleFav(app.id);
							sfx.soft();
							vibrate(8);
						}}>♥ {t('fav')}</button
					>{/if}
				</div>
				<div class="acts">
					{#if app.url}
						<a class="btn primary" href={app.url} target="_blank" rel="noopener">{t('openApp')} ↗</a>
					{/if}
					{#if dev}
						<a class="btn" href={dev} target="_blank" rel="noopener"
							>{t('developer')}{app.devHandle ? ` @${app.devHandle}` : ''} ↗</a
						>
					{/if}
					<a class="btn" href={shareUrl(app)} target="_blank" rel="noopener">{t('share')} ↗</a>
				</div>
				{#if app.links.length}
					<div class="links">
						{#each app.links.filter((l) => l.url !== app.url) as l (l.url)}
							<a href={l.url} target="_blank" rel="noopener">{l.label}</a>
						{/each}
					</div>
				{/if}
				<dl class="meta">
					<dt>{t('usersLong')}</dt>
					<dd>{app.users ? formatUsers(app.users, i18n.locale) : t('noUsersData')}</dd>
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
		background: rgb(6 9 24 / 0.82);
		backdrop-filter: blur(6px);
		animation: fade 0.2s;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.box {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 14px;
		width: min(100%, 380px);
		animation: up 0.35s cubic-bezier(0.2, 1.3, 0.4, 1);
	}
	@keyframes up {
		from {
			transform: translateY(30px) scale(0.92);
			opacity: 0;
		}
	}
	.info {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: #e6ebf7;
	}
	.row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-weight: 700;
	}
	.fav {
		all: unset;
		cursor: pointer;
		padding: 6px 12px;
		border-radius: 99px;
		background: rgb(255 255 255 / 0.08);
		color: #b8c0d6;
		font-weight: 700;
		font-size: 14px;
	}
	.fav.on {
		background: #ff4d7a;
		color: #fff;
	}
	.acts {
		display: grid;
		gap: 8px;
	}
	.btn {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		text-align: center;
		padding: 12px 16px;
		border-radius: 14px;
		background: rgb(255 255 255 / 0.1);
		color: #fff;
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.btn:hover {
		background: rgb(255 255 255 / 0.16);
	}
	.btn.primary {
		background: linear-gradient(180deg, #3fa9ff, #1f6fe0);
		box-shadow: 0 4px 0 #154a9c;
	}
	.btn.close {
		width: 100%;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.links a {
		color: #9fd3ff;
		font-size: 13px;
		padding: 4px 10px;
		border: 1px solid rgb(159 211 255 / 0.35);
		border-radius: 99px;
		text-decoration: none;
	}
	.meta {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 4px 12px;
		margin: 0;
		font-size: 13px;
		color: #aab3cb;
	}
	.meta dd {
		margin: 0;
		color: #e6ebf7;
		overflow-wrap: anywhere;
	}
	code {
		font-size: 12px;
	}
	.silw {
		width: min(52vw, 200px);
	}
	.not {
		color: #aab3cb;
		margin: 0;
		font-weight: 700;
	}
</style>
