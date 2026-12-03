<script lang="ts">
	// 大きいカード：レア度の箔の枠に白い面。指（マウス）の位置で 3D に傾き、SR 以上はホロが走る
	import AppIcon from './AppIcon.svelte';
	import { formatDelta, formatUsers, padNo, rarityLevel, RARITY_CONF, usersDelta, type App } from './data';
	import { i18n, t } from './i18n.svelte';

	let {
		app,
		total,
		isNew = false,
		interactive = true,
		sway = false
	}: { app: App; total: number; isNew?: boolean; interactive?: boolean; sway?: boolean } = $props();

	const level = $derived(rarityLevel(app.rarity));
	let el: HTMLDivElement;
	let rx = $state(0);
	let ry = $state(0);
	let mx = $state(50);
	let my = $state(50);
	let active = $state(false);

	function move(e: PointerEvent) {
		if (!interactive) return;
		const r = el.getBoundingClientRect();
		const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
		const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
		ry = (px - 0.5) * 30;
		rx = (0.5 - py) * 30;
		mx = px * 100;
		my = py * 100;
		active = true;
	}
	function leave() {
		active = false;
		rx = 0;
		ry = 0;
		mx = 50;
		my = 50;
	}

	const delta = $derived(usersDelta(app));
	const typeLine = $derived(
		[app.category, ...app.tags].filter(Boolean).slice(0, 3).join(' · ') || (app.prefix ?? 'ATmosphere')
	);
</script>

<div
	class="wrap"
	bind:this={el}
	onpointermove={move}
	onpointerdown={move}
	onpointerleave={leave}
	onpointercancel={leave}
	role="img"
	aria-label="{app.rarity} {app.name}"
