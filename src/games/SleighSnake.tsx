import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawElfSprite,
  drawGiftBox,
  drawGoldenBell,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Cell {
  x: number;
  y: number;
}

export const SleighSnake: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };
  const dirQueueRef = useRef<{ dx: number; dy: number }[]>([]);
  const queueTurnRef = useRef<(dx: number, dy: number) => void>(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLS = 20;
    const ROWS = 16;
    const CELL = 25;
    const W = COLS * CELL;
    const H = ROWS * CELL;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let snake: Cell[] = [
      { x: 9, y: 8 },
      { x: 8, y: 8 },
      { x: 7, y: 8 },
    ];
    let prevSnake: Cell[] = [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
    ];
    let dir = { dx: 1, dy: 0 };
    let smoothDirX = 1;
    let smoothDirY = 0;
    let elfFacing = 1;
    let score = 0;
    let collected = 0;
    let stepTimer = 0;
    let elapsed = 0;
    let shake = 0;
    let ended = false;
    let crashTimer = 0;
    let crashDir = { dx: 1, dy: 0 };
    let overTimeout: number | undefined;
    let touchStart: { x: number; y: number } | null = null;
    let trailTimer = 0;
    let eatWave = -1;
    let foodSpawnPop = 1;
    let bellSpawnPop = 1;

    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const boxColors = ['#D92B2B', '#128047', '#0B7AD1', '#F59E0B'];
    const carColors: string[] = [boxColors[0], boxColors[1]];
    const carSpawnPop: number[] = [1, 1];

    const snowTrails: { x: number; y: number; vx: number; vy: number; r: number; life: number; maxLife: number }[] = [];

    const placeItem = (): Cell => {
      for (let attempt = 0; attempt < 200; attempt++) {
        const cx = Math.floor(Math.random() * COLS);
        const cy = Math.floor(Math.random() * ROWS);
        if (!snake.some((s) => s.x === cx && s.y === cy)) return { x: cx, y: cy };
      }
      return { x: 2, y: 2 };
    };

    let food = placeItem();
    let foodColor = boxColors[2];
    let bell: { cell: Cell; timer: number } | null = null;

    const queueDir = (dx: number, dy: number) => {
      const q = dirQueueRef.current;
      const last = q.length > 0 ? q[q.length - 1] : dir;
      if ((dx === -last.dx && dy === -last.dy) || (dx === last.dx && dy === last.dy)) return;
      if (q.length < 3) q.push({ dx, dy });
    };
    queueTurnRef.current = queueDir;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        queueDir(0, -1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        queueDir(0, 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        queueDir(-1, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        queueDir(1, 0);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      touchStart = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!touchStart) return;
      const dx = e.clientX - touchStart.x;
      const dy = e.clientY - touchStart.y;
      touchStart = null;
      if (Math.hypot(dx, dy) < 16) return;
      if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0);
      else queueDir(0, dy > 0 ? 1 : -1);
    };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    callbacksRef.current.onScoreChange(0, 'Train 3');

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      const stepInterval = Math.max(0.078, 0.145 - collected * 0.0022);

      if (!ended) {
        elapsed += dt;
        foodSpawnPop = Math.min(1, foodSpawnPop + dt * 5.2);
        if (bell) {
          bellSpawnPop = Math.min(1, bellSpawnPop + dt * 5.2);
          bell.timer -= dt;
          if (bell.timer <= 0) bell = null;
        }
        if (eatWave >= 0) {
          eatWave += dt * 18;
          if (eatWave > snake.length + 2) eatWave = -1;
        }
        for (let i = 0; i < carSpawnPop.length; i++) {
          if (carSpawnPop[i] < 1) {
            carSpawnPop[i] = Math.min(1, carSpawnPop[i] + dt * 4.5);
          }
        }

        stepTimer += dt;
        while (stepTimer >= stepInterval && !ended) {
          stepTimer -= stepInterval;
          if (dirQueueRef.current.length > 0) {
            dir = dirQueueRef.current.shift()!;
          }
          const nx = snake[0].x + dir.dx;
          const ny = snake[0].y + dir.dy;

          const hitWall = nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS;
          const hitSelf = snake.some((s, idx) => idx < snake.length - 1 && s.x === nx && s.y === ny);
          if (hitWall || hitSelf) {
            ended = true;
            crashTimer = 0;
            crashDir = { ...dir };
            stepTimer = stepInterval;
            shake = 11;
            sound.playHit();
            addBurst(
              particles,
              snake[0].x * CELL + CELL / 2 + dir.dx * (CELL * 0.38),
              snake[0].y * CELL + CELL / 2 + dir.dy * (CELL * 0.38),
              ['#D92B2B', '#FFFFFF', '#FDE047'],
              18,
              [60, 210],
            );
            overTimeout = window.setTimeout(() => {
              callbacksRef.current.onGameOver(score, `Grew a ${snake.length}-gift holiday train`);
            }, 340);
          } else {
            prevSnake = snake.map((c) => ({ ...c }));
            snake.unshift({ x: nx, y: ny });
            let grew = false;
            if (nx === food.x && ny === food.y) {
              grew = true;
              collected += 1;
              score += 35 + snake.length * 2;
              sound.playPop(collected % 8);
              const px = nx * CELL + CELL / 2;
              const py = ny * CELL + CELL / 2;
              addBurst(particles, px, py, [foodColor, '#FDE047', '#FFFFFF'], 11, [45, 145]);
              shockwaves.push({ x: px, y: py, r: 4, alpha: 0.75, color: '#FDE047' });
              addPopup(popups, px, py - 10, `+${35 + snake.length * 2}`, '#FDE047');
              carColors.push(foodColor);
              carSpawnPop.push(0.15);
              eatWave = 0;
              food = placeItem();
              foodColor = boxColors[(collected + 2) % boxColors.length];
              foodSpawnPop = 0.15;
              if (!bell && collected % 4 === 0) {
                bell = { cell: placeItem(), timer: 7.5 };
                bellSpawnPop = 0.15;
              }
            }
            if (bell && nx === bell.cell.x && ny === bell.cell.y) {
              grew = true;
              score += 110;
              const px = nx * CELL + CELL / 2;
              const py = ny * CELL + CELL / 2;
              sound.playChime(collected % 7);
              addBurst(particles, px, py, ['#FDE047', '#F59E0B', '#FFFFFF'], 14, [60, 185]);
              shockwaves.push({ x: px, y: py, r: 5, alpha: 0.9, color: '#FEF08A' });
              addPopup(popups, px, py - 12, '+110 BELL!', '#FDE047');
              carColors.push('#F59E0B');
              carSpawnPop.push(0.15);
              eatWave = 0;
              bell = null;
            }
            if (!grew) snake.pop();
            callbacksRef.current.onScoreChange(score, `Train ${snake.length}`);
          }
        }
      } else {
        crashTimer += dt;
      }

      // Smooth steering vector for lead Elf lean & facing
      const dirBlend = 1 - Math.exp(-20 * dt);
      smoothDirX += (dir.dx - smoothDirX) * dirBlend;
      smoothDirY += (dir.dy - smoothDirY) * dirBlend;
      if (dir.dx !== 0) {
        elfFacing += (dir.dx - elfFacing) * (1 - Math.exp(-16 * dt));
      }

      const progress = ended ? 1 : Math.min(1, Math.max(0, stepTimer / stepInterval));

      // Interpolated center positions for every train car
      const interpPos: { x: number; y: number }[] = new Array(snake.length);
      for (let i = 0; i < snake.length; i++) {
        const curr = snake[i];
        const prev = prevSnake[Math.min(i, prevSnake.length - 1)] || curr;
        const ix = (prev.x + (curr.x - prev.x) * progress) * CELL + CELL / 2;
        const iy = (prev.y + (curr.y - prev.y) * progress) * CELL + CELL / 2;
        interpPos[i] = { x: ix, y: iy };
      }

      if (ended && interpPos.length > 0) {
        const recoil = Math.sin(crashTimer * 34) * Math.exp(-crashTimer * 10) * 6;
        interpPos[0].x += crashDir.dx * recoil;
        interpPos[0].y += crashDir.dy * recoil;
      }

      // Delicate ice-spray & golden sled trail behind lead Elf and tail
      if (!ended) {
        trailTimer += dt;
        if (trailTimer >= 0.045) {
          trailTimer = 0;
          const tailPos = interpPos[interpPos.length - 1];
          const headPos = interpPos[0];
          if (tailPos) {
            snowTrails.push({
              x: tailPos.x + (Math.random() - 0.5) * 6,
              y: tailPos.y + 6 + (Math.random() - 0.5) * 3,
              vx: -smoothDirX * 18 + (Math.random() - 0.5) * 14,
              vy: -smoothDirY * 18 + (Math.random() - 0.5) * 10,
              r: 1.8 + Math.random() * 1.6,
              life: 0.34,
              maxLife: 0.34,
            });
          }
          if (headPos && Math.random() < 0.65) {
            snowTrails.push({
              x: headPos.x - smoothDirX * 7 + (Math.random() - 0.5) * 6,
              y: headPos.y + 8 - smoothDirY * 4,
              vx: -smoothDirX * 22 + (Math.random() - 0.5) * 16,
              vy: -smoothDirY * 22 + (Math.random() - 0.5) * 12,
              r: 1.5 + Math.random() * 1.5,
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
      }

      for (let i = snowTrails.length - 1; i >= 0; i--) {
        const tr = snowTrails[i];
        tr.x += tr.vx * dt;
        tr.y += tr.vy * dt;
        tr.life -= dt;
        if (tr.life <= 0) snowTrails.splice(i, 1);
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      // Arctic Polar Ice Rink Checkerboard
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#0B2F5E' : '#113A6E';
          ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = 'rgba(186, 230, 253, 0.06)';
            ctx.fillRect(c * CELL + 2, r * CELL + 2, CELL - 4, 4);
          }
        }
      }

      // Soft ice-spray snow puffs
      for (const tr of snowTrails) {
        const ratio = Math.max(0, tr.life / tr.maxLife);
        ctx.fillStyle = `rgba(224, 242, 254, ${ratio * 0.45})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, tr.r * (0.45 + 0.55 * ratio), 0, Math.PI * 2);
        ctx.fill();
      }

      // Smooth curved sled-rail coupling track under gift train
      if (interpPos.length > 1) {
        const traceTrackPath = () => {
          ctx.beginPath();
          ctx.moveTo(interpPos[0].x, interpPos[0].y + 4);
          for (let i = 0; i < interpPos.length - 1; i++) {
            const pA = interpPos[i];
            const pB = interpPos[i + 1];
            const corner = prevSnake[Math.min(i, prevSnake.length - 1)];
            const cx = corner.x * CELL + CELL / 2;
            const cy = corner.y * CELL + CELL / 2 + 4;
            const sameAxis = Math.abs(pA.x - pB.x) < 0.75 || Math.abs(pA.y - pB.y) < 0.75;
            if (sameAxis) {
              ctx.lineTo(pB.x, pB.y + 4);
            } else {
              ctx.quadraticCurveTo(cx, cy, pB.x, pB.y + 4);
            }
          }
        };

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.lineWidth = 7.5;
        traceTrackPath();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.62)';
        ctx.lineWidth = 3.5;
        traceTrackPath();
        ctx.stroke();
        ctx.restore();
      }

      // Collectible food gift with soft pulse & spawn pop
      {
        const fx = food.x * CELL + CELL / 2;
        const fy = food.y * CELL + CELL / 2;
        const bob = Math.sin(elapsed * 4.4) * 1.6;
        const popScale = foodSpawnPop < 1 ? 0.25 + 0.75 * Math.sin((foodSpawnPop * Math.PI) / 2) * 1.08 : 1;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
        ctx.beginPath();
        ctx.ellipse(fx, fy + 8, 9 + Math.sin(elapsed * 4.4) * 1.2, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(fx, fy + bob);
        ctx.scale(popScale, popScale);
        drawGiftBox(ctx, 0, 0, 19, foodColor, '#FDE047', Math.sin(elapsed * 3.8) * 0.1);
        ctx.restore();
      }

      if (bell) {
        const bx = bell.cell.x * CELL + CELL / 2;
        const by = bell.cell.y * CELL + CELL / 2;
        const bellBob = Math.sin(elapsed * 5.8) * 1.8;
        const bScale = bellSpawnPop < 1 ? 0.25 + 0.75 * Math.sin((bellSpawnPop * Math.PI) / 2) * 1.08 : 1;
        ctx.fillStyle = 'rgba(254, 240, 138, 0.18)';
        ctx.beginPath();
        ctx.ellipse(bx, by + 8, 9.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.translate(bx, by + bellBob);
        ctx.scale(bScale, bScale);
        drawGoldenBell(ctx, 0, 0, 10, Math.sin(elapsed * 6) * 0.22);
        ctx.restore();
      }

      // Train gift cars (back to front) with rhythmic chug bounce, corner lean & growth wave
      for (let i = snake.length - 1; i >= 1; i--) {
        const pos = interpPos[i];
        const ahead = interpPos[i - 1];
        const segDx = ahead.x - pos.x;
        const segDy = ahead.y - pos.y;
        const chugPhase = elapsed * 11 - i * 0.72;
        const chugBob = Math.abs(Math.sin(chugPhase)) * -1.4;
        const lean = Math.max(-0.14, Math.min(0.14, (segDx / CELL) * 0.08 + Math.sin(chugPhase) * 0.05));
        const rawPop = carSpawnPop[i - 1] ?? 1;
        const spawnScale = rawPop < 1 ? 0.3 + 0.7 * Math.sin((rawPop * Math.PI) / 2) * 1.12 : 1;
        const waveBoost =
          eatWave >= 0 ? Math.max(0, 1 - Math.abs(eatWave - i) * 0.65) * 0.16 : 0;
        const carScale = spawnScale * (1 + waveBoost);
        const squashY = 1 + Math.sin(chugPhase * 2) * 0.025 + Math.abs(segDy / CELL) * 0.03;

        // Ground shadow + sled runner base
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 9.5, 9 * carScale, 3.2 * carScale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(pos.x, pos.y + chugBob);
        ctx.scale(carScale, carScale * squashY);
        drawGiftBox(
          ctx,
          0,
          0,
          19,
          carColors[i - 1] || boxColors[i % boxColors.length],
          '#FFFFFF',
          lean,
        );
        ctx.restore();
      }

      // Lead Elf with smooth stride bob, directional facing & banking lean
      {
        const head = interpPos[0];
        const strideBob = Math.abs(Math.sin(elapsed * 12)) * -1.8;
        const headLean = smoothDirX * 0.11 + Math.sin(elapsed * 12) * 0.04;
        const waveHeadBoost = eatWave >= 0 && eatWave < 1.5 ? (1 - eatWave / 1.5) * 0.14 : 0;
        const faceSign = elfFacing >= 0 ? 1 : -1;
        const faceSquash = Math.max(0.25, Math.abs(elfFacing));

        ctx.save();
        ctx.translate(head.x, head.y + 4 + strideBob);
        ctx.rotate(headLean);
        ctx.scale(faceSign * (0.85 + waveHeadBoost * 0.5) * (0.7 + 0.3 * faceSquash), 0.85 + waveHeadBoost * 0.5);
        drawElfSprite(ctx, 0, 0, 1, '#D92B2B');
        ctx.restore();
      }

      // Frosted silver & gold border
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, W - 4, H - 4);

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(overTimeout);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const tapTurn = (dx: number, dy: number) => {
    queueTurnRef.current(dx, dy);
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[5/4] rounded-2xl shadow-lg touch-none select-none border-2 border-[#B3DCF5]"
      />
      <div className="flex items-center gap-2 sm:hidden">
        <button type="button" onClick={() => tapTurn(-1, 0)} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">←</button>
        <button type="button" onClick={() => tapTurn(0, -1)} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">↑</button>
        <button type="button" onClick={() => tapTurn(0, 1)} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">↓</button>
        <button type="button" onClick={() => tapTurn(1, 0)} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">→</button>
      </div>
      <p className="text-xs text-[#476085]">Steer with Arrow keys, WASD, or swipe to build a giant Gift Train!</p>
    </div>
  );
};
