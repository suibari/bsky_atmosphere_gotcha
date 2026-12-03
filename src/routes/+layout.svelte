<script lang="ts">
	let { children } = $props();
</script>

{@render children()}

<style>
	:global(:root) {
		--bg: #0a0f24;
		--fg: #eef2fb;
		--sub: #9aa5c2;
		color-scheme: dark;
	}
	:global(*),
	:global(*::before),
	:global(*::after) {
		box-sizing: border-box;
	}
	:global(html) {
		-webkit-text-size-adjust: 100%;
	}
	:global(body) {
		margin: 0;
		min-height: 100dvh;
		color: var(--fg);
		font-family: 'Zen Kaku Gothic New', system-ui, sans-serif;
		font-weight: 500;
		/* 成層圏：上は星のある夜空、下は地平線の夕焼け */
		background:
			radial-gradient(140% 50% at 50% 115%, #ff7a59 0%, #c8417a 18%, #3a2470 38%, transparent 60%) fixed,
			radial-gradient(1px 1px at 12% 18%, #fff 50%, transparent 51%) fixed,
			radial-gradient(1px 1px at 72% 9%, #fff 50%, transparent 51%) fixed,
			radial-gradient(1.5px 1.5px at 40% 30%, #cfe3ff 50%, transparent 51%) fixed,
			radial-gradient(1px 1px at 88% 34%, #fff 50%, transparent 51%) fixed,
			radial-gradient(1px 1px at 25% 52%, #fff 50%, transparent 51%) fixed,
			radial-gradient(1.5px 1.5px at 60% 46%, #fff 50%, transparent 51%) fixed,
			radial-gradient(1px 1px at 5% 70%, #cfe3ff 50%, transparent 51%) fixed,
			radial-gradient(1px 1px at 95% 62%, #fff 50%, transparent 51%) fixed,
			linear-gradient(180deg, #050816 0%, #0a1233 45%, #16184a 75%, #2a1d5c 100%) fixed;
		background-color: var(--bg);
		overflow-x: hidden;
	}
	:global(button) {
		font-family: inherit;
	}
	:global(::selection) {
		background: #3fa9ff;
		color: #fff;
	}
</style>
