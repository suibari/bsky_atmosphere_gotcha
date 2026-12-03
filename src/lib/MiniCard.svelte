<script lang="ts">
	// 小さいカード（10 連・図鑑）。down=裏向き、sil=未入手のシルエット
	import AppIcon from './AppIcon.svelte';
	import { formatUsers, padNo, RARITY_CONF, type App } from './data';
	import { i18n, t } from './i18n.svelte';

	let {
		app,
		total,
		down = false,
		sil = false,
		count = 0,
		isNew = false,
		fav = false,
		glow = false,
		onclick
	}: {
		app: App;
		total: number;
		down?: boolean;
		sil?: boolean;
		count?: number;
		isNew?: boolean;
		fav?: boolean;
		glow?: boolean;
		onclick?: () => void;
	} = $props();
</script>

<button
	class="mini r-{app.rarity}"
	class:down
	class:glow
	style:--rc={RARITY_CONF[app.rarity].color}
	{onclick}
	type="button"
	aria-label={sil ? `${app.rarity} ${t('unknown')}` : `${app.rarity} ${app.name}`}
>
	<span class="inner">
		<span class="front" class:sil>
			<span class="art"><AppIcon {app} hidden={sil} /></span>
			<span class="name">{sil ? t('unknown') : app.name}</span>
			<span class="meta">
				<span class="badge">{app.rarity}</span>
				<span class="users">{app.users ? formatUsers(app.users, i18n.locale) : '—'}</span>
			</span>
			<span class="no">{padNo(app.no, total)}</span>
			{#if isNew}<span class="new">NEW</span>{/if}
			{#if count > 1}<span class="count">×{count}</span>{/if}
			{#if fav}<span class="fav" aria-label={t('fav')}>♥</span>{/if}
			{#if !sil && (app.rarity === 'SR' || app.rarity === 'SSR' || app.rarity === 'UR' || app.rarity === 'LR')}<span
					class="holo"
				></span>{/if}
		</span>
		<span class="back" aria-hidden="true"><span class="mark"></span></span>
	</span>
</button>

<style>
	.mini {
		all: unset;
		cursor: pointer;
		display: block;
		width: 100%;
		aspect-ratio: 63 / 88;
		perspective: 600px;
		container-type: inline-size;
		-webkit-tap-highlight-color: transparent;
	}
	.mini:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
		border-radius: 8px;
	}
	.inner {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.45s cubic-bezier(0.3, 1.4, 0.5, 1);
	}
	.down .inner {
		transform: rotateY(180deg);
	}
	.mini:not(.down):hover .inner {
		transform: translateY(-3px) rotateX(6deg);
	}
	.front,
	.back {
		position: absolute;
		inset: 0;
		border-radius: 7cqw;
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		overflow: hidden;
	}
	.front {
		display: flex;
		flex-direction: column;
		gap: 3cqw;
		padding: 5cqw;
		background: #fbfaf6;
		border: 4cqw solid var(--rc);
		box-shadow: 0 2cqw 6cqw rgb(0 0 0 / 0.35);
		color: #1a1f33;
		font-family: 'Zen Kaku Gothic New', sans-serif;
	}
	.r-SSR .front {
		border-image: linear-gradient(135deg, #fff1b8, #d9971c, #fff6cf, #b8770d) 1;
		border-radius: 0;
	}
	.r-UR .front {
		border-image: linear-gradient(135deg, #ff7ab6, #ffb86b, #fff27a, #7dffb1, #6bd5ff, #b78bff) 1;
		border-radius: 0;
	}
	.r-LR .front {
		border-image: linear-gradient(135deg, #fff, #ffd6f0, #d6f3ff, #fff7c4, #fff) 1;
		border-radius: 0;
		box-shadow:
			0 0 8cqw rgb(255 240 200 / 0.8),
			0 2cqw 6cqw rgb(0 0 0 / 0.35);
	}
	.front.sil {
		background: #e3e6ee;
		border-color: color-mix(in oklab, var(--rc) 55%, #8a92a6);
		border-image: none;
		border-radius: 7cqw;
		box-shadow: none;
		opacity: 0.85;
	}
	.art {
		display: block;
		aspect-ratio: 1;
		border-radius: 18%;
		overflow: hidden;
		font-size: 9cqw;
	}
	.name {
		font-weight: 900;
		font-size: max(9px, 10.5cqw);
		line-height: 1.2;
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow-wrap: anywhere;
	}
	.meta {
		margin-top: auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 2cqw;
	}
	.badge {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 8.5cqw;
		color: #fff;
		background: color-mix(in oklab, var(--rc) 75%, #1a1f33);
		padding: 0.5cqw 4cqw;
		border-radius: 99px;
	}
	.r-LR .badge {
		background: #1a1f33;
		color: #ffe9a8;
	}
	.users {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 8.5cqw;
		color: #5a6278;
	}
	.no {
		position: absolute;
		right: 6cqw;
		top: 6cqw;
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 7cqw;
		color: #fff;
		background: rgb(26 31 51 / 0.55);
		padding: 0 3cqw;
		border-radius: 3cqw;
	}
	.new {
		position: absolute;
		left: 4cqw;
		top: 4cqw;
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 9cqw;
		color: #fff;
		background: #ff3d5a;
		padding: 0 4cqw;
		border-radius: 3cqw;
		box-shadow: 0 1cqw 3cqw rgb(255 61 90 / 0.6);
	}
	.count {
		position: absolute;
		right: 6cqw;
		bottom: 22cqw;
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 9cqw;
		color: #1a1f33;
		background: #fff;
		padding: 0 3cqw;
		border-radius: 3cqw;
		box-shadow: 0 1cqw 3cqw rgb(0 0 0 / 0.2);
	}
	.fav {
		position: absolute;
		left: 6cqw;
		bottom: 22cqw;
		color: #ff4d7a;
		font-size: 11cqw;
		text-shadow: 0 0 2px #fff;
	}
	.holo {
		position: absolute;
		inset: 0;
		pointer-events: none;
		mix-blend-mode: color-dodge;
		opacity: 0.25;
		background: linear-gradient(
			115deg,
			transparent 20%,
			rgb(255 120 180 / 0.6) 35%,
			rgb(255 230 120 / 0.6) 45%,
			rgb(120 255 200 / 0.6) 55%,
			rgb(120 200 255 / 0.6) 65%,
			transparent 80%
		);
		background-size: 250% 250%;
		animation: holo 4s linear infinite;
	}
	@keyframes holo {
		from {
			background-position: 100% 100%;
		}
		to {
			background-position: 0% 0%;
		}
	}
	.back {
		transform: rotateY(180deg);
		background:
			radial-gradient(circle at 50% 50%, rgb(255 255 255 / 0.12), transparent 60%),
			repeating-linear-gradient(45deg, rgb(255 255 255 / 0.04) 0 4cqw, transparent 4cqw 8cqw),
			linear-gradient(160deg, #1b2a6b, #0d1433 60%, #2a1640);
		border: 4cqw solid #e8ecf5;
		box-shadow: 0 2cqw 6cqw rgb(0 0 0 / 0.4);
		display: grid;
		place-items: center;
	}
	.mark {
		width: 46%;
		aspect-ratio: 1;
		border-radius: 50%;
		border: 6cqw solid rgb(255 255 255 / 0.85);
		box-shadow: 0 0 10cqw rgb(120 190 255 / 0.6);
		position: relative;
	}
	.mark::after {
		content: '';
		position: absolute;
		right: -14cqw;
		top: 20%;
		width: 10cqw;
		height: 46%;
		border-right: 6cqw solid rgb(255 255 255 / 0.85);
		border-bottom: 6cqw solid rgb(255 255 255 / 0.85);
		border-radius: 0 0 10cqw 0;
	}
	/* めくる前のため（SR 以上）：裏面がレア度の色で光る */
	.glow .back {
		animation: glow 0.5s ease-in-out infinite alternate;
		border-color: var(--rc);
	}
	@keyframes glow {
		from {
			box-shadow: 0 0 4cqw var(--rc);
		}
		to {
			box-shadow:
				0 0 18cqw var(--rc),
				0 0 6cqw #fff;
			transform: rotateY(180deg) scale(1.04);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.holo,
		.glow .back {
			animation: none;
		}
	}
</style>
