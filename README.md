# Atmosphere Gotcha!

ATmosphere（AT Protocol）のアプリがカードになって出てくるガチャ。すばらしいアプリとの出会いを増やすための非公式ファンサイト。

- 何回でも無料で引ける（1回 / 10連。10連は最後の1枚 SR 以上）
- 利用者数が多いアプリほどレア（N / R / SR / SSR / UR / ATR＝ATmosphere Rare）
- カード図鑑・検索・お気に入り・引いた履歴・記録の引き継ぎ
- 効果音（WebAudio で合成）・振動・3D カード・ホロ演出
- 日本語 / English
- 中央サーバー・DB なしの静的 SPA（記録はブラウザの localStorage）

## データ

`scripts/build-catalog.ts` が以下を集めて `static/data/apps.json` を作る。GitHub Actions が毎日実行するので、アプリが増えるとカードも増える。

生成時は公開 DNS 名の HTTPS 宛先へ直接接続する。名前解決の結果に非公開・特殊用途のアドレスが含まれる宛先や、リダイレクト・8 MiB 超の応答は取得対象から外す。DID は `did:plc` とホスト名だけの `did:web` に対応し、PDS は DID 文書の ID とサービス種別が一致する HTTPS オリジンを使う。IP アドレスの直接指定、認証情報、PDS のパス付き URL は受け付けない。取得できないレコードは集計から外れ、既存の件数下限を割った場合は前回のカタログを維持する。

| 情報源 | 取り方 |
| --- | --- |
| [ATStore](https://atstore.fyi) | リレーの `listReposByCollection` で `fyi.atstore.listing.detail` を持つリポジトリを探し、各 PDS から `listRecords` |
| community.lexicon.app.profile | 同上（アプリ自身の自己紹介レコード） |
| [Courier](https://courier.social) | `https://courier.social/app_catalog.json` |
| [Semble](https://semble.so) | `network.cosmik.collection` のうち名前・説明が「ATproto アプリ集」のもの（例: atproto apps / ATmosphere apps）に入っている URL をホストごとにまとめる。OAuth クライアントメタデータ（`/oauth-client-metadata.json` など）を公開しているか、UFOs でドメインを逆にした自前の接頭辞にレコードがあるホストだけを載せる（前回載せたものは、コレクションに残っているかぎり載せ続ける）。名前とアイコンは OAuth の `client_name` / `logo_uri`、なければカードのタイトル・説明・画像 |
| 利用者数 | [UFOs API](https://ufos-api.microcosm.blue) の `/prefix?since=<90日前>` の `dids_estimate`（直近90日にレコードを書いた人の推定数） |

同じアプリはホスト名（tangled.org/… のような他アプリ配下のパスは除く）か名前でまとめる。
利用者数を数える NSID 接頭辞は、Courier の `collectionPrefix`・app.profile の `lexicons.produces`・ドメインを逆にしたもの（`plyr.fm` → `fm.plyr`）の候補から最大のものを使う。ドメインの持ち主がいる接頭辞（`app.bsky` は bsky.app）は他のアプリには数えない。`io.github`（github.io）・`dev.pages` などホスティングサービスの親の接頭辞は、たくさんの人のアプリの合計なので数えない（`io.github.<ユーザー名>` は数える）。

### 図鑑番号と記録の引き継ぎ

カタログを作るたびに前回の `apps.json` と突き合わせ（名前 → ID → ホスト → 開発者アカウントの順）、同じアプリなら **前回の ID と図鑑番号をそのまま使う**。
新しいアプリは利用者の多い順に末尾の番号（`nextNo`）をもらい、消えたアプリの番号と ID は欠番のまま再利用しない。
ブラウザの記録はアプリの ID で持っているので、ドメインが変わっても記録が外れない。
**情報源の一時的な障害への備え**
- どれかの情報源が 0 件、または前回の 7 割未満、まとめた件数が前回の 85% 未満なら、書き出さずに失敗する（Actions が止まり、前日のカタログのまま配信が続く）
- 情報源が **本当に** 減ったとき（取得元のサイトや JSON で件数を確かめたとき）だけ、手元で `npm run catalog -- --accept-drop courier=138` のように情報源と **正確な件数** を渡して作り直し、`apps.json` をコミットする。件数が 1 件でも違えば止まる。まとめた件数のガードも、承認した減少分を超えて減っていれば止まる。毎日の自動実行では渡さない（次回からは新しい件数が基準になる）
- 見つからなかったアプリは `gone` に ID と番号を予約して残し、戻ってきたら元の ID と番号に戻す
- UFOs の取得に失敗したアプリは前回の利用者数を使う（失敗が 2 割を超えたら止める）

`usersPrev` は前日（20 時間以上前の更新）の利用者数で、カードに前日比として出る。

レアリティの境目（直近90日の推定利用者数）: ATR ≥ 4,000 / UR ≥ 1,000 / SSR ≥ 200 / SR ≥ 30 / R ≥ 3 / N。
排出率は `src/lib/data.ts` の `RARITY_CONF`（ATR 0.6% / UR 2.4% / SSR 7% / SR 15% / R 30% / N 45%）。

## 開発

```sh
npm install
npm run catalog   # カタログを作り直す（約1分）
node scripts/og/render.mjs   # OGP 画像 static/og.png を作り直す（playwright が必要）
npm run dev
```

確認用: localhost で `?debug-rarity=ATR,SR` を付けると、その順にレア度が出る。

## デプロイ（Cloudflare）

Workers の静的アセットとして配信（`wrangler.jsonc`）。

```sh
npm run build && npx wrangler deploy
```

GitHub Actions（`.github/workflows/deploy.yml`）で自動化する場合は、リポジトリの Secrets に `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を設定する。

公開 URL は `src/app.html` の `og:url` / `og:image` / `twitter:image` に書く（OGP 画像は絶対 URL が必要）。

## 掲載の基準

- ATStore・community.lexicon.app.profile・Courier・Semble の **どれか 1 つ以上に載っているアプリだけ** がカードになる（Semble は ATproto のアプリと確かめられたものだけ）（UFOs は利用者数を数えるのにだけ使い、アプリを見つけるのには使わない）
- ATStore はアイコンが無いもの、名前が test などのお試し登録、URL が example.com などのものを除く
- 載せたいときは ATStore に登録するか、アプリのアカウントで `community.lexicon.app.profile` レコードを書く（翌日の更新で入る）
