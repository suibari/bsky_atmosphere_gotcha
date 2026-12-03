<script lang="ts">
	// 引くときの演出。核は「ギュッと溜めて、パッと出す」：良いカードほど溜めを長く・段階を多くし、出た瞬間に一撃で解放する
	import { onMount, onDestroy } from 'svelte';
	import Card from './Card.svelte';
	import MiniCard from './MiniCard.svelte';
	import Pack from './Pack.svelte';
	import CardDetail from './CardDetail.svelte';
	import { devUrl, RARITIES, RARITY_CONF, rarityLevel, type App } from './data';
	import { t } from './i18n.svelte';
	import { settings } from './save.svelte';
	import { REVEAL_VIB, sfx, vibrate } from './sound';
	import { confetti } from './confetti';
	import { composeUrl, shareUrl } from './share';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';

	let {
		apps,
		news,
		total,
		onclose,
		onagain
	}: {
		apps: App[];
		news: boolean[];
		total: number;
		onclose: () => void;
		onagain: (n: number) => void;
	} = $props();

	// レア度（0=N〜5=ATR）ごとの演出
	// dur=溜め（秒） promo=光の色が何段下から上がるか focus=暗転と集中線 peak=頂点で止まる ms
	// text=レア度の大文字を見せる ms stop=出た瞬間に止める ms shake=画面の揺れ px confetti=紙吹雪の数
	const JUICE = [
		{ dur: 0.45, promo: 0, focus: false, peak: 0, text: 0, stop: 0, shake: 2, confetti: 0 },
		{ dur: 0.65, promo: 0, focus: false, peak: 0, text: 0, stop: 40, shake: 4, confetti: 0 },
		{ dur: 1.1, promo: 1, focus: false, peak: 120, text: 380, stop: 70, shake: 6, confetti: 0 },
		{ dur: 1.6, promo: 2, focus: true, peak: 260, text: 520, stop: 110, shake: 9, confetti: 70 },
		{ dur: 2.1, promo: 3, focus: true, peak: 380, text: 650, stop: 150, shake: 12, confetti: 140 },
		{ dur: 2.7, promo: 4, focus: true, peak: 520, text: 800, stop: 200, shake: 16, confetti: 240 }
	];
	const colorOfLevel = (lv: number) => RARITY_CONF[RARITIES[RARITIES.length - 1 - lv]].color;

	const multi = $derived(apps.length > 1);
	const levels = $derived(apps.map((a) => rarityLevel(a.rarity)));
	const best = $derived(Math.max(...levels));
	const bestIdx = $derived(levels.indexOf(best));

	type Phase = 'charge' | 'peak' | 'text' | 'tear' | 'reveal' | 'deal' | 'result';
	let phase = $state<Phase>('charge');
	let packColor = $state('#9fdcff');
	let power = $state(0);
	let flash = $state(false);
	let shake = $state(0);
	let flipped = $state<boolean[]>([]);
	let glowing = $state(-1);
	let detail = $state<number | null>(null);
	let token = 0;
	let destroyed = false;

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	/** 演出を見るか（設定の「全部見る・SR 以上だけ・とばす」） */
	function showFx(level: number) {
		if (settings.fx === 'skip') return false;
		if (settings.fx === 'rare') return level >= 2;
		return true;
	}

	async function run() {
		const my = ++token;
		const alive = () => my === token && !destroyed;
		flipped = apps.map(() => false);
		const lv = best;
		const j = JUICE[lv];
		const fx = showFx(lv);

		if (fx) {
			// 溜め：光は実際より promo 段下の色から始まり、一段ずつ上がって必ず実際の色で終わる
			phase = 'charge';
			const dur = (multi ? j.dur * 0.85 : j.dur) * 1000;
			const start = Math.max(0, lv - j.promo);
			const steps = lv - start;
			packColor = colorOfLevel(start);
			sfx.charge(lv, dur / 1000);
			vibrate(Array.from({ length: Math.floor(dur / 160) }, (_, i) => (i % 2 ? 110 : 12 + lv * 3)));
			const t0 = performance.now();
			let step = 0;
			while (alive()) {
				const p = Math.min(1, (performance.now() - t0) / dur);
				power = p * (1 + lv);
				const want = Math.min(steps, Math.floor(p * (steps + 1)));
				if (want > step) {
					step = want;
					packColor = colorOfLevel(start + step);
					sfx.promo(step);
					vibrate(30 + step * 10);
				}
				if (p >= 1) break;
				await new Promise((r) => requestAnimationFrame(r));
			}
			if (!alive()) return;
			packColor = colorOfLevel(lv);
			if (j.peak) {
				phase = 'peak';
				await sleep(j.peak);
				if (!alive()) return;
			}
			if (j.text && !multi) {
				phase = 'text';
				sfx.stamp(lv);
				vibrate(60);
				await sleep(j.text);
				if (!alive()) return;
			}
			phase = 'tear';
			sfx.tear();
			vibrate(25);
			flash = true;
			setTimeout(() => (flash = false), 400);
			await sleep(280);
			if (!alive()) return;
		}

		if (!multi) {
			await revealSingle(fx);
		} else {
			await revealMulti(fx, alive);
		}
	}

	async function revealSingle(fx: boolean) {
		const lv = levels[0];
		const j = JUICE[lv];
		phase = 'reveal';
		sfx.whoosh();
		await sleep(fx ? 330 : 60);
		sfx.reveal(lv);
		vibrate(REVEAL_VIB[lv]);
		if (news[0]) setTimeout(() => sfx.newCard(), 450);
		if (fx) {
			shake = j.shake;
			setTimeout(() => (shake = 0), 380 + j.stop);
		}
		if (j.confetti) confetti(fx ? j.confetti : Math.min(40, j.confetti), confettiColors(lv));
		await sleep(fx ? 500 : 100);
		phase = 'result';
	}

	async function revealMulti(fx: boolean, alive: () => boolean) {
		phase = 'deal';
		sfx.whoosh();
		await sleep(fx ? 650 : 200);
		for (let i = 0; i < apps.length; i++) {
			if (!alive()) return;
			const lv = levels[i];
			const last = i === apps.length - 1;
			if (fx && (lv >= 2 || last)) {
				glowing = lv >= 2 ? i : -1;
				sfx.hold(lv);
				await sleep((lv >= 2 ? 200 + lv * 100 : 0) + (last ? 300 : 0));
				if (!alive()) return;
			}
			flipCard(i, fx);
			glowing = -1;
			await sleep(fx ? (lv >= 3 ? 320 : 120) : 30);
		}
		phase = 'result';
	}

	function flipCard(i: number, fx: boolean) {
		if (flipped[i]) return;
		flipped[i] = true;
		const lv = levels[i];
		sfx.flip();
		if (lv >= 2) {
			sfx.reveal(lv);
			vibrate(REVEAL_VIB[lv]);
		} else vibrate(8);
		if (news[i]) setTimeout(() => sfx.newCard(), 120);
		if (fx && lv >= 3) {
			shake = JUICE[lv].shake * 0.6;
			setTimeout(() => (shake = 0), 320);
			const el = document.querySelector<HTMLElement>(`[data-slot="${i}"]`);
			const r = el?.getBoundingClientRect();
			confetti(JUICE[lv].confetti / 2, confettiColors(lv), {
				origin: r
					? { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight }
					: undefined,
				spread: 0.7
			});
		}
	}

	function confettiColors(lv: number) {
		const c = colorOfLevel(lv);
		return lv >= 4 ? [c, '#ffffff', '#ffd25a', '#6bd5ff', '#ff7ab6', '#7dffb1'] : [c, '#ffffff', '#ffe08a'];
	}

	/** タップで先へ（溜めの途中ならとばしてすぐ出す） */
	function skip() {
		if (phase === 'charge' || phase === 'peak' || phase === 'text' || phase === 'tear') {
			token++;
			flash = false;
			if (multi) {
				phase = 'deal';
				const alive = () => !destroyed;
				const my = token;
				void (async () => {
					await sleep(120);
					if (my !== token) return;
					revealAll();
				})();
				void alive;
			} else {
				void revealSingle(false);
			}
		} else if (phase === 'deal') {
			token++;
			revealAll();
		}
	}

	function revealAll() {
		const rest = apps.map((_, i) => i).filter((i) => !flipped[i]);
		if (!rest.length) {
			phase = 'result';
			return;
		}
		flipped = apps.map(() => true);
		glowing = -1;
		const lv = Math.max(...rest.map((i) => levels[i]));
		sfx.flip();
		sfx.reveal(lv);
		vibrate(REVEAL_VIB[lv]);
		if (rest.some((i) => news[i])) setTimeout(() => sfx.newCard(), 150);
		if (lv >= 3) confetti(JUICE[lv].confetti / 2, confettiColors(lv));
		phase = 'result';
	}

	function again() {
		sfx.tap();
		onagain(apps.length);
	}

	function share10() {
		const b = apps[bestIdx];
		const list = [...apps]
			.sort((x, y) => rarityLevel(y.rarity) - rarityLevel(x.rarity))
			.slice(0, 3)
			.map((a) => `【${a.rarity}】${a.name}`)
			.join(' ');
		const site = `${location.origin}/?card=${encodeURIComponent(b.id)}`;
		return composeUrl(`${t('shareText10', { best: list })}\n${site}`);
	}

	function key(e: KeyboardEvent) {
		if (detail !== null) return;
		if (e.key === 'Escape' && phase === 'result') onclose();
		if ((e.key === ' ' || e.key === 'Enter') && phase !== 'result') {
			e.preventDefault();
			skip();
		}
	}

	onMount(() => void run());
	onDestroy(() => {
		destroyed = true;
		token++;
	});

	const single = $derived(apps[0]);
	const singleDev = $derived(devUrl(single));
	const focus = $derived(
		!multi && JUICE[best].focus && (phase === 'charge' || phase === 'peak' || phase === 'text')
	);
