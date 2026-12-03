import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// 中央サーバーなしの静的 SPA（Cloudflare Workers の静的アセットで配信）
			adapter: adapter({ fallback: 'index.html' })
		})
	]
});
