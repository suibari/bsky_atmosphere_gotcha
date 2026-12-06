// 毎朝 GitHub Actions の「Update catalog & deploy」を workflow_dispatch で起動する
interface Env {
	GITHUB_TOKEN: string;
	GITHUB_REPO: string;
	GITHUB_WORKFLOW: string;
	GITHUB_REF: string;
}

async function dispatch(env: Env): Promise<void> {
	const url = `https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/${env.GITHUB_WORKFLOW}/dispatches`;
	const res = await fetch(url, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${env.GITHUB_TOKEN}`,
			Accept: 'application/vnd.github+json',
			'X-GitHub-Api-Version': '2022-11-28',
			'User-Agent': 'atmosphere-gotcha-cron',
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ ref: env.GITHUB_REF })
	});
	if (!res.ok) {
		// 例外にして Cron の実行ログに失敗として残す
		throw new Error(`workflow_dispatch failed: ${res.status} ${await res.text()}`);
	}
	console.log(`dispatched ${env.GITHUB_WORKFLOW} on ${env.GITHUB_REF}`);
}

export default {
	async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
		ctx.waitUntil(dispatch(env));
	}
};
