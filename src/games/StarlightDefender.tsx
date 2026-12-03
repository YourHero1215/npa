import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawIcicleSpike,
  drawNorthPoleSky,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Crystal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  phase: number;
}

interface Laser {
  x: number;
  y: number;
}

interface Icicle {
  x: number;
  y: number;
  vy: number;
}

export const StarlightDefender: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 500;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let px = W / 2;
    const py = H - 52;
    let targetX: number | null = null;
    const keys: Record<string, boolean> = {};

    let score = 0;
    let lives = 3;
    let wave = 1;
    let fireCd = 0;
    let elapsed = 0;
    let shake = 0;
    let ended = false;

    let crystals: Crystal[] = [];
    const lasers: Laser[] = [];
    const icicles: Icicle[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 44 }, (_, i) => ({
      x: ((i * 83) % (W - 20)) + 10,
      y: ((i * 61) % (H - 40)) + 10,
      r: 0.8 + (i % 3) * 0.55,
      phase: i * 0.6,
    }));

    const spawnWave = (w: number) => {
      crystals = [];
      const cols = 6;
      const rows = Math.min(4, 2 + Math.floor(w / 2));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const hp = r === 0 && w >= 2 ? 2 : 1;
          crystals.push({
            x: 68 + c * 60,
            y: 58 + r * 44,
            vx: (w % 2 === 0 ? -1 : 1) * (42 + w * 8),
            vy: 0,
            hp,
            maxHp: hp,
            phase: (r + c) * 0.6,
          });
        }
      }
    };
    spawnWave(wave);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetX = Math.max(24, Math.min(W - 24, ((e.clientX - rect.left) / rect.width) * W));
    };
    const onPointerLeave = () => {
      targetX = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        keys[e.code] = true;
        targetX = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const updateHud = () => {
      callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
    };
    updateHud();

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (!ended) {
        elapsed += dt;
        if (keys.ArrowLeft || keys.KeyA) px -= 320 * dt;
        if (keys.ArrowRight || keys.KeyD) px += 320 * dt;
        if (targetX !== null) px += (targetX - px) * Math.min(1, dt * 15);
        px = Math.max(26, Math.min(W - 26, px));

        fireCd -= dt;
        if (fireCd <= 0) {
          fireCd = 0.22;
          lasers.push({ x: px, y: py - 24 });
        }

        // Move crystal squadron
        let hitEdge = false;
        for (const c of crystals) {
          c.x += c.vx * dt;
          if (c.x < 26 || c.x > W - 26) hitEdge = true;
          if (Math.random() < 0.002 + wave * 0.0008) {
            icicles.push({ x: c.x, y: c.y + 14, vy: 190 + wave * 18 });
          }
        }
        if (hitEdge) {
          for (const c of crystals) {
            c.vx = -c.vx;
            c.y += 14;
          }
        }

        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i];
          l.y -= 480 * dt;
          let hit = false;
          for (let ci = crystals.length - 1; ci >= 0; ci--) {
            const c = crystals[ci];
            if (Math.hypot(l.x - c.x, l.y - c.y) < 19) {
              c.hp -= 1;
              hit = true;
              sound.playCrush(0.75);
              addBurst(particles, l.x, l.y, ['#BAE6FD', '#FFFFFF'], 7, [40, 120]);
              if (c.hp <= 0) {
                const pts = c.maxHp > 1 ? 85 : 55;
                score += pts;
                addBurst(
                  particles,
                  c.x,
                  c.y,
                  c.maxHp > 1 ? ['#A855F7', '#E0F2FE', '#FDE047'] : ['#38BDF8', '#FFFFFF', '#BAE6FD'],
                  14,
                  [65, 195],
                );
                shockwaves.push({ x: c.x, y: c.y, r: 6, alpha: 0.75, color: '#38BDF8' });
                addPopup(popups, c.x, c.y - 12, `+${pts}`, '#FDE047');
                crystals.splice(ci, 1);
                sound.playGlassShatter(2);
                updateHud();
              }
              break;
            }
          }
          if (hit || l.y < -20) lasers.splice(i, 1);
        }

        for (let i = icicles.length - 1; i >= 0; i--) {
          const ic = icicles[i];
          ic.y += ic.vy * dt;
          if (Math.hypot(ic.x - px, ic.y - py) < 19) {
            icicles.splice(i, 1);
            lives -= 1;
            shake = 7;
            sound.playHit();
            addBurst(particles, px, py, ['#EF4444', '#FFFFFF', '#BAE6FD'], 16, [70, 200]);
            shockwaves.push({ x: px, y: py, r: 10, alpha: 0.9, color: '#EF4444' });
            addPopup(popups, px, py - 24, '-1 LIFE', '#FCA5A5');
            updateHud();
            if (lives <= 0) {
              ended = true;
              setTimeout(() => {
                callbacksRef.current.onGameOver(score, `Cleared up to Wave ${wave}`);
              }, 300);
              break;
            }
          } else if (ic.y > H + 20) {
            icicles.splice(i, 1);
          }
        }

        if (crystals.length === 0 && !ended) {
          wave += 1;
          score += 200;
          sound.playFanfare();
          shockwaves.push({ x: W / 2, y: H / 2, r: 20, alpha: 0.9, color: '#FDE047' });
          addPopup(popups, W / 2, H / 2, `WAVE ${wave}! +200`, '#FDE047');
          spawnWave(wave);
          updateHud();
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        mountains: false,
        topColor: '#030E24',
        midColor: '#092B5A',
        botColor: '#12508C',
        moonX: W - 54,
        moonY: 48,
      });

      // Starlight Beams
      for (const l of lasers) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
        ctx.beginPath();
        ctx.roundRect(l.x - 4, l.y - 12, 8, 22, 4);
        ctx.fill();
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.roundRect(l.x - 1.8, l.y - 12, 3.6, 18, 2);
        ctx.fill();
      }

      // Faceted Falling Icicles
      for (const ic of icicles) {
        drawIcicleSpike(ctx, ic.x, ic.y - 11, 11, 22);
      }

      // Faceted 6-point Ice Crystals
      for (const c of crystals) {
        ctx.save();
        ctx.translate(c.x, c.y + Math.sin(elapsed * 3 + c.phase) * 2.5);
        const outer = c.hp > 1 ? '#7C3AED' : '#0284C7';
        const inner = c.hp > 1 ? '#C4B5FD' : '#7DD3FC';
        ctx.fillStyle = outer;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 2;
          const x = Math.cos(a) * 15;
          const y = Math.sin(a) * 15;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = inner;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 2;
          const x = Math.cos(a) * 7.5;
          const y = Math.sin(a) * 7.5;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Rudolph Starfighter Sleigh
      ctx.save();
      ctx.translate(px, py);
      // Twin thruster flame
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-10, 14);
      ctx.lineTo(-6, 25 + Math.random() * 5);
      ctx.lineTo(-2, 14);
      ctx.moveTo(2, 14);
      ctx.lineTo(6, 25 + Math.random() * 5);
      ctx.lineTo(10, 14);
      ctx.fill();
      // Shaded Wings
      const wingGrad = ctx.createLinearGradient(-22, -18, 22, 14);
      wingGrad.addColorStop(0, '#DC2626');
      wingGrad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(22, 14);
      ctx.lineTo(-22, 14);
      ctx.closePath();
      ctx.fill();
      // Shaded Sleigh fuselage
      const fuseGrad = ctx.createLinearGradient(0, -24, 0, 12);
      fuseGrad.addColorStop(0, '#F87171');
      fuseGrad.addColorStop(0.5, '#D92B2B');
      fuseGrad.addColorStop(1, '#991B1B');
      ctx.fillStyle = fuseGrad;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(10, 12);
      ctx.lineTo(-10, 12);
      ctx.closePath();
      ctx.fill();
      // Gold trim & Rudolph glowing nose emitter
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.beginPath();
      ctx.arc(0, -24, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -24, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-1.1, -25.1, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[440px] aspect-[44/50] rounded-2xl shadow-lg cursor-ew-resize touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Slide Starfighter with mouse, touch, or A / D / Arrow keys</p>
    </div>
  );
};
