import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawNorthPoleSky,
  drawPineTree,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Block {
  x: number;
  w: number;
  y: number;
  themeIdx: number;
}

interface Scrap {
  x: number;
  y: number;
  w: number;
  vy: number;
  vx: number;
  rot: number;
  vrot: number;
  themeIdx: number;
  alpha: number;
}

interface RingFlash {
  x: number;
  y: number;
  w: number;
  alpha: number;
}

const GIFT_THEMES = [
  { top: '#EF4444', bot: '#B91C1C', ribbon: '#FDE047' },
  { top: '#16A34A', bot: '#065F46', ribbon: '#FFFFFF' },
  { top: '#0B7AD1', bot: '#1E3A8A', ribbon: '#FDE047' },
  { top: '#F59E0B', bot: '#B45309', ribbon: '#D92B2B' },
  { top: '#8B5CF6', bot: '#5B21B6', ribbon: '#FFFFFF' },
];

export const StackTower: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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

    const BLOCK_H = 27;
    const BASE_W = 190;
    const BASE_Y = H - 56;
    const PERFECT_TOLERANCE = 5;

    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 79) % (W - 20)) + 10,
      y: ((i * 61) % (H * 0.72)) + 10,
      r: 0.8 + (i % 3) * 0.5,
      phase: i * 0.6,
    }));

    const stack: Block[] = [
      {
        x: (W - BASE_W) / 2,
        w: BASE_W,
        y: BASE_Y,
        themeIdx: 0,
      },
    ];

    let cameraY = 0;
    let targetCameraY = 0;
    let level = 1;
    let score = 0;
    let perfectStreak = 0;
    let elapsed = 0;
    let ended = false;
    let shake = 0;

    const createMovingBlock = (lvl: number, prev: Block) => {
      const fromLeft = lvl % 2 === 1;
      const speed = Math.min(410, 175 + lvl * 8.5);
      return {
        x: fromLeft ? 10 : W - prev.w - 10,
        w: prev.w,
        y: prev.y - BLOCK_H,
        themeIdx: lvl % GIFT_THEMES.length,
        vx: fromLeft ? speed : -speed,
      };
    };

    let moving = createMovingBlock(1, stack[0]);
    const scraps: Scrap[] = [];
    const flashes: RingFlash[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const dropBlock = () => {
      if (ended) return;
      const prev = stack[stack.length - 1];
      const delta = moving.x - prev.x;

      if (Math.abs(delta) <= PERFECT_TOLERANCE) {
        perfectStreak += 1;
        let placedW = prev.w;
        let placedX = prev.x;
        if (perfectStreak >= 5 && placedW < BASE_W) {
          const bonusW = Math.min(14, BASE_W - placedW);
          placedW += bonusW;
          placedX -= bonusW / 2;
        }
        const placed: Block = {
          x: placedX,
          w: placedW,
          y: moving.y,
          themeIdx: moving.themeIdx,
        };
        stack.push(placed);
        flashes.push({ x: placed.x, y: placed.y, w: placed.w, alpha: 0.95 });
        addBurst(particles, placed.x, placed.y + BLOCK_H / 2, ['#FDE047', '#FFFFFF'], 8, [40, 120]);
        addBurst(
          particles,
          placed.x + placed.w,
          placed.y + BLOCK_H / 2,
          ['#FDE047', '#FFFFFF'],
          8,
          [40, 120],
        );
        const pts = 30 + perfectStreak * 15;
        score += pts;
        addPopup(popups, placed.x + placed.w / 2, placed.y - 6 + cameraY, `PERFECT +${pts}`, '#FDE047');
        sound.playChime(perfectStreak - 1);
        callbacksRef.current.onScoreChange(
          score,
          `Floor ${level} · Perfect ${perfectStreak}×`,
        );
      } else {
        perfectStreak = 0;
        const overlapStart = Math.max(prev.x, moving.x);
        const overlapEnd = Math.min(prev.x + prev.w, moving.x + moving.w);
        const overlapW = overlapEnd - overlapStart;

        if (overlapW <= 4) {
          ended = true;
          shake = 14;
          scraps.push({
            x: moving.x,
            y: moving.y,
            w: moving.w,
            vx: moving.vx * 0.25,
            vy: -40,
            rot: 0,
            vrot: delta > 0 ? 3 : -3,
            themeIdx: moving.themeIdx,
            alpha: 1,
          });
          sound.playHit();
          setTimeout(() => {
            callbacksRef.current.onGameOver(score, `Reached floor ${level - 1}`);
          }, 520);
          return;
        }

        const cutLeft = moving.x < prev.x;
        const scrapW = prev.w - overlapW;
        const scrapX = cutLeft ? moving.x : overlapEnd;
        const cutSeamX = cutLeft ? overlapStart : overlapEnd;
        shake = 5;
        addBurst(particles, cutSeamX, moving.y + BLOCK_H / 2, ['#FBBF24', '#FFFFFF'], 10, [40, 130]);

        scraps.push({
          x: scrapX,
          y: moving.y,
          w: scrapW,
          vx: cutLeft ? -65 : 65,
          vy: -35,
          rot: 0,
          vrot: cutLeft ? -2.8 : 2.8,
          themeIdx: moving.themeIdx,
          alpha: 1,
        });

        const placed: Block = {
          x: overlapStart,
          w: overlapW,
          y: moving.y,
          themeIdx: moving.themeIdx,
        };
        stack.push(placed);
        score += 20;
        addPopup(popups, placed.x + placed.w / 2, placed.y - 6 + cameraY, '+20', '#FFFFFF');
        sound.playWoodSlice();
        callbacksRef.current.onScoreChange(score, `Floor ${level}`);
      }

      level += 1;
      const topBlock = stack[stack.length - 1];
      if (level > 7) {
        targetCameraY = (level - 7) * BLOCK_H;
      }
      moving = createMovingBlock(level, topBlock);
    };

    const handlePointerDown = (e: PointerEvent) => {
      e.preventDefault();
      dropBlock();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
        e.preventDefault();
        if (!e.repeat) dropBlock();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    let lastTime = performance.now();
    let rafId = 0;

    const drawGiftSlab = (x: number, y: number, w: number, h: number, themeIdx: number) => {
      const th = GIFT_THEMES[themeIdx % GIFT_THEMES.length];
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, th.top);
      grad.addColorStop(1, th.bot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fill();

      // Ribbon stripe across & down center
      ctx.fillStyle = th.ribbon;
      ctx.fillRect(x, y + h / 2 - 2.5, w, 5);
      if (w >= 18) {
        ctx.fillRect(x + w / 2 - 3.5, y, 7, h);
      }

      // Gloss highlight & lid border
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(x + 2, y + 1.5, Math.max(0, w - 4), 3);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), h - 1);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      if (!ended) {
        moving.x += moving.vx * dt;
        if (moving.x <= 8) {
          moving.x = 8;
          moving.vx = Math.abs(moving.vx);
        } else if (moving.x + moving.w >= W - 8) {
          moving.x = W - 8 - moving.w;
          moving.vx = -Math.abs(moving.vx);
        }
      }

      cameraY += (targetCameraY - cameraY) * Math.min(1, dt * 8);
      if (shake > 0) shake *= 0.82;

      for (let i = scraps.length - 1; i >= 0; i--) {
        const s = scraps[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 680 * dt;
        s.rot += s.vrot * dt;
        s.alpha -= dt * 0.85;
        if (s.alpha <= 0) scraps.splice(i, 1);
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        flashes[i].alpha -= dt * 2.4;
        if (flashes[i].alpha <= 0) flashes.splice(i, 1);
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        groundY: H - 22,
        moonX: W - 52,
        moonY: 46,
        topColor: '#061A3A',
        midColor: '#0B4989',
        botColor: '#3B9AE1',
      });

      // Background pine trees & snow bank near ground
      ctx.save();
      ctx.translate(0, Math.min(120, cameraY * 0.4));
      drawPineTree(ctx, 48, H - 34, 0.9, true);
      drawPineTree(ctx, W - 48, H - 34, 0.95, true);
      const bankGrad = ctx.createLinearGradient(0, H - 24, 0, H + 40);
      bankGrad.addColorStop(0, '#FFFFFF');
      bankGrad.addColorStop(1, '#DBEAFE');
      ctx.fillStyle = bankGrad;
      ctx.fillRect(0, H - 22, W, 64);
      ctx.restore();

      ctx.save();
      ctx.translate(0, cameraY);

      // Candy-Cane Sleigh Base Pedestal
      const pedX = (W - BASE_W) / 2;
      const pedGrad = ctx.createLinearGradient(0, BASE_Y + BLOCK_H, 0, BASE_Y + BLOCK_H + 80);
      pedGrad.addColorStop(0, '#D92B2B');
      pedGrad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = pedGrad;
      ctx.beginPath();
      ctx.roundRect(pedX, BASE_Y + BLOCK_H, BASE_W, 80, 6);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(pedX + 6, BASE_Y + BLOCK_H + 5, BASE_W - 12, 5);

      for (const b of stack) {
        if (b.y + cameraY < H + 40 && b.y + cameraY > -40) {
          drawGiftSlab(b.x, b.y, b.w, BLOCK_H - 1, b.themeIdx);
        }
      }

      if (!ended) {
        drawGiftSlab(moving.x, moving.y, moving.w, BLOCK_H - 1, moving.themeIdx);
      }

      for (const f of flashes) {
        const expand = (1 - f.alpha) * 20;
        ctx.strokeStyle = `rgba(253, 224, 71, ${f.alpha})`;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(f.x - expand / 2, f.y - 2, f.w + expand, BLOCK_H + 3);
      }

      for (const s of scraps) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.translate(s.x + s.w / 2, s.y + BLOCK_H / 2);
        ctx.rotate(s.rot);
        drawGiftSlab(-s.w / 2, -BLOCK_H / 2, s.w, BLOCK_H - 1, s.themeIdx);
        ctx.restore();
      }
      ctx.restore();

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    callbacksRef.current.onScoreChange(0, 'Floor 0');
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[420px] aspect-[44/50] rounded-2xl shadow-xl cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Tap or press Space to stack each holiday gift box</p>
    </div>
  );
};
