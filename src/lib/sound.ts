// 効果音（WebAudio でその場で合成する。音声ファイルは使わない）と振動
import { settings } from './save.svelte';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

function ac(): AudioContext | null {
	if (!settings.sound) return null;
	if (!ctx) {
		const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
		if (!C) return null;
		ctx = new C();
		master = ctx.createGain();
		const comp = ctx.createDynamicsCompressor();
		comp.threshold.value = -14;
		comp.ratio.value = 4;
		master.connect(comp).connect(ctx.destination);
		noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const d = noiseBuf.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	}
	if (ctx.state === 'suspended') void ctx.resume();
	master!.gain.value = settings.volume * 0.9;
	return ctx;
}

/** 最初のタップで AudioContext を起こす（iOS の自動再生の制限） */
export function unlockAudio() {
	ac();
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function tone(
	freq: number,
	at: number,
	dur: number,
	{ type = 'sine' as OscillatorType, vol = 0.3, attack = 0.005, slideTo = 0, detune = 0 } = {}
) {
	const c = ac();
	if (!c || !master) return;
	const t0 = c.currentTime + at;
	const o = c.createOscillator();
	const g = c.createGain();
	o.type = type;
	o.frequency.setValueAtTime(freq, t0);
	o.detune.value = detune;
	if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
	g.gain.setValueAtTime(0.0001, t0);
	g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
	g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
	o.connect(g).connect(master);
	o.start(t0);
	o.stop(t0 + dur + 0.05);
}

function noise(
	at: number,
	dur: number,
	{ vol = 0.3, type = 'bandpass' as BiquadFilterType, freq = 2000, freqTo = 0, q = 1, attack = 0.005 } = {}
) {
	const c = ac();
	if (!c || !master || !noiseBuf) return;
	const t0 = c.currentTime + at;
	const s = c.createBufferSource();
	s.buffer = noiseBuf;
	const f = c.createBiquadFilter();
	f.type = type;
	f.frequency.setValueAtTime(freq, t0);
	if (freqTo) f.frequency.exponentialRampToValueAtTime(freqTo, t0 + dur);
	f.Q.value = q;
	const g = c.createGain();
	g.gain.setValueAtTime(0.0001, t0);
	g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
	g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
	s.connect(f).connect(g).connect(master);
	s.start(t0, Math.random());
	s.stop(t0 + dur + 0.05);
}

// ---------- 効果音 ----------

export const sfx = {
	tap() {
		tone(midi(84), 0, 0.06, { type: 'triangle', vol: 0.15 });
	},
	soft() {
		tone(midi(76), 0, 0.05, { type: 'sine', vol: 0.1 });
	},
	/** 溜め：レアほど長く、高く上がる */
	charge(level: number, dur: number) {
		const base = midi(40 + level * 2);
		tone(base, 0, dur, { type: 'sawtooth', vol: 0.05 + level * 0.012, attack: dur * 0.6, slideTo: base * (2 + level * 0.6) });
		tone(base * 1.5, 0, dur, { type: 'sine', vol: 0.06, attack: dur * 0.7, slideTo: base * 1.5 * (2 + level * 0.6) });
		noise(0, dur, { vol: 0.05 + level * 0.02, type: 'highpass', freq: 600, freqTo: 6000, attack: dur * 0.8 });
		// ガタガタ（袋のゆれ）
		const ticks = Math.floor(dur * (6 + level * 2));
		for (let i = 0; i < ticks; i++) noise((i / ticks) * dur, 0.03, { vol: 0.04 + (i / ticks) * 0.08, freq: 1200 + i * 60, q: 4 });
	},
	/** 光の色が一段上がる（昇格） */
	promo(step: number) {
		const n = midi(72 + step * 4);
		tone(n, 0, 0.35, { type: 'triangle', vol: 0.18 });
		tone(n * 2, 0.04, 0.3, { type: 'sine', vol: 0.08 });
		noise(0, 0.25, { vol: 0.05, type: 'highpass', freq: 5000 });
	},
	/** 袋が破れる */
	tear() {
		noise(0, 0.22, { vol: 0.35, type: 'bandpass', freq: 1800, freqTo: 5200, q: 0.8 });
		noise(0.05, 0.15, { vol: 0.2, type: 'highpass', freq: 3000 });
	},
	whoosh() {
		noise(0, 0.3, { vol: 0.18, type: 'bandpass', freq: 400, freqTo: 3000, q: 1.2, attack: 0.08 });
	},
	flip() {
		noise(0, 0.05, { vol: 0.2, type: 'bandpass', freq: 3500, q: 2 });
		tone(midi(88), 0, 0.04, { type: 'square', vol: 0.03 });
	},
	/** カードが出た瞬間。レア度（0=N〜5=ATR）で変わる */
	reveal(level: number) {
		const chords = [
			[72],
			[72, 79],
			[72, 76, 79],
			[72, 76, 79, 84],
			[69, 73, 76, 81, 85],
			[67, 71, 74, 79, 83, 86]
		];
		const notes = chords[level];
		const gap = level >= 3 ? 0.07 : 0.05;
		notes.forEach((n, i) => {
			tone(midi(n), i * gap, 0.5 + level * 0.25, { type: 'triangle', vol: 0.16 });
			if (level >= 2) tone(midi(n + 12), i * gap + 0.01, 0.4 + level * 0.2, { type: 'sine', vol: 0.06, detune: 6 });
		});
		if (level >= 3) {
			// 低いドン
			tone(90, 0, 0.6, { type: 'sine', vol: 0.5, slideTo: 40 });
			noise(0, 0.5, { vol: 0.15, type: 'lowpass', freq: 400 });
		}
		if (level >= 2) {
			// きらきら
			const sp = 6 + level * 4;
			for (let i = 0; i < sp; i++)
				tone(midi(96 + Math.floor(Math.random() * 12)), 0.15 + i * 0.05, 0.25, { type: 'sine', vol: 0.04 });
		}
		if (level >= 4) {
			// ファンファーレ
			const fan = level === 5 ? [79, 79, 79, 84] : [76, 76, 81];
			fan.forEach((n, i) => tone(midi(n), 0.5 + i * 0.13, i === fan.length - 1 ? 1.2 : 0.12, { type: 'square', vol: 0.06 }));
			fan.forEach((n, i) => tone(midi(n - 12), 0.5 + i * 0.13, i === fan.length - 1 ? 1.2 : 0.12, { type: 'sawtooth', vol: 0.04 }));
		}
	},
	/** レア度の大文字を出すとき */
	stamp(level: number) {
		tone(60 + level * 10, 0, 0.35, { type: 'sine', vol: 0.45, slideTo: 35 });
		noise(0, 0.2, { vol: 0.25, type: 'lowpass', freq: 900 });
	},
	newCard() {
		tone(midi(88), 0, 0.12, { type: 'triangle', vol: 0.12 });
		tone(midi(93), 0.09, 0.2, { type: 'triangle', vol: 0.12 });
	},
	/** 10 連のめくり前のため */
	hold(level: number) {
		tone(midi(60 + level * 3), 0, 0.5, { type: 'sine', vol: 0.08, attack: 0.4, slideTo: midi(72 + level * 3) });
	}
};

// ---------- 振動 ----------

export function vibrate(pattern: number | number[]) {
	if (!settings.vibrate) return;
	try {
		navigator.vibrate?.(pattern);
	} catch {
		/* 非対応 */
	}
}

/** レア度ごとの振動（0=N〜5=ATR） */
export const REVEAL_VIB: number[][] = [[10], [18], [25, 40, 25], [40, 50, 60], [60, 40, 60, 40, 120], [80, 50, 80, 50, 80, 50, 200]];
