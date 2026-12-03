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
  drawMoonAndStars,
  drawTopDownElfSprite,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface OrbitItem {
  angle: number;
  ring: 0 | 1;
  type: 'orb' | 'shard';
  pulse: number;
}

export const OrbitDash: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SIZE = 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;

    const CX = SIZE / 2;
    const CY = SIZE / 2;
    const INNER_R = 88;
    const OUTER_R = 164;

    const bgStars = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 89) % (SIZE - 20)) + 10,
      y: ((i * 53) % (SIZE - 20)) + 10,
      r: 0.8 + (i % 3) * 0.55,
      phase: i * 0.7,
    }));

    let playerAngle = -Math.PI / 2;
    let targetRing: 0 | 1 = 1;
    let currentRadius = OUTER_R;
    let angularSpeed = 1.95;
    let score = 0;
    let combo = 1;
    let elapsed = 0;
    let ended = false;
    let shake = 0;

    const trail: { x: number; y: number; alpha: number }[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const items: OrbitItem[] = [];

    for (let i = 0; i < 6; i++) {
      items.push({
        angle: (i * Math.PI * 2) / 6 + 0.5,
        ring: i % 2 === 0 ? 0 : 1,
        type: 'orb',
        pulse: Math.random() * Math.PI * 2,
      });
    }

    let shardTimer = 1.2;
    let orbTimer = 0.7;

    const switchRing = () => {
      if (ended) return;
      targetRing = targetRing === 0 ? 1 : 0;
      sound.playBounce(targetRing === 1 ? 1.25 : 0.9);
      const px = CX + Math.cos(playerAngle) * currentRadius;
      const py = CY + Math.sin(playerAngle) * currentRadius;
      addBurst(particles, px, py, ['#38BDF8', '#FFFFFF'], 8, [40, 120]);
      shockwaves.push({ x: px, y: py, r: 8, alpha: 0.7, color: '#38BDF8' });
    };

    const handlePointerDown = (e: PointerEvent) => {
      e.preventDefault();
      switchRing();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) switchRing();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    let lastTime = performance.now();
    let rafId = 0;

    const normalizeAngleDiff = (a: number, b: number) => {
      let diff = (a - b) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff);
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!ended) {
        elapsed += dt;
        angularSpeed = Math.min(3.75, 1.95 + elapsed * 0.032);
        playerAngle = (playerAngle + angularSpeed * dt) % (Math.PI * 2);

        const desiredR = targetRing === 0 ? INNER_R : OUTER_R;
        currentRadius += (desiredR - currentRadius) * Math.min(1, dt * 18);

        const px = CX + Math.cos(playerAngle) * currentRadius;
        const py = CY + Math.sin(playerAngle) * currentRadius;

        trail.push({ x: px, y: py, alpha: 0.85 });
        if (trail.length > 26) trail.shift();
        for (const t of trail) t.alpha *= 0.91;

        orbTimer -= dt;
        if (orbTimer <= 0 && items.filter((it) => it.type === 'orb').length < 7) {
          orbTimer = Math.max(0.45, 0.85 - elapsed * 0.006);
          const spawnAngle = (playerAngle + Math.PI * (0.65 + Math.random() * 1.1)) % (Math.PI * 2);
          items.push({
            angle: spawnAngle,
            ring: Math.random() < 0.5 ? 0 : 1,
            type: 'orb',
            pulse: 0,
          });
        }

        shardTimer -= dt;
        if (shardTimer <= 0) {
          const maxShards = Math.min(8, 2 + Math.floor(elapsed / 7));
          const currentShards = items.filter((it) => it.type === 'shard');
          if (currentShards.length < maxShards) {
            const spawnAngle = (playerAngle + Math.PI * (0.8 + Math.random() * 0.9)) % (Math.PI * 2);
            const ring: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
            const tooCloseSameSpot = currentShards.some(
              (s) => normalizeAngleDiff(s.angle, spawnAngle) < 0.48,
            );
            if (!tooCloseSameSpot) {
              items.push({ angle: spawnAngle, ring, type: 'shard', pulse: 0 });
            }
          }
          shardTimer = Math.max(0.7, 1.8 - elapsed * 0.02);
        }

        for (let i = items.length - 1; i >= 0; i--) {
          const item = items[i];
          item.pulse += dt * 4.5;
          const itemR = item.ring === 0 ? INNER_R : OUTER_R;
          const ix = CX + Math.cos(item.angle) * itemR;
          const iy = CY + Math.sin(item.angle) * itemR;
          const dist = Math.hypot(px - ix, py - iy);

          if (item.type === 'orb' && dist < 24) {
            items.splice(i, 1);
            const pts = 25 * combo;
            score += pts;
            combo = Math.min(8, combo + 1);
            sound.playGlassShatter(combo - 1);
            addBurst(particles, ix, iy, ['#FDE047', '#F59E0B', '#FFFFFF'], 14, [55, 170]);
            shockwaves.push({ x: ix, y: iy, r: 10, alpha: 0.85, color: '#FDE047' });
            addPopup(popups, ix, iy - 14, `+${pts}`, '#FDE047');
            callbacksRef.current.onScoreChange(score, `Combo ${combo}×`);
          } else if (item.type === 'shard') {
            item.angle = (item.angle - 0.38 * dt + Math.PI * 2) % (Math.PI * 2);
            if (dist < 20) {
              ended = true;
              shake = 18;
              sound.playHit();
              addBurst(particles, px, py, ['#EF4444', '#FDE047', '#FFFFFF'], 28, [70, 230]);
              shockwaves.push({ x: px, y: py, r: 12, alpha: 1, color: '#EF4444' });
              setTimeout(() => {
                callbacksRef.current.onGameOver(
                  score,
                  `Survived ${elapsed.toFixed(1)}s · Peak ${combo}× combo`,
                );
              }, 420);
              break;
            }
          }
        }
      }

      updateEffects(dt, particles, popups, shockwaves);
      if (shake > 0) shake *= 0.85;

      // Render festive North Pole Starlight Orbit
      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0.4) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      const bg = ctx.createRadialGradient(CX, CY, 12, CX, CY, SIZE * 0.78);
      bg.addColorStop(0, '#0B4F9C');
      bg.addColorStop(0.55, '#092B5A');
      bg.addColorStop(1, '#04142E');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, SIZE, SIZE);

      drawMoonAndStars(ctx, SIZE, bgStars, elapsed);

      // Compass ticks around outer orbit
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(elapsed * 0.08);
      for (let t = 0; t < 36; t++) {
        const a = (t * Math.PI * 2) / 36;
        const r1 = OUTER_R + 30;
        const r2 = t % 3 === 0 ? OUTER_R + 40 : OUTER_R + 35;
        ctx.strokeStyle = t % 3 === 0 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(186, 230, 253, 0.16)';
        ctx.lineWidth = t % 3 === 0 ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();

      // Orbital rings
      [INNER_R, OUTER_R].forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(CX, CY, r, 0, Math.PI * 2);
        ctx.strokeStyle = targetRing === idx ? 'rgba(125, 211, 252, 0.65)' : 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = targetRing === idx ? 3 : 1.5;
        ctx.setLineDash([10, 7]);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      // Central North Star core
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate(elapsed * 0.35);
      const starGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
      starGlow.addColorStop(0, '#FEF08A');
      starGlow.addColorStop(0.5, 'rgba(245, 158, 11, 0.45)');
      starGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FEF9C3';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let ray = 0; ray < 8; ray++) {
        const a = (ray * Math.PI) / 4;
        const rad = ray % 2 === 0 ? 28 : 11;
        if (ray === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Golden Bell collectibles & Spiked Crimson Frost-Mines
      for (const item of items) {
        const r = item.ring === 0 ? INNER_R : OUTER_R;
        const ix = CX + Math.cos(item.angle) * r;
        const iy = CY + Math.sin(item.angle) * r;

        if (item.type === 'orb') {
          drawGoldenBell(ctx, ix, iy, 10 + Math.sin(item.pulse) * 1.2, Math.sin(item.pulse) * 0.18);
        } else {
          ctx.save();
          ctx.translate(ix, iy);
          ctx.rotate(item.angle + item.pulse * 0.55);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#D92B2B';
          ctx.beginPath();
          for (let v = 0; v < 8; v++) {
            const a = (v * Math.PI) / 4;
            const rad = v % 2 === 0 ? 13 : 6.5;
            const vx = Math.cos(a) * rad;
            const vy = Math.sin(a) * rad;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Stardust sleigh trail
      for (let i = 0; i < trail.length; i++) {
        const t = trail[i];
        const ratio = (i + 1) / trail.length;
        ctx.fillStyle = `rgba(253, 224, 71, ${t.alpha * 0.45 * ratio})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 10 * ratio, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top-down detailed North Pole Elf runner
      if (!ended) {
        const px = CX + Math.cos(playerAngle) * currentRadius;
        const py = CY + Math.sin(playerAngle) * currentRadius;
        drawTopDownElfSprite(ctx, px, py, playerAngle + Math.PI / 2, 1.08, elapsed);
      }

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, SIZE, SIZE);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    callbacksRef.current.onScoreChange(0, 'Combo 1×');
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="flex flex-col items-center justify-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[460px] aspect-square rounded-2xl shadow-xl cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Tap anywhere or press Space to switch orbits</p>
    </div>
  );
};
