import type { App } from './data';
import { t } from './i18n.svelte';

/** Bluesky の投稿画面を開く URL */
export function shareUrl(a: App): string {
	const site = `${location.origin}/?card=${encodeURIComponent(a.id)}`;
	return composeUrl(`${t('shareText', { r: a.rarity, name: a.name })}\n${site}`);
}

export function composeUrl(text: string): string {
	return `https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`;
}
