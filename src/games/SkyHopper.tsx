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
  drawPineTree,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Platform {
  x: number;
  y: number;
  w: number;
  kind: 'solid' | 'moving' | 'cloud' | 'spring';
  vx: number;
  broken?: boolean;
  bounceAnim?: number;
}

interface Coin {
  x: number;
  y: number;
  taken?: boolean;
}

export const SkyHopper: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 420;
    const H = 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let px = W / 2;
    let py = H - 80;
    let vx = 0;
    let vy = -540;
    let targetPointerX: number | null = null;
    const keys: Record<string, boolean> = {};

    let maxClimb = 0;
    let coinBonus = 0;
    let score = 0;
    let elapsed = 0;
    let ended = false;

    const platforms: Platform[] = [];
    const coins: Coin[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 83) % (W - 20)) + 10,
      y: ((i * 59) % (H - 80)) + 10,
      r: 0.8 + (i % 3) * 0.5,
      phase: i * 0.6,
    }));

    const clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i * 97) % W,
      y: (i * 113) % H,
      s: 0.75 + (i % 3) * 0.25,
    }));

    platforms.push({ x: W / 2 - 64, y: H - 40, w: 128, kind: 'solid', vx: 0 });

    let highestY = H - 40;
    const spawnPlatformsUpTo = (limitY: number) => {
      while (highestY > limitY) {
        const gap = 58 + Math.random() * 36;
        highestY -= gap;
        const w = 78;
        const x = 16 + Math.random() * (W - w - 32);
        const r = Math.random();
        const difficulty = Math.min(1, maxClimb / 4000);
        let kind: Platform['kind'] = 'solid';
        if (r < 0.14) kind = 'spring';
        else if (r < 0.34 + difficulty * 0.16) kind = 'moving';
        else if (r < 0.52 + difficulty * 0.18) kind = 'cloud';

        platforms.push({
          x,
          y: highestY,
          w,
          kind,
          vx: kind === 'moving' ? (Math.random() < 0.5 ? 85 : -85) : 0,
        });

        if (Math.random() < 0.34) {
          coins.push({ x: x + w / 2, y: highestY - 26 });
        }
      }
    };

    spawnPlatformsUpTo(-200);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetPointerX = ((e.clientX - rect.left) / rect.width) * W;
    };
    const onPointerLeave = () => {
      targetPointerX = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        keys[e.code] = true;
        targetPointerX = null;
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

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      if (!ended) {
        if (keys.ArrowLeft || keys.KeyA) {
          vx = -315;
        } else if (keys.ArrowRight || keys.KeyD) {
          vx = 315;
        } else if (targetPointerX !== null) {
          const diff = targetPointerX - px;
          vx = Math.max(-360, Math.min(360, diff * 7.5));
        } else {
          vx *= 0.86;
        }

        px += vx * dt;
        if (px < -14) px = W + 14;
        if (px > W + 14) px = -14;

        const prevY = py;
        vy += 1120 * dt;
        py += vy * dt;

        for (const p of platforms) {
          if (p.bounceAnim && p.bounceAnim > 0) p.bounceAnim = Math.max(0, p.bounceAnim - dt * 4);
          if (p.kind === 'moving') {
            p.x += p.vx * dt;
            if (p.x < 10) {
              p.x = 10;
              p.vx = Math.abs(p.vx);
            } else if (p.x + p.w > W - 10) {
              p.x = W - 10 - p.w;
              p.vx = -Math.abs(p.vx);
            }
          }
        }

        if (vy > 0) {
          for (const p of platforms) {
            if (p.broken) continue;
            if (
              prevY + 14 <= p.y + 8 &&
              py + 14 >= p.y &&
              px + 12 >= p.x &&
              px - 12 <= p.x + p.w
            ) {
              if (p.kind === 'spring') {
                vy = -860;
                p.bounceAnim = 1;
                sound.playChime(5);
                addBurst(particles, px, p.y, ['#FDE047', '#D92B2B', '#FFFFFF'], 12, [50, 160]);
                shockwaves.push({ x: px, y: p.y, r: 8, alpha: 0.85, color: '#FDE047' });
                addPopup(popups, px, p.y - 16, 'BOOST!', '#FDE047');
              } else if (p.kind === 'cloud') {
                vy = -560;
                p.broken = true;
                sound.playCrush(0.75);
                addBurst(particles, p.x + p.w / 2, p.y + 4, ['#FFFFFF', '#DBEAFE'], 14, [50, 150]);
              } else {
                vy = -560;
                p.bounceAnim = 0.65;
                sound.playBounce(1.0);
                addBurst(particles, px, p.y, ['#FFFFFF', '#86EFAC'], 6, [30, 90]);
              }
              py = p.y - 14;
              break;
            }
          }
        }

        for (const c of coins) {
          if (!c.taken && Math.hypot(px - c.x, py - c.y) < 25) {
            c.taken = true;
            coinBonus += 50;
            sound.playGlassShatter(4);
            addBurst(particles, c.x, c.y, ['#FDE047', '#F59E0B', '#FFFFFF'], 10, [50, 150]);
            shockwaves.push({ x: c.x, y: c.y, r: 6, alpha: 0.75, color: '#FDE047' });
            addPopup(popups, c.x, c.y - 14, '+50', '#FDE047');
          }
        }

        const threshold = H * 0.42;
        if (py < threshold) {
          const shift = threshold - py;
          py = threshold;
          highestY += shift;
          maxClimb += shift;
          for (const p of platforms) p.y += shift;
          for (const c of coins) c.y += shift;
          for (const cl of clouds) {
            cl.y += shift * 0.25;
            if (cl.y > H + 40) cl.y = -40;
          }
          spawnPlatformsUpTo(-160);
        }

        for (let i = platforms.length - 1; i >= 0; i--) {
          if (platforms[i].y > H + 40) platforms.splice(i, 1);
        }
        for (let i = coins.length - 1; i >= 0; i--) {
          if (coins[i].y > H + 40 || coins[i].taken) coins.splice(i, 1);
        }

        const climbScore = Math.floor(maxClimb * 0.25);
        const total = climbScore + coinBonus;
        if (total !== score) {
          score = total;
          callbacksRef.current.onScoreChange(score, `Height ${Math.floor(maxClimb / 10)}m`);
        }

        if (py > H + 36) {
          ended = true;
          sound.playHit();
          setTimeout(() => {
            callbacksRef.current.onGameOver(
              score,
              `Climbed ${Math.floor(maxClimb / 10)}m high`,
            );
          }, 260);
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      // RENDER — Crisp Alpine Storybook Sky & Detailed Pine/Sled/Cloud Platforms
      ctx.save();
      ctx.scale(dpr, dpr);

      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0A192F');
      sky.addColorStop(0.55, '#16355E');
      sky.addColorStop(1, '#285A8C');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Permanent twinkling starry night sky
      for (const st of stars) {
        ctx.fillStyle = `rgba(255, 253, 240, ${0.85 * (0.5 + 0.5 * Math.sin(elapsed * 2 + st.phase))})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parallax drifting winter night clouds
      for (const cl of clouds) {
        ctx.save();
        ctx.translate(cl.x, cl.y);
        ctx.scale(cl.s, cl.s);
        ctx.fillStyle = 'rgba(203, 213, 225, 0.15)';
        ctx.beginPath();
        ctx.arc(-18, 4, 13, 0, Math.PI * 2);
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.arc(18, 4, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Parallax midnight mountain silhouettes near start
      const mountShift = maxClimb * 0.16;
      if (mountShift < 260) {
        ctx.save();
        ctx.translate(0, mountShift);
        ctx.fillStyle = '#122E50';
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(80, H - 105);
        ctx.lineTo(175, H - 35);
        ctx.lineTo(280, H - 130);
        ctx.lineTo(W, H - 45);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        drawPineTree(ctx, 48, H - 22, 0.9, false);
        drawPineTree(ctx, W - 44, H - 20, 1.0, true);
        ctx.restore();
      }

      // Platforms with handcrafted details & ink outlines
      for (const p of platforms) {
        if (p.broken) continue;
        const dip = p.bounceAnim ? Math.sin(p.bounceAnim * Math.PI) * 4 : 0;
        const pyDraw = p.y + dip;

        if (p.kind === 'solid') {
          // Timber-backed Evergreen Bough with hanging crystal icicles
          ctx.fillStyle = '#6B3618';
          ctx.strokeStyle = '#3B1A06';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(p.x + 2, pyDraw + 7, p.w - 4, 9, 4);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#15803D';
          ctx.strokeStyle = '#064E3B';
          ctx.beginPath();
          ctx.roundRect(p.x, pyDraw + 2, p.w, 10, 5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.roundRect(p.x + 2, pyDraw, p.w - 4, 5, 3);
          ctx.fill();
          // Tiny hanging icicles
          ctx.fillStyle = '#BAE6FD';
          ctx.beginPath();
          ctx.moveTo(p.x + 14, pyDraw + 16);
          ctx.lineTo(p.x + 18, pyDraw + 22);
          ctx.lineTo(p.x + 22, pyDraw + 16);
          ctx.moveTo(p.x + p.w - 22, pyDraw + 16);
          ctx.lineTo(p.x + p.w - 18, pyDraw + 23);
          ctx.lineTo(p.x + p.w - 14, pyDraw + 16);
          ctx.fill();
        } else if (p.kind === 'moving') {
          // Brass-Runner Ice Sled Platform
          ctx.fillStyle = '#0284C7';
          ctx.strokeStyle = '#0C4A6E';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(p.x, pyDraw, p.w, 13, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(p.x + 6, pyDraw + 2, p.w - 12, 4);

          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x + 6, pyDraw + 15);
          ctx.lineTo(p.x + p.w - 6, pyDraw + 15);
          ctx.stroke();
        } else if (p.kind === 'cloud') {
          // Fragile Cracked Snow Puff Cloud
          ctx.fillStyle = '#CBD5E1';
          ctx.beginPath();
          ctx.arc(p.x + 18, pyDraw + 9, 10, 0, Math.PI * 2);
          ctx.arc(p.x + p.w / 2, pyDraw + 7, 13, 0, Math.PI * 2);
          ctx.arc(p.x + p.w - 18, pyDraw + 9, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x + 18, pyDraw + 6, 10, Math.PI * 0.85, Math.PI * 1.9);
          ctx.arc(p.x + p.w / 2, pyDraw + 4, 13, Math.PI * 1.05, Math.PI * 1.95);
          ctx.arc(p.x + p.w - 18, pyDraw + 6, 10, Math.PI * 1.1, Math.PI * 0.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Subtle crack line hinting 1-use break
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x + p.w / 2 - 4, pyDraw + 1);
          ctx.lineTo(p.x + p.w / 2 + 2, pyDraw + 8);
          ctx.stroke();
        } else {
          // Wrapped Gift Platform with Coiled Brass Chimney Spring
          ctx.fillStyle = '#DC2626';
          ctx.strokeStyle = '#7F1D1D';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(p.x, pyDraw + 2, p.w, 13, 5);
          ctx.fill();
          ctx.stroke();

          // Ribbon stripe
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(p.x + p.w / 2 - 5, pyDraw + 2, 10, 13);

          // Brass coil & star pad
          const springH = p.bounceAnim ? 12 : 7;
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(p.x + p.w / 2 - 10, pyDraw + 2);
          ctx.lineTo(p.x + p.w / 2 + 10, pyDraw - springH * 0.4);
          ctx.lineTo(p.x + p.w / 2 - 10, pyDraw - springH * 0.8);
          ctx.stroke();

          ctx.fillStyle = '#FBBF24';
          ctx.strokeStyle = '#78350F';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(p.x + p.w / 2 - 16, pyDraw - springH - 5, 32, 6, 3);
          ctx.fill();
          ctx.stroke();
        }
      }

      for (const c of coins) {
        if (c.taken) continue;
        drawGoldenBell(ctx, c.x, c.y, 10, Math.sin(elapsed * 5 + c.x) * 0.18);
      }

      // Expressive Sculpted Leaping Rudolph (clean ink outline, fluttering scarf, tucked hooves)
      ctx.save();
      ctx.translate(px, py);
      const facing = Math.abs(vx) > 20 ? Math.sign(vx) : 1;
      const airTilt = Math.max(-0.26, Math.min(0.24, vy * 0.00045));
      ctx.scale(facing, 1);
      ctx.rotate(airTilt);

      // Fluttering scarf tail behind
      const scarfWave = Math.sin(elapsed * 14) * 3;
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-10, 2);
      ctx.quadraticCurveTo(-20, 4 + scarfWave, -24, 10 + scarfWave);
      ctx.lineTo(-18, 13 + scarfWave);
      ctx.quadraticCurveTo(-14, 7, -8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Branched antlers
      ctx.strokeStyle = '#572408';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -13);
      ctx.lineTo(-9, -24);
      ctx.moveTo(-7, -19);
      ctx.lineTo(-2, -22);
      ctx.moveTo(5, -13);
      ctx.lineTo(10, -25);
      ctx.moveTo(8, -19);
      ctx.lineTo(13, -22);
      ctx.stroke();

      // Ears
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-12, -10, 5, 2.8, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hooves tucked / stretched based on vertical speed
      const hoofY = vy < 0 ? 11 : 15;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-7, 8);
      ctx.lineTo(-10, hoofY);
      ctx.moveTo(6, 8);
      ctx.lineTo(9, hoofY);
      ctx.stroke();

      // Rounded body & muzzle shading
      const fur = ctx.createLinearGradient(0, -14, 0, 14);
      fur.addColorStop(0, '#B45309');
      fur.addColorStop(1, '#78350F');
      ctx.fillStyle = fur;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-13, -13, 25, 23, 10);
      ctx.fill();
      ctx.stroke();

      // Cream belly patch
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(-1, 5, 7, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Scarf collar + gold jingle bell
      ctx.fillStyle = '#15803D';
      ctx.fillRect(-12, 1, 23, 5);
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(8, 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(1, -5, 3.6, 0, Math.PI * 2);
      ctx.arc(8.5, -5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(2, -5, 1.8, 0, Math.PI * 2);
      ctx.arc(9.5, -5, 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Crisp glossy red Rudolph nose (no garish radial blur)
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(14, -1, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FCA5A5';
      ctx.beginPath();
      ctx.arc(12.8, -2.2, 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    callbacksRef.current.onScoreChange(0, 'Height 0m');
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
        className="w-full max-w-[400px] aspect-[42/52] rounded-2xl shadow-xl cursor-ew-resize touch-none select-none border-2 border-[#C89B4B]"
      />
      <p className="text-xs text-[#476085]">Guide left/right with mouse, touch, or A / D / Arrow keys</p>
    </div>
  );
};
