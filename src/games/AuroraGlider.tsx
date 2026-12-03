import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawNorthPoleSky,
  drawSantaSleigh,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';

interface RingGate {
  x: number;
  y: number;
  r: number;
  passed: boolean;
}

interface Peak {
  x: number;
  h: number;
  w: number;
}

export const AuroraGlider: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 500;
    const H = 420;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let sy = H * 0.45;
    let vy = 0;
    let boosting = false;
    let score = 0;
    let streak = 0;
    let elapsed = 0;
    let ended = false;
    let shake = 0;

    const rings: RingGate[] = [];
    const peaks: Peak[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const trail: { x: number; y: number; alpha: number }[] = [];

    const stars = Array.from({ length: 46 }, () => ({
      x: Math.random() * W,
      y: Math.random() * (H * 0.7),
      r: 0.8 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
    }));

    let nextRingX = 280;
    let nextPeakX = 210;

    const spawnObjects = () => {
      while (nextRingX < W + 260) {
        rings.push({
          x: nextRingX,
          y: 82 + Math.random() * (H - 220),
          r: 34,
          passed: false,
        });
        nextRingX += 195;
      }
      while (nextPeakX < W + 260) {
        peaks.push({
          x: nextPeakX,
          w: 76 + Math.random() * 44,
          h: 68 + Math.random() * 98,
        });
        nextPeakX += 130 + Math.random() * 50;
      }
    };
    spawnObjects();

    const setBoost = (active: boolean) => {
      if (active && !boosting && !ended) {
        sound.playTick();
      }
      boosting = active;
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      setBoost(true);
    };
    const onUp = () => setBoost(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setBoost(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        setBoost(false);
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (!ended) {
        elapsed += dt;
        const speed = Math.min(290, 175 + elapsed * 3.2);

        vy += (boosting ? -760 : 540) * dt;
        vy = Math.max(-320, Math.min(340, vy));
        sy += vy * dt;

        if (sy < 18) {
          sy = 18;
          ended = true;
          shake = 14;
          sound.playHit();
          addBurst(particles, 100, sy, ['#FFFFFF', '#D92B2B', '#FBBF24'], 18);
          setTimeout(() => {
            callbacksRef.current.onGameOver(score, `Flew ${elapsed.toFixed(1)}s through the Aurora`);
          }, 340);
        }

        trail.push({ x: 82, y: sy + 5, alpha: boosting ? 0.9 : 0.45 });
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].x -= speed * dt;
          trail[i].alpha -= dt * 1.9;
          if (trail[i].alpha <= 0) trail.splice(i, 1);
        }

        nextRingX -= speed * dt;
        nextPeakX -= speed * dt;
        for (const r of rings) r.x -= speed * dt;
        for (const p of peaks) p.x -= speed * dt;
        spawnObjects();

        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          if (!r.passed && Math.abs(r.x - 100) < 22 && Math.abs(r.y - sy) <= r.r + 8) {
            r.passed = true;
            streak += 1;
            const pts = 60 + Math.min(5, streak) * 15;
            score += pts;
            sound.playChime(streak - 1);
            sound.playGlassShatter(Math.min(8, streak));
            addBurst(particles, r.x, r.y, ['#FDE047', '#6EE7B7', '#FFFFFF'], 14);
            shockwaves.push({ x: r.x, y: r.y, r: 16, alpha: 0.9, color: '#FDE047' });
            addPopup(popups, r.x, r.y - 20, `+${pts}`, '#FDE047');
            callbacksRef.current.onScoreChange(score, `Aurora Streak ${streak}×`);
          }
          if (r.x < -50) rings.splice(i, 1);
        }

        for (let i = peaks.length - 1; i >= 0; i--) {
          const p = peaks[i];
          const peakTipX = p.x + p.w / 2;
          const peakTipY = H - p.h;
          if (Math.abs(100 - peakTipX) < p.w * 0.35 && sy + 12 > peakTipY + 14) {
            ended = true;
            shake = 16;
            sound.playHit();
            addBurst(particles, 100, sy, ['#FFFFFF', '#D92B2B', '#FBBF24'], 22);
            setTimeout(() => {
              callbacksRef.current.onGameOver(score, `Flew ${elapsed.toFixed(1)}s through the Aurora`);
            }, 340);
          }
          if (p.x + p.w < -45) peaks.splice(i, 1);
        }

        if (sy > H - 14) {
          ended = true;
          shake = 14;
          sound.playHit();
          addBurst(particles, 100, sy, ['#FFFFFF', '#D92B2B'], 18);
          setTimeout(() => {
            callbacksRef.current.onGameOver(score, `Flew ${elapsed.toFixed(1)}s through the Aurora`);
          }, 340);
        }

        const distScore = Math.floor(elapsed * 20);
        if (Math.floor((elapsed - dt) * 20) !== distScore) {
          score += 1;
          callbacksRef.current.onScoreChange(score, `Aurora Streak ${streak}×`);
        }
      }

      if (shake > 0) shake *= 0.84;
      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0.35) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        mountains: false,
        groundY: H - 20,
        moonX: W - 70,
        moonY: 56,
        topColor: '#051A3B',
        midColor: '#0D4B6E',
        botColor: '#1E827C',
      });

      // Animated double aurora curtains
      for (let band = 0; band < 2; band++) {
        const yOff = band * 34;
        const grad = ctx.createLinearGradient(0, 40 + yOff, 0, 175 + yOff);
        grad.addColorStop(0, band === 0 ? 'rgba(52, 211, 153, 0)' : 'rgba(56, 189, 248, 0)');
        grad.addColorStop(0.5, band === 0 ? 'rgba(110, 231, 183, 0.25)' : 'rgba(167, 139, 250, 0.2)');
        grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 75 + yOff);
        ctx.bezierCurveTo(
          W * 0.3,
          25 + yOff + Math.sin(elapsed * 1.4 + band) * 22,
          W * 0.7,
          120 + yOff + Math.cos(elapsed * 1.1 + band) * 22,
          W,
          70 + yOff,
        );
        ctx.lineTo(W, 185 + yOff);
        ctx.lineTo(0, 185 + yOff);
        ctx.closePath();
        ctx.fill();
      }

      // Shimmering aurora hoops (back half)
      for (const r of rings) {
        ctx.strokeStyle = r.passed ? '#FDE047' : 'rgba(110, 231, 183, 0.45)';
        ctx.lineWidth = r.passed ? 4 : 7;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 14, r.r, 0, Math.PI * 0.5, Math.PI * 1.5);
        ctx.stroke();
      }

      // Faceted Alpine peaks with snow caps
      for (const p of peaks) {
        const midX = p.x + p.w / 2;
        const tipY = H - p.h;
        // Left lit face
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.moveTo(p.x, H);
        ctx.lineTo(midX, tipY);
        ctx.lineTo(midX, H);
        ctx.closePath();
        ctx.fill();
        // Right shaded face
        ctx.fillStyle = '#1E3A8A';
        ctx.beginPath();
        ctx.moveTo(midX, tipY);
        ctx.lineTo(p.x + p.w, H);
        ctx.lineTo(midX, H);
        ctx.closePath();
        ctx.fill();
        // Jagged snow cap
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(p.x + p.w * 0.32, H - p.h * 0.64);
        ctx.lineTo(midX, tipY);
        ctx.lineTo(p.x + p.w * 0.68, H - p.h * 0.64);
        ctx.lineTo(midX + 6, H - p.h * 0.58);
        ctx.lineTo(midX, H - p.h * 0.66);
        ctx.lineTo(midX - 6, H - p.h * 0.58);
        ctx.closePath();
        ctx.fill();
      }

      // Stardust sleigh trail
      for (const t of trail) {
        ctx.fillStyle = `rgba(253, 224, 71, ${Math.max(0, t.alpha * 0.7)})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 4 * t.alpha, 0, Math.PI * 2);
        ctx.fill();
      }

      // Detailed Sleigh
      drawSantaSleigh(ctx, 100, sy, Math.max(-0.35, Math.min(0.35, vy * 0.0012)), boosting, true);

      // Aurora hoops (front half)
      for (const r of rings) {
        ctx.strokeStyle = r.passed ? '#FEF08A' : '#6EE7B7';
        ctx.lineWidth = r.passed ? 3 : 5;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, 14, r.r, 0, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.stroke();
      }

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    callbacksRef.current.onScoreChange(0, 'Aurora Streak 0×');
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[50/42] rounded-2xl shadow-lg cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Hold mouse, touch, or Spacebar to soar through aurora rings</p>
    </div>
  );
};
