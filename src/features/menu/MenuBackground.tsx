import { useEffect, useRef } from 'react';

/** Small deterministic generator so the skyline looks the same every visit. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Win { x: number; y: number; phase: number }

/** Pre-render a skyline layer (buildings with pitched roofs) and report where its lit windows are. */
function skyline(w: number, h: number, baseY: number, maxH: number, color: string, seed: number, lit: number): { canvas: HTMLCanvasElement; windows: Win[] } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  const windows: Win[] = [];
  if (!c) return { canvas, windows };
  const r = rng(seed);
  c.fillStyle = color;
  let x = -10;
  while (x < w + 10) {
    const bw = 22 + r() * 40;
    const bh = maxH * (0.35 + r() * 0.65);
    const top = baseY - bh;
    c.beginPath();
    c.moveTo(x, baseY);
    c.lineTo(x, top);
    if (r() < 0.6) {
      c.lineTo(x + bw / 2, top - 10 - r() * 22); // pitched roof
    }
    c.lineTo(x + bw, top);
    c.lineTo(x + bw, baseY);
    c.fill();
    for (let wy = top + 12; wy < baseY - 14; wy += 16) {
      for (let wx = x + 7; wx < x + bw - 8; wx += 12) {
        if (r() < lit) windows.push({ x: wx, y: wy, phase: r() * 6.28 });
      }
    }
    x += bw + 2 + r() * 8;
  }
  return { canvas, windows };
}

interface Ember { x: number; y: number; vy: number; sway: number; size: number }
interface Walker { x: number; dir: 1 | -1; speed: number; size: number; phase: number }

/**
 * Animated night backdrop for the menus: twinkling stars, a glowing moon, parallax skyline with
 * flickering windows, drifting mist, the lantern tower with pulsing light, rising embers and
 * Hollow silhouettes creeping toward the tower. Pure canvas 2D; draws a still frame when the
 * player prefers reduced motion; cleans up its frame loop on unmount.
 */
