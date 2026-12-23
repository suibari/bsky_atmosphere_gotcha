<script lang="ts">
	// その他：設定・履歴・記録の引き継ぎ・このサイトについて
	import AppIcon from './AppIcon.svelte';
	import { RARITY_CONF, type App, type Catalog } from './data';
	import { i18n, setLocale, t } from './i18n.svelte';
	import { exportCode, importCode, markBackedUp, persistSettings, resetSave, save, settings } from './save.svelte';
	import { sfx, vibrate } from './sound';

	let { catalog, byId, onopen }: { catalog: Catalog; byId: Map<string, App>; onopen: (a: App) => void } = $props();

	let code = $state('');
	let msg = $state('');
	let confirmReset = $state(false);

	$effect(() => {
		void settings.sound;
		void settings.vibrate;
		void settings.volume;
		void settings.fx;
		persistSettings();
	});

	async function copy() {
		const c = exportCode();
		try {
			await navigator.clipboard.writeText(c);
			msg = t('copied');
			markBackedUp();
		} catch {
			// クリップボードが使えないときは欄に出して、手でコピーしてもらう
			code = c;
			markBackedUp();
		}
		sfx.tap();
	}
	function load() {
		msg = importCode(code) ? t('loadOk') : t('loadNg');
		if (msg === t('loadOk')) code = '';
		sfx.tap();
	}
	const history = $derived(save.history.slice(0, 60).map((h) => ({ ...h, app: byId.get(h.id) })).filter((h) => h.app));
	const dateFmt = $derived(new Intl.DateTimeFormat(i18n.locale === 'ja' ? 'ja-JP' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }));
</script>