</script>

<svelte:window onkeydown={key} />

<div
	class="stage"
	class:focus
	class:shaking={shake > 0}
	style:--shake="{shake}px"
	style:--glow={packColor}
	role="dialog"
	aria-modal="true"
	aria-label={t('tabGacha')}
>
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="tapzone" onclick={skip}></div>
	<div class="lines" class:on={focus || phase === 'tear'}></div>

	{#if phase === 'charge' || phase === 'peak' || phase === 'text' || phase === 'tear'}
		<div class="packw" class:out={phase === 'tear'}>
			<Pack state={phase === 'text' ? 'peak' : phase} color={packColor} power={power} count={total} />
		</div>
		{#if phase === 'text'}
			<div class="bigtext r-{single.rarity}" style:--rc={RARITY_CONF[single.rarity].color}>
				{single.rarity}
			</div>
		{/if}
		<p class="hint">{t('tapToSkip')}</p>
	{/if}

	{#if !multi && (phase === 'reveal' || phase === 'result')}
		<div class="single">
			<div class="cardin lv{levels[0]}">
				<Card app={single} {total} isNew={news[0]} sway={phase === 'result'} />
				<div class="cover"></div>
			</div>
			{#if phase === 'result'}
				<div class="acts">
					<div class="links">
						{#if single.url}<a class="btn primary" href={single.url} target="_blank" rel="noopener"
								>{t('openApp')}<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a
							>{/if}
						{#if singleDev}<a class="btn" href={singleDev} target="_blank" rel="noopener">{t('developer')}<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a
							>{/if}
						<a class="btn" href={shareUrl(single)} target="_blank" rel="noopener">{t('share')}<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a>
					</div>
					<div class="main">
						<button type="button" class="btn big" onclick={again}>{t('again1')}</button>
						<button type="button" class="btn ghost" onclick={onclose}>{t('close')}</button>
					</div>
				</div>
			{/if}
		</div>
	{/if}

	{#if multi && (phase === 'deal' || phase === 'result')}
		<div class="multi">
			<div class="grid">
				{#each apps as a, i (i)}
					<div class="slot" data-slot={i} style:--i={i}>
						<MiniCard
							app={a}
							{total}
							down={!flipped[i]}
							isNew={news[i] && flipped[i]}
							glow={!flipped[i] && levels[i] >= 2}
							hot={glowing === i}
							count={0}
							onclick={() => {
								if (!flipped[i]) {
									flipCard(i, true);
									if (flipped.every(Boolean)) phase = 'result';
								} else {
									sfx.soft();
									detail = i;
								}
							}}
						/>
					</div>
				{/each}
			</div>
			{#if phase === 'result'}
				<div class="acts">
					<div class="main">
						<button type="button" class="btn big" onclick={again}>{t('again10')}</button>
						<button type="button" class="btn ghost" onclick={onclose}>{t('close')}</button>
					</div>
					<a class="btn small" href={share10()} target="_blank" rel="noopener">{t('share')}<ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" /></a>
				</div>
			{:else}
				<button type="button" class="btn ghost reveal" onclick={revealAll}>{t('openAll')}</button>
			{/if}
		</div>
	{/if}

	{#if flash}<div class="flash"></div>{/if}
</div>

{#if detail !== null}
	<CardDetail app={apps[detail]} {total} isNew={news[detail]} onclose={() => (detail = null)} />
{/if}

<style>
	.stage {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at 50% 45%, color-mix(in oklab, var(--glow) 22%, transparent), transparent 55%),
			rgb(7 8 13 / 0.95);
		backdrop-filter: blur(8px);
		overflow: hidden auto;
		transition:
			background 0.3s,
			opacity 0.18s;
	}
	@starting-style {
		.stage {
			opacity: 0;
		}
	}
	.stage.focus {
		background:
			radial-gradient(circle at 50% 45%, color-mix(in oklab, var(--glow) 35%, transparent), transparent 45%),
			#000;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.stage.shaking {
		animation: scr 0.09s linear infinite;
	}
	@keyframes scr {
		0% {
			transform: translate(0, 0);
		}
		25% {
			transform: translate(calc(var(--shake) * -1), calc(var(--shake) * 0.5));
		}
		50% {
			transform: translate(calc(var(--shake) * 0.6), calc(var(--shake) * -1));
		}
		75% {
			transform: translate(var(--shake), calc(var(--shake) * 0.3));
		}
	}
	.tapzone {
		position: absolute;
		inset: 0;
	}
	/* 集中線 */
	.lines {
		position: absolute;
		inset: -50%;
		pointer-events: none;
		background: repeating-conic-gradient(from 0deg at 50% 50%, rgb(255 255 255 / 0.5) 0deg 0.6deg, transparent 0.6deg 7deg);
		-webkit-mask: radial-gradient(circle, transparent 18%, #000 45%);
		mask: radial-gradient(circle, transparent 18%, #000 45%);
		opacity: 0;
		transition: opacity 0.3s;
		animation: lines 0.25s steps(3) infinite;
	}
	.lines.on {
		opacity: 0.6;
	}
	@keyframes lines {
		to {
			transform: rotate(6deg);
		}
	}
	.packw {
		position: relative;
		pointer-events: none;
		transition:
			transform 0.35s cubic-bezier(0.5, 0, 0.8, 0.3),
			opacity 0.35s;
		transform: scale(1.25);
	}
	.packw.out {
		transform: scale(1.5) translateY(30%);
		opacity: 0;
	}
	.hint {
		position: absolute;
		bottom: calc(28px + env(safe-area-inset-bottom));
		color: rgb(255 255 255 / 0.5);
		font-size: 13px;
		pointer-events: none;
		margin: 0;
	}
	.bigtext {
		position: absolute;
		pointer-events: none;
		font-family: 'Dela Gothic One', sans-serif;
		font-size: min(40vw, 220px);
		line-height: 1;
		color: #fff;
		-webkit-text-stroke: 4px var(--rc);
		text-shadow:
			0 0 30px var(--rc),
			0 0 80px var(--rc);
		animation: stamp 0.35s cubic-bezier(0.2, 1.6, 0.4, 1) both;
	}
	.bigtext.r-UR,
	.bigtext.r-ATR {
		background: linear-gradient(90deg, #ff7ab6, #ffd25a, #7dffb1, #6bd5ff, #b78bff);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		-webkit-text-stroke: 3px #fff;
	}
	@keyframes stamp {
		from {
			transform: scale(3);
			opacity: 0;
		}
	}
	/* 開封の光：画面全体を真っ白にせず、パックの位置からレア度の色の光を広げる（目に痛くない強さ） */
	.flash {
		position: fixed;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(
			circle at 50% 45%,
			rgb(255 255 255 / 0.7) 0%,
			color-mix(in oklab, var(--glow) 45%, transparent) 30%,
			transparent 70%
		);
		animation: flash 0.4s ease-out forwards;
	}
	@keyframes flash {
		from {
			opacity: 0.85;
			transform: scale(0.8);
		}
		to {
			opacity: 0;
			transform: scale(1.2);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flash {
			display: none;
		}
	}
	.single {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 18px;
		padding: 24px 16px calc(24px + env(safe-area-inset-bottom));
		pointer-events: none;
	}
	.single > * {
		pointer-events: auto;
	}
	.cardin {
		position: relative;
		animation: cardin 0.6s cubic-bezier(0.2, 1.2, 0.3, 1) both;
	}
	.cardin.lv3,
	.cardin.lv4,
	.cardin.lv5 {
		animation-duration: 0.8s;
	}
	@keyframes cardin {
		0% {
			transform: translateY(40%) scale(0.3) rotateY(540deg);
			opacity: 0;
		}
		40% {
			opacity: 1;
		}
		100% {
			transform: none;
		}
	}
	.cover {
		position: absolute;
		inset: 0;
		border-radius: 14px;
		background: linear-gradient(180deg, #05060a, #0b1322);
		border: 10px solid #e8ecf5;
		pointer-events: none;
		animation: cover 0.6s steps(1) forwards;
	}
	@keyframes cover {
		0% {
			opacity: 1;
		}
		45% {
			opacity: 0;
		}
		100% {
			opacity: 0;
		}
	}
	.cardin.lv3 .cover,
	.cardin.lv4 .cover,
	.cardin.lv5 .cover {
		animation-duration: 0.8s;
	}
	.acts {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 10px;
		width: min(100%, 380px);
		animation: fade 0.3s;
	}
	.links {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.links .primary {
		grid-column: 1 / -1;
	}
	.links .btn:only-child,
	.links .btn:last-child:nth-child(2) {
		grid-column: 1 / -1;
	}
	.main {
		display: grid;
		grid-template-columns: 2fr 1fr;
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
		height: 40px;
		padding: 0 12px;
		border-radius: 10px;
		background: var(--raised);
		border: 1px solid var(--line);
		color: var(--fg);
		font-size: 13px;
		white-space: nowrap;
		-webkit-tap-highlight-color: transparent;
		transition: background-color 0.15s var(--ease);
	}
	.btn:hover {
		background: #222735;
	}
	.btn:active {
		transform: scale(0.98);
	}
	.btn.primary {
		background: var(--fg);
		color: var(--bg);
		border-color: transparent;
	}
	.btn.big {
		height: 52px;
		font-size: 17px;
		font-weight: 700;
		background: var(--accent);
		color: var(--accent-ink);
		border-color: transparent;
	}
	.btn.big:hover {
		background: #6aeab2;
	}
	.btn.ghost {
		height: 52px;
		background: transparent;
	}
	.btn.small {
		align-self: center;
		height: 36px;
	}
	.multi {
		position: relative;
		width: min(100%, 720px);
		padding: 24px 12px calc(24px + env(safe-area-inset-bottom));
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 22px;
		pointer-events: none;
	}
	.multi > * {
		pointer-events: auto;
	}
	.grid {
		width: 100%;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: clamp(8px, 2vw, 16px);
	}
	.slot {
		animation: deal 0.45s cubic-bezier(0.2, 1.3, 0.4, 1) both;
		animation-delay: calc(var(--i) * 45ms);
	}
	@keyframes deal {
		from {
			transform: translateY(60vh) rotate(-20deg) scale(0.6);
			opacity: 0;
		}
	}
	.reveal {
		min-width: 160px;
		height: 44px;
	}
	@media (prefers-reduced-motion: reduce) {
		.stage.shaking,
		.lines {
			animation: none;
		}
	}
</style>
