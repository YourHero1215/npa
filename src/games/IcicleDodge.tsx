import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawElfSprite,
  drawGiftBox,
  drawIcicleSpike,
  drawNorthPoleSky,
  drawPineTree,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Icicle {
  x: number;
  y: number;
  vy: number;
  w: number;
  h: number;
}

interface DropBonus {
  x: number;
  y: number;
  vy: number;
}

export const IcicleDodge: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 500;
    const H = 400;
    const floorY = H - 36;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let px = W / 2;
    let targetX = W / 2;
    let pointerActive = false;
    let score = 0;
    let dodged = 0;
    let lives = 3;
    let invuln = 0;
    let elapsed = 0;
    let spawnCD = 0.45;
    let bonusCD = 3.2;
    let shake = 0;
    let ended = false;
    let overTimeout: number | undefined;
    const keys = { left: false, right: false };

    const icicles: Icicle[] = [];
    const bonuses: DropBonus[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 89) % (W - 20)) + 10,
      y: ((i * 41) % 180) + 10,
      r: 0.9 + (i % 3) * 0.45,
      phase: i * 0.6,
    }));

    const updatePtr = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetX = Math.max(24, Math.min(W - 24, ((e.clientX - rect.left) / rect.width) * W));
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerActive = true;
      updatePtr(e);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (pointerActive) updatePtr(e);
    };
    const onPointerUp = () => {
      pointerActive = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    callbacksRef.current.onScoreChange(0, 'Lives 3');

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (!ended) {
        elapsed += dt;
        if (invuln > 0) invuln = Math.max(0, invuln - dt);

        if (keys.left) px -= 290 * dt;
        if (keys.right) px += 290 * dt;
        if (pointerActive && !keys.left && !keys.right) {
          px += (targetX - px) * Math.min(1, dt * 14);
        }
        px = Math.max(24, Math.min(W - 24, px));

        spawnCD -= dt;
        if (spawnCD <= 0) {
          const x = 24 + Math.random() * (W - 48);
          icicles.push({ x, y: -36, vy: 260 + Math.min(200, elapsed * 5), w: 16, h: 36 });
          spawnCD = Math.max(0.18, 0.56 - elapsed * 0.008);
        }

        bonusCD -= dt;
        if (bonusCD <= 0) {
          bonuses.push({ x: 34 + Math.random() * (W - 68), y: -18, vy: 135 });
          bonusCD = 3.2;
        }

        for (let i = icicles.length - 1; i >= 0; i--) {
          const ic = icicles[i];
          ic.y += ic.vy * dt;

          if (invuln <= 0 && Math.abs(ic.x - px) < 16 && ic.y + ic.h > floorY - 22 && ic.y < floorY) {
            icicles.splice(i, 1);
            lives -= 1;
            invuln = 1.0;
            shake = 12;
            sound.playHit();
            addBurst(particles, px, floorY - 12, ['#7DD3FC', '#EF4444', '#FFFFFF'], 16, [60, 210]);
            if (lives <= 0) {
              ended = true;
              overTimeout = window.setTimeout(() => {
                callbacksRef.current.onGameOver(score, `Dodged ${dodged} razor icicles on the frozen lake`);
              }, 360);
            }
            callbacksRef.current.onScoreChange(score, `Lives ${Math.max(0, lives)}`);
            continue;
          }

          if (ic.y + ic.h >= floorY) {
            icicles.splice(i, 1);
            dodged += 1;
            score += 18;
            sound.playGlassShatter(dodged % 6);
            addBurst(particles, ic.x, floorY, ['#BAE6FD', '#FFFFFF'], 6, [35, 110]);
            callbacksRef.current.onScoreChange(score, `Lives ${Math.max(0, lives)}`);
          }
        }

        for (let i = bonuses.length - 1; i >= 0; i--) {
          const b = bonuses[i];
          b.y += b.vy * dt;
          if (Math.hypot(b.x - px, b.y - (floorY - 10)) < 24) {
            bonuses.splice(i, 1);
            score += 65;
            sound.playChime(dodged % 7);
            addBurst(particles, b.x, b.y, ['#FDE047', '#D92B2B', '#FFFFFF'], 12, [50, 160]);
            addPopup(popups, b.x, b.y - 12, '+65 GIFT', '#FDE047');
            callbacksRef.current.onScoreChange(score, `Lives ${Math.max(0, lives)}`);
          } else if (b.y > floorY + 12) {
            bonuses.splice(i, 1);
          }
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { groundY: floorY, moonX: W - 56, moonY: 48 });
      drawPineTree(ctx, 30, floorY - 4, 0.9, true);
      drawPineTree(ctx, W - 30, floorY - 4, 0.9, false);

      // Frozen lake floor
      const lakeGrad = ctx.createLinearGradient(0, floorY, 0, H);
      lakeGrad.addColorStop(0, '#E0F2FE');
      lakeGrad.addColorStop(1, '#93C5FD');
      ctx.fillStyle = lakeGrad;
      ctx.fillRect(0, floorY, W, H - floorY);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(0, floorY, W, 4);

      // Falling razor icicles
      for (const ic of icicles) {
        drawIcicleSpike(ctx, ic.x, ic.y, ic.w, ic.h);
      }

      for (const b of bonuses) {
        drawGiftBox(ctx, b.x, b.y, 24, '#D92B2B', '#FDE047', Math.sin(elapsed * 4) * 0.15);
      }

      if (invuln <= 0 || Math.floor(invuln * 16) % 2 === 0) {
        drawElfSprite(ctx, px, floorY - 12, 1.15, '#D92B2B');
      }

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(overTimeout);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[5/4] rounded-2xl shadow-lg cursor-ew-resize touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Dodge falling razor icicles and grab dropped Gift Boxes!</p>
    </div>
  );
};
