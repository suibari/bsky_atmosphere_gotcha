// 紙吹雪（全画面のキャンバスに描く。終わったら自分で消える）
export function confetti(count: number, colors: string[], { origin = { x: 0.5, y: 0.45 }, spread = 1 } = {}) {
	if (typeof window === 'undefined' || count <= 0) return;
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) count = Math.min(count, 20);
	const cv = document.createElement('canvas');
	const dpr = Math.min(window.devicePixelRatio || 1, 2);
	const W = window.innerWidth;
	const H = window.innerHeight;
	cv.width = W * dpr;
	cv.height = H * dpr;
	Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '200' });
	document.body.appendChild(cv);
	const g = cv.getContext('2d')!;
	g.scale(dpr, dpr);
	const ps = Array.from({ length: count }, () => {
		const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3 * spread;
		const v = 7 + Math.random() * 11;
		return {
			x: origin.x * W,
			y: origin.y * H,
			vx: Math.cos(a) * v,
			vy: Math.sin(a) * v,
			w: 6 + Math.random() * 7,
			h: 3 + Math.random() * 5,
			r: Math.random() * Math.PI,
			vr: (Math.random() - 0.5) * 0.4,
			c: colors[Math.floor(Math.random() * colors.length)],
			star: Math.random() < 0.25
		};
	});
	const t0 = performance.now();
	function frame(now: number) {
		const el = now - t0;
		g.clearRect(0, 0, W, H);
		for (const p of ps) {
			p.vy += 0.32;
			p.vx *= 0.985;
			p.vy *= 0.985;
			p.x += p.vx;
			p.y += p.vy;
			p.r += p.vr;
			g.save();
			g.translate(p.x, p.y);
			g.rotate(p.r);
			g.globalAlpha = Math.max(0, 1 - el / 3200);
			g.fillStyle = p.c;
			if (p.star) {
				g.beginPath();
				for (let i = 0; i < 4; i++) {
					g.rotate(Math.PI / 2);
					g.lineTo(0, -p.w * 0.9);
					g.lineTo(p.w * 0.22, -p.w * 0.22);
				}
				g.fill();
			} else {
				g.scale(1, Math.cos(p.r * 2));
				g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
			}
			g.restore();
		}
		if (el < 3200) requestAnimationFrame(frame);
		else cv.remove();
	}
	requestAnimationFrame(frame);
}
