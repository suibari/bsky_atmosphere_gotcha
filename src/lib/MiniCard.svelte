<script lang="ts">
	// 小さいカード（10 連・図鑑）。down=裏向き、sil=未入手のシルエット
	import AppIcon from './AppIcon.svelte';
	import Heart from '@lucide/svelte/icons/heart';
	import { formatUsers, padNo, RARITY_CONF, type App } from './data';
	import { i18n, t } from './i18n.svelte';

	let {
		app,
		total,
		down = false,
		sil = false,
		dim = false,
		count = 0,
		isNew = false,
		fav = false,
		glow = false,
		hot = false,
		onclick
	}: {
		app: App;
		total: number;
		down?: boolean;
		sil?: boolean;
		dim?: boolean; // 未入手だが検索で当たった：名前は見せてグレーに
		count?: number;
		isNew?: boolean;
		fav?: boolean;
		glow?: boolean; // 裏向きのまま、レア度の色で光る（SR 以上）
		hot?: boolean; // めくる直前のため：光が強く脈打つ
		onclick?: () => void;
	} = $props();
</script>

<button
	class="mini r-{app.rarity}"
	class:down
	class:glow
	class:hot
	style:--rc={RARITY_CONF[app.rarity].color}
	{onclick}
	type="button"
	aria-label={sil ? `${app.rarity} ${t('unknown')}` : `${app.rarity} ${app.name}`}
>
	<span class="inner">
		<span class="front" class:sil class:dim>
			<span class="art"><AppIcon {app} hidden={sil} /></span>
			<span class="name">{sil ? t('unknown') : app.name}</span>
			<span class="meta">
				<span class="badge">{app.rarity}</span>
				<span class="users">{app.users ? formatUsers(app.users, i18n.locale) : '—'}</span>
			</span>
			<span class="no">{padNo(app.no, total)}</span>
			{#if isNew}<span class="new">NEW</span>{/if}
			{#if count > 1}<span class="count">×{count}</span>{/if}
			{#if fav}<span class="fav" aria-label={t('fav')}><Heart size="70%" fill="currentColor" strokeWidth={0} /></span>{/if}
			{#if !sil && (app.rarity === 'SR' || app.rarity === 'SSR' || app.rarity === 'UR' || app.rarity === 'ATR')}<span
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
		outline: 2px solid var(--accent);
		outline-offset: 2px;
		border-radius: 8px;
	}
	.inner {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		transform-style: preserve-3d;
		transition: transform 0.45s var(--ease);
	}
	.down .inner {
		transform: rotateY(180deg);
	}
	.mini:not(.down):active .inner {
		transform: scale(0.97);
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
	.r-ATR .front {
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
	.front.dim {
		filter: grayscale(1) brightness(0.6);
		box-shadow: none;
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
	.r-ATR .badge {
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
		background: #e5484d;
		padding: 0 4cqw;
		border-radius: 3cqw;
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
		color: #e5484d;
		width: 12cqw;
		height: 12cqw;
		display: grid;
		place-items: center;
		background: #fff;
		border-radius: 50%;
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
			linear-gradient(180deg, #05060a, #0b1322);
		border: 4cqw solid #e8ecf5;
		box-shadow: 0 2cqw 6cqw rgb(0 0 0 / 0.4);
		display: grid;
		place-items: center;
	}
	/* カード裏：大気の弧 */
	.mark {
		position: absolute;
		left: 50%;
		top: 58%;
		width: 170%;
		aspect-ratio: 1;
		translate: -50% 0;
		border-radius: 50%;
		background: #08111d;
		box-shadow:
			0 0 0 1.4cqw rgb(150 215 255 / 0.9),
			0 -3cqw 8cqw 1cqw rgb(108 196 255 / 0.45),
			0 -10cqw 16cqw 2cqw rgb(82 227 164 / 0.18);
	}
	/* 裏向きのレア（SR 以上）：並んだときからレア度の色で光る。レアほど強く */
	.glow .back {
		border-color: var(--rc);
		box-shadow:
			0 0 10cqw 3cqw color-mix(in oklab, var(--rc) 85%, transparent),
			0 2cqw 6cqw rgb(0 0 0 / 0.4);
		animation: glow 1.2s ease-in-out infinite alternate;
	}
	.r-SSR.glow .back,
	.r-UR.glow .back,
	.r-ATR.glow .back {
		box-shadow:
			0 0 18cqw 6cqw var(--rc),
			0 0 4cqw 1cqw #fff,
			0 2cqw 6cqw rgb(0 0 0 / 0.4);
	}
	/* 裏面の大気の弧も、レア度の色に染まる */
	.glow .mark {
		box-shadow:
			0 0 0 1.4cqw var(--rc),
			0 -4cqw 12cqw 3cqw var(--rc),
			0 -14cqw 24cqw 4cqw color-mix(in oklab, var(--rc) 50%, transparent);
	}
	@keyframes glow {
		to {
			filter: brightness(1.25);
		}
	}
	/* めくる直前のため：強く脈打つ */
	.hot .back {
		animation: hot 0.32s ease-in-out infinite alternate;
	}
	@keyframes hot {
		from {
			box-shadow: 0 0 10cqw 2cqw var(--rc);
		}
		to {
			box-shadow:
				0 0 24cqw 6cqw var(--rc),
				0 0 6cqw #fff;
			transform: rotateY(180deg) scale(1.05);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.holo,
		.glow .back,
		.hot .back {
			animation: none;
		}
	}
</style>
