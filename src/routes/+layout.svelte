<script lang="ts">
	let { children } = $props();
</script>

{@render children()}

<style>
	/* インクの無彩色（夜の宇宙）＋アクセント 1 色（オーロラの緑） */
	:global(:root) {
		--deep: #07080d;
		--bg: #0b0d14;
		--card: #11141c;
		--raised: #1a1e28;
		--line: rgb(238 240 245 / 0.08);
		--fg: #eef0f5;
		--sub: #a3a9b8;
		--muted: #7a8296;
		--accent: #52e3a4;
		--accent-ink: #06281b;
		--atmo: #6cc4ff;
		--ease: cubic-bezier(0.22, 1, 0.36, 1);
		--mono: 'IBM Plex Mono', ui-monospace, monospace;
		color-scheme: dark;
	}
	:global(*),
	:global(*::before),
	:global(*::after) {
		box-sizing: border-box;
	}
	:global(html) {
		-webkit-text-size-adjust: 100%;
		/* 演出の光や流れるカードが横にはみ出しても、ページ幅を広げない（スマホで拡大率が揺れるのを防ぐ） */
		overflow-x: clip;
		/* スクロールバーの分の幅を常に確保する（出たり消えたりで幅が変わり、レイアウトが揺れるのを防ぐ） */
		scrollbar-gutter: stable;
	}
	:global(body) {
		margin: 0;
		min-height: 100dvh;
		color: var(--fg);
		background: var(--bg);
		font-family: 'Zen Kaku Gothic New', system-ui, sans-serif;
		font-weight: 500;
		overflow-x: clip;
	}
	:global(button) {
		font-family: inherit;
	}
	:global(:focus-visible) {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	:global(::selection) {
		background: var(--accent);
		color: var(--accent-ink);
	}
</style>
