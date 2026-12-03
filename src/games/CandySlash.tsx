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
  drawGingerbreadSprite,
  drawGoldenBell,
  drawNorthPoleSky,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

type TossKind = 'ginger' | 'gift' | 'bell' | 'coal';

interface TossedItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  r: number;
  kind: TossKind;
  color: string;
  sliced: boolean;
}

export const CandySlash: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let score = 0;
    let slicedCount = 0;
    let lives = 3;
    let elapsed = 0;
    let spawnCD = 0.5;
    let shake = 0;
    let ended = false;
    let lastSlicePt: { x: number; y: number } | null = null;
    let overTimeout: number | undefined;

    const trail: { x: number; y: number; life: number }[] = [];
    const items: TossedItem[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 77) % (W - 20)) + 10,
      y: ((i * 43) % (H * 0.72)) + 10,
      r: 0.9 + (i % 3) * 0.45,
      phase: i * 0.55,
    }));

    const giftColors = ['#D92B2B', '#128047', '#0B7AD1'];

    const spawnWave = () => {
      const count = 2 + Math.floor(Math.random() * (elapsed > 15 ? 3 : 2));
      for (let i = 0; i < count; i++) {
        const x = 75 + Math.random() * (W - 150);
        const roll = Math.random();
        const kind: TossKind = roll < 0.19 ? 'coal' : roll < 0.34 ? 'bell' : roll < 0.68 ? 'gift' : 'ginger';
        items.push({
          x,
          y: H + 24 + i * 16,
          vx: (W / 2 - x) * (0.4 + Math.random() * 0.5) + (Math.random() - 0.5) * 90,
          vy: -(415 + Math.random() * 85),
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 6,
          r: kind === 'coal' ? 20 : 22,
          kind,
          color: giftColors[i % giftColors.length],
          sliced: false,
        });
      }
    };

    const getCoords = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    };

    const pointToSegDist = (
      px: number,
      py: number,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 0.001) return Math.hypot(px - x1, py - y1);
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    };

    const sliceAt = (px: number, py: number) => {
      if (ended) return;
      const prev = lastSlicePt;
      lastSlicePt = { x: px, y: py };
      trail.push({ x: px, y: py, life: 0.16 });
      if (trail.length > 18) trail.shift();

      let burstHits = 0;
      for (const it of items) {
        if (it.sliced) continue;
        const dist = prev
          ? pointToSegDist(it.x, it.y, prev.x, prev.y, px, py)
          : Math.hypot(px - it.x, py - it.y);
        if (dist <= it.r + 14) {
          it.sliced = true;
          if (it.kind === 'coal') {
            lives -= 1;
            shake = 12;
            sound.playHit();
            addBurst(particles, it.x, it.y, ['#1E293B', '#EF4444', '#F97316'], 18, [80, 230]);
            shockwaves.push({ x: it.x, y: it.y, r: 8, alpha: 1, color: '#EF4444' });
            addPopup(popups, it.x, it.y - 12, 'COAL BOMB!', '#FCA5A5');
            if (lives <= 0) {
              ended = true;
              overTimeout = window.setTimeout(() => {
                callbacksRef.current.onGameOver(score, `Sliced ${slicedCount} holiday treats`);
              }, 350);
            }
            callbacksRef.current.onScoreChange(score, `Lives ${Math.max(0, lives)}`);
          } else {
            slicedCount += 1;
            burstHits += 1;
            const pts = it.kind === 'bell' ? 80 : 40 + (burstHits > 1 ? 25 : 0);
            score += pts;
            if (it.kind === 'bell') sound.playChime(slicedCount);
            else sound.playWoodSlice();
            addBurst(
              particles,
              it.x,
              it.y,
              it.kind === 'bell' ? ['#FDE047', '#F59E0B', '#FFFFFF'] : [it.color, '#FDE047', '#FFFFFF'],
              12,
              [55, 185],
            );
            addPopup(popups, it.x, it.y - 14, `+${pts}`, it.kind === 'bell' ? '#FDE047' : '#FFFFFF');
            callbacksRef.current.onScoreChange(score, `Lives ${Math.max(0, lives)}`);
          }
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const p = getCoords(e);
      lastSlicePt = p;
      sliceAt(p.x, p.y);
    };
    const onPointerMove = (e: PointerEvent) => {
      const p = getCoords(e);
      sliceAt(p.x, p.y);
    };
    const onPointerLeave = () => {
      lastSlicePt = null;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    callbacksRef.current.onScoreChange(0, 'Lives 3');

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 28);

      if (!ended) {
        elapsed += dt;
        spawnCD -= dt;
        if (spawnCD <= 0) {
          spawnWave();
          spawnCD = Math.max(0.75, 1.45 - elapsed * 0.015);
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.x += it.vx * dt;
          it.y += it.vy * dt;
          it.vy += 470 * dt;
          it.rot += it.vrot * dt;

          if (it.sliced) {
            items.splice(i, 1);
          } else if (it.vy > 0 && it.y > H + 34) {
            items.splice(i, 1);
            if (it.kind !== 'coal') {
              lives -= 1;
              shake = 8;
              sound.playHit();
              const mx = Math.max(44, Math.min(W - 44, it.x));
              addPopup(popups, mx, H - 20, 'MISSED! -1', '#FCA5A5');
              callbacksRef.current.onScoreChange(score, `Lives ${Math.max(0, lives)}`);
              if (lives <= 0 && !ended) {
                ended = true;
                overTimeout = window.setTimeout(() => {
                  callbacksRef.current.onGameOver(score, `Sliced ${slicedCount} holiday treats`);
                }, 350);
              }
            }
          }
        }
      }

      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        groundY: H - 14,
        moonX: W - 56,
        moonY: 48,
        topColor: '#071D3C',
        midColor: '#0F447A',
        botColor: '#257EC5',
      });

      for (const it of items) {
        if (it.kind === 'ginger') {
          ctx.save();
          ctx.translate(it.x, it.y);
          ctx.rotate(it.rot);
          drawGingerbreadSprite(ctx, 0, 0, 1.08, false);
          ctx.restore();
        } else if (it.kind === 'gift') {
          drawGiftBox(ctx, it.x, it.y, 32, it.color, '#FDE047', it.rot);
        } else if (it.kind === 'bell') {
          drawGoldenBell(ctx, it.x, it.y, 17, Math.sin(it.rot));
        } else {
          drawCoalBomb(ctx, it.x, it.y, 18, elapsed, it.rot);
        }
      }

      if (trail.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          ctx.strokeStyle = `rgba(254, 240, 138, ${Math.max(0, trail[i].life * 6)})`;
          ctx.lineWidth = 5 * (i / trail.length);
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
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
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[5/4] rounded-2xl shadow-lg cursor-crosshair touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">
        Move your cursor across Gingerbread, Gifts &amp; Golden Bells to slice — missing treats or hitting Coal Bombs costs a life!
      </p>
    </div>
  );
};
