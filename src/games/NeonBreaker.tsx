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
  drawNorthPoleSky,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  dark: string;
  explosive?: boolean;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  trail: { x: number; y: number }[];
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'multi' | 'wide';
}

const BRICK_THEMES = [
  { color: '#D92B2B', dark: '#991B1B' },
  { color: '#F59E0B', dark: '#B45309' },
  { color: '#128047', dark: '#065F46' },
  { color: '#0B7AD1', dark: '#1E3A8A' },
  { color: '#7C3AED', dark: '#4C1D95' },
];

export const NeonBreaker: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 480;
    const H = 500;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let paddleW = 96;
    const paddleH = 16;
    let paddleX = (W - paddleW) / 2;
    const paddleY = H - 34;
    let wideTimer = 0;

    let lives = 3;
    let wave = 1;
    let score = 0;
    let elapsed = 0;
    let shake = 0;
    let ended = false;
    let awaitingLaunch = true;
    let launchAngle = -0.35;

    const keys: Record<string, boolean> = {};
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const powerUps: PowerUp[] = [];
    let bricks: Brick[] = [];

    const stars = Array.from({ length: 36 }, (_, i) => ({
      x: ((i * 83) % (W - 20)) + 10,
      y: ((i * 47) % (H * 0.7)) + 10,
      r: 0.8 + (i % 3) * 0.5,
      phase: i * 0.6,
    }));

    const buildWave = (waveNum: number) => {
      bricks = [];
      const cols = 8;
      const rows = Math.min(6, 4 + Math.floor(waveNum / 2));
      const pad = 8;
      const marginX = 24;
      const bw = (W - marginX * 2 - pad * (cols - 1)) / cols;
      const bh = 22;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const isArmored = (r === 0 && waveNum >= 1) || (waveNum >= 2 && (r + c) % 5 === 0);
          const isExplosive = !isArmored && Math.random() < 0.12;
          const hp = isArmored ? 2 : 1;
          const theme = BRICK_THEMES[r % BRICK_THEMES.length];
          bricks.push({
            x: marginX + c * (bw + pad),
            y: 52 + r * (bh + pad),
            w: bw,
            h: bh,
            hp,
            maxHp: hp,
            color: isExplosive ? '#F59E0B' : theme.color,
            dark: isExplosive ? '#92400E' : theme.dark,
            explosive: isExplosive,
          });
        }
      }
    };

    const resetBall = (): Ball => {
      return {
        x: paddleX + paddleW / 2,
        y: paddleY - 9,
        vx: 0,
        vy: 0,
        r: 8,
        trail: [],
      };
    };

    buildWave(wave);
    let balls: Ball[] = [resetBall()];

    const updateHud = () => {
      callbacksRef.current.onScoreChange(score, `Wave ${wave} · Lives ${lives}`);
    };
    updateHud();

    const setPaddleFromClientX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const relX = ((clientX - rect.left) / rect.width) * W;
      paddleX = Math.max(8, Math.min(W - paddleW - 8, relX - paddleW / 2));
    };

    const launchBall = () => {
      if (!awaitingLaunch || ended) return;
      awaitingLaunch = false;
      const spd = Math.min(410, 315 + wave * 18);
      const dir = keys.ArrowLeft || keys.KeyA ? -0.45 : keys.ArrowRight || keys.KeyD ? 0.45 : launchAngle;
      const b = balls[0] || resetBall();
      b.x = paddleX + paddleW / 2;
      b.y = paddleY - b.r - 1;
      b.vx = Math.sin(dir) * spd;
      b.vy = -Math.cos(dir) * spd;
      b.trail = [];
      balls = [b];
      sound.playBounce(1.2);
      addBurst(particles, b.x, b.y, ['#FEF08A', '#7DD3FC', '#FFFFFF'], 10, [40, 125]);
    };

    const onPointerMove = (e: PointerEvent) => setPaddleFromClientX(e.clientX);
    const onPointerDown = (e: PointerEvent) => setPaddleFromClientX(e.clientX);
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        keys[e.code] = true;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat && awaitingLaunch) launchBall();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let lastTime = performance.now();
    let rafId = 0;

    const destroyBrick = (startIdx: number) => {
      const initial = bricks[startIdx];
      if (!initial) return;

      const queue: Brick[] = [initial];
      const visited = new Set<Brick>();
      let scoreChanged = false;
      let crushedCount = 0;

      while (queue.length > 0) {
        const b = queue.shift()!;
        if (visited.has(b)) continue;
        const currentIdx = bricks.indexOf(b);
        if (currentIdx === -1) continue;

        b.hp -= 1;
        if (b.hp <= 0) {
          visited.add(b);
          crushedCount += 1;
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;
          addBurst(
            particles,
            cx,
            cy,
            b.explosive ? ['#FDE047', '#F97316', '#FFFFFF'] : [b.color, '#FFFFFF', '#BAE6FD'],
            b.explosive ? 16 : 10,
            [60, 195],
          );
          shockwaves.push({
            x: cx,
            y: cy,
            r: 8,
            alpha: b.explosive ? 0.95 : 0.6,
            color: b.explosive ? '#FDE047' : '#FFFFFF',
          });
          const pts = b.explosive ? 60 : b.maxHp > 1 ? 45 : 25;
          score += pts;
          scoreChanged = true;
          addPopup(popups, cx, cy - 8, `+${pts}`, b.explosive ? '#FDE047' : '#FFFFFF');

          if (b.explosive) {
            shake = Math.min(18, shake + 9);
          } else {
            shake = Math.min(10, shake + 3);
          }

          if (Math.random() < 0.16 && powerUps.length < 3) {
            powerUps.push({
              x: cx,
              y: cy,
              vy: 135,
              kind: Math.random() < 0.55 ? 'multi' : 'wide',
            });
          }

          bricks.splice(currentIdx, 1);

          if (b.explosive) {
            for (const nb of bricks) {
              if (!visited.has(nb)) {
                const dist = Math.hypot(nb.x + nb.w / 2 - cx, nb.y + nb.h / 2 - cy);
                if (dist < 90) {
                  queue.push(nb);
                }
              }
            }
          }
        } else {
          sound.playCrush(0.6);
          addBurst(particles, b.x + b.w / 2, b.y + b.h / 2, ['#E0F2FE', '#FFFFFF'], 5, [40, 110]);
        }
      }

      if (crushedCount > 0) {
        sound.playCrush(Math.min(1.5, 0.75 + crushedCount * 0.2));
        sound.playGlassShatter(Math.min(10, crushedCount));
      }
      if (scoreChanged) {
        updateHud();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      elapsed += dt;

      if (!ended) {
        if (keys.ArrowLeft || keys.KeyA) paddleX -= 430 * dt;
        if (keys.ArrowRight || keys.KeyD) paddleX += 430 * dt;
        paddleX = Math.max(8, Math.min(W - paddleW - 8, paddleX));

        if (wideTimer > 0) {
          wideTimer -= dt;
          if (wideTimer <= 0) paddleW = 96;
        }

        for (let i = powerUps.length - 1; i >= 0; i--) {
          const pu = powerUps[i];
          pu.y += pu.vy * dt;
          if (
            pu.y + 10 >= paddleY &&
            pu.y - 10 <= paddleY + paddleH &&
            pu.x >= paddleX - 8 &&
            pu.x <= paddleX + paddleW + 8
          ) {
            sound.playChime(3);
            if (pu.kind === 'multi') {
              const source = balls[0] || resetBall();
              balls.push(
                { ...source, vx: source.vx * 0.9 - 90, vy: -Math.abs(source.vy), trail: [] },
                { ...source, vx: source.vx * 0.9 + 90, vy: -Math.abs(source.vy), trail: [] },
              );
              addPopup(popups, pu.x, paddleY - 16, 'TRIPLE SNOWBALL!', '#38BDF8');
            } else {
              paddleW = 148;
              paddleX = Math.min(paddleX, W - paddleW - 8);
              wideTimer = 10;
              addPopup(popups, pu.x, paddleY - 16, 'WIDE SLEIGH!', '#34D399');
            }
            powerUps.splice(i, 1);
          } else if (pu.y > H + 20) {
            powerUps.splice(i, 1);
          }
        }

        if (awaitingLaunch) {
          const b = balls[0];
          if (b) {
            b.x = paddleX + paddleW / 2;
            b.y = paddleY - b.r - 1;
            b.vx = 0;
            b.vy = 0;
            b.trail = [];
          }
          launchAngle = Math.sin(elapsed * 2.1) * 0.5;
        }

        for (let bi = balls.length - 1; bi >= 0; bi--) {
          if (awaitingLaunch) continue;
          const ball = balls[bi];
          ball.trail.push({ x: ball.x, y: ball.y });
          if (ball.trail.length > 10) ball.trail.shift();

          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.x - ball.r <= 6) {
            ball.x = 6 + ball.r;
            ball.vx = Math.abs(ball.vx);
            sound.playTick();
          } else if (ball.x + ball.r >= W - 6) {
            ball.x = W - 6 - ball.r;
            ball.vx = -Math.abs(ball.vx);
            sound.playTick();
          }
          if (ball.y - ball.r <= 6) {
            ball.y = 6 + ball.r;
            ball.vy = Math.abs(ball.vy);
            sound.playTick();
          }

          if (
            ball.vy > 0 &&
            ball.y + ball.r >= paddleY &&
            ball.y - ball.r <= paddleY + paddleH &&
            ball.x >= paddleX - ball.r &&
            ball.x <= paddleX + paddleW + ball.r
          ) {
            const hitRatio = (ball.x - (paddleX + paddleW / 2)) / (paddleW / 2);
            const clamped = Math.max(-0.92, Math.min(0.92, hitRatio));
            const speed = Math.min(480, Math.hypot(ball.vx, ball.vy) * 1.015);
            const bounceAngle = -Math.PI / 2 + clamped * (Math.PI / 3);
            ball.vx = Math.cos(bounceAngle) * speed;
            ball.vy = Math.sin(bounceAngle) * speed;
            ball.y = paddleY - ball.r - 0.5;
            sound.playBounce(1.1);
          }

          for (let i = bricks.length - 1; i >= 0; i--) {
            const b = bricks[i];
            const closestX = Math.max(b.x, Math.min(ball.x, b.x + b.w));
            const closestY = Math.max(b.y, Math.min(ball.y, b.y + b.h));
            const dx = ball.x - closestX;
            const dy = ball.y - closestY;
            if (dx * dx + dy * dy <= ball.r * ball.r) {
              const overlapLeft = ball.x - b.x;
              const overlapRight = b.x + b.w - ball.x;
              const overlapTop = ball.y - b.y;
              const overlapBottom = b.y + b.h - ball.y;
              const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);
              if (minOverlap === overlapLeft || minOverlap === overlapRight) {
                ball.vx = -ball.vx;
              } else {
                ball.vy = -ball.vy;
              }
              destroyBrick(i);
              break;
            }
          }

          if (ball.y - ball.r > H + 12) {
            balls.splice(bi, 1);
          }
        }

        if (balls.length === 0) {
          lives -= 1;
          shake = 12;
          sound.playHit();
          updateHud();
          if (lives <= 0) {
            ended = true;
            setTimeout(() => {
              callbacksRef.current.onGameOver(score, `Reached Wave ${wave}`);
            }, 350);
          } else {
            awaitingLaunch = true;
            balls = [resetBall()];
          }
        } else if (bricks.length === 0) {
          wave += 1;
          score += 200;
          powerUps.length = 0;
          sound.playFanfare();
          addPopup(popups, W / 2, H / 2, `WAVE ${wave}! +200`, '#FDE047');
          buildWave(wave);
          awaitingLaunch = true;
          balls = [resetBall()];
          updateHud();
        }
      }

      if (shake > 0) shake *= 0.84;
      updateEffects(dt, particles, popups, shockwaves);

      // Render festive Ice Fortress Breakout
      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0.35) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { mountains: false, groundY: H, moonX: W - 46, moonY: 36 });

      // Frosted Fortress Ice Bricks with snow caps & ribbons
      for (const b of bricks) {
        const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
        grad.addColorStop(0, b.color);
        grad.addColorStop(1, b.dark);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 5);
        ctx.fill();

        // Snow frosting cap along top edge
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.roundRect(b.x + 1, b.y, b.w - 2, 4.5, 3);
        ctx.fill();

        if (b.maxHp > 1) {
          ctx.strokeStyle = b.hp === 2 ? '#FEF08A' : 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

          if (b.hp === 1) {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(b.x + b.w * 0.25, b.y + 4);
            ctx.lineTo(b.x + b.w * 0.48, b.y + b.h * 0.58);
            ctx.lineTo(b.x + b.w * 0.68, b.y + b.h - 3);
            ctx.stroke();
          }
        }
        if (b.explosive) {
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2, b.y + b.h / 2 + 1, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Peppermint PowerUps
      for (const pu of powerUps) {
        ctx.fillStyle = pu.kind === 'multi' ? '#38BDF8' : '#34D399';
        ctx.beginPath();
        ctx.roundRect(pu.x - 19, pu.y - 10, 38, 20, 10);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pu.kind === 'multi' ? '×3' : '↔', pu.x, pu.y + 0.5);
      }

      // Candy-Cane Sleigh Paddle
      drawCandyCanePaddle(ctx, paddleX, paddleY, paddleW, paddleH, wideTimer > 0);

      // Snow-Orb Ball trails & shaded glowing snowball
      for (const ball of balls) {
        for (let i = 0; i < ball.trail.length; i++) {
          const t = ball.trail[i];
          const ratio = (i + 1) / ball.trail.length;
          ctx.fillStyle = `rgba(224, 242, 254, ${ratio * 0.4})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, ball.r * ratio, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r + 4, 0, Math.PI * 2);
        ctx.fill();

        const bGrad = ctx.createRadialGradient(ball.x - 2.5, ball.y - 2.5, 1.5, ball.x, ball.y, ball.r);
        bGrad.addColorStop(0, '#FFFFFF');
        bGrad.addColorStop(1, '#BAE6FD');
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (awaitingLaunch && !ended && balls[0]) {
        const b = balls[0];
        const aimDir =
          keys.ArrowLeft || keys.KeyA ? -0.45 : keys.ArrowRight || keys.KeyD ? 0.45 : launchAngle;
        const ax = b.x + Math.sin(aimDir) * 56;
        const ay = b.y - Math.cos(aimDir) * 56;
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

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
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
        className="w-full max-w-[460px] aspect-[48/50] rounded-2xl shadow-xl cursor-ew-resize touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">Slide with mouse, touch, or A / D / Arrows · Press ↑ Up Arrow to launch</p>
    </div>
  );
};