>
	<div
		class="card r-{app.rarity}"
		class:active
		class:sway={sway && !active}
		style:--rx="{rx}deg"
		style:--ry="{ry}deg"
		style:--mx="{mx}%"
		style:--my="{my}%"
		style:--rc={RARITY_CONF[app.rarity].color}
		style:--pos="{(mx + my) / 2}%"
	>
		<div class="face">
			<div class="band">
				<span class="name">{app.name}</span>
				<span class="badge">{app.rarity}</span>
			</div>
			<div class="art">
				{#if app.banner}
					<img class="banner" src={app.banner} alt="" loading="lazy" referrerpolicy="no-referrer" />
				{/if}
				<div class="icon"><AppIcon {app} /></div>
				{#if isNew}<span class="new">{t('newCard')}</span>{/if}
			</div>
			<div class="type">{typeLine}</div>
			<p class="desc">{(app.description || app.host || '').replace(/\s*\n+\s*/g, ' ')}</p>
			<div class="stat">
				<span class="lbl">{t('usersLong')}</span>
				<span class="nums">
					{#if delta !== null}<span class="delta" class:up={delta > 0} class:down={delta < 0}
							>{formatDelta(delta, i18n.locale)}</span
						>{/if}
					<span class="num">{app.users ? formatUsers(app.users, i18n.locale) : '—'}</span>
				</span>
			</div>
			<div class="foot">
				<span class="host">{app.host ?? ''}</span>
				<span class="no">No.{padNo(app.no, total)}</span>
			</div>
		</div>
		{#if level >= 2}<div class="holo"></div>{/if}
		{#if level >= 4}<div class="sparkle"></div>{/if}
		<div class="glare"></div>
	</div>
</div>

<style>
	.wrap {
		perspective: 900px;
		width: min(78vw, 320px);
		aspect-ratio: 63 / 88;
		touch-action: none;
		container-type: inline-size;
	}
	.card {
		position: relative;
		width: 100%;
		height: 100%;
		border-radius: 4.5cqw;
		padding: 3.2cqw;
		transform: rotateX(var(--rx)) rotateY(var(--ry));
		transform-style: preserve-3d;
		transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
		background: linear-gradient(135deg, #cfd5df, #8d97a8 40%, #e8ecf2 60%, #9aa3b2);
		box-shadow:
			0 2cqw 6cqw rgb(0 0 0 / 0.45),
			0 0 0 0.5cqw rgb(255 255 255 / 0.15) inset;
		overflow: hidden;
	}
	.card.active {
		transition: transform 0.08s linear;
	}
	.card.sway {
		animation: sway 6s ease-in-out infinite;
	}
	@keyframes sway {
		0%,
		100% {
			transform: rotateX(4deg) rotateY(-8deg);
		}
		50% {
			transform: rotateX(-3deg) rotateY(8deg);
		}
	}
	/* レア度の箔の枠 */
	.r-R {
		background: linear-gradient(135deg, #9fdcff, #2f8fe0 45%, #c9ecff 60%, #2a76c2);
	}
	.r-SR {
		background: linear-gradient(135deg, #c8f7e2, #1fa874 40%, #e6fff3 58%, #138a5e);
	}
	.r-SSR {
		background: linear-gradient(135deg, #fff1b8, #d9971c 35%, #fff6cf 52%, #b8770d 70%, #ffe08a);
	}
	.r-UR {
		background: linear-gradient(
			var(--ang, 135deg),
			#ff7ab6,
			#ffb86b 20%,
			#fff27a 35%,
			#7dffb1 50%,
			#6bd5ff 65%,
			#b78bff 80%,
			#ff7ab6
		);
		background-size: 200% 200%;
		background-position: var(--pos) var(--pos);
	}
	.r-ATR {
		background:
			conic-gradient(from var(--spin, 0deg) at 50% 50%, #fff, #ffd6f0, #d6f3ff, #fff7c4, #e0ffe9, #fff),
			#fff;
		animation: spin 4s linear infinite;
		box-shadow:
			0 0 6cqw rgb(255 240 200 / 0.6),
			0 2cqw 6cqw rgb(0 0 0 / 0.45);
	}
	@property --spin {
		syntax: '<angle>';
		inherits: false;
		initial-value: 0deg;
	}
	@keyframes spin {
		to {
			--spin: 360deg;
		}
	}
	.card.sway.r-ATR {
		animation:
			sway 6s ease-in-out infinite,
			spin 4s linear infinite;
	}

	.face {
		position: relative;
		height: 100%;
		background: #fbfaf6;
		border-radius: 2.6cqw;
		display: flex;
		flex-direction: column;
		padding: 3cqw;
		gap: 2.2cqw;
		color: #1a1f33;
		font-family: 'Zen Kaku Gothic New', sans-serif;
	}
	.r-ATR .face {
		background: linear-gradient(170deg, #fffdf5, #fff8fc 50%, #f5fbff);
	}
	.band {
		display: flex;
		align-items: center;
		gap: 2cqw;
		min-width: 0;
	}
	.name {
		flex: 1;
		min-width: 0;
		font-weight: 700;
		font-size: 6.4cqw;
		line-height: 1.15;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.badge {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 4.6cqw;
		padding: 0.6cqw 2.4cqw;
		border-radius: 99px;
		color: #fff;
		background: color-mix(in oklab, var(--rc) 75%, #1a1f33);
		letter-spacing: 0.04em;
	}
	.r-SSR .badge {
		background: linear-gradient(135deg, #e7a51f, #b8770d);
	}
	.r-UR .badge {
		background: #d9435a;
	}
	.r-ATR .badge {
		background: #0b0d14;
		color: #fff1c4;
	}
	.art {
		position: relative;
		aspect-ratio: 1 / 0.82;
		border-radius: 2cqw;
		overflow: hidden;
		background: radial-gradient(circle at 50% 40%, color-mix(in oklab, var(--rc) 35%, #fff), color-mix(in oklab, var(--rc) 60%, #1a2140));
		display: grid;
		place-items: center;
		box-shadow: 0 0 0 0.5cqw rgb(0 0 0 / 0.08) inset;
	}
	.banner {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: saturate(1.1) blur(1px);
		opacity: 0.85;
		transform: scale(1.05);
	}
	.icon {
		position: relative;
		width: 52%;
		aspect-ratio: 1;
		border-radius: 22%;
		overflow: hidden;
		box-shadow:
			0 2cqw 5cqw rgb(0 0 0 / 0.35),
			0 0 0 1cqw rgb(255 255 255 / 0.9);
		transform: translateZ(30px);
		font-size: 5cqw;
	}
	.new {
		position: absolute;
		top: 2.4cqw;
		left: 2.4cqw;
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 4.2cqw;
		color: #fff;
		background: #e5484d;
		padding: 0.4cqw 2.2cqw;
		border-radius: 1.4cqw;
	}
	.type {
		font-size: 3.6cqw;
		font-weight: 700;
		color: #5a6278;
		border-top: 0.4cqw solid #e7e4da;
		border-bottom: 0.4cqw solid #e7e4da;
		padding: 1cqw 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		text-transform: capitalize;
	}
	.desc {
		margin: 0;
		flex: 1;
		font-size: 3.7cqw;
		line-height: 1.5;
		color: #2b3148;
		min-height: 0;
		overflow: hidden;
		overflow-wrap: anywhere;
		-webkit-mask: linear-gradient(180deg, #000 70%, transparent);
		mask: linear-gradient(180deg, #000 70%, transparent);
	}
	.stat {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		background: color-mix(in oklab, var(--rc) 12%, #f3f1ea);
		border-radius: 1.6cqw;
		padding: 1.2cqw 2.4cqw;
	}
	.lbl {
		font-size: 3.2cqw;
		font-weight: 700;
		color: #5a6278;
	}
	.nums {
		display: inline-flex;
		align-items: baseline;
		gap: 2cqw;
	}
	.delta {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 3.4cqw;
		font-weight: 500;
		color: #8a90a3;
	}
	.delta.up {
		color: #16a34a;
	}
	.delta.down {
		color: #dc2626;
	}
	.num {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: 5.6cqw;
		color: #1a1f33;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		font-size: 3cqw;
		color: #8a90a3;
		font-weight: 700;
		gap: 2cqw;
	}
	.host {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.no {
		font-family: 'Dela Gothic One', sans-serif;
		letter-spacing: 0.04em;
	}

	/* ホロ：指の位置で虹の帯が流れる */
	.holo {
		position: absolute;
		inset: 0;
		pointer-events: none;
		border-radius: inherit;
		mix-blend-mode: color-dodge;
		opacity: 0.35;
		background:
			repeating-linear-gradient(
				115deg,
				transparent 0%,
				rgb(255 120 180 / 0.55) calc(var(--pos) - 18%),
				rgb(255 230 120 / 0.55) calc(var(--pos) - 9%),
				rgb(120 255 200 / 0.55) var(--pos),
				rgb(120 200 255 / 0.55) calc(var(--pos) + 9%),
				rgb(190 140 255 / 0.55) calc(var(--pos) + 18%),
				transparent 100%
			);
		transition: opacity 0.3s;
	}
	.r-SR .holo {
		opacity: 0.22;
	}
	.card.active .holo,
	.card.sway .holo {
		opacity: 0.55;
	}
	.r-SR.active .holo {
		opacity: 0.35;
	}
	.sparkle {
		position: absolute;
		inset: 0;
		pointer-events: none;
		mix-blend-mode: screen;
		background-image:
			radial-gradient(circle at 20% 30%, #fff 0 0.4cqw, transparent 0.8cqw),
			radial-gradient(circle at 70% 18%, #fff 0 0.3cqw, transparent 0.7cqw),
			radial-gradient(circle at 82% 64%, #fff 0 0.45cqw, transparent 0.9cqw),
			radial-gradient(circle at 34% 78%, #fff 0 0.3cqw, transparent 0.7cqw),
			radial-gradient(circle at 55% 48%, #fff 0 0.35cqw, transparent 0.8cqw);
		animation: twinkle 1.6s ease-in-out infinite alternate;
	}
	@keyframes twinkle {
		from {
			opacity: 0.2;
		}
		to {
			opacity: 1;
		}
	}
	.glare {
		position: absolute;
		inset: 0;
		pointer-events: none;
		border-radius: inherit;
		background: radial-gradient(circle at var(--mx) var(--my), rgb(255 255 255 / 0.55), transparent 45%);
		mix-blend-mode: overlay;
		opacity: 0;
		transition: opacity 0.3s;
	}
	.card.active .glare {
		opacity: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.card.sway,
		.r-ATR,
		.sparkle {
			animation: none;
		}
	}
</style>