export function MenuBackground() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return undefined;
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    let far: ReturnType<typeof skyline>;
    let near: ReturnType<typeof skyline>;
    const r = rng(7);
    const stars = Array.from({ length: 110 }, () => ({ x: r(), y: r() * 0.6, s: 0.6 + r() * 1.4, p: r() * 6.28, f: 0.6 + r() * 1.8 }));
    const embers: Ember[] = Array.from({ length: 70 }, () => ({ x: r(), y: r(), vy: 0.02 + r() * 0.05, sway: r() * 6.28, size: 0.8 + r() * 1.8 }));
    const walkers: Walker[] = Array.from({ length: 6 }, (_, i) => ({ x: r(), dir: i % 2 === 0 ? 1 : -1, speed: 0.01 + r() * 0.012, size: 9 + r() * 9, phase: r() * 6.28 }));
    let shooting = { t: -1, x: 0, y: 0 };

    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      far = skyline(W * 1.2, H, H * 0.74, H * 0.26, '#2b1d48', 3, 0.1);
      near = skyline(W * 1.2, H, H * 0.8, H * 0.3, '#150e29', 11, 0.16);
    };

    const draw = (time: number): void => {
      const t = time / 1000;
      // Sky.
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#05041a');
      sky.addColorStop(0.45, '#1a0f3a');
      sky.addColorStop(0.75, '#4a2452');
      sky.addColorStop(1, '#1a0e24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      // Stars.
      for (const s of stars) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * s.f + s.p));
        ctx.fillStyle = '#fff';
        ctx.fillRect(s.x * W, s.y * H, s.s, s.s);
      }
      ctx.globalAlpha = 1;
      // Shooting star now and then.
      if (!reduced && shooting.t < 0 && Math.random() < 0.0035) shooting = { t: 0, x: W * (0.1 + Math.random() * 0.6), y: H * (0.05 + Math.random() * 0.2) };
      if (shooting.t >= 0) {
        shooting.t += 0.016;
        const k = shooting.t / 0.7;
        ctx.strokeStyle = `rgba(255,240,200,${Math.max(0, 1 - k)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(shooting.x + k * 180, shooting.y + k * 70);
        ctx.lineTo(shooting.x + k * 180 - 46, shooting.y + k * 70 - 18);
        ctx.stroke();
        if (k >= 1) shooting.t = -1;
      }
      // Moon with halo.
      const mx = W * 0.78;
      const my = H * 0.17;
      const mr = Math.min(W, H) * 0.07;
      const halo = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 5);
      halo.addColorStop(0, 'rgba(190,200,255,0.32)');
      halo.addColorStop(1, 'rgba(190,200,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      ctx.fillStyle = '#e6e9ff';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = 'rgba(150,160,210,0.55)';
      for (const [dx, dy, rr] of [[-0.3, -0.2, 0.2], [0.25, 0.15, 0.28], [-0.1, 0.4, 0.14]] as const) {
        ctx.beginPath();
        ctx.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, 6.283);
        ctx.fill();
      }
      // Far skyline drifts slowly, near skyline a touch faster (parallax).
      const driftFar = reduced ? 0 : -((t * 3) % (W * 0.2));
      const driftNear = reduced ? 0 : -((t * 6) % (W * 0.2));
      ctx.drawImage(far.canvas, driftFar, 0);
      ctx.drawImage(near.canvas, driftNear, 0);
      // Flickering windows.
      for (const [layer, drift, color] of [[far, driftFar, 'rgba(255,196,110,'], [near, driftNear, 'rgba(255,210,130,']] as const) {
        for (const w of layer.windows) {
          const a = 0.35 + 0.45 * Math.max(0, Math.sin(t * 0.9 + w.phase));
          ctx.fillStyle = `${color}${a.toFixed(2)})`;
          ctx.fillRect(w.x + drift, w.y, 4, 6);
        }
      }
      // Ground.
      const gy = H * 0.8;
      const ground = ctx.createLinearGradient(0, gy, 0, H);
      ground.addColorStop(0, '#0f0a1c');
      ground.addColorStop(1, '#05030c');
      ctx.fillStyle = ground;
      ctx.fillRect(0, gy, W, H - gy);
      // Mist bands.
      for (let i = 0; i < 3; i++) {
        const mxv = ((t * (6 + i * 4) + i * 160) % (W + 400)) - 200;
        const mist = ctx.createRadialGradient(mxv, gy - 6 + i * 8, 10, mxv, gy - 6 + i * 8, 220);
        mist.addColorStop(0, 'rgba(160,140,210,0.16)');
        mist.addColorStop(1, 'rgba(160,140,210,0)');
        ctx.fillStyle = mist;
        ctx.fillRect(mxv - 220, gy - 230, 440, 440);
      }
      // Tower with lantern, light pulsing.
      const tx = W * 0.5;
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.4) + (reduced ? 0 : 0.05 * Math.sin(t * 9.1));
      const towerTop = gy - H * 0.2;
      ctx.fillStyle = '#2a2142';
      ctx.beginPath();
      ctx.moveTo(tx - 26, gy + 4);
      ctx.lineTo(tx - 17, towerTop);
      ctx.lineTo(tx + 17, towerTop);
      ctx.lineTo(tx + 26, gy + 4);
      ctx.fill();
      ctx.fillStyle = '#3a2f5a';
      for (const dx of [-17, -6, 5]) ctx.fillRect(tx + dx, towerTop - 8, 11, 9);
      ctx.fillStyle = '#16101f';
      ctx.fillRect(tx - 5, gy - 26, 10, 30);
      // Lantern light: big warm bloom plus a tall soft ray.
      ctx.globalCompositeOperation = 'lighter';
      const ly = towerTop - 18;
      const bloom = ctx.createRadialGradient(tx, ly, 2, tx, ly, H * 0.5 * pulse);
      bloom.addColorStop(0, 'rgba(255,190,90,0.55)');
      bloom.addColorStop(0.3, 'rgba(255,150,60,0.18)');
      bloom.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, 0, W, H);
      const ray = ctx.createLinearGradient(0, ly, 0, 0);
      ray.addColorStop(0, `rgba(255,214,140,${0.22 * pulse})`);
      ray.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(tx - 7, ly);
      ctx.lineTo(tx - 46, 0);
      ctx.lineTo(tx + 46, 0);
      ctx.lineTo(tx + 7, ly);
      ctx.fill();
      // Flame.
      ctx.fillStyle = 'rgba(255,230,160,0.95)';
      ctx.beginPath();
      ctx.ellipse(tx, ly, 5, 9 * pulse, 0, 0, 6.283);
      ctx.fill();
      // Embers.
      for (const e of embers) {
        const ex = (e.x + Math.sin(t * 0.6 + e.sway) * 0.03) * W;
        const ey = ((e.y - (reduced ? 0 : t * e.vy)) % 1 + 1) % 1;
        ctx.fillStyle = `rgba(255,${150 + ((e.sway * 40) | 0)},70,${(0.25 + 0.5 * (1 - ey)) * (0.6 + 0.4 * Math.sin(t * 3 + e.sway))})`;
        ctx.beginPath();
        ctx.arc(ex, gy + (ey - 1) * H * 0.9 + H * 0.1, e.size, 0, 6.283);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // Hollow silhouettes creeping in from both sides, eyes glowing.
      for (const wk of walkers) {
        if (!reduced) {
          wk.x += wk.dir * wk.speed * 0.016;
          if (wk.x > 0.46 && wk.dir === 1) wk.x = -0.05;
          if (wk.x < 0.54 && wk.dir === -1) wk.x = 1.05;
        }
        const wx = wk.x * W;
        const bob = Math.sin(t * 3 + wk.phase) * 1.5;
        const wy = gy + 10 + (wk.size % 5) * 3 + bob;
        ctx.fillStyle = '#0a0612';
        ctx.beginPath();
        ctx.ellipse(wx, wy - wk.size * 0.7, wk.size * 0.55, wk.size * 0.8, 0, 0, 6.283);
        ctx.fill();
        ctx.fillStyle = 'rgba(180,140,255,0.9)';
        ctx.fillRect(wx - wk.size * 0.22, wy - wk.size * 0.9, 2.2, 2.2);
        ctx.fillRect(wx + wk.size * 0.1, wy - wk.size * 0.9, 2.2, 2.2);
      }
      // Vignette.
      const vg = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.25, W / 2, H * 0.55, H * 0.85);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.6)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    };

    resize();
    let raf = 0;
    const loop = (time: number): void => {
      draw(time);
      raf = requestAnimationFrame(loop);
    };
    if (reduced) draw(2000);
    else raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) draw(2000);
    });
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" data-testid="menu-bg" />;
}
