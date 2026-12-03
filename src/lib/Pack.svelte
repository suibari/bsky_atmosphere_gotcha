<script lang="ts">
	// カードパック（袋）。state で 待機・溜め・破れる を切り替える
	let {
		state: st = 'idle',
		color = '#9fdcff',
		power = 0,
		count = 0,
		label = 'ATMOSPHERE'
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
			<div class="sheen"></div>
			<div class="orbit"><span></span></div>
			<div class="logo">
				<span class="l1">{label}</span>
				<span class="l2">Gotcha!</span>
			</div>
			<div class="count">{count} CARDS</div>
			<div class="seam"></div>
		</div>
		<div class="crimp bottom"></div>
	</div>
	<div class="leak"></div>
</div>

<style>
	.pack {
		position: relative;
		width: min(56vw, 230px);
		aspect-ratio: 0.66;
		filter: drop-shadow(0 18px 30px rgb(0 0 0 / 0.5));
	}
	.bag {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
	}
	.s-idle .bag {
		animation: float 3.2s ease-in-out infinite;
	}
	@keyframes float {
		0%,
		100% {
			transform: translateY(0) rotate(-2deg);
		}
		50% {
			transform: translateY(-10px) rotate(2deg);
		}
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
	.body {
		position: relative;
		flex: 1;
		overflow: hidden;
		background:
			radial-gradient(120% 70% at 50% 110%, #ff8a5c 0%, #ff5f7e 25%, transparent 55%),
			radial-gradient(90% 60% at 20% 10%, #5fd0ff 0%, transparent 60%),
			linear-gradient(170deg, #1d3a9e 0%, #121f5c 45%, #3a1b62 100%);
		border-left: 2px solid rgb(255 255 255 / 0.25);
		border-right: 2px solid rgb(0 0 0 / 0.25);
	}
	.sheen {
		position: absolute;
		inset: -50%;
		background: linear-gradient(
			105deg,
			transparent 40%,
			rgb(255 255 255 / 0.05) 45%,
			rgb(255 255 255 / 0.35) 50%,
			rgb(255 255 255 / 0.05) 55%,
			transparent 60%
		);
		animation: sheen 3.5s ease-in-out infinite;
	}
	@keyframes sheen {
		from {
			transform: translateX(-40%);
		}
		to {
			transform: translateX(40%);
		}
	}
	.orbit {
		position: absolute;
		left: 50%;
		top: 40%;
		width: 74%;
		aspect-ratio: 1;
		translate: -50% -50%;
		border-radius: 50%;
		border: 2px solid rgb(255 255 255 / 0.25);
		transform: rotateX(68deg);
	}
	.orbit span {
		position: absolute;
		inset: 12%;
		border-radius: 50%;
		border: 2px dashed rgb(255 255 255 / 0.3);
		animation: rot 14s linear infinite;
	}
	@keyframes rot {
		to {
			transform: rotate(360deg);
		}
	}
	.logo {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		color: #fff;
		text-align: center;
		margin-top: -14%;
	}
	.l1 {
		font-family: 'Zen Kaku Gothic New', sans-serif;
		font-weight: 900;
		letter-spacing: 0.32em;
		font-size: clamp(10px, 3.3vw, 13px);
		opacity: 0.85;
		padding-left: 0.32em;
	}
	.l2 {
		font-family: 'Dela Gothic One', sans-serif;
		font-size: clamp(30px, 11vw, 46px);
		line-height: 1;
		background: linear-gradient(180deg, #fff 30%, #ffd8a8);
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 3px 0 #ff5f7e) drop-shadow(0 6px 10px rgb(0 0 0 / 0.4));
		transform: rotate(-6deg);
	}
	.count {
		position: absolute;
		bottom: 9%;
		left: 0;
		right: 0;
		text-align: center;
		color: rgb(255 255 255 / 0.85);
		font-family: 'Dela Gothic One', sans-serif;
		font-size: clamp(10px, 3vw, 12px);
		letter-spacing: 0.2em;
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
	}
	.s-charge .leak {
		opacity: calc(0.15 + var(--p) * 0.08);
	}
	.s-peak .leak,
	.s-tear .leak {
		opacity: 0.9;
	}
	@media (prefers-reduced-motion: reduce) {
		.s-idle .bag,
		.sheen,
		.orbit span,
		.leak {
			animation: none;
		}
	}
</style>