<section class="more">
	<div class="panel">
		<h2>{t('settings')}</h2>
		<label class="row">
			<span>{t('language')}</span>
			<span class="seg">
				<button type="button" class:on={i18n.locale === 'ja'} onclick={() => setLocale('ja')}>日本語</button>
				<button type="button" class:on={i18n.locale === 'en'} onclick={() => setLocale('en')}>English</button>
			</span>
		</label>
		<label class="row">
			<span>{t('sound')}</span>
			<input type="checkbox" class="sw" bind:checked={settings.sound} onchange={() => sfx.tap()} />
		</label>
		<label class="row" class:dim={!settings.sound}>
			<span>{t('volume')}</span>
			<input type="range" min="0" max="1" step="0.05" bind:value={settings.volume} onchange={() => sfx.reveal(1)} disabled={!settings.sound} />
		</label>
		<label class="row">
			<span>{t('vibrate')} <small>{t('vibrateNote')}</small></span>
			<input type="checkbox" class="sw" bind:checked={settings.vibrate} onchange={() => vibrate([20, 40, 20])} />
		</label>
		<div class="row">
			<span>{t('fx')}</span>
			<span class="seg">
				<button type="button" class:on={settings.fx === 'all'} onclick={() => (settings.fx = 'all')}>{t('fxAll')}</button>
				<button type="button" class:on={settings.fx === 'rare'} onclick={() => (settings.fx = 'rare')}>{t('fxRare')}</button>
				<button type="button" class:on={settings.fx === 'skip'} onclick={() => (settings.fx = 'skip')}>{t('fxSkip')}</button>
			</span>
		</div>
	</div>

	<div class="panel">
		<h2>{t('history')}</h2>
		{#if history.length}
			<ul class="hist">
				{#each history as h, i (i)}
					<li>
						<button type="button" onclick={() => onopen(h.app!)}>
							<span class="hi"><AppIcon app={h.app!} /></span>
							<b class="rb" style:color={RARITY_CONF[h.app!.rarity].color}>{h.app!.rarity}</b>
							<span class="hn">{h.app!.name}</span>
							{#if h.n}<span class="nw">NEW</span>{/if}
							<time>{dateFmt.format(h.t)}</time>
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="sub">{t('historyEmpty')}</p>
		{/if}
	</div>

	<div class="panel">
		<h2>{t('transfer')}</h2>
		<p class="sub">{t('transferNote')}</p>
		<div class="tr">
			<button type="button" class="btn" onclick={copy}>{t('copy')}</button>
			<input type="text" bind:value={code} placeholder="eyJ2Ijox…" aria-label={t('transfer')} />
			<button type="button" class="btn" onclick={load} disabled={!code.trim()}>{t('load')}</button>
		</div>
		{#if msg}<p class="msg">{msg}</p>{/if}
		<div class="reset">
			{#if confirmReset}
				<button
					type="button"
					class="btn danger"
					onclick={() => {
						resetSave();
						confirmReset = false;
						sfx.tap();
					}}>{t('resetConfirm')}</button
				>
				<button type="button" class="btn" onclick={() => (confirmReset = false)}>{t('close')}</button>
			{:else}
				<button type="button" class="btn ghost" onclick={() => (confirmReset = true)}>{t('reset')}</button>
			{/if}
		</div>
	</div>

	<div class="panel">
		<h2>{t('about')}</h2>
		<p class="body">{t('aboutBody')}</p>
		<h3>{t('contact')}</h3>
		<p class="contact">
			© 2026 <a href="https://suibari.com/" target="_blank" rel="noopener">suibari.com</a>
		</p>
		<p class="sub">{t('contactNote')}</p>
		<h3>{t('dataSources')}</h3>
		<ul class="src">
			<li><a href="https://atstore.fyi" target="_blank" rel="noopener">ATStore</a></li>
			<li>
				<a href="https://discourse.atmosphere.community/t/a-community-app-lexicon/656" target="_blank" rel="noopener"
					>community.lexicon.app.profile</a
				>
			</li>
			<li><a href="https://courier.social" target="_blank" rel="noopener">Courier — ATmosphere App Catalog</a></li>
			<li><a href="https://semble.so" target="_blank" rel="noopener">Semble</a></li>
			<li><a href="https://ufos.microcosm.blue" target="_blank" rel="noopener">UFOs (microcosm)</a></li>
		</ul>
		<p class="sub">{t('updated')}: {dateFmt.format(new Date(catalog.generatedAt))} · {catalog.apps.length} apps</p>
	</div>
</section>

<style>
	.more {
		display: grid;
		gap: 16px;
		align-items: start;
	}
	@media (min-width: 960px) {
		.more {
			grid-template-columns: 1fr 1fr;
		}
	}
	.panel {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 16px;
		padding: 16px 20px;
	}
	h2 {
		margin: 0 0 8px;
		font-size: 16px;
		font-weight: 500;
	}
	h3 {
		font-size: 14px;
		font-weight: 500;
		margin: 16px 0 8px;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: 52px;
		padding: 8px 0;
		border-top: 1px solid var(--line);
		font-size: 14px;
	}
	.row small {
		color: var(--muted);
		font-size: 12px;
		margin-left: 8px;
	}
	.row.dim {
		opacity: 0.5;
	}
	.seg {
		display: inline-flex;
		background: var(--raised);
		border-radius: 10px;
		padding: 2px;
		flex-wrap: wrap;
	}
	.seg button {
		all: unset;
		cursor: pointer;
		height: 32px;
		display: inline-flex;
		align-items: center;
		padding: 0 10px;
		border-radius: 8px;
		font-size: 13px;
		color: var(--sub);
		transition: background-color 0.15s var(--ease), color 0.15s var(--ease);
	}
	.seg button.on {
		background: var(--fg);
		color: var(--bg);
	}
	.sw {
		appearance: none;
		width: 44px;
		height: 24px;
		border-radius: 12px;
		background: var(--raised);
		border: 1px solid var(--line);
		position: relative;
		cursor: pointer;
		transition: background 0.2s;
		flex: none;
	}
	.sw::after {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--sub);
		transition: transform 0.15s var(--ease), background-color 0.15s var(--ease);
	}
	.sw:checked {
		background: var(--accent);
	}
	.sw:checked::after {
		transform: translateX(20px);
		background: var(--accent-ink);
	}
	input[type='range'] {
		width: 50%;
		accent-color: var(--accent);
	}
	.sub {
		color: var(--sub);
		font-size: 13px;
		margin: 6px 0;
	}
	.body {
		line-height: 1.7;
		font-size: 14px;
		color: var(--sub);
		margin: 0;
	}
	.hist {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 340px;
		overflow-y: auto;
	}
	.hist button {
		all: unset;
		box-sizing: border-box;
		cursor: pointer;
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		height: 44px;
		border-bottom: 1px solid var(--line);
	}
	.hi {
		width: 28px;
		height: 28px;
		border-radius: 6px;
		overflow: hidden;
		flex: none;
		font-size: 7px;
	}
	.rb {
		font-family: var(--mono);
		font-weight: 500;
		width: 32px;
		font-size: 12px;
	}
	.hn {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 14px;
	}
	.nw {
		font-family: var(--mono);
		font-size: 11px;
		color: #ff8a8f;
	}
	time {
		font-family: var(--mono);
		font-size: 12px;
		color: var(--muted);
		flex: none;
		font-variant-numeric: tabular-nums;
	}
	.tr {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}
	.tr input {
		flex: 1 1 140px;
		min-width: 0;
		font: inherit;
		font-size: 16px;
		color: var(--fg);
		background: var(--raised);
		border: 1px solid var(--line);
		border-radius: 10px;
		height: 36px;
		padding: 0 12px;
	}
	.btn {
		all: unset;
		cursor: pointer;
		height: 36px;
		display: inline-flex;
		align-items: center;
		padding: 0 16px;
		border-radius: 10px;
		background: var(--raised);
		border: 1px solid var(--line);
		font-size: 13px;
	}
	.btn:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.btn.ghost {
		background: transparent;
		border-color: transparent;
		padding: 0;
		color: var(--muted);
		text-decoration: underline;
	}
	.btn.danger {
		background: #e5484d;
		border-color: transparent;
	}
	.msg {
		font-size: 13px;
		color: var(--accent);
		margin: 8px 0 0;
	}
	.reset {
		margin-top: 12px;
		display: flex;
		gap: 8px;
	}
	.contact {
		margin: 0;
		font-size: 14px;
	}
	.src {
		margin: 0;
		padding-left: 18px;
		font-size: 14px;
		line-height: 1.8;
		color: var(--sub);
	}
	a {
		color: var(--fg);
		text-decoration-color: var(--muted);
	}
</style>
