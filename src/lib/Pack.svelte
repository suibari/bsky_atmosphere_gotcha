<script lang="ts">
	// カードパック（袋）。state で 待機・溜め・破れる を切り替える
	let {
		state: st = 'idle',
		color = '#9fdcff',
		power = 0,
		count = 0,
		label = 'Atmosphere'
	}: {
		state?: 'idle' | 'charge' | 'peak' | 'tear';
		color?: string;
		power?: number; // 0〜5：揺れと光の強さ
		count?: number;
		label?: string;
	} = $props();
</script>

<div class="pack s-{st}" style:--glow={color} style:--p={power}>
	<div class="bag">
		<div class="crimp top"></div>
		<div class="body">
			<div class="limb"></div>
			<div class="logo">
				<span class="l1">{label}</span>
				<span class="l2">Gotcha!</span>
			</div>
			<div class="count">{count} cards</div>
			<div class="seam"></div>
		</div>
		<div class="crimp bottom"></div>
	</div>
	<div class="leak"></div>
</div>

<style>
	.pack {
		position: relative;
		width: var(--pack-w, min(56vw, 230px));
		aspect-ratio: 0.66;
		filter: drop-shadow(0 16px 24px rgb(0 0 0 / 0.5));
	}
	.bag {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
	}
	.s-charge .bag,
	.s-peak .bag {
		animation: shake calc(0.16s - var(--p) * 0.018s) linear infinite;
	}
	.s-peak .bag {
		animation-play-state: paused;
		transform: scale(1.06);
	}
	@keyframes shake {
		0% {
			transform: translate(0, 0) rotate(0);
		}
		25% {
			transform: translate(calc(-1px - var(--p) * 1.4px), calc(1px * var(--p) * 0.4)) rotate(calc(-0.6deg - var(--p) * 0.4deg));
		}
		50% {
			transform: translate(0, calc(-1px - var(--p) * 0.6px)) scale(calc(1 + var(--p) * 0.008));
		}
		75% {
			transform: translate(calc(1px + var(--p) * 1.4px), 0) rotate(calc(0.6deg + var(--p) * 0.4deg));
		}
		100% {
			transform: translate(0, 0) rotate(0);
		}
	}
	.crimp {
		height: 7%;
		background:
			repeating-linear-gradient(90deg, rgb(255 255 255 / 0.35) 0 3px, rgb(0 0 0 / 0.12) 3px 6px),
			linear-gradient(180deg, #d9e2f2, #8ea2c6);
		-webkit-mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%;
		mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%;
	}
	.crimp.top {
		transform: scaleY(-1);
		transform-origin: center;
		transition:
			transform 0.5s cubic-bezier(0.2, 0.7, 0.3, 1),
			opacity 0.5s;
	}
	.s-tear .crimp.top {
		transform: scaleY(-1) translate(40px, 80px) rotate(-25deg);
		opacity: 0;
	}
	/* 黒い宇宙と、下から覗く地球の縁（薄い大気の弧とオーロラ） */
	.body {
		position: relative;
		flex: 1;
		overflow: hidden;
		background:
			radial-gradient(1px 1px at 18% 14%, #fff 50%, transparent 51%),
			radial-gradient(1px 1px at 76% 22%, #fff 50%, transparent 51%),
			radial-gradient(1px 1px at 58% 8%, rgb(255 255 255 / 0.7) 50%, transparent 51%),
			radial-gradient(1px 1px at 30% 34%, rgb(255 255 255 / 0.6) 50%, transparent 51%),
			radial-gradient(1px 1px at 86% 44%, rgb(255 255 255 / 0.7) 50%, transparent 51%),
			linear-gradient(180deg, #05060a 0%, #0a0f1c 100%);
		border-left: 1px solid rgb(255 255 255 / 0.18);
		border-right: 1px solid rgb(0 0 0 / 0.3);
	}
	.limb {
		position: absolute;
		left: 50%;
		top: 66%;
		width: 220%;
		aspect-ratio: 1;
		translate: -50% 0;
		border-radius: 50%;
		background: radial-gradient(circle at 50% 30%, #12324a 0%, #0a1a2a 35%, #050a12 60%);
		box-shadow:
			0 0 0 2px rgb(150 215 255 / 0.9),
			0 -4px 10px 2px rgb(108 196 255 / 0.55),
			0 -18px 36px 6px rgb(82 227 164 / 0.22);
	}
	.logo {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 4px;
		color: var(--fg, #eef0f5);
		text-align: center;
		margin-top: -24%;
	}
	.l1 {
		font-family: 'Zen Kaku Gothic New', sans-serif;
		font-weight: 500;
		font-size: clamp(12px, 3.6vw, 14px);
		color: #a3d8ff;
	}
	.l2 {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: clamp(30px, 11vw, 44px);
		line-height: 1;
		color: #f4f6fa;
	}
	.count {
		position: absolute;
		bottom: 8%;
		left: 0;
		right: 0;
		text-align: center;
		color: rgb(238 240 245 / 0.7);
		font-family: 'IBM Plex Mono', monospace;
		font-size: 12px;
	}
	/* 上の縁から漏れる光 */
	.seam {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 4px;
		background: var(--glow);
		box-shadow: 0 0 calc(10px + var(--p) * 6px) calc(2px + var(--p) * 2px) var(--glow);
		opacity: 0;
		transition:
			opacity 0.2s,
			background 0.25s,
			box-shadow 0.25s;
	}
	.s-charge .seam,
	.s-peak .seam,
	.s-tear .seam {
		opacity: 1;
	}
	.leak {
		position: absolute;
		left: 50%;
		top: 6%;
		width: 260%;
		aspect-ratio: 1;
		translate: -50% -50%;
		pointer-events: none;
		background: repeating-conic-gradient(from 0deg, var(--glow) 0deg 4deg, transparent 4deg 18deg);
		-webkit-mask: radial-gradient(circle, #000 0%, transparent 60%);
		mask: radial-gradient(circle, #000 0%, transparent 60%);
		opacity: 0;
		transition:
			opacity 0.3s,
			background 0.25s;
		animation: rot 8s linear infinite;
		mix-blend-mode: screen;
		display: none;
	}
	.s-charge .leak,
	.s-peak .leak,
	.s-tear .leak {
		display: block;
	}
	.s-charge .leak {
		opacity: calc(0.15 + var(--p) * 0.08);
	}
	.s-peak .leak,
	.s-tear .leak {
		opacity: 0.9;
	}
	@keyframes rot {
		to {
			transform: rotate(360deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.leak {
			animation: none;
		}
	}
</style>
