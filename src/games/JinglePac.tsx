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
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';

const CELL = 24;
const COLS = 19;
const ROWS = 21;
const W = COLS * CELL; // 456
const H = ROWS * CELL; // 504

const MAZE_TEMPLATE = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.###.#.###.####',
  '   #.#.......#.#   ',
  '####.#.##-##.#.####',
  '    ...#   #...    ',
  '####.#.#####.#.####',
  '   #.#.......#.#   ',
  '####.#.#####.#.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#.....P.....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '#.######.#.######.#',
  '#.................#',
  '###################',
];

type Dir = 'up' | 'down' | 'left' | 'right';
const DIRS: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

interface Spirit {
  x: number;
  y: number;
  dir: Dir;
  color: string;
  rim: string;
  name: string;
  frightened: number;
  eaten: boolean;
  releaseTimer: number;
  scatterTarget: [number, number];
}

export const JinglePac: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let level = 1;
    let score = 0;
    let lives = 3;
    let ended = false;
    let elapsed = 0;

    let board: string[][] = [];
    let pelletsLeft = 0;
    let bonusActive = false;
    let bonusTimer = 14;
    let ghostCombo = 0;

    let px = 9 * CELL + CELL / 2;
    let py = 15 * CELL + CELL / 2;
    let pDir: Dir = 'left';
    let nextDir: Dir = 'left';
    let deathPhase: 'NONE' | 'DYING' | 'RESPAWN' = 'NONE';
    let deathTimer = 0;

    let spirits: Spirit[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const resetPositions = () => {
      px = 9 * CELL + CELL / 2;
      py = 15 * CELL + CELL / 2;
      pDir = 'left';
      nextDir = 'left';
      spirits = [
        { x: 9 * CELL + CELL / 2, y: 7 * CELL + CELL / 2, dir: 'left', color: '#DC2626', rim: '#7F1D1D', name: 'Krampus', frightened: 0, eaten: false, releaseTimer: 0, scatterTarget: [17, 1] },
        { x: 9 * CELL + CELL / 2, y: 9 * CELL + CELL / 2, dir: 'up', color: '#DB2777', rim: '#831843', name: 'Sugarplum', frightened: 0, eaten: false, releaseTimer: 2, scatterTarget: [1, 1] },
        { x: 8 * CELL + CELL / 2, y: 9 * CELL + CELL / 2, dir: 'right', color: '#0284C7', rim: '#0C4A6E', name: 'Frostbite', frightened: 0, eaten: false, releaseTimer: 4.5, scatterTarget: [17, 19] },
        { x: 10 * CELL + CELL / 2, y: 9 * CELL + CELL / 2, dir: 'left', color: '#EA580C', rim: '#7C2D12', name: 'Coalclaw', frightened: 0, eaten: false, releaseTimer: 7, scatterTarget: [1, 19] },
      ];
    };

    const loadLevel = (lvl: number) => {
      board = MAZE_TEMPLATE.map((row) => row.split(''));
      pelletsLeft = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (board[r][c] === '.' || board[r][c] === 'o') pelletsLeft++;
          if (board[r][c] === 'P') board[r][c] = ' ';
        }
      }
      bonusActive = false;
      bonusTimer = 11;
      resetPositions();
      callbacksRef.current.onScoreChange(score, `Stage ${lvl} · ${lives} ${lives === 1 ? 'life' : 'lives'}`);
    };

    loadLevel(1);

    const isWall = (r: number, c: number, allowDoor = false): boolean => {
      if (r < 0 || r >= ROWS) return true;
      if (c < 0 || c >= COLS) return r !== 9;
      const ch = board[r][c];
      if (ch === '#') return true;
      if (ch === '-' && !allowDoor) return true;
      return false;
    };

    const canStep = (cx: number, cy: number, dir: Dir, allowDoor = false): boolean => {
      const col = Math.floor(cx / CELL);
      const row = Math.floor(cy / CELL);
      const { dx, dy } = DIRS[dir];
      return !isWall(row + dy, col + dx, allowDoor);
    };

    const syncHud = () => {
      callbacksRef.current.onScoreChange(
        score,
        `Stage ${level} · Dots ${pelletsLeft} · ${lives} ${lives === 1 ? 'life' : 'lives'}`,
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') nextDir = 'left';
      if (e.code === 'ArrowRight' || e.code === 'KeyD') nextDir = 'right';
      if (e.code === 'ArrowUp' || e.code === 'KeyW') nextDir = 'up';
      if (e.code === 'ArrowDown' || e.code === 'KeyS') nextDir = 'down';
    };

    let swipeStart: { x: number; y: number } | null = null;
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      sound.startBgm(true);
      swipeStart = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!swipeStart) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      if (Math.hypot(dx, dy) > 16) {
        if (Math.abs(dx) > Math.abs(dy)) {
          nextDir = dx > 0 ? 'right' : 'left';
        } else {
          nextDir = dy > 0 ? 'down' : 'up';
        }
        swipeStart = { x: e.clientX, y: e.clientY };
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      if (swipeStart && Math.hypot(e.clientX - swipeStart.x, e.clientY - swipeStart.y) < 10) {
        const rect = canvas.getBoundingClientRect();
        const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
        const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
        const dx = lx - px;
        const dy = ly - py;
        if (Math.abs(dx) > Math.abs(dy)) {
          nextDir = dx > 0 ? 'right' : 'left';
        } else {
          nextDir = dy > 0 ? 'down' : 'up';
        }
      }
      swipeStart = null;
    };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let last = performance.now();
    let raf = 0;

    const stepEntity = (
      x: number,
      y: number,
      dir: Dir,
      speed: number,
      dt: number,
      allowDoor: boolean,
      chooseNextDir: (cx: number, cy: number, curDir: Dir) => Dir,
    ): { x: number; y: number; dir: Dir } => {
      let cx = x;
      let cy = y;
      let cDir = dir;
      let rem = speed * dt;

      while (rem > 0.001) {
        const col = Math.floor(cx / CELL);
        const row = Math.floor(cy / CELL);
        const centerX = col * CELL + CELL / 2;
        const centerY = row * CELL + CELL / 2;
        const { dx, dy } = DIRS[cDir];

        const distToCenter =
          dx !== 0
            ? (centerX - cx) * dx
            : (centerY - cy) * dy;

        if (distToCenter > 0 && distToCenter <= rem) {
          cx = centerX;
          cy = centerY;
          rem -= distToCenter;
          cDir = chooseNextDir(cx, cy, cDir);
          const nd = DIRS[cDir];
          if (!canStep(cx, cy, cDir, allowDoor)) break;
          cx += nd.dx * Math.min(rem, 0.5);
          cy += nd.dy * Math.min(rem, 0.5);
          rem -= Math.min(rem, 0.5);
        } else {
          if (Math.abs(cx - centerX) < 1.5 && Math.abs(cy - centerY) < 1.5) {
            cDir = chooseNextDir(centerX, centerY, cDir);
            if (!canStep(centerX, centerY, cDir, allowDoor)) {
              cx = centerX;
              cy = centerY;
              break;
            }
          }
          const step = Math.min(rem, CELL * 0.45);
          const d = DIRS[cDir];
          cx += d.dx * step;
          cy += d.dy * step;
          rem -= step;
        }

        if (cx < -CELL / 2) cx = W + CELL / 2;
        if (cx > W + CELL / 2) cx = -CELL / 2;
      }

      return { x: cx, y: cy, dir: cDir };
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      elapsed += dt;

      if (!ended) {
        if (deathPhase !== 'NONE') {
          deathTimer -= dt;
          if (deathPhase === 'DYING' && deathTimer <= 0) {
            if (lives <= 0) {
              ended = true;
              callbacksRef.current.onGameOver(score, `Cleared up to Jingle Maze Stage ${level}`);
            } else {
              resetPositions();
              deathPhase = 'RESPAWN';
              deathTimer = 0.85;
              syncHud();
            }
          } else if (deathPhase === 'RESPAWN' && deathTimer <= 0) {
            deathPhase = 'NONE';
          }
        } else {
        const playerSpeed = 122 + Math.min(28, (level - 1) * 7);
        const pCol = Math.floor(px / CELL);
        const pRow = Math.floor(py / CELL);

        if (
          (pDir === 'left' && nextDir === 'right') ||
          (pDir === 'right' && nextDir === 'left') ||
          (pDir === 'up' && nextDir === 'down') ||
          (pDir === 'down' && nextDir === 'up')
        ) {
          pDir = nextDir;
        }

        const nextP = stepEntity(px, py, pDir, playerSpeed, dt, false, (cx, cy, cur) => {
          if (canStep(cx, cy, nextDir, false)) return nextDir;
          if (canStep(cx, cy, cur, false)) return cur;
          return cur;
        });
        px = nextP.x;
        py = nextP.y;
        pDir = nextP.dir;

        const curC = Math.max(0, Math.min(COLS - 1, Math.floor(px / CELL)));
        const curR = Math.max(0, Math.min(ROWS - 1, Math.floor(py / CELL)));
        const cell = board[curR][curC];
        if (cell === '.' || cell === 'o') {
          board[curR][curC] = ' ';
          pelletsLeft -= 1;
          if (cell === 'o') {
            score += 50;
            ghostCombo = 0;
            sound.playFanfare();
            shockwaves.push({ x: px, y: py, r: 8, alpha: 0.9, color: '#FDE047' });
            for (const sp of spirits) {
              if (!sp.eaten) sp.frightened = Math.max(4.5, 7.2 - level * 0.45);
            }
            addPopup(popups, px, py - 14, 'POWER!', '#FDE047');
          } else {
            score += 10;
            if (pelletsLeft % 2 === 0) sound.playTick();
          }
          syncHud();

          if (pelletsLeft <= 0) {
            score += 350;
            level += 1;
            sound.playFanfare();
            loadLevel(level);
          }
        }

        bonusTimer -= dt;
        if (bonusTimer <= 0 && !bonusActive) {
          bonusActive = true;
          bonusTimer = 9;
        } else if (bonusActive && bonusTimer <= 0) {
          bonusActive = false;
          bonusTimer = 15;
        }
        if (bonusActive && Math.hypot(px - (9 * CELL + CELL / 2), py - (11 * CELL + CELL / 2)) < 16) {
          bonusActive = false;
          bonusTimer = 18;
          score += 300;
          sound.playCollect();
          addPopup(popups, px, py - 14, '+300 GIFT!', '#4ADE80');
          syncHud();
        }

        const opp: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
        const allDirs: Dir[] = ['up', 'left', 'down', 'right'];

        for (const sp of spirits) {
          if (sp.releaseTimer > 0) {
            sp.releaseTimer = Math.max(0, sp.releaseTimer - dt);
            continue;
          }
          if (sp.frightened > 0) sp.frightened = Math.max(0, sp.frightened - dt);

          const spSpeed = sp.eaten
            ? 190
            : sp.frightened > 0
              ? 68
              : 102 + Math.min(34, (level - 1) * 8);

          const inPen = Math.floor(sp.y / CELL) >= 8 && Math.floor(sp.y / CELL) <= 10 && Math.floor(sp.x / CELL) >= 7 && Math.floor(sp.x / CELL) <= 11;
          const nextS = stepEntity(sp.x, sp.y, sp.dir, spSpeed, dt, sp.eaten || inPen, (cx, cy, cur) => {
            const valid = allDirs.filter((d) => d !== opp[cur] && canStep(cx, cy, d, sp.eaten || inPen));
            const pool = valid.length > 0 ? valid : allDirs.filter((d) => canStep(cx, cy, d, sp.eaten || inPen));
            if (pool.length === 0) return opp[cur];

            if (sp.frightened > 0 && !sp.eaten) {
              return pool[Math.floor(Math.random() * pool.length)];
            }

            let tx = pCol;
            let ty = pRow;
            if (sp.eaten) {
              tx = 9;
              ty = 9;
            } else if (Math.floor(elapsed / 12) % 4 === 0) {
              tx = sp.scatterTarget[0];
              ty = sp.scatterTarget[1];
            }

            let best = pool[0];
            let bestDist = Infinity;
            const cCol = Math.floor(cx / CELL);
            const cRow = Math.floor(cy / CELL);
            for (const d of pool) {
              const dist = Math.hypot(cCol + DIRS[d].dx - tx, cRow + DIRS[d].dy - ty);
              if (dist < bestDist) {
                bestDist = dist;
                best = d;
              }
            }
            return best;
          });
          sp.x = nextS.x;
          sp.y = nextS.y;
          sp.dir = nextS.dir;

          if (sp.eaten && Math.hypot(sp.x - (9 * CELL + CELL / 2), sp.y - (9 * CELL + CELL / 2)) < 12) {
            sp.eaten = false;
            sp.frightened = 0;
          }

          if (Math.hypot(px - sp.x, py - sp.y) < 16) {
            if (sp.frightened > 0 && !sp.eaten) {
              sp.eaten = true;
              ghostCombo += 1;
              const pts = 200 * Math.pow(2, Math.min(3, ghostCombo - 1));
              score += pts;
              sound.playCrush(1.1);
              addBurst(particles, sp.x, sp.y, ['#38BDF8', '#FFFFFF'], 12);
              addPopup(popups, sp.x, sp.y - 12, `+${pts}`, '#7DD3FC');
              syncHud();
            } else if (!sp.eaten) {
              lives -= 1;
              sound.playHit();
              addBurst(particles, px, py, ['#DC2626', '#FDE047'], 16);
              shockwaves.push({ x: px, y: py, r: 6, alpha: 0.95, color: '#FCA5A5' });
              addPopup(popups, px, py - 14, lives <= 0 ? 'KO!' : 'OUCH!', '#FCA5A5');
              deathPhase = 'DYING';
              deathTimer = 0.78;
              syncHud();
              break;
            }
          }
        }
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      // RENDER — Snow Cobblestone Courtyard & Connected Evergreen Holly Hedges
      ctx.save();
      ctx.scale(dpr, dpr);

      // Cobblestone winter courtyard floor
      ctx.fillStyle = '#0F1C2E';
      ctx.fillRect(0, 0, W, H);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.024)' : 'rgba(148,163,184,0.012)';
          ctx.fillRect(c * CELL, r * CELL, CELL, CELL);
        }
      }

      // Connected Evergreen Hedge Walls with Snow Caps & Holly Berries
      const isMazeWall = (r: number, c: number) =>
        r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r][c] === '#';

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = board[r][c];
          const tx = c * CELL;
          const ty = r * CELL;

          if (ch === '#') {
            const up = isMazeWall(r - 1, c);
            const dn = isMazeWall(r + 1, c);
            const lf = isMazeWall(r, c - 1);
            const rt = isMazeWall(r, c + 1);

            const x0 = lf ? tx : tx + 2;
            const x1 = rt ? tx + CELL : tx + CELL - 2;
            const y0 = up ? ty : ty + 2;
            const y1 = dn ? ty + CELL : ty + CELL - 2;

            // Shadow pine hedge base
            ctx.fillStyle = '#064E3B';
            ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

            // Inner lush holly-green body
            ctx.fillStyle = '#15803D';
            ctx.fillRect(x0 + (lf ? 0 : 2), y0 + (up ? 0 : 2), x1 - x0 - (lf ? 0 : 2) - (rt ? 0 : 2), y1 - y0 - (up ? 0 : 2) - (dn ? 0 : 2));

            // Crisp frosted snow edge along exposed top faces
            if (!up) {
              ctx.fillStyle = '#E2E8F0';
              ctx.fillRect(x0 + (lf ? 0 : 2), y0, x1 - x0 - (lf ? 0 : 2) - (rt ? 0 : 2), 3.2);
            }

            // Red holly berries tucked on exposed wall corners
            if (!up && !lf && (r + c) % 3 === 0) {
              ctx.fillStyle = '#DC2626';
              ctx.beginPath();
              ctx.arc(x0 + 6, y0 + 7, 2.2, 0, Math.PI * 2);
              ctx.arc(x0 + 10, y0 + 8.5, 1.9, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (ch === '-') {
            // Brass & Candy-Cane Ghost Lodge Gate
            ctx.fillStyle = '#F59E0B';
            ctx.fillRect(tx, ty + CELL / 2 - 2.5, CELL, 5);
            ctx.fillStyle = '#FEF3C7';
            ctx.fillRect(tx + 4, ty + CELL / 2 - 1, 6, 2);
            ctx.fillRect(tx + 14, ty + CELL / 2 - 1, 6, 2);
          } else if (ch === '.') {
            // Peppermint Candy Dot
            ctx.fillStyle = '#FFFDF7';
            ctx.strokeStyle = '#DC2626';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(tx + CELL / 2, ty + CELL / 2, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (ch === 'o') {
            // Rotating Golden Power North Star
            ctx.save();
            ctx.translate(tx + CELL / 2, ty + CELL / 2);
            ctx.rotate(elapsed * 2.5);
            const pulse = 1 + Math.sin(elapsed * 7) * 0.14;
            ctx.scale(pulse, pulse);
            ctx.fillStyle = '#FBBF24';
            ctx.strokeStyle = '#78350F';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let k = 0; k < 10; k++) {
              const a = (k * Math.PI) / 5 - Math.PI / 2;
              const rad = k % 2 === 0 ? 7.5 : 3.4;
              if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
              else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Center Bonus Gift Box
      if (bonusActive) {
        drawGiftBox(ctx, 9 * CELL + CELL / 2, 11 * CELL + CELL / 2, 16, '#DC2626', '#FDE047', Math.sin(elapsed * 4) * 0.12);
      }

      // Clean Classic Pac-Man Chomper facing travel direction (no eyes or hat)
      const dirAngle =
        pDir === 'right'
          ? 0
          : pDir === 'down'
            ? Math.PI / 2
            : pDir === 'left'
              ? Math.PI
              : -Math.PI / 2;

      if (deathPhase === 'RESPAWN') {
        const ringPulse = 12 + Math.sin(elapsed * 22) * 3;
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(px, py, ringPulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const blinkHidden =
        (deathPhase === 'DYING' && Math.floor(deathTimer * 18) % 2 === 0) ||
        (deathPhase === 'RESPAWN' && Math.floor(deathTimer * 16) % 2 === 0);

      if (!blinkHidden && !ended) {
        const dyingProgress = deathPhase === 'DYING' ? Math.max(0.15, deathTimer / 0.78) : 1;
        const mouth =
          deathPhase === 'DYING'
            ? 0.25 + (1 - dyingProgress) * 2.2
            : 0.12 + Math.abs(Math.sin(elapsed * 15)) * 0.58;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(dirAngle);
        ctx.scale(dyingProgress, dyingProgress);

        const heroGrad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 10);
        heroGrad.addColorStop(0, '#FEF08A');
        heroGrad.addColorStop(1, '#F59E0B');
        ctx.fillStyle = deathPhase === 'DYING' ? '#FCA5A5' : heroGrad;
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 9.8, mouth, Math.PI * 2 - mouth);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Detailed Frost Spirits (Ghosts)
      for (const sp of spirits) {
        ctx.save();
        ctx.translate(sp.x, sp.y);
        if (!sp.eaten) {
          const isBlue = sp.frightened > 0;
          const flash = isBlue && sp.frightened < 2 && Math.floor(elapsed * 10) % 2 === 0;
          ctx.fillStyle = isBlue ? (flash ? '#F8FAFC' : '#2563EB') : sp.color;
          ctx.strokeStyle = isBlue ? '#1E3A8A' : sp.rim;
          ctx.lineWidth = 1.5;

          ctx.beginPath();
          ctx.arc(0, -2, 9.6, Math.PI, 0);
          ctx.lineTo(9.6, 8.5);
          ctx.lineTo(4.8, 5.2);
          ctx.lineTo(0, 8.5);
          ctx.lineTo(-4.8, 5.2);
          ctx.lineTo(-9.6, 8.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          if (isBlue) {
            // Chattering wavy scared mouth
            ctx.strokeStyle = flash ? '#1E3A8A' : '#FFFFFF';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-5, 3);
            ctx.lineTo(-2.5, 1.5);
            ctx.lineTo(0, 3);
            ctx.lineTo(2.5, 1.5);
            ctx.lineTo(5, 3);
            ctx.stroke();
          }
        }
        // Expressive eyes tracking travel direction
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(-3.5, -3, 2.8, 3.4, 0, 0, Math.PI * 2);
        ctx.ellipse(3.5, -3, 2.8, 3.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        const look = DIRS[sp.dir];
        ctx.beginPath();
        ctx.arc(-3.5 + look.dx * 1.2, -3 + look.dy * 1.2, 1.4, 0, Math.PI * 2);
        ctx.arc(3.5 + look.dx * 1.2, -3 + look.dy * 1.2, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[460px] aspect-[456/504] rounded-2xl border-2 border-[#C89B4B] shadow-xl cursor-pointer touch-none select-none bg-[#0F1C2E]"
      />
      <p className="text-xs text-[#476085]">
        Steer with WASD / Arrows or Swipe — eat all peppermint dots, chomp North Stars to catch Snow-Spirits!
      </p>
    </div>
  );
};
