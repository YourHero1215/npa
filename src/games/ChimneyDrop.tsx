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
  drawGiftBox,
  drawNorthPoleSky,
  drawPineTree,
  drawSantaSleigh,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';

interface House {
  x: number;
  w: number;
  roofY: number;
  chimneyX: number;
  chimneyW: number;
  delivered: boolean;
  color: string;
  trim: string;
  smokePhase: number;
}

interface GiftDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
}

interface Owl {
  x: number;
  y: number;
  vx: number;
  wing: number;
}

const HOUSE_THEMES = [
  { color: '#C2410C', trim: '#FDBA74' },
  { color: '#15803D', trim: '#86EFAC' },
  { color: '#B91C1C', trim: '#FCA5A5' },
  { color: '#1D4ED8', trim: '#93C5FD' },
];
const GIFT_COLORS = ['#D92B2B', '#128047', '#F59E0B', '#0B7AD1'];

export const ChimneyDrop: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 500;
    const H = 440;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const sleighX = 95;
    let sleighY = 82;
    let score = 0;
    let combo = 0;
    let missed = 0;
    const maxMisses = 5;
    let scrollSpeed = 148;
    let elapsed = 0;
    let ended = false;
    let dropCooldown = 0;
    let shake = 0;

    const houses: House[] = [];
    const drops: GiftDrop[] = [];
    const owls: Owl[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 44 }, () => ({
      x: Math.random() * W,
      y: Math.random() * (H * 0.65),
      r: 0.7 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
    }));

    const bgTrees = Array.from({ length: 9 }, (_, i) => ({
      x: i * 68 + Math.random() * 20,
      scale: 0.65 + Math.random() * 0.4,
    }));

    const snow = Array.from({ length: 50 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1 + Math.random() * 2.2,
      s: 22 + Math.random() * 38,
    }));

    let nextHouseX = 250;
    const spawnHouses = () => {
      while (nextHouseX < W + 260) {
        const w = 100 + Math.random() * 44;
        const roofY = H - (78 + Math.random() * 68);
        const theme = HOUSE_THEMES[Math.floor(Math.random() * HOUSE_THEMES.length)];
        houses.push({
          x: nextHouseX,
          w,
          roofY,
          chimneyX: nextHouseX + w * (0.28 + Math.random() * 0.42),
          chimneyW: 28,
          delivered: false,
          color: theme.color,
          trim: theme.trim,
          smokePhase: Math.random() * Math.PI * 2,
        });
        nextHouseX += w + 56 + Math.random() * 46;
      }
    };
    spawnHouses();

    let owlTimer = 2.4;

    const dropGift = () => {
      if (ended || dropCooldown > 0) return;
      dropCooldown = 0.22;
      sound.playTick();
      drops.push({
        x: sleighX + 4,
        y: sleighY + 16,
        vx: 38,
        vy: 90,
        rot: 0,
        vrot: (Math.random() - 0.5) * 4,
        color: GIFT_COLORS[Math.floor(Math.random() * GIFT_COLORS.length)],
      });
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      dropGift();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        e.preventDefault();
        if (!e.repeat) dropGift();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    let lastTime = performance.now();
    let rafId = 0;
    let overTimeout: number | undefined;

    const updateHud = () => {
      callbacksRef.current.onScoreChange(score, `Combo ${combo}× · Misses ${missed}/${maxMisses}`);
    };
    updateHud();

    const recordMiss = (reason: string, px?: number, py?: number) => {
      if (ended) return;
      missed += 1;
      combo = 0;
      shake = 8;
      sound.playHit();
      if (px !== undefined && py !== undefined) {
        addBurst(particles, px, py, ['#FFFFFF', '#FCA5A5', '#EF4444'], 10);
        addPopup(popups, px, py - 12, reason, '#FCA5A5');
      }
      updateHud();
      if (missed >= maxMisses) {
        ended = true;
        shake = 14;
        overTimeout = window.setTimeout(() => {
          callbacksRef.current.onGameOver(score, `Delivered ${Math.floor(score / 50)} gifts across snowy rooftops`);
        }, 360);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (!ended) {
        elapsed += dt;
        scrollSpeed = Math.min(265, 148 + elapsed * 2.5);
        sleighY = 76 + Math.sin(elapsed * 2.4) * 14;
        if (dropCooldown > 0) dropCooldown -= dt;

        for (const bt of bgTrees) {
          bt.x -= scrollSpeed * 0.25 * dt;
          if (bt.x < -30) bt.x = W + 30;
        }

        nextHouseX -= scrollSpeed * dt;
        for (const h of houses) {
          h.x -= scrollSpeed * dt;
          h.chimneyX -= scrollSpeed * dt;
          h.smokePhase += dt * 3;
        }
        spawnHouses();

        for (let i = houses.length - 1; i >= 0; i--) {
          if (houses[i].x + houses[i].w < -35) {
            if (!houses[i].delivered) {
              recordMiss('HOUSE MISSED!', 40, houses[i].roofY - 20);
            }
            houses.splice(i, 1);
          }
        }

        owlTimer -= dt;
        if (owlTimer <= 0) {
          owlTimer = Math.max(1.5, 3.0 - elapsed * 0.03);
          owls.push({
            x: W + 32,
            y: 128 + Math.random() * 120,
            vx: -(scrollSpeed * 0.85 + 48),
            wing: 0,
          });
        }

        for (let i = owls.length - 1; i >= 0; i--) {
          const o = owls[i];
          o.x += o.vx * dt;
          o.wing += dt * 11;
          if (o.x < -35) owls.splice(i, 1);
        }

        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.vy += 495 * dt;
          d.x += (d.vx - scrollSpeed * 0.14) * dt;
          d.y += d.vy * dt;
          d.rot += d.vrot * dt;

          let hitOwl = false;
          for (let oi = owls.length - 1; oi >= 0; oi--) {
            const o = owls[oi];
            if (Math.hypot(d.x - o.x, d.y - o.y) < 23) {
              owls.splice(oi, 1);
              drops.splice(i, 1);
              recordMiss('OWL BLOCKED!', d.x, d.y);
              hitOwl = true;
              break;
            }
          }
          if (hitOwl) continue;

          let hitChimney = false;
          for (const h of houses) {
            if (
              !h.delivered &&
              d.x >= h.chimneyX - 18 &&
              d.x <= h.chimneyX + h.chimneyW + 18 &&
              d.y >= h.roofY - 34 &&
              d.y <= h.roofY + 8
            ) {
              h.delivered = true;
              combo += 1;
              const pts = 50 + Math.min(6, combo) * 20;
              score += pts;
              shake = 4;
              sound.playGlassShatter(combo);
              sound.playChime(combo - 1);
              const cx = h.chimneyX + h.chimneyW / 2;
              const cy = h.roofY - 26;
              addBurst(particles, cx, cy, ['#FDE047', '#D92B2B', '#128047', '#FFFFFF'], 16);
              shockwaves.push({ x: cx, y: cy, r: 8, alpha: 0.9, color: '#FDE047' });
              addPopup(popups, cx, cy - 12, `+${pts}`, '#FDE047');
              drops.splice(i, 1);
              updateHud();
              hitChimney = true;
              break;
            }
          }
          if (hitChimney) continue;

          // Dropping a present not on a chimney counts as a miss:
          // Check roof collision outside chimney
          let hitRoof = false;
          for (const h of houses) {
            if (
              d.x >= h.x - 8 &&
              d.x <= h.x + h.w + 8 &&
              d.y >= h.roofY - 14
            ) {
              drops.splice(i, 1);
              recordMiss('MISSED CHIMNEY!', d.x, Math.min(d.y, h.roofY + 4));
              hitRoof = true;
              break;
            }
          }
          if (hitRoof) continue;

          // Check ground / bottom snow collision outside chimney
          if (d.y >= H - 35) {
            drops.splice(i, 1);
            recordMiss('MISSED CHIMNEY!', d.x, H - 35);
            continue;
          }
        }
      }

      if (shake > 0) shake *= 0.84;

      for (const fl of snow) {
        fl.y += fl.s * dt;
        fl.x -= scrollSpeed * 0.18 * dt;
        if (fl.y > H) fl.y = -4;
        if (fl.x < 0) fl.x = W;
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0.35) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        mountains: false,
        snowfall: false,
        groundY: H - 70,
        moonX: W - 64,
        moonY: 58,
      });

      // Distant snowy ridge & village pines
      ctx.fillStyle = '#BFE3F7';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.quadraticCurveTo(W * 0.28, H - 96, W * 0.62, H - 62);
      ctx.quadraticCurveTo(W * 0.85, H - 38, W, H - 76);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      for (const bt of bgTrees) {
        drawPineTree(ctx, bt.x, H - 64, bt.scale, false);
      }

      // Houses with detailed brick chimneys, smoke puffs & eaves
      for (const h of houses) {
        // Chimney smoke puffs
        for (let sm = 0; sm < 3; sm++) {
          const t = (h.smokePhase + sm * 2.1) % 6.28;
          const sy = h.roofY - 36 - t * 6.5;
          const sx = h.chimneyX + h.chimneyW / 2 - t * 3 + Math.sin(t * 2) * 3;
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, 0.55 - t * 0.08)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 4 + t * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Chimney
        ctx.fillStyle = h.delivered ? '#128047' : '#991B1B';
        ctx.fillRect(h.chimneyX, h.roofY - 30, h.chimneyW, 32);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(h.chimneyX + 2, h.roofY - 22, h.chimneyW - 4, 5);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(h.chimneyX - 4, h.roofY - 33, h.chimneyW + 8, 7, 3);
        ctx.fill();

        // Target indicator chevron above undelivered chimney
        if (!h.delivered) {
          ctx.fillStyle = '#FDE047';
          const bounce = Math.sin(elapsed * 6) * 3;
          ctx.beginPath();
          ctx.moveTo(h.chimneyX + h.chimneyW / 2 - 6, h.roofY - 46 + bounce);
          ctx.lineTo(h.chimneyX + h.chimneyW / 2 + 6, h.roofY - 46 + bounce);
          ctx.lineTo(h.chimneyX + h.chimneyW / 2, h.roofY - 38 + bounce);
          ctx.closePath();
          ctx.fill();
        }

        // House body
        ctx.fillStyle = h.color;
        ctx.fillRect(h.x, h.roofY, h.w, H - h.roofY);

        // Snow-covered pitched gable
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.moveTo(h.x - 10, h.roofY + 5);
        ctx.lineTo(h.x + h.w / 2, h.roofY - 26);
        ctx.lineTo(h.x + h.w + 10, h.roofY + 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(h.x - 10, h.roofY + 3);
        ctx.lineTo(h.x + h.w / 2, h.roofY - 28);
        ctx.lineTo(h.x + h.w + 10, h.roofY + 3);
        ctx.lineTo(h.x + h.w + 4, h.roofY + 8);
        ctx.lineTo(h.x + h.w / 2, h.roofY - 20);
        ctx.lineTo(h.x - 4, h.roofY + 8);
        ctx.closePath();
        ctx.fill();

        // Warm paned windows
        const winPositions = [h.x + 16, h.x + h.w - 36];
        for (const wx of winPositions) {
          ctx.fillStyle = h.delivered ? '#FEF08A' : '#FBBF24';
          ctx.beginPath();
          ctx.roundRect(wx, h.roofY + 18, 20, 22, 3);
          ctx.fill();
          ctx.strokeStyle = h.trim;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(wx + 10, h.roofY + 18);
          ctx.lineTo(wx + 10, h.roofY + 40);
          ctx.moveTo(wx, h.roofY + 29);
          ctx.lineTo(wx + 20, h.roofY + 29);
          ctx.stroke();
        }
      }

      // Detailed Snow Owls
      for (const o of owls) {
        ctx.save();
        ctx.translate(o.x, o.y);
        // Wing behind
        const flap = Math.sin(o.wing) * 14;
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.moveTo(-6, -2);
        ctx.quadraticCurveTo(4, -18 - flap, 14, -4);
        ctx.closePath();
        ctx.fill();
        // Body
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Eyes + beak
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(-6, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#15294B';
        ctx.beginPath();
        ctx.arc(-6.5, -2, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-13, 0);
        ctx.lineTo(-19, 2);
        ctx.lineTo(-13, 4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 3D Gifts
      for (const d of drops) {
        drawGiftBox(ctx, d.x, d.y, 20, d.color, '#FDE047', d.rot);
      }

      // Detailed Sleigh + Rudolph
      drawSantaSleigh(ctx, sleighX, sleighY, Math.cos(elapsed * 2.4) * 0.08, false, true);

      // Foreground Snowflakes
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      for (const fl of snow) {
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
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
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[50/44] rounded-2xl shadow-lg cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">
        Tap or Space to drop gifts into chimneys. Missed chimneys &amp; skipped houses count as misses!
      </p>
    </div>
  );
};
