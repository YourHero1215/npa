import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawCoalBomb,
  drawEffects,
  drawGiftBox,
  drawGoldenBell,
  drawNorthPoleSky,
  drawPineTree,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface FallingItem {
  x: number;
  y: number;
  vy: number;
  rot: number;
  vrot: number;
  kind: 'gift' | 'bell' | 'coal';
  color: string;
}

export const PresentCatcher: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460;
    const H = 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let sackX = W / 2;
    const sackY = H - 44;
    const sackW = 88;
    let targetX: number | null = null;
    const keys: Record<string, boolean> = {};

    let score = 0;
    let combo = 0;
    let hearts = 3;
    let elapsed = 0;
    let spawnCd = 0.4;
    let shake = 0;
    let ended = false;

    const items: FallingItem[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 32 }, (_, i) => ({
      x: ((i * 79) % (W - 20)) + 10,
      y: ((i * 47) % 190) + 12,
      r: 0.9 + (i % 3) * 0.5,
      phase: i * 0.8,
    }));

    const flakes = Array.from({ length: 30 }, (_, i) => ({
      x: (i * 53) % W,
      y: (i * 41) % H,
      r: 1.2 + (i % 3) * 0.6,
      sp: 24 + (i % 4) * 12,
    }));

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetX = Math.max(sackW / 2, Math.min(W - sackW / 2, ((e.clientX - rect.left) / rect.width) * W));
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
      callbacksRef.current.onScoreChange(score, `Combo ${combo}× · Hearts ${hearts}/3`);
    };
    updateHud();

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      for (const fl of flakes) {
        fl.y += fl.sp * dt;
        fl.x += Math.sin(elapsed + fl.y * 0.03) * 12 * dt;
        if (fl.y > H) {
          fl.y = -4;
          fl.x = Math.random() * W;
        }
      }

      if (!ended) {
        elapsed += dt;
        if (keys.ArrowLeft || keys.KeyA) sackX -= 410 * dt;
        if (keys.ArrowRight || keys.KeyD) sackX += 410 * dt;
        if (targetX !== null) sackX += (targetX - sackX) * Math.min(1, dt * 16);
        sackX = Math.max(sackW / 2 + 8, Math.min(W - sackW / 2 - 8, sackX));

        spawnCd -= dt;
        if (spawnCd <= 0) {
          spawnCd = Math.max(0.28, 0.68 - elapsed * 0.008);
          const r = Math.random();
          const kind: FallingItem['kind'] = r < 0.24 ? 'coal' : r < 0.43 ? 'bell' : 'gift';
          items.push({
            x: 28 + Math.random() * (W - 56),
            y: -24,
            vy: 155 + Math.min(175, elapsed * 3.5),
            rot: (Math.random() - 0.5) * 0.5,
            vrot: (Math.random() - 0.5) * 2.2,
            kind,
            color: Math.random() < 0.5 ? '#D92B2B' : '#128047',
          });
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y += it.vy * dt;
          it.rot += it.vrot * dt;

          if (it.y + 13 >= sackY - 12 && it.y - 13 <= sackY + 18 && Math.abs(it.x - sackX) <= sackW / 2 + 10) {
            if (it.kind === 'coal') {
              hearts -= 1;
              combo = 0;
              shake = 7;
              sound.playHit();
              addBurst(particles, it.x, sackY - 8, ['#334155', '#EF4444', '#F97316'], 16, [70, 200]);
              shockwaves.push({ x: it.x, y: sackY - 8, r: 10, alpha: 0.9, color: '#EF4444' });
              addPopup(popups, it.x, sackY - 26, 'COAL! -1', '#FCA5A5');
              items.splice(i, 1);
              updateHud();
              if (hearts <= 0) {
                ended = true;
                setTimeout(() => {
                  callbacksRef.current.onGameOver(score, `Filled Santa's sack for ${elapsed.toFixed(1)}s`);
                }, 300);
                break;
              }
            } else {
              combo += 1;
              const mult = Math.min(5, 1 + Math.floor(combo / 5));
              const pts = (it.kind === 'bell' ? 65 : 35) * mult;
              score += pts;
              sound.playChime(combo % 7);
              addBurst(
                particles,
                it.x,
                sackY - 10,
                it.kind === 'bell' ? ['#FDE047', '#F59E0B', '#FFFFFF'] : [it.color, '#FDE047', '#FFFFFF'],
                12,
                [50, 160],
              );
              shockwaves.push({
                x: it.x,
                y: sackY - 10,
                r: 6,
                alpha: 0.75,
                color: it.kind === 'bell' ? '#FDE047' : '#FFFFFF',
              });
              addPopup(popups, it.x, sackY - 26, `+${pts}`, it.kind === 'bell' ? '#FDE047' : '#FFFFFF');
              items.splice(i, 1);
              updateHud();
            }
          } else if (it.y > H + 20) {
            if (it.kind === 'gift' || it.kind === 'bell') {
              hearts -= 1;
              combo = 0;
              shake = 6;
              sound.playHit();
              addBurst(particles, it.x, H - 18, ['#EF4444', '#FFFFFF', '#CBD5E1'], 10, [40, 140]);
              addPopup(popups, it.x, H - 34, 'MISSED! -1', '#FCA5A5');
              items.splice(i, 1);
              updateHud();
              if (hearts <= 0) {
                ended = true;
                setTimeout(() => {
                  callbacksRef.current.onGameOver(score, `Filled Santa's sack for ${elapsed.toFixed(1)}s`);
                }, 300);
                break;
              }
            } else {
              items.splice(i, 1);
            }
          }
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        groundY: H - 26,
        moonX: W - 52,
        moonY: 48,
        snowfall: false,
      });

      // Rolling alpine ridge behind pines
      const ridgeGrad = ctx.createLinearGradient(0, H - 80, 0, H);
      ridgeGrad.addColorStop(0, '#0F4C81');
      ridgeGrad.addColorStop(1, '#082F5E');
      ctx.fillStyle = ridgeGrad;
      ctx.beginPath();
      ctx.moveTo(0, H - 22);
      ctx.lineTo(140, H - 70);
      ctx.lineTo(290, H - 38);
      ctx.lineTo(W, H - 78);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      drawPineTree(ctx, 42, H - 30, 0.85, true);
      drawPineTree(ctx, 130, H - 26, 0.72, false);
      drawPineTree(ctx, 350, H - 28, 0.78, false);
      drawPineTree(ctx, 420, H - 30, 0.9, true);

      // Snowfall
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const fl of flakes) {
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snowy ground drift
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, H - 22);
      ctx.quadraticCurveTo(W * 0.5, H - 34, W, H - 22);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Falling items
      for (const it of items) {
        if (it.kind === 'gift') {
          drawGiftBox(ctx, it.x, it.y, 24, it.color, '#FDE047', it.rot * 0.5);
        } else if (it.kind === 'bell') {
          drawGoldenBell(ctx, it.x, it.y, 12, Math.sin(elapsed * 6 + it.x) * 0.2);
        } else {
          drawCoalBomb(ctx, it.x, it.y, 13, elapsed, it.rot);
        }
      }

      // Plush Santa Velvet Sack with overflowing gift peek + gold drawstring
      ctx.save();
      ctx.translate(sackX, sackY);
      // Overflowing peeking gift corners
      drawGiftBox(ctx, -18, -14, 16, '#128047', '#FDE047', -0.2);
      drawGiftBox(ctx, 16, -15, 16, '#0B7AD1', '#FFFFFF', 0.22);

      const sackGrad = ctx.createLinearGradient(0, -14, 0, 20);
      sackGrad.addColorStop(0, '#D92B2B');
      sackGrad.addColorStop(1, '#881337');
      ctx.fillStyle = sackGrad;
      ctx.beginPath();
      ctx.roundRect(-sackW / 2, -12, sackW, 32, 14);
      ctx.fill();
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Fluffy white fur cuff + gold drawstring tie & tassels
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(-sackW / 2 + 4, -14, sackW - 8, 9, 5);
      ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(-sackW / 2 + 6, -7, sackW - 12, 2.5, 1);
      ctx.fill();
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-sackW / 2 + 10, -4);
      ctx.lineTo(sackW / 2 - 10, -4);
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -4, 3.2, 0, Math.PI * 2);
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
        className="w-full max-w-[460px] aspect-[46/48] rounded-2xl shadow-lg cursor-ew-resize touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Catch falling gifts &amp; bells in Santa's sack — missing presents or catching coal costs a heart!</p>
    </div>
  );
};
