<script lang="ts">
	// アプリのアイコン。読めなければファビコン → 頭文字の順に落とす
	import { faviconFor, RARITY_CONF, type App } from './data';

	let { app, hidden = false }: { app: App; hidden?: boolean } = $props();

	let stage = $state(0); // 0=アイコン 1=ファビコン 2=頭文字
	const src = $derived(stage === 0 ? (app.icon ?? faviconFor(app)) : stage === 1 ? faviconFor(app) : null);
	$effect(() => {
		void app.id;
		stage = app.icon ? 0 : 1;
	});

	function fail() {
		stage = stage === 0 && app.icon ? 1 : 2;
	}
	const initial = $derived(Array.from(app.name.replace(/^[@\s]+/, ''))[0]?.toUpperCase() ?? '?');
</script>

<div class="ic" class:hidden style:--rc={RARITY_CONF[app.rarity].color}>
	{#if src && stage < 2}
		<img {src} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror={fail} draggable="false" />
	{:else}
		<span class="fb">{initial}</span>
	{/if}
</div>

<style>
	.ic {
		width: 100%;
		height: 100%;
		display: grid;
		place-items: center;
		background: color-mix(in oklab, var(--rc) 14%, #fff);
		overflow: hidden;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		user-select: none;
	}
	.fb {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 2.6em;
		color: color-mix(in oklab, var(--rc) 70%, #1a2140);
	}
	.hidden img,
	.hidden .fb {
		filter: brightness(0) saturate(0);
		opacity: 0.55;
	}
	.hidden {
		background: #c9cfdc;
	}
</style>
