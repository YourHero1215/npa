import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawCandyCanePaddle,
  drawEffects,
  drawGiftBox,
  drawNorthPoleSky,
  drawPineTree,
  drawSnowmanSprite,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Puck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  charged: boolean;
}

interface IceShield {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
}

export const SnowmanBouncer: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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

    let paddleX = W / 2;
    const paddleW = 92;
    const paddleY = H - 30;
    let targetX = W / 2;
    let bossX = W / 2;
    let bossDir = 1;
    let bossHp = 4;
    let bossMaxHp = 4;
    let wave = 1;
    let lives = 3;
    let score = 0;
    let combo = 0;
    let elapsed = 0;
    let shake = 0;
    let ended = false;
    let awaitingLaunch = true;
    let launchAngle = 0.48;
    let overTimeout: number | undefined;
    const keys = { left: false, right: false };

    let pucks: Puck[] = [{ x: W / 2, y: paddleY - 17, vx: 0, vy: 0, r: 9, charged: true }];
    let shields: IceShield[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 73) % (W - 20)) + 10,
      y: ((i * 39) % 150) + 10,
      r: 0.9 + (i % 3) * 0.45,
      phase: i * 0.5,
    }));

    const buildWave = (w: number) => {
      shields = [];
      const count = Math.min(7, 4 + w);
      const bw = 54;
      const gap = 8;
      const totalW = count * bw + (count - 1) * gap;
      const startX = (W - totalW) / 2;
      for (let i = 0; i < count; i++) {
        const hp = w >= 3 && i % 2 === 0 ? 2 : 1;
        shields.push({ x: startX + i * (bw + gap), y: 110, w: bw, h: 16, hp, maxHp: hp });
      }
      bossMaxHp = 3 + w;
      bossHp = bossMaxHp;
    };
    buildWave(1);

    const setFromClientX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      targetX = Math.max(paddleW / 2 + 8, Math.min(W - paddleW / 2 - 8, ((clientX - rect.left) / rect.width) * W));
    };

    const launchPuck = () => {
      if (!awaitingLaunch || ended) return;
      awaitingLaunch = false;
      const spd = 278 + Math.min(80, (wave - 1) * 14);
      const dir = keys.left ? -0.45 : keys.right ? 0.45 : launchAngle;
      const b = pucks[0] || { x: paddleX, y: paddleY - 17, vx: 0, vy: 0, r: 9, charged: true };
      b.x = paddleX;
      b.y = paddleY - 9 - b.r;
      b.vx = Math.sin(dir) * spd;
      b.vy = -Math.cos(dir) * spd;
      b.charged = true;
      pucks = [b];
      sound.playBounce(1.2);
      addBurst(particles, b.x, b.y, ['#FEF08A', '#7DD3FC', '#FFFFFF'], 10, [40, 125]);
    };

    const onPointerMove = (e: PointerEvent) => setFromClientX(e.clientX);
    const onPointerDown = (e: PointerEvent) => setFromClientX(e.clientX);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat && awaitingLaunch) launchPuck();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    callbacksRef.current.onScoreChange(0, `Wave 1 · Lives ${lives}`);

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (!ended) {
        elapsed += dt;
        if (keys.left) targetX -= 390 * dt;
        if (keys.right) targetX += 390 * dt;
        targetX = Math.max(paddleW / 2 + 8, Math.min(W - paddleW / 2 - 8, targetX));
        paddleX += (targetX - paddleX) * Math.min(1, dt * 18);

        // Move Yeti Snowman Boss
        const bossSpeed = 88 + wave * 24;
        bossX += bossDir * bossSpeed * dt;
        if (bossX > W - 54) {
          bossX = W - 54;
          bossDir = -1;
        } else if (bossX < 54) {
          bossX = 54;
          bossDir = 1;
        }

        if (awaitingLaunch) {
          const b = pucks[0];
          if (b) {
            b.x = paddleX;
            b.y = paddleY - 9 - b.r;
            b.vx = 0;
            b.vy = 0;
          }
          launchAngle = Math.sin(elapsed * 2.1) * 0.52;
        }

        for (let pi = pucks.length - 1; pi >= 0; pi--) {
          if (awaitingLaunch) continue;
          const b = pucks[pi];
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x - b.r < 10) {
            b.x = 10 + b.r;
            b.vx = Math.abs(b.vx);
            sound.playBounce(0.95);
          } else if (b.x + b.r > W - 10) {
            b.x = W - 10 - b.r;
            b.vx = -Math.abs(b.vx);
            sound.playBounce(0.95);
          }
          if (b.y - b.r < 12) {
            b.y = 12 + b.r;
            b.vy = Math.abs(b.vy);
            sound.playBounce(1.0);
          }

          // Candy-cane paddle collision
          if (
            b.vy > 0 &&
            b.y + b.r >= paddleY - 8 &&
            b.y - b.r <= paddleY + 8 &&
            b.x >= paddleX - paddleW / 2 - 8 &&
            b.x <= paddleX + paddleW / 2 + 8
          ) {
            const offset = (b.x - paddleX) / (paddleW / 2);
            const speed = Math.min(410, Math.hypot(b.vx, b.vy) + 9);
            const angle = offset * 1.05;
            b.vx = Math.sin(angle) * speed;
            b.vy = -Math.cos(angle) * speed;
            b.y = paddleY - 9 - b.r;
            b.charged = true;
            combo += 1;
            score += 15;
            sound.playBounce(1.15);
            addBurst(particles, b.x, paddleY - 8, ['#FFFFFF', '#D92B2B', '#FDE047'], 7, [35, 110]);
            callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
          }

          // Ice shields collision
          for (let si = shields.length - 1; si >= 0; si--) {
            const s = shields[si];
            if (b.x + b.r > s.x && b.x - b.r < s.x + s.w && b.y + b.r > s.y && b.y - b.r < s.y + s.h) {
              b.vy = -b.vy;
              s.hp -= 1;
              sound.playGlassShatter(combo);
              addBurst(particles, s.x + s.w / 2, s.y + s.h / 2, ['#BAE6FD', '#FFFFFF', '#38BDF8'], 10, [50, 150]);
              if (s.hp <= 0) {
                shields.splice(si, 1);
                score += 45;
                addPopup(popups, s.x + s.w / 2, s.y, '+45', '#BAE6FD');
              } else {
                score += 20;
              }
              callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
              break;
            }
          }

          // Boss collision (from any direction)
          const bdx = b.x - bossX;
          const bdy = b.y - 62;
          const bDist = Math.hypot(bdx, bdy);
          const hitRadius = 30 + b.r;
          if (bDist < hitRadius) {
            const nx = bDist > 0.001 ? bdx / bDist : 0;
            const ny = bDist > 0.001 ? bdy / bDist : 1;
            b.x = bossX + nx * (hitRadius + 2);
            b.y = 62 + ny * (hitRadius + 2);
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 2 * vn * nx;
              b.vy -= 2 * vn * ny;
            } else {
              b.vx = nx * Math.max(160, Math.hypot(b.vx, b.vy));
              b.vy = ny * Math.max(160, Math.hypot(b.vx, b.vy));
            }
            b.vx += bossDir * 24;
            bossHp -= 1;
            shake = 7;
            sound.playCrush(1.1);
            addBurst(particles, bossX, 62, ['#FDE047', '#A78BFA', '#FFFFFF'], 14, [70, 200]);
            shockwaves.push({ x: bossX, y: 62, r: 8, alpha: 0.9, color: '#A78BFA' });
            if (bossHp <= 0) {
              const bonus = 140 + wave * 40;
              score += bonus;
              wave += 1;
              sound.playFanfare();
              addPopup(popups, bossX, 42, `WAVE ${wave} · +${bonus}`, '#FDE047');
              buildWave(wave);
              awaitingLaunch = true;
              pucks = [{ x: paddleX, y: paddleY - 18, vx: 0, vy: 0, r: 9, charged: true }];
              callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
              break;
            } else {
              score += 70;
              addPopup(popups, bossX, 42, '+70 HIT!', '#FDE047');
            }
            callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
          }

          // Missed bottom
          if (b.y - b.r > H + 12) {
            pucks.splice(pi, 1);
            if (pucks.length === 0) {
              lives -= 1;
              combo = 0;
              shake = 9;
              sound.playHit();
              if (lives <= 0) {
                ended = true;
                overTimeout = window.setTimeout(() => {
                  callbacksRef.current.onGameOver(score, `Reached Wave ${wave} against Yeti Frost Bosses`);
                }, 360);
              } else {
                awaitingLaunch = true;
                pucks = [{ x: paddleX, y: paddleY - 18, vx: 0, vy: 0, r: 9, charged: true }];
                callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
              }
            }
          }
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { groundY: H - 14, moonX: 48, moonY: 42 });
      drawPineTree(ctx, 34, H - 16, 0.9, true);
      drawPineTree(ctx, W - 34, H - 16, 0.9, false);

      // Boss Snowman Yeti
      drawSnowmanSprite(ctx, bossX, 82, 1.05, true, elapsed * 5);
      // Boss HP bar
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(bossX - 30, 18, 60, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#A78BFA';
      ctx.beginPath();
      ctx.roundRect(bossX - 29, 19, 58 * Math.max(0, bossHp / bossMaxHp), 6, 3);
      ctx.fill();

      // Ice Shields
      for (const s of shields) {
        const g = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
        g.addColorStop(0, s.hp > 1 ? '#7DD3FC' : '#E0F2FE');
        g.addColorStop(1, s.hp > 1 ? '#0284C7' : '#38BDF8');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(s.x, s.y, s.w, s.h, 5);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Candy-cane paddle
      drawCandyCanePaddle(ctx, paddleX - paddleW / 2, paddleY - 7, paddleW, 14);

      // Pucks
      for (const b of pucks) {
        if (b.charged) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * 1.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      if (awaitingLaunch && !ended && pucks[0]) {
        const b = pucks[0];
        const aimDir = keys.left ? -0.45 : keys.right ? 0.45 : launchAngle;
        const ax = b.x + Math.sin(aimDir) * 52;
        const ay = b.y - Math.cos(aimDir) * 52;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(ax, ay);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(ax, ay, 3.5, 0, Math.PI * 2);
        ctx.fill();

        const pulse = 0.72 + 0.28 * Math.sin(elapsed * 5.5);
        ctx.globalAlpha = pulse;
        ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillText('PRESS ↑ TO LAUNCH', W / 2 + 1, paddleY - 68 + 1);
        ctx.fillStyle = '#FEF08A';
        ctx.fillText('PRESS ↑ TO LAUNCH', W / 2, paddleY - 68);
        ctx.restore();
      }

      drawGiftBox(ctx, 22, H - 16, 16, '#D92B2B', '#FDE047', 0);
      drawGiftBox(ctx, W - 22, H - 16, 16, '#128047', '#FDE047', 0);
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
        className="w-full max-w-[500px] aspect-[5/4] rounded-2xl shadow-lg cursor-ew-resize touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Slide your paddle with mouse or A / D / Arrows · Press ↑ Up Arrow to launch</p>
    </div>
  );
};
