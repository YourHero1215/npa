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
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';

const W = 540;
const H = 720;
const RINK_L = 32;
const RINK_R = 508;
const RINK_T = 36;
const RINK_B = 684;
const GOAL_W = 168;
const GOAL_L = W / 2 - GOAL_W / 2;
const GOAL_R = W / 2 + GOAL_W / 2;

const MALLET_R = 28;
const PUCK_R = 17;

const OPPONENTS = ['Elf Striker', 'Penguin Keeper', 'Frost Yeti', 'Santa Champ'];

export const PolarIceHockey: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onScoreRef = useRef(onScoreChange);
  const onGameOverRef = useRef(onGameOver);
  onScoreRef.current = onScoreChange;
  onGameOverRef.current = onGameOver;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let ended = false;

    let score = 0;
    let round = 1;
    let hearts = 3;
    let pauseTimer = 0.6;
    let stallTimer = 0;

    // Player Mallet
    let px = W / 2;
    let py = H - 120;
    let targetPx = px;
    let targetPy = py;
    let pvx = 0;
    let pvy = 0;

    // AI Mallet
    let ax = W / 2;
    let ay = 120;
    let avx = 0;
    let avy = 0;

    // Puck
    let kx = W / 2;
    let ky = H / 2 + 45;
    let kvx = 0;
    let kvy = 0;

    const keys = { left: false, right: false, up: false, down: false };
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const syncHud = () => {
      const opp = OPPONENTS[Math.min(OPPONENTS.length - 1, round - 1)];
      onScoreRef.current(score, `Round ${round} (${opp}) · Hearts ${hearts}`);
    };
    syncHud();

    const servePuck = (toPlayer: boolean) => {
      kx = W / 2;
      ky = toPlayer ? H / 2 + 52 : H / 2 - 52;
      kvx = 0;
      kvy = 0;
      pauseTimer = 0.55;
      stallTimer = 0;
    };

    const clampPlayerPos = (x: number, y: number) => ({
      x: Math.max(RINK_L + MALLET_R + 4, Math.min(RINK_R - MALLET_R - 4, x)),
      y: Math.max(H / 2 + MALLET_R + 4, Math.min(RINK_B - MALLET_R - 4, y)),
    });

    const handlePointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      const c = clampPlayerPos(lx, ly);
      targetPx = c.x;
      targetPy = c.y;
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      sound.startBgm(true);
      handlePointer(e);
    };
    const onPointerMove = (e: PointerEvent) => {
      handlePointer(e);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        e.preventDefault();
      }
      sound.startBgm(true);
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const collideMallet = (
      mx: number,
      my: number,
      mvx: number,
      mvy: number,
      isPlayer: boolean,
    ) => {
      const dx = kx - mx;
      const dy = ky - my;
      const d = Math.hypot(dx, dy);
      const minD = MALLET_R + PUCK_R;
      if (d < minD) {
        const nx = d > 0.001 ? dx / d : 0;
        const ny = d > 0.001 ? dy / d : isPlayer ? -1 : 1;
        kx = mx + nx * (minD + 1);
        ky = my + ny * (minD + 1);

        const rvx = kvx - mvx;
        const rvy = kvy - mvy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const bounce = 0.92;
          kvx -= (1 + bounce) * vn * nx;
          kvy -= (1 + bounce) * vn * ny;
          kvx += mvx * 0.48;
          kvy += mvy * 0.48;

          const spd = Math.hypot(kvx, kvy);
          const minOut = 260;
          const maxOut = 1040;
          if (spd < minOut) {
            const sc = minOut / Math.max(1, spd);
            kvx *= sc;
            kvy *= sc;
          } else if (spd > maxOut) {
            const sc = maxOut / spd;
            kvx *= sc;
            kvy *= sc;
          }

          addBurst(particles, kx - nx * PUCK_R, ky - ny * PUCK_R, ['#FFFFFF', '#7DD3FC'], 7, [40, 140]);
          sound.playBounce(isPlayer ? 1.2 : 0.95);
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (keys.left || keys.right || keys.up || keys.down) {
        const kspd = 460;
        const c = clampPlayerPos(
          targetPx + ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * kspd * dt,
          targetPy + ((keys.down ? 1 : 0) - (keys.up ? 1 : 0)) * kspd * dt,
        );
        targetPx = c.x;
        targetPy = c.y;
      }

      // Smooth player mallet follow with accurate velocity tracking
      const prevPx = px;
      const prevPy = py;
      const follow = 1 - Math.exp(-32 * dt);
      px += (targetPx - px) * follow;
      py += (targetPy - py) * follow;
      pvx = (px - prevPx) / Math.max(0.001, dt);
      pvy = (py - prevPy) / Math.max(0.001, dt);

      // AI Mallet brain
      const prevAx = ax;
      const prevAy = ay;
      const aiMaxSpeed = 275 + round * 58;
      let goalTx = W / 2;
      let goalTy = 104;

      if (ky < H / 2 + 20) {
        // Puck is in AI zone or heading into it: intercept or attack
        if (ky < ay - 10) {
          // Behind AI! Circle around to avoid self-goal
          goalTx = kx > W / 2 ? kx - 52 : kx + 52;
          goalTy = Math.max(RINK_T + MALLET_R + 10, ky - 24);
        } else {
          goalTx = kx + kvx * 0.08;
          goalTy = Math.min(H / 2 - MALLET_R - 8, ky - 14);
        }
      } else {
        // Defend top crease tracking puck X
        const predX = kx + kvx * 0.14;
        goalTx = Math.max(GOAL_L + 16, Math.min(GOAL_R - 16, predX));
        goalTy = 108;
      }

      const adx = goalTx - ax;
      const ady = goalTy - ay;
      const adist = Math.hypot(adx, ady);
      if (adist > 1) {
        const step = Math.min(adist, aiMaxSpeed * dt);
        ax += (adx / adist) * step;
        ay += (ady / adist) * step;
      }
      ax = Math.max(RINK_L + MALLET_R + 4, Math.min(RINK_R - MALLET_R - 4, ax));
      ay = Math.max(RINK_T + MALLET_R + 4, Math.min(H / 2 - MALLET_R - 4, ay));
      avx = (ax - prevAx) / Math.max(0.001, dt);
      avy = (ay - prevAy) / Math.max(0.001, dt);

      if (pauseTimer > 0) {
        pauseTimer -= dt;
      } else {
        const substeps = 6;
        const sdt = dt / substeps;
        for (let s = 0; s < substeps; s++) {
          kx += kvx * sdt;
          ky += kvy * sdt;

          // Wall rebounds
          if (kx - PUCK_R < RINK_L) {
            kx = RINK_L + PUCK_R;
            kvx = Math.abs(kvx) * 0.88;
            sound.playTick();
          } else if (kx + PUCK_R > RINK_R) {
            kx = RINK_R - PUCK_R;
            kvx = -Math.abs(kvx) * 0.88;
            sound.playTick();
          }

          const inGoalMouthX = kx > GOAL_L + PUCK_R * 0.45 && kx < GOAL_R - PUCK_R * 0.45;
          if (!inGoalMouthX) {
            if (ky - PUCK_R < RINK_T) {
              ky = RINK_T + PUCK_R;
              kvy = Math.abs(kvy) * 0.88;
              sound.playTick();
            } else if (ky + PUCK_R > RINK_B) {
              ky = RINK_B - PUCK_R;
              kvy = -Math.abs(kvy) * 0.88;
              sound.playTick();
            }
          }

          collideMallet(px, py, pvx, pvy, true);
          collideMallet(ax, ay, avx, avy, false);
        }

        // Ice glide friction
        const damp = Math.pow(0.84, dt);
        kvx *= damp;
        kvy *= damp;

        // Anti-stall if puck rests slowly in AI corners
        if (ky < H / 2 && Math.hypot(kvx, kvy) < 42) {
          stallTimer += dt;
          if (stallTimer > 1.35) {
            kvy = 240;
            kvx = (W / 2 - kx) * 1.4;
            stallTimer = 0;
          }
        } else {
          stallTimer = 0;
        }

        // Goal checks!
        if (ky < RINK_T - PUCK_R * 0.6) {
          // Player scored!
          const goalPts = 250 + round * 100;
          score += goalPts;
          round++;
          addBurst(particles, kx, RINK_T + 14, ['#FDE047', '#4ADE80', '#FFFFFF'], 28, [80, 250]);
          shockwaves.push({ x: kx, y: RINK_T + 8, r: 18, alpha: 1, color: '#FDE047' });
          addPopup(popups, W / 2, H / 2 - 40, `GOAL! +${goalPts}`, '#FDE047');
          sound.playFanfare();
          servePuck(false);
          syncHud();
        } else if (ky > RINK_B + PUCK_R * 0.6) {
          // AI scored! Lose a heart without losing points
          hearts--;
          addBurst(particles, kx, RINK_B - 14, ['#EF4444', '#FCA5A5'], 20, [70, 200]);
          addPopup(popups, W / 2, H / 2 + 40, 'AI GOAL! -1 ♥', '#FCA5A5');
          sound.playHit();
          if (hearts <= 0 && !ended) {
            ended = true;
            syncHud();
            onGameOverRef.current(score, `Reached Round ${round} on Polar Ice Hockey!`);
            return;
          }
          servePuck(true);
          syncHud();
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      // RENDER
      ctx.save();
      ctx.scale(dpr, dpr);

      // Arena perimeter
      ctx.fillStyle = '#0B3563';
      ctx.fillRect(0, 0, W, H);

      // Ice Rink surface
      const ice = ctx.createLinearGradient(0, RINK_T, 0, RINK_B);
      ice.addColorStop(0, '#E0F2FE');
      ice.addColorStop(0.5, '#F8FAFC');
      ice.addColorStop(1, '#E0F2FE');
      ctx.fillStyle = ice;
      ctx.beginPath();
      ctx.roundRect(RINK_L, RINK_T, RINK_R - RINK_L, RINK_B - RINK_T, 28);
      ctx.fill();

      // Rink Markings
      ctx.strokeStyle = 'rgba(217, 43, 43, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(RINK_L + 4, H / 2);
      ctx.lineTo(RINK_R - 4, H / 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(11, 122, 209, 0.42)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 66, 0, Math.PI * 2);
      ctx.stroke();

      // Goal creases
      ctx.beginPath();
      ctx.arc(W / 2, RINK_T, 76, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, RINK_B, 76, Math.PI, Math.PI * 2);
      ctx.stroke();

      // Candy-Cane Rink Boards
      ctx.strokeStyle = '#D92B2B';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(RINK_L, RINK_T, RINK_R - RINK_L, RINK_B - RINK_T, 28);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.setLineDash([14, 14]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top & Bottom Goal Mouth cutouts
      ctx.fillStyle = '#061A3A';
      ctx.fillRect(GOAL_L, RINK_T - 12, GOAL_W, 18);
      ctx.fillRect(GOAL_L, RINK_B - 6, GOAL_W, 18);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      ctx.strokeRect(GOAL_L, RINK_T - 12, GOAL_W, 14);
      ctx.strokeRect(GOAL_L, RINK_B - 2, GOAL_W, 14);

      // AI Mallet (Ice Blue / Emerald)
      const drawMallet = (mx: number, my: number, main: string, rim: string) => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.arc(mx + 2, my + 4, MALLET_R, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = main;
        ctx.beginPath();
        ctx.arc(mx, my, MALLET_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rim;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(mx, my, MALLET_R * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = main;
        ctx.lineWidth = 2;
        ctx.stroke();
      };

      drawMallet(ax, ay, '#0B7AD1', '#BAE6FD');
      drawMallet(px, py, '#D92B2B', '#FDE047');

      // Peppermint Puck
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.arc(kx + 2, ky + 3, PUCK_R, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D92B2B';
      ctx.beginPath();
      ctx.arc(kx, ky, PUCK_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(kx, ky);
        ctx.arc(kx, ky, PUCK_R - 2, (i * Math.PI) / 2 + elapsed * 3, (i * Math.PI) / 2 + 0.4 + elapsed * 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(kx, ky, PUCK_R, 0, Math.PI * 2);
      ctx.stroke();

      // Top Hearts & Opponent Tag
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`VS ${OPPONENTS[Math.min(OPPONENTS.length - 1, round - 1)].toUpperCase()}`, 36, 22);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText(`HEARTS: ${'♥ '.repeat(hearts).trim()}`, W - 36, 22);

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[540px] aspect-[3/4] rounded-2xl border-2 border-[#93C5FD] shadow-lg cursor-none touch-none bg-[#0B3563]"
      />
    </div>
  );
};
