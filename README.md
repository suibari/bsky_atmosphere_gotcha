# Atmosphere Gotcha!

ATmosphere（AT Protocol）のアプリがカードになって出てくるガチャ。すばらしいアプリとの出会いを増やすための非公式ファンサイト。

- 何回でも無料で引ける（1回 / 10連。10連は最後の1枚 SR 以上）
- 利用者数が多いアプリほどレア（N / R / SR / SSR / UR / LR）
- カード図鑑・検索・お気に入り・引いた履歴・記録の引き継ぎ
- 効果音（WebAudio で合成）・振動・3D カード・ホロ演出
- 日本語 / English
- 中央サーバー・DB なしの静的 SPA（記録はブラウザの localStorage）

## データ

`scripts/build-catalog.ts` が以下を集めて `static/data/apps.json` を作る。GitHub Actions が毎日実行するので、アプリが増えるとカードも増える。

| 情報源 | 取り方 |
| --- | --- |
| [ATStore](https://atstore.fyi) | リレーの `listReposByCollection` で `fyi.atstore.listing.detail` を持つリポジトリを探し、各 PDS から `listRecords` |
| community.lexicon.app.profile | 同上（アプリ自身の自己紹介レコード） |
| [Courier](https://courier.social) | `https://courier.social/app_catalog.json` |
| 利用者数 | [UFOs API](https://ufos-api.microcosm.blue) の `/prefix` の `dids_estimate` |

同じアプリはホスト名（tangled.org/… のような他アプリ配下のパスは除く）か名前でまとめる。
利用者数を数える NSID 接頭辞は、Courier の `collectionPrefix`・app.profile の `lexicons.produces`・ドメインを逆にしたもの（`plyr.fm` → `fm.plyr`）の候補から最大のものを使う。ドメインの持ち主がいる接頭辞（`app.bsky` は bsky.app）は他のアプリには数えない。

レアリティの境目（推定利用者数）: LR ≥ 20,000 / UR ≥ 3,000 / SSR ≥ 500 / SR ≥ 100 / R ≥ 10 / N。
排出率は `src/lib/data.ts` の `RARITY_CONF`（LR 0.6% / UR 2.4% / SSR 7% / SR 15% / R 30% / N 45%）。

## 開発

```sh
npm install
npm run catalog   # カタログを作り直す（約1分）
npm run dev
```

確認用: localhost で `?debug-rarity=LR,SR` を付けると、その順にレア度が出る。

## デプロイ（Cloudflare）

Workers の静的アセットとして配信（`wrangler.jsonc`）。

```sh
npm run build && npx wrangler deploy
```

GitHub Actions（`.github/workflows/deploy.yml`）で自動化する場合は、リポジトリの Secrets に `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を設定する。
