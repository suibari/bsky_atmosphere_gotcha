// 日英の文言
export type Locale = 'ja' | 'en';

const dict = {
	ja: {
		tagline: 'パックを開けると、ATmosphere のアプリがカードで出てくる。\n使っている人が多いアプリほどレア。何回引いても無料。',
		tabGacha: 'ガチャ',
		tabZukan: '図鑑',
		tabMore: 'その他',
		pull1: '1回引く',
		pull10: '10連引く',
		pull10Note: '最後の1枚 SR 以上',
		free: '無料',
		collected: '集めた',
		draws: '引いた回数',
		rates: '排出率',
		history: '引いた履歴',
		historyEmpty: 'まだ何も引いていません',
		fx: '演出',
		fxAll: '全部見る',
		fxRare: 'SR以上だけ',
		fxSkip: 'とばす',
		tapToOpen: 'タップで開ける',
		tapToSkip: 'タップでとばす',
		again1: 'もう1回',
		again10: 'もう10連',
		close: '閉じる',
		openAll: '全部めくる',
		newCard: 'NEW',
		users: '利用者',
		usersLong: '利用者数（直近90日）',
		usersNote: 'UFOs API による、直近90日にそのアプリのレコードを書いた人の推定数',
		openApp: 'アプリを開く',
		developer: '開発者',
		share: 'Blueskyで共有',
		owned: '所持',
		zukanOwned: '持っている',
		zukanAll: '全部',
		search: '持っているカードを検索',
		searchAll: 'すべてのカードから検索',
		sortNo: '番号順',
		sortUsers: '利用者の多い順',
		sortUsersAsc: '利用者の少ない順',
		sortName: '名前順',
		sortCount: '所持数順',
		sortNew: '入手が新しい順',
		allRarity: 'すべて',
		favOnly: 'お気に入り',
		noResults: '見つかりませんでした',
		unknown: '？？？',
		notOwnedYet: 'まだ引いていません',
		notOwnedPreview: 'まだ引いていないカード',
		settings: '設定',
		sound: '効果音',
		volume: '音量',
		vibrate: '振動',
		vibrateNote: '対応する端末のみ',
		language: '言語',
		transfer: '記録の引き継ぎ',
		transferNote: 'このコードを別の端末で読み込むと記録を移せます',
		copy: 'コピー',
		copied: 'コピーしました',
		load: '読み込む',
		loadOk: '記録を読み込みました',
		loadNg: 'コードが正しくありません',
		reset: '記録をリセット',
		resetConfirm: '本当にリセットする（元に戻せません）',
		about: 'このサイトについて',
		aboutBody:
			'Atmosphere Gotcha! は、AT Protocol（ATmosphere）のすばらしいアプリとの出会いを増やすための非公式ファンサイトです。カードは ATStore・community.lexicon.app.profile・Courier のアプリカタログから毎日自動で作られ、アプリが増えるとカードも増えます。レアリティは UFOs API による直近90日の推定利用者数で決まります。記録はこのブラウザの中にだけ保存されます。',
		dataSources: 'データ提供',
		updated: 'カタログ更新',
		newApps: '新しいアプリが {n} 枚追加されました',
		loading: 'カードを準備中…',
		loadError: 'カタログを読み込めませんでした',
		complete: 'コンプリート',
		left: 'あと {n} 枚',
		shareText: 'Atmosphere Gotcha! で【{r}】{name} を引いた！',
		shareText10: 'Atmosphere Gotcha! で10連を引いた！ {best}',
		fav: 'お気に入り',
		sources: '掲載元',
		lexicon: '集計した NSID',
		noUsersData: '利用者数は測れませんでした',
		catalogBy: 'カードの元データ'
	},
	en: {
		tagline: 'Open a pack and ATmosphere apps come out as cards.\nThe more people use an app, the rarer it is. Free, forever.',
		tabGacha: 'Gacha',
		tabZukan: 'Collection',
		tabMore: 'More',
		pull1: 'Pull ×1',
		pull10: 'Pull ×10',
		pull10Note: 'Last card SR or better',
		free: 'FREE',
		collected: 'Collected',
		draws: 'Pulls',
		rates: 'Drop rates',
		history: 'History',
		historyEmpty: 'Nothing pulled yet',
		fx: 'Effects',
		fxAll: 'Show all',
		fxRare: 'SR+ only',
		fxSkip: 'Skip',
		tapToOpen: 'Tap to open',
		tapToSkip: 'Tap to skip',
		again1: 'Pull again',
		again10: '×10 again',
		close: 'Close',
		openAll: 'Reveal all',
		newCard: 'NEW',
		users: 'Users',
		usersLong: 'Active users (90 days)',
		usersNote: 'Estimated accounts that wrote records for the app in the last 90 days (UFOs API)',
		openApp: 'Open app',
		developer: 'Developer',
		share: 'Share on Bluesky',
		owned: 'Owned',
		zukanOwned: 'Owned',
		zukanAll: 'All',
		search: 'Search your cards',
		searchAll: 'Search all cards',
		sortNo: 'Number',
		sortUsers: 'Most users',
		sortUsersAsc: 'Fewest users',
		sortName: 'Name',
		sortCount: 'Copies owned',
		sortNew: 'Recently got',
		allRarity: 'All',
		favOnly: 'Favorites',
		noResults: 'No cards found',
		unknown: '???',
		notOwnedYet: 'Not pulled yet',
		notOwnedPreview: 'You haven’t pulled this card yet',
		settings: 'Settings',
		sound: 'Sound effects',
		volume: 'Volume',
		vibrate: 'Vibration',
		vibrateNote: 'Supported devices only',
		language: 'Language',
		transfer: 'Transfer save data',
		transferNote: 'Load this code on another device to move your collection',
		copy: 'Copy',
		copied: 'Copied',
		load: 'Load',
		loadOk: 'Save data loaded',
		loadNg: 'Invalid code',
		reset: 'Reset save data',
		resetConfirm: 'Really reset (cannot be undone)',
		about: 'About',
		aboutBody:
			'Atmosphere Gotcha! is an unofficial fan site to help you discover great apps on the AT Protocol (the ATmosphere). Cards are generated daily from ATStore, community.lexicon.app.profile records and the Courier app catalog, so new apps become new cards automatically. Rarity is based on estimated active users over the last 90 days from the UFOs API. Your collection is stored only in this browser.',
		dataSources: 'Data sources',
		updated: 'Catalog updated',
		newApps: '{n} new apps were added',
		loading: 'Shuffling cards…',
		loadError: 'Could not load the catalog',
		complete: 'Complete',
		left: '{n} to go',
		shareText: 'I pulled [{r}] {name} on Atmosphere Gotcha!',
		shareText10: 'I did a 10-pull on Atmosphere Gotcha! {best}',
		fav: 'Favorite',
		sources: 'Listed on',
		lexicon: 'Counted NSID',
		noUsersData: 'User count unavailable',
		catalogBy: 'Card data'
	}
} as const;

export type Key = keyof (typeof dict)['ja'];

function initial(): Locale {
	if (typeof document !== 'undefined' && document.documentElement.lang === 'en') return 'en';
	if (typeof document !== 'undefined' && document.documentElement.lang === 'ja') return 'ja';
	return 'ja';
}

export const i18n = $state<{ locale: Locale }>({ locale: initial() });

export function setLocale(l: Locale) {
	i18n.locale = l;
	document.documentElement.lang = l;
	try {
		localStorage.setItem('gotcha.locale', l);
	} catch {
		/* noop */
	}
}

export function t(key: Key, vars?: Record<string, string | number>): string {
	let s: string = dict[i18n.locale][key] ?? dict.ja[key];
	if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
	return s;
}
