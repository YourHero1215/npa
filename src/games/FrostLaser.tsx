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
  drawSnowmanSprite,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  reflected: boolean;
}

interface Attacker {
  angle: number;
  dist: number;
  fireTimer: number;
}

export const FrostLaser: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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
    const CX = W / 2;
    const CY = H / 2;
    const shieldRadius = 56;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let shieldAngle = -Math.PI / 2;
    let score = 0;
    let deflected = 0;
    let lives = 4;
    let elapsed = 0;
    let spawnCD = 0.8;
    let shake = 0;
    let ended = false;
    let overTimeout: number | undefined;
    const keys = { left: false, right: false };

    const bolts: Bolt[] = [];
    const attackers: Attacker[] = [
      { angle: -0.7, dist: 170, fireTimer: 0.7 },
      { angle: 2.4, dist: 170, fireTimer: 1.4 },
    ];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 30 }, (_, i) => ({
      x: ((i * 71) % (W - 20)) + 10,
      y: ((i * 53) % (H - 20)) + 10,
      r: 0.9 + (i % 3) * 0.45,
      phase: i * 0.5,
    }));

    const aimAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const px = ((clientX - rect.left) / rect.width) * W;
      const py = ((clientY - rect.top) / rect.height) * H;
      shieldAngle = Math.atan2(py - CY, px - CX);
    };

    const onPointerMove = (e: PointerEvent) => aimAt(e.clientX, e.clientY);
    const onPointerDown = (e: PointerEvent) => aimAt(e.clientX, e.clientY);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    callbacksRef.current.onScoreChange(0, 'Shields 4');

    let lastTime = performance.now();
    let rafId = 0;

    const normalizeAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (!ended) {
        elapsed += dt;
        if (keys.left) shieldAngle -= 4.2 * dt;
        if (keys.right) shieldAngle += 4.2 * dt;

        spawnCD -= dt;
        if (spawnCD <= 0 && attackers.length < 4 + Math.floor(elapsed / 12)) {
          attackers.push({
            angle: Math.random() * Math.PI * 2,
            dist: 158 + Math.random() * 24,
            fireTimer: 0.9,
          });
          spawnCD = Math.max(1.2, 2.4 - elapsed * 0.02);
        }

        for (const a of attackers) {
          a.angle += 0.35 * dt;
          a.fireTimer -= dt;
          if (a.fireTimer <= 0) {
            a.fireTimer = Math.max(1.1, 2.3 - elapsed * 0.025);
            const ax = CX + Math.cos(a.angle) * a.dist;
            const ay = CY + Math.sin(a.angle) * a.dist;
            const spd = 145 + Math.min(90, elapsed * 2);
            const dir = Math.atan2(CY - ay, CX - ax);
            bolts.push({ x: ax, y: ay, vx: Math.cos(dir) * spd, vy: Math.sin(dir) * spd, reflected: false });
            sound.playTick();
          }
        }

        for (let bi = bolts.length - 1; bi >= 0; bi--) {
          const b = bolts[bi];
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          const dist = Math.hypot(b.x - CX, b.y - CY);
          if (!b.reflected && dist <= shieldRadius + 8 && dist >= shieldRadius - 12) {
            const ang = Math.atan2(b.y - CY, b.x - CX);
            if (Math.abs(normalizeAngle(ang - shieldAngle)) <= 0.72) {
              b.reflected = true;
              const spd = Math.hypot(b.vx, b.vy) * 1.45;
              b.vx = Math.cos(ang) * spd;
              b.vy = Math.sin(ang) * spd;
              deflected += 1;
              score += 30;
              sound.playGlassShatter(deflected % 8);
              addBurst(particles, b.x, b.y, ['#FDE047', '#38BDF8', '#FFFFFF'], 8, [40, 125]);
              addPopup(popups, b.x, b.y - 10, '+30', '#7DD3FC');
              callbacksRef.current.onScoreChange(score, `Shields ${Math.max(0, lives)}`);
              continue;
            }
          }

          if (b.reflected) {
            for (let ai = attackers.length - 1; ai >= 0; ai--) {
              const a = attackers[ai];
              const ax = CX + Math.cos(a.angle) * a.dist;
              const ay = CY + Math.sin(a.angle) * a.dist;
              if (Math.hypot(b.x - ax, b.y - ay) < 26) {
                attackers.splice(ai, 1);
                bolts.splice(bi, 1);
                score += 80;
                sound.playCrush(1.1);
                addBurst(particles, ax, ay, ['#FFFFFF', '#FDE047', '#38BDF8'], 16, [60, 210]);
                shockwaves.push({ x: ax, y: ay, r: 8, alpha: 0.9, color: '#FDE047' });
                addPopup(popups, ax, ay - 14, '+80 KO!', '#FDE047');
                callbacksRef.current.onScoreChange(score, `Shields ${Math.max(0, lives)}`);
                break;
              }
            }
            if (!bolts[bi]) continue;
          }

          if (!b.reflected && dist < 24) {
            bolts.splice(bi, 1);
            lives -= 1;
            shake = 11;
            sound.playHit();
            addBurst(particles, CX, CY, ['#EF4444', '#FFFFFF'], 14, [60, 190]);
            if (lives <= 0) {
              ended = true;
              overTimeout = window.setTimeout(() => {
                callbacksRef.current.onGameOver(score, `Deflected ${deflected} frost bolts`);
              }, 350);
            }
            callbacksRef.current.onScoreChange(score, `Shields ${Math.max(0, lives)}`);
            continue;
          }

          if (b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30) bolts.splice(bi, 1);
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        mountains: false,
        snowfall: true,
        moonX: W - 44,
        moonY: 42,
        topColor: '#051530',
        midColor: '#0B3568',
        botColor: '#071B36',
      });

      // Subtle shield orbit track
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(CX, CY, shieldRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Core North Star ornament
      const coreGlow = ctx.createRadialGradient(CX, CY, 4, CX, CY, 38);
      coreGlow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      coreGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(CX, CY, 38, 0, Math.PI * 2);
      ctx.fill();

      const coreGrad = ctx.createRadialGradient(CX - 5, CY - 5, 2, CX, CY, 20);
      coreGrad.addColorStop(0, '#FEF9C3');
      coreGrad.addColorStop(0.55, '#F59E0B');
      coreGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(CX, CY, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Rotating golden mirror shield arc with outer glow
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(CX, CY, shieldRadius, shieldAngle - 0.65, shieldAngle + 0.65);
      ctx.stroke();

      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(CX, CY, shieldRadius, shieldAngle - 0.65, shieldAngle + 0.65);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(CX, CY, shieldRadius, shieldAngle - 0.55, shieldAngle + 0.55);
      ctx.stroke();

      // Frost attackers
      for (const a of attackers) {
        const ax = CX + Math.cos(a.angle) * a.dist;
        const ay = CY + Math.sin(a.angle) * a.dist;
        drawSnowmanSprite(ctx, ax, ay + 16, 0.72, false, elapsed * 5);
      }

      // Frost bolts
      for (const b of bolts) {
        ctx.fillStyle = b.reflected ? 'rgba(253, 224, 71, 0.35)' : 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.reflected ? '#FDE047' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.reflected ? 7 : 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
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
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[5/4] rounded-2xl shadow-lg cursor-crosshair touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Rotate your Golden Mirror Shield with mouse or A/D to deflect frost bolts back!</p>
    </div>
  );
};
