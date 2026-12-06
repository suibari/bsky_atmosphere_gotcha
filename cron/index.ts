// 毎朝 GitHub Actions の「Update catalog & deploy」を workflow_dispatch で起動する
interface Env {
	GITHUB_TOKEN: string;
}

const WORKFLOW = 'deploy.yml';
const REF = 'main';
const DISPATCH_URL = `https://api.github.com/repos/suibari/bsky_atmosphere_gotcha/actions/workflows/${WORKFLOW}/dispatches`;

async function dispatch(env: Env): Promise<void> {
	const res = await fetch(DISPATCH_URL, {
		method: 'POST',
		redirect: 'manual',
		headers: {
			Authorization: `Bearer ${env.GITHUB_TOKEN}`,
			Accept: 'application/vnd.github+json',
			'X-GitHub-Api-Version': '2022-11-28',
			'User-Agent': 'atmosphere-gotcha-cron',
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ ref: REF })
	});
	if (!res.ok) {
		// 例外にして Cron の実行ログに失敗として残す
		throw new Error(`workflow_dispatch failed: ${res.status} ${await res.text()}`);
	}
	console.log(`dispatched ${WORKFLOW} on ${REF}`);
}

export default {
	async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
		ctx.waitUntil(dispatch(env));
	}
};
