import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawGoldenBell,
  drawNorthPoleSky,
  drawPineTree,
  drawSantaSleigh,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Pillar {
  x: number;
  gapY: number;
  gapH: number;
  passed: boolean;
  bellTaken?: boolean;
}

export const ReindeerFlappy: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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

    let sy = H * 0.46;
    let vy = -120;
    const sx = 115;
    let score = 0;
    let cleared = 0;
    let elapsed = 0;
    let spawnDist = 0;
    let shake = 0;
    let ended = false;

    const pillars: Pillar[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 79) % (W - 20)) + 10,
      y: ((i * 47) % (H * 0.65)) + 10,
      r: 0.9 + (i % 3) * 0.5,
      phase: i * 0.6,
    }));

    const spawnPillar = () => {
      const gapH = Math.max(106, 136 - cleared * 1.1);
      const gapY = 82 + Math.random() * (H - 190);
      pillars.push({ x: W + 45, gapY, gapH, passed: false });
    };
    spawnPillar();

    const flap = () => {
      if (ended) return;
      vy = -315;
      sound.playBounce(1.15);
      addBurst(particles, sx - 18, sy + 6, ['#FFFFFF', '#FDE047'], 6, [30, 90]);
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      flap();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) flap();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    callbacksRef.current.onScoreChange(0, 'Gates 0');

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (!ended) {
        elapsed += dt;
        const speed = 175 + Math.min(110, elapsed * 2.4);

        vy += 860 * dt;
        sy += vy * dt;

        spawnDist += speed * dt;
        if (spawnDist >= 205) {
          spawnDist = 0;
          spawnPillar();
        }

        for (let i = pillars.length - 1; i >= 0; i--) {
          const p = pillars[i];
          p.x -= speed * dt;

          const topH = p.gapY - p.gapH / 2;
          const botY = p.gapY + p.gapH / 2;

          if (!p.bellTaken && Math.hypot(sx + 10 - p.x, sy - p.gapY) < 28) {
            p.bellTaken = true;
            score += 45;
            sound.playChime(cleared % 6);
            addBurst(particles, p.x, p.gapY, ['#FDE047', '#F59E0B', '#FFFFFF'], 10, [45, 145]);
            addPopup(popups, p.x, p.gapY - 14, '+45 BELL', '#FDE047');
            callbacksRef.current.onScoreChange(score, `Gates ${cleared}`);
          }

          if (!p.passed && p.x < sx - 16) {
            p.passed = true;
            cleared += 1;
            score += 50;
            sound.playPop(cleared % 8);
            addPopup(popups, sx, sy - 26, '+50', '#FFFFFF');
            callbacksRef.current.onScoreChange(score, `Gates ${cleared}`);
          }

          const hitX = sx + 18 > p.x - 22 && sx - 18 < p.x + 22;
          if (hitX && (sy - 13 < topH || sy + 13 > botY)) {
            ended = true;
          }

          if (p.x < -60) pillars.splice(i, 1);
        }

        if (sy < 14 || sy > H - 30) {
          ended = true;
        }

        if (ended) {
          shake = 12;
          sound.playHit();
          addBurst(particles, sx, sy, ['#D92B2B', '#FFFFFF', '#FDE047'], 20, [70, 220]);
          shockwaves.push({ x: sx, y: sy, r: 10, alpha: 1, color: '#EF4444' });
          setTimeout(() => {
            callbacksRef.current.onGameOver(score, `Cleared ${cleared} candy-cane gates`);
          }, 340);
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { groundY: H - 24, moonX: W - 56, moonY: 48 });

      // Scrolling snowy hills + pine trees
      for (let hx = 0; hx < 4; hx++) {
        const px = ((hx * 170 - (elapsed * 40) % 170) + 170) % (W + 170) - 85;
        drawPineTree(ctx, px, H - 34, 0.85, hx % 2 === 0);
      }

      // Candy-Cane Chimney Pillars
      for (const p of pillars) {
        const topH = p.gapY - p.gapH / 2;
        const botY = p.gapY + p.gapH / 2;
        const botH = H - 24 - botY;

        const drawCandyColumn = (x: number, y: number, w: number, h: number, capTop: boolean) => {
          if (h <= 0) return;
          ctx.save();
          const colGrad = ctx.createLinearGradient(x, 0, x + w, 0);
          colGrad.addColorStop(0, '#EF4444');
          colGrad.addColorStop(0.55, '#DC2626');
          colGrad.addColorStop(1, '#7F1D1D');
          ctx.fillStyle = colGrad;
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 4);
          ctx.fill();
          ctx.clip();
          ctx.fillStyle = '#FFFFFF';
          for (let sy = y - 20; sy < y + h + 20; sy += 22) {
            ctx.beginPath();
            ctx.moveTo(x, sy);
            ctx.lineTo(x + w, sy - 12);
            ctx.lineTo(x + w, sy - 2);
            ctx.lineTo(x, sy + 10);
            ctx.closePath();
            ctx.fill();
          }
          // Left specular sheen
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x + 3, y, 7, h);
          ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x, y, w, h);

          // Sculpted snow cap rim
          const capY = capTop ? y : y + h - 12;
          const capGrad = ctx.createLinearGradient(0, capY, 0, capY + 12);
          capGrad.addColorStop(0, '#FFFFFF');
          capGrad.addColorStop(1, '#BAE6FD');
          ctx.fillStyle = capGrad;
          ctx.beginPath();
          ctx.roundRect(x - 5, capY, w + 10, 12, 5);
          ctx.fill();
          ctx.strokeStyle = '#7DD3FC';
          ctx.lineWidth = 1;
          ctx.stroke();
        };

        drawCandyColumn(p.x - 20, 0, 40, topH, false);
        drawCandyColumn(p.x - 20, botY, 40, botH, true);

        if (!p.bellTaken) {
          drawGoldenBell(ctx, p.x, p.gapY, 10, Math.sin(elapsed * 5 + p.x) * 0.18);
        }
      }

      // Ground snow bank
      const groundGrad = ctx.createLinearGradient(0, H - 24, 0, H);
      groundGrad.addColorStop(0, '#FFFFFF');
      groundGrad.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, H - 24, W, 24);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(0, H - 24, W, 2.5);

      drawSantaSleigh(ctx, sx, sy, Math.max(-0.45, Math.min(0.55, vy * 0.0014)), vy < -50, true);
      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[5/4] rounded-2xl shadow-lg cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Tap or press Space to flap Santa & Rudolph between candy-cane chimneys</p>
    </div>
  );
};
