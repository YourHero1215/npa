import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawPineTree,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: { x: number; y: number }[];
}

interface Goblin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  isArmored: boolean;
  phase: number;
}

export const ToyTurret: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const SIZE = 460;
    const CX = SIZE / 2;
    const CY = SIZE / 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = SIZE * dpr;
    canvas.height = SIZE * dpr;

    let aimAngle = -Math.PI / 2;
    let firing = false;
    let fireCd = 0;
    let recoil = 0;
    let shake = 0;
    let score = 0;
    let gateHp = 5;
    let elapsed = 0;
    let spawnTimer = 0.7;
    let ended = false;

    const bolts: Bolt[] = [];
    const goblins: Goblin[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const updateHud = () => {
      callbacksRef.current.onScoreChange(score, `HP ${gateHp}/5`);
    };
    updateHud();

    const updateAim = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * SIZE;
      const my = ((e.clientY - rect.top) / rect.height) * SIZE;
      aimAngle = Math.atan2(my - CY, mx - CX);
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      updateAim(e);
      firing = true;
    };
    const onUp = () => {
      firing = false;
    };

    canvas.addEventListener('pointermove', updateAim);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);

    let lastTime = performance.now();
    let rafId = 0;

    const drawGoblin = (g: Goblin) => {
      ctx.save();
      ctx.translate(g.x, g.y + Math.sin(elapsed * 8 + g.phase) * 2);
      const scale = g.isArmored ? 1.24 : 1;
      ctx.scale(scale, scale);

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Shaded cloak body
      const cloakGrad = ctx.createLinearGradient(-10, -2, 10, 13);
      cloakGrad.addColorStop(0, g.isArmored ? '#8B5CF6' : '#16A34A');
      cloakGrad.addColorStop(1, g.isArmored ? '#4C1D95' : '#065F46');
      ctx.fillStyle = cloakGrad;
      ctx.beginPath();
      ctx.roundRect(-10, -2, 20, 15, 6);
      ctx.fill();
      ctx.strokeStyle = g.isArmored ? '#C4B5FD' : '#86EFAC';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Shaded Head
      const headGrad = ctx.createRadialGradient(-3, -9, 1.5, 0, -6, 9.5);
      headGrad.addColorStop(0, g.isArmored ? '#A78BFA' : '#4ADE80');
      headGrad.addColorStop(1, g.isArmored ? '#5B21B6' : '#15803D');
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.arc(0, -6, 9, 0, Math.PI * 2);
      ctx.fill();

      // Pointed ears
      ctx.beginPath();
      ctx.moveTo(-8, -7);
      ctx.lineTo(-15, -11);
      ctx.lineTo(-7, -3);
      ctx.moveTo(8, -7);
      ctx.lineTo(15, -11);
      ctx.lineTo(7, -3);
      ctx.fill();

      // Glowing mischievous eyes
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(-3.5, -7, 2.2, 0, Math.PI * 2);
      ctx.arc(3.5, -7, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Helmet / horns
      if (g.isArmored) {
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(-6, -13);
        ctx.lineTo(-9, -21);
        ctx.lineTo(-2, -14);
        ctx.moveTo(6, -13);
        ctx.lineTo(9, -21);
        ctx.lineTo(2, -14);
        ctx.fill();
      } else {
        ctx.fillStyle = '#D92B2B';
        ctx.beginPath();
        ctx.moveTo(-8, -12);
        ctx.lineTo(0, -22);
        ctx.lineTo(8, -12);
        ctx.closePath();
        ctx.fill();
      }

      if (g.maxHp > 1) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.fillRect(-12, -26, 24, 4);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-11, -25, (22 * g.hp) / g.maxHp, 2);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (recoil > 0) recoil = Math.max(0, recoil - dt * 36);
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (!ended) {
        elapsed += dt;
        if (fireCd > 0) fireCd -= dt;
        if (firing && fireCd <= 0) {
          fireCd = 0.16;
          recoil = 6;
          const bx = CX + Math.cos(aimAngle) * 28;
          const by = CY + Math.sin(aimAngle) * 28;
          bolts.push({
            x: bx,
            y: by,
            vx: Math.cos(aimAngle) * 450,
            vy: Math.sin(aimAngle) * 450,
            trail: [],
          });
          addBurst(particles, bx, by, ['#FDE047', '#FFFFFF'], 4, [30, 85]);
          sound.playTick();
        }

        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = Math.max(0.42, 1.25 - elapsed * 0.015);
          const angle = Math.random() * Math.PI * 2;
          const dist = SIZE * 0.6;
          const gx = CX + Math.cos(angle) * dist;
          const gy = CY + Math.sin(angle) * dist;
          const spd = 52 + Math.min(85, elapsed * 1.8);
          const isArmored = elapsed > 10 && Math.random() < 0.28;
          goblins.push({
            x: gx,
            y: gy,
            vx: -Math.cos(angle) * spd,
            vy: -Math.sin(angle) * spd,
            hp: isArmored ? 2 : 1,
            maxHp: isArmored ? 2 : 1,
            isArmored,
            phase: Math.random() * 6,
          });
        }

        for (let i = bolts.length - 1; i >= 0; i--) {
          const b = bolts[i];
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 6) b.trail.shift();
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          let used = false;
          for (let gi = goblins.length - 1; gi >= 0; gi--) {
            const g = goblins[gi];
            const hitR = g.isArmored ? 21 : 17;
            if (Math.hypot(b.x - g.x, b.y - g.y) < hitR) {
              g.hp -= 1;
              used = true;
              addBurst(particles, b.x, b.y, ['#FDE047', '#FFFFFF'], 6, [40, 120]);
              if (g.hp <= 0) {
                const pts = g.isArmored ? 75 : 45;
                score += pts;
                sound.playCrush(0.85);
                addBurst(
                  particles,
                  g.x,
                  g.y,
                  g.isArmored ? ['#A855F7', '#FDE047', '#FFFFFF'] : ['#16A34A', '#D92B2B', '#FDE047'],
                  14,
                  [65, 190],
                );
                shockwaves.push({ x: g.x, y: g.y, r: 6, alpha: 0.75, color: '#FDE047' });
                addPopup(popups, g.x, g.y - 16, `+${pts}`, '#FDE047');
                goblins.splice(gi, 1);
                updateHud();
              } else {
                sound.playBounce(0.8);
              }
              break;
            }
          }
          if (used || b.x < -10 || b.x > SIZE + 10 || b.y < -10 || b.y > SIZE + 10) {
            bolts.splice(i, 1);
          }
        }

        for (let i = goblins.length - 1; i >= 0; i--) {
          const g = goblins[i];
          g.x += g.vx * dt;
          g.y += g.vy * dt;
          if (Math.hypot(g.x - CX, g.y - CY) < 32) {
            gateHp -= 1;
            shake = 7;
            sound.playHit();
            addBurst(particles, g.x, g.y, ['#D92B2B', '#FCA5A5', '#FFFFFF'], 16, [60, 190]);
            shockwaves.push({ x: CX, y: CY, r: 22, alpha: 0.9, color: '#EF4444' });
            addPopup(popups, CX, CY - 34, '-1 HP', '#FCA5A5');
            goblins.splice(i, 1);
            updateHud();
            if (gateHp <= 0) {
              ended = true;
              setTimeout(() => {
                callbacksRef.current.onGameOver(score, `Defended the Toyshop for ${elapsed.toFixed(1)}s`);
              }, 320);
              break;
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

      // Frosted courtyard radial backdrop
      const bg = ctx.createRadialGradient(CX, CY, 25, CX, CY, SIZE * 0.72);
      bg.addColorStop(0, '#1E64A8');
      bg.addColorStop(1, '#092B5A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Courtyard cobble rings & compass spokes
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
      ctx.lineWidth = 1.5;
      [75, 135, 195].forEach((r) => {
        ctx.beginPath();
        ctx.arc(CX, CY, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(CX + Math.cos(a) * 40, CY + Math.sin(a) * 40);
        ctx.lineTo(CX + Math.cos(a) * 230, CY + Math.sin(a) * 230);
        ctx.stroke();
      }

      // Corner decorated trees
      drawPineTree(ctx, 32, 48, 0.72, true);
      drawPineTree(ctx, SIZE - 32, 48, 0.72, true);
      drawPineTree(ctx, 32, SIZE - 24, 0.72, true);
      drawPineTree(ctx, SIZE - 32, SIZE - 24, 0.72, true);

      // Aim reticle line
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(aimAngle) * 34, CY + Math.sin(aimAngle) * 34);
      ctx.lineTo(CX + Math.cos(aimAngle) * 140, CY + Math.sin(aimAngle) * 140);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass gear ring around turret
      ctx.fillStyle = '#F59E0B';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + elapsed * 0.4;
        ctx.save();
        ctx.translate(CX + Math.cos(a) * 27, CY + Math.sin(a) * 27);
        ctx.rotate(a);
        ctx.fillRect(-3, -4, 6, 8);
        ctx.restore();
      }

      // Candy-cane twin barrel
      ctx.save();
      ctx.translate(CX - Math.cos(aimAngle) * recoil, CY - Math.sin(aimAngle) * recoil);
      ctx.rotate(aimAngle);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(6, -9, 28, 18, 5);
      ctx.fill();
      ctx.fillStyle = '#D92B2B';
      ctx.fillRect(12, -9, 6, 18);
      ctx.fillRect(24, -9, 6, 18);
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(6, -9, 28, 18);
      ctx.restore();

      // Peppermint turret dome with 3D radial shading & specular gleam
      const domeGrad = ctx.createRadialGradient(CX - 7, CY - 7, 3, CX, CY, 24);
      domeGrad.addColorStop(0, '#F87171');
      domeGrad.addColorStop(0.55, '#D92B2B');
      domeGrad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(CX, CY, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(CX, CY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(CX - 2, CY - 2, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Star-bolts
      for (const b of bolts) {
        for (let t = 0; t < b.trail.length; t++) {
          const pt = b.trail[t];
          ctx.fillStyle = `rgba(253, 224, 71, ${(t / b.trail.length) * 0.55})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2 + (t / b.trail.length) * 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const g of goblins) drawGoblin(g);

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, SIZE, SIZE);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointermove', updateAim);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[460px] aspect-square rounded-2xl shadow-lg cursor-crosshair touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Aim & hold click or touch to fire the Peppermint Cannon</p>
    </div>
  );
};
