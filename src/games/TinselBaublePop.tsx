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
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface BaublePalette {
  name: string;
  base: string;
  light: string;
  dark: string;
  shine: string;
}

const BAUBLE_COLORS: BaublePalette[] = [
  { name: 'Ruby', base: '#E11D48', light: '#FB7185', dark: '#881337', shine: '#FFE4E6' },
  { name: 'Holly', base: '#16A34A', light: '#4ADE80', dark: '#14532D', shine: '#DCFCE7' },
  { name: 'Frost', base: '#0284C7', light: '#38BDF8', dark: '#0C4A6E', shine: '#E0F2FE' },
  { name: 'Bell', base: '#F59E0B', light: '#FDE047', dark: '#92400E', shine: '#FEF9C3' },
  { name: 'Plum', base: '#9333EA', light: '#C084FC', dark: '#581C87', shine: '#F3E8FF' },
  { name: 'Mint', base: '#06B6D4', light: '#67E8F9', dark: '#155E75', shine: '#CFFAFE' },
];

const STAR_ID = 99; // Rainbow Star Wildcard Bauble

interface GridBubble {
  color: number;
  popScale: number;
}

interface FallingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  rot: number;
}

export const TinselBaublePop: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 460;
    const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const LEFT = 18;
    const RIGHT = W - 18; // 442 (width 424)
    const TOP = 46;
    const R = 19;
    const ROW_H = R * Math.sqrt(3); // ~32.91
    const EVEN_COLS = 11;
    const ODD_COLS = 10;
    const MAX_ROWS = 13;
    const DANGER_Y = 452;
    const CANNON_X = W / 2;
    const CANNON_Y = 504;
    const SHOT_SPEED = 780;

    let topParity = 0; // Toggles when a new row drops at top so existing bubbles keep alignment
    let grid: (GridBubble | null)[][] = [];
    let wave = 1;
    let score = 0;
    let poppedTotal = 0;
    let streak = 0;
    let dropProgress = 0; // 0..1 continuous + shot pressure until top row drops
    let shotsFired = 0;
    let aimAngle = -Math.PI / 2;
    let elapsed = 0;
    let ended = false;
    let endTimer = 0;
    let gameOverSent = false;

    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const fallingBaubles: FallingBubble[] = [];
    const stars = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 71) % (W - 20)) + 10,
      y: ((i * 43) % (H - 40)) + 10,
      r: 0.8 + (i % 3) * 0.45,
      phase: i * 0.65,
    }));

    const colsForRow = (r: number) => ((r + topParity) % 2 === 0 ? EVEN_COLS : ODD_COLS);

    const cellCenter = (r: number, c: number) => {
      const odd = (r + topParity) % 2 === 1;
      const offsetX = odd ? R : 0;
      const startX = LEFT + (RIGHT - LEFT - EVEN_COLS * R * 2) / 2 + R;
      return {
        x: startX + offsetX + c * R * 2,
        y: TOP + R + r * ROW_H,
      };
    };

    const getNeighbors = (r: number, c: number): [number, number][] => {
      const odd = (r + topParity) % 2 === 1;
      const deltas = odd
        ? [
            [0, -1],
            [0, 1],
            [-1, 0],
            [-1, 1],
            [1, 0],
            [1, 1],
          ]
        : [
            [0, -1],
            [0, 1],
            [-1, -1],
            [-1, 0],
            [1, -1],
            [1, 0],
          ];
      const out: [number, number][] = [];
      for (const [dr, dc] of deltas) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < colsForRow(nr)) {
          out.push([nr, nc]);
        }
      }
      return out;
    };

    const activeColorSet = (): number[] => {
      const set = new Set<number>();
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          const cell = grid[r][c];
          if (cell && cell.color !== STAR_ID) set.add(cell.color);
        }
      }
      if (set.size === 0) {
        const count = Math.min(BAUBLE_COLORS.length, 4 + Math.floor(wave / 2));
        return Array.from({ length: count }, (_, i) => i);
      }
      return Array.from(set);
    };

    const pickShotColor = (allowStar = false): number => {
      if (allowStar && shotsFired > 0 && shotsFired % 18 === 0) {
        return STAR_ID;
      }
      const colors = activeColorSet();
      return colors[Math.floor(Math.random() * colors.length)];
    };

    const populateWave = (waveNum: number) => {
      topParity = 0;
      const colorCount = Math.min(BAUBLE_COLORS.length, 5 + Math.min(1, waveNum - 1));
      const initialRows = Math.min(7, 5 + Math.floor((waveNum - 1) / 2));
      grid = Array.from({ length: MAX_ROWS }, (_, r) =>
        Array.from({ length: colsForRow(r) }, () => null),
      );

      for (let r = 0; r < initialRows; r++) {
        const cols = colsForRow(r);
        for (let c = 0; c < cols; c++) {
          // Moderate clustering so bank shots matter
          const leftSame = c > 0 && grid[r][c - 1] && Math.random() < 0.24;
          const upSame = r > 0 && grid[r - 1][Math.min(c, colsForRow(r - 1) - 1)] && Math.random() < 0.18;
          let color = Math.floor(Math.random() * colorCount);
          if (leftSame && grid[r][c - 1]) color = grid[r][c - 1]!.color;
          else if (upSame) color = grid[r - 1][Math.min(c, colsForRow(r - 1) - 1)]!.color;
          grid[r][c] = { color, popScale: 1 };
        }
      }
    };

    populateWave(wave);

    let currentColor = pickShotColor(false);
    let flying: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      color: number;
    } | null = null;

    const checkDangerLine = (): boolean => {
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c]) {
            const pos = cellCenter(r, c);
            if (pos.y + R >= DANGER_Y) return true;
          }
        }
      }
      return false;
    };

    const triggerEnd = (msg: string) => {
      if (ended) return;
      ended = true;
      endTimer = 0.85;
      sound.playHit();
      addPopup(popups, W / 2, DANGER_Y - 36, msg, '#FCA5A5');
    };

    const addTopRow = () => {
      topParity ^= 1;
      const colorCount = Math.min(BAUBLE_COLORS.length, 5 + Math.min(1, wave - 1));
      const newTopCols = colsForRow(0);
      const newTopRow: (GridBubble | null)[] = Array.from({ length: newTopCols }, () => ({
        color: Math.floor(Math.random() * colorCount),
        popScale: 1,
      }));

      // Shift existing rows down by 1
      const shifted: (GridBubble | null)[][] = [newTopRow];
      for (let r = 0; r < MAX_ROWS - 1; r++) {
        shifted.push(grid[r]);
      }
      grid = shifted;

      sound.playCrush(0.75);
      addPopup(popups, W / 2, TOP + 28, 'NEW ROW DROPPED!', '#FDE047');

      if (checkDangerLine()) {
        triggerEnd('BAUBLES REACHED LINE!');
      }
    };

    const findBestSnapCell = (bx: number, by: number): [number, number] => {
      let bestR = 0;
      let bestC = 0;
      let bestDist = Infinity;

      for (let r = 0; r < MAX_ROWS; r++) {
        const cols = colsForRow(r);
        for (let c = 0; c < cols; c++) {
          if (grid[r][c] !== null) continue;
          // Must touch ceiling (r === 0) or at least one occupied neighbor
          const touchesCeiling = r === 0;
          const touchesNeighbor = getNeighbors(r, c).some(([nr, nc]) => grid[nr][nc] !== null);
          if (!touchesCeiling && !touchesNeighbor) continue;
          const pos = cellCenter(r, c);
          const d = Math.hypot(pos.x - bx, pos.y - by);
          if (d < bestDist) {
            bestDist = d;
            bestR = r;
            bestC = c;
          }
        }
      }
      return [bestR, bestC];
    };

    const resolveShotLanding = (row: number, col: number, shotColor: number) => {
      grid[row][col] = { color: shotColor, popScale: 1 };
      const landingPos = cellCenter(row, col);

      // Determine matching cells
      const toPop = new Set<string>();
      if (shotColor === STAR_ID) {
        // Rainbow Star pops all adjacent bubbles + matching clusters of touched colors!
        toPop.add(`${row},${col}`);
        const touchedColors = new Set<number>();
        for (const [nr, nc] of getNeighbors(row, col)) {
          const nb = grid[nr][nc];
          if (nb) {
            toPop.add(`${nr},${nc}`);
            if (nb.color !== STAR_ID) touchedColors.add(nb.color);
          }
        }
        // Also flood-fill each touched color from neighbors
        const queue: [number, number][] = [];
        for (const [nr, nc] of getNeighbors(row, col)) {
          if (grid[nr][nc]) queue.push([nr, nc]);
        }
        while (queue.length > 0) {
          const [cr, cc] = queue.shift()!;
          const cur = grid[cr][cc];
          if (!cur) continue;
          for (const [ar, ac] of getNeighbors(cr, cc)) {
            const ab = grid[ar][ac];
            const key = `${ar},${ac}`;
            if (ab && !toPop.has(key) && touchedColors.has(ab.color)) {
              toPop.add(key);
              queue.push([ar, ac]);
            }
          }
        }
      } else {
        const visited = new Set<string>([`${row},${col}`]);
        const queue: [number, number][] = [[row, col]];
        while (queue.length > 0) {
          const [cr, cc] = queue.shift()!;
          for (const [nr, nc] of getNeighbors(cr, cc)) {
            const key = `${nr},${nc}`;
            if (visited.has(key)) continue;
            const nb = grid[nr][nc];
            if (nb && nb.color === shotColor) {
              visited.add(key);
              queue.push([nr, nc]);
            }
          }
        }
        if (visited.size >= 3) {
          visited.forEach((k) => toPop.add(k));
        }
      }

      if (toPop.size >= 3 || (shotColor === STAR_ID && toPop.size >= 1)) {
        streak += 1;
        let sumX = 0;
        let sumY = 0;
        let poppedNow = 0;

        toPop.forEach((key) => {
          const [rStr, cStr] = key.split(',');
          const r = Number(rStr);
          const c = Number(cStr);
          const cell = grid[r][c];
          if (!cell) return;
          const pos = cellCenter(r, c);
          const pal =
            cell.color === STAR_ID
              ? { light: '#FDE047', shine: '#FFFFFF' }
              : BAUBLE_COLORS[cell.color];
          addBurst(particles, pos.x, pos.y, [pal.light, pal.shine, '#FDE047'], 8, [70, 215]);
          sumX += pos.x;
          sumY += pos.y;
          poppedNow += 1;
          grid[r][c] = null;
        });

        shockwaves.push({
          x: sumX / Math.max(1, poppedNow),
          y: sumY / Math.max(1, poppedNow),
          r: 14,
          alpha: 0.9,
          color: '#FDE047',
        });

        // Find any floating detached bubbles not anchored to row 0!
        const anchored = new Set<string>();
        const anchorQ: [number, number][] = [];
        for (let c = 0; c < colsForRow(0); c++) {
          if (grid[0][c]) {
            anchored.add(`0,${c}`);
            anchorQ.push([0, c]);
          }
        }
        while (anchorQ.length > 0) {
          const [cr, cc] = anchorQ.shift()!;
          for (const [nr, nc] of getNeighbors(cr, cc)) {
            const key = `${nr},${nc}`;
            if (!anchored.has(key) && grid[nr][nc]) {
              anchored.add(key);
              anchorQ.push([nr, nc]);
            }
          }
        }

        let droppedCount = 0;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < colsForRow(r); c++) {
            const cell = grid[r][c];
            if (cell && !anchored.has(`${r},${c}`)) {
              const pos = cellCenter(r, c);
              fallingBaubles.push({
                x: pos.x,
                y: pos.y,
                vx: (Math.random() - 0.5) * 140,
                vy: -60 - Math.random() * 60,
                color: cell.color,
                rot: Math.random() * Math.PI,
              });
              grid[r][c] = null;
              droppedCount += 1;
            }
          }
        }

        const mult = 1 + Math.min(4, streak - 1) * 0.25;
        const popPts = Math.round((poppedNow * 40 + droppedCount * 85) * mult);
        score += popPts;
        poppedTotal += poppedNow + droppedCount;

        if (droppedCount >= 3) {
          sound.playFanfare();
          addPopup(
            popups,
            sumX / Math.max(1, poppedNow),
            Math.max(TOP + 26, sumY / Math.max(1, poppedNow) - 18),
            `AVALANCHE! +${popPts}`,
            '#4ADE80',
          );
        } else {
          sound.playPop();
          if (streak >= 2) sound.playChime(streak);
          addPopup(
            popups,
            sumX / Math.max(1, poppedNow),
            Math.max(TOP + 26, sumY / Math.max(1, poppedNow) - 14),
            streak >= 2 ? `STREAK x${streak}! +${popPts}` : `+${popPts}`,
            '#FDE047',
          );
        }

        // Check if board completely cleared!
        const hasAny = grid.some((r) => r.some((cell) => cell !== null));
        if (!hasAny) {
          score += 1000;
          wave += 1;
          dropProgress = 0;
          sound.playFanfare();
          addBurst(particles, W / 2, H / 2 - 40, ['#FDE047', '#4ADE80', '#38BDF8', '#FB7185'], 44, [90, 300]);
          addPopup(popups, W / 2, TOP + 120, `WAVE ${wave}! +1000`, '#4ADE80');
          populateWave(wave);
        } else {
          // Even popping shots gently nudge the ceiling drop forward
          dropProgress = Math.min(0.95, dropProgress + 0.08);
        }
      } else {
        // Non-popping shot accelerates the ceiling drop!
        streak = 0;
        dropProgress += 0.34;
        sound.playTick();
        addBurst(particles, landingPos.x, landingPos.y, ['#E0F2FE', '#FFFFFF'], 4, [25, 70]);

        if (checkDangerLine()) {
          triggerEnd('BAUBLES REACHED LINE!');
        } else if (dropProgress >= 1) {
          dropProgress = 0;
          addTopRow();
        }
      }

      // Ensure loaded color still exists on the board (unless star)
      const remainingColors = activeColorSet();
      if (currentColor !== STAR_ID && !remainingColors.includes(currentColor)) {
        currentColor = remainingColors[Math.floor(Math.random() * remainingColors.length)];
      }

      callbacksRef.current.onScoreChange(
        score,
        `Wave ${wave} · Popped ${poppedTotal}`,
      );
    };

    const fireShot = () => {
      if (ended || flying) return;
      sound.startBgm(true);
      shotsFired += 1;
      flying = {
        x: CANNON_X + Math.cos(aimAngle) * 24,
        y: CANNON_Y + Math.sin(aimAngle) * 24,
        vx: Math.cos(aimAngle) * SHOT_SPEED,
        vy: Math.sin(aimAngle) * SHOT_SPEED,
        color: currentColor,
      };
      currentColor = pickShotColor(true);
      sound.playBounce(1.15);
    };

    const updateAimFromPoint = (px: number, py: number) => {
      const dx = px - CANNON_X;
      const dy = py - CANNON_Y;
      if (dy > -22) {
        aimAngle = dx >= 0 ? -0.22 : -Math.PI + 0.22;
        return;
      }
      const ang = Math.atan2(dy, dx);
      aimAngle = Math.max(-Math.PI + 0.22, Math.min(-0.22, ang));
    };

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    let pointerDown = false;
    const onPointerMove = (e: PointerEvent) => {
      if (ended) return;
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      if (y < CANNON_Y - 12 || pointerDown) {
        updateAimFromPoint(x, y);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ended || e.button === 2) return;
      sound.startBgm(true);
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      pointerDown = true;
      updateAimFromPoint(x, y);
      if (e.pointerType !== 'touch') {
        fireShot();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (ended) return;
      if (pointerDown && e.pointerType === 'touch') {
        const { x, y } = toCanvasCoords(e.clientX, e.clientY);
        updateAimFromPoint(x, y);
        fireShot();
      }
      pointerDown = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (ended) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        fireShot();
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keys.add(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const drawBauble = (x: number, y: number, colorIdx: number, radius = R, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;

      // Festive gold ornament hanger cap at top
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x - radius * 0.24, y - radius - 2, radius * 0.48, 4.5);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y - radius - 3.5, 2.5, 0, Math.PI * 2);
      ctx.stroke();

      if (colorIdx === STAR_ID) {
        const grad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 2, x, y, radius);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.4, '#FDE047');
        grad.addColorStop(0.78, '#EC4899');
        grad.addColorStop(1, '#7C3AED');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius - 0.8, 0, Math.PI * 2);
        ctx.fill();

        // Sparkly star emblem
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5 + elapsed * 1.5;
          const sr = i % 2 === 0 ? radius * 0.56 : radius * 0.24;
          if (i === 0) ctx.moveTo(x + Math.cos(a) * sr, y + Math.sin(a) * sr);
          else ctx.lineTo(x + Math.cos(a) * sr, y + Math.sin(a) * sr);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        const pal = BAUBLE_COLORS[colorIdx % BAUBLE_COLORS.length];
        const grad = ctx.createRadialGradient(
          x - radius * 0.34,
          y - radius * 0.34,
          radius * 0.12,
          x,
          y,
          radius,
        );
        grad.addColorStop(0, pal.shine);
        grad.addColorStop(0.28, pal.light);
        grad.addColorStop(0.75, pal.base);
        grad.addColorStop(1, pal.dark);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius - 0.8, 0, Math.PI * 2);
        ctx.fill();

        // Subtle festive equator band shimmer
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.72, 0.25, Math.PI - 0.25);
        ctx.stroke();

        // Glossy specular oval
        ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
        ctx.beginPath();
        ctx.ellipse(x - radius * 0.34, y - radius * 0.36, radius * 0.26, radius * 0.15, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, radius - 0.8, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const traceAimLine = (): { x: number; y: number }[] => {
      const pts: { x: number; y: number }[] = [{ x: CANNON_X, y: CANNON_Y }];
      let sx = CANNON_X;
      let sy = CANNON_Y;
      let dx = Math.cos(aimAngle);
      let dy = Math.sin(aimAngle);
      const step = 6;

      for (let i = 0; i < 160; i++) {
        sx += dx * step;
        sy += dy * step;
        if (sx <= LEFT + R) {
          sx = LEFT + R + (LEFT + R - sx);
          dx = Math.abs(dx);
          pts.push({ x: LEFT + R, y: sy });
        } else if (sx >= RIGHT - R) {
          sx = RIGHT - R - (sx - (RIGHT - R));
          dx = -Math.abs(dx);
          pts.push({ x: RIGHT - R, y: sy });
        }
        if (sy <= TOP + R) {
          pts.push({ x: sx, y: TOP + R });
          break;
        }
        let hit = false;
        for (let r = 0; r < MAX_ROWS && !hit; r++) {
          for (let c = 0; c < colsForRow(r); c++) {
            if (!grid[r][c]) continue;
            const pos = cellCenter(r, c);
            if (Math.hypot(pos.x - sx, pos.y - sy) <= R * 1.88) {
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          pts.push({ x: sx, y: sy });
          break;
        }
        if (i === 159) pts.push({ x: sx, y: sy });
      }
      return pts;
    };

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (!ended) {
        // Steady descending row pressure that speeds up across waves
        const dropInterval = Math.max(4.4, 7.5 - (wave - 1) * 0.7);
        dropProgress += dt / dropInterval;
        if (dropProgress >= 1) {
          dropProgress = 0;
          addTopRow();
          // Keep sparse boards lively by dropping an extra row if <= 2 rows remain
          const occupiedRows = grid.filter((r) => r.some((c) => c !== null)).length;
          if (!ended && occupiedRows <= 2) {
            addTopRow();
          }
        }

        if (keys.has('ArrowLeft') || keys.has('KeyA')) {
          aimAngle = Math.max(-Math.PI + 0.22, aimAngle - 1.85 * dt);
        }
        if (keys.has('ArrowRight') || keys.has('KeyD')) {
          aimAngle = Math.min(-0.22, aimAngle + 1.85 * dt);
        }

        // Sub-step projectile movement so fast baubles never tunnel through targets
        if (flying) {
          const subSteps = 4;
          const subDt = dt / subSteps;
          for (let s = 0; s < subSteps && flying; s++) {
            flying.x += flying.vx * subDt;
            flying.y += flying.vy * subDt;

            if (flying.x <= LEFT + R) {
              flying.x = LEFT + R;
              flying.vx = Math.abs(flying.vx);
              sound.playBounce(1.4);
            } else if (flying.x >= RIGHT - R) {
              flying.x = RIGHT - R;
              flying.vx = -Math.abs(flying.vx);
              sound.playBounce(1.4);
            }

            let collided = flying.y <= TOP + R;
            if (!collided) {
              for (let r = 0; r < MAX_ROWS && !collided; r++) {
                for (let c = 0; c < colsForRow(r); c++) {
                  if (!grid[r][c]) continue;
                  const pos = cellCenter(r, c);
                  if (Math.hypot(pos.x - flying.x, pos.y - flying.y) <= R * 1.86) {
                    collided = true;
                    break;
                  }
                }
              }
            }

            if (collided) {
              const [snapR, snapC] = findBestSnapCell(flying.x, flying.y);
              const shotColor = flying.color;
              flying = null;
              resolveShotLanding(snapR, snapC, shotColor);
            }
          }
        }
      } else if (!gameOverSent) {
        endTimer -= dt;
        if (endTimer <= 0) {
          gameOverSent = true;
          callbacksRef.current.onGameOver(
            score,
            `Reached Wave ${wave} and popped ${poppedTotal} Christmas baubles`,
          );
          return;
        }
      }

      // Update falling detached baubles
      for (let i = fallingBaubles.length - 1; i >= 0; i--) {
        const fb = fallingBaubles[i];
        fb.x += fb.vx * dt;
        fb.y += fb.vy * dt;
        fb.vy += 680 * dt;
        fb.rot += 4 * dt;
        if (fb.y >= DANGER_Y) {
          const pal = fb.color === STAR_ID ? { light: '#FDE047' } : BAUBLE_COLORS[fb.color];
          addBurst(particles, fb.x, DANGER_Y - 6, [pal.light, '#FFFFFF', '#FDE047'], 7, [60, 170]);
          fallingBaubles.splice(i, 1);
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      // --- RENDER ---
      ctx.save();
      ctx.scale(dpr, dpr);

      drawNorthPoleSky(ctx, W, H, elapsed, stars);

      // Top HUD Banner
      ctx.save();
      ctx.fillStyle = 'rgba(11, 31, 63, 0.78)';
      ctx.beginPath();
      ctx.roundRect(LEFT, 10, RIGHT - LEFT, 28, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#E0F2FE';
      ctx.fillText(`Wave ${wave} · Popped ${poppedTotal}`, LEFT + 12, 24);

      if (streak >= 2) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FDE047';
        ctx.fillText(`Hot Streak ×${streak}`, RIGHT - 12, 24);
      }
      ctx.restore();

      // Frosted Playfield Glass Walls
      ctx.save();
      ctx.fillStyle = 'rgba(9, 24, 52, 0.62)';
      ctx.beginPath();
      ctx.roundRect(LEFT, TOP, RIGHT - LEFT, DANGER_Y - TOP + 108, 18);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Candy-Cane Danger Threshold Line
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -elapsed * 18;
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(LEFT + 8, DANGER_Y);
      ctx.lineTo(RIGHT - 8, DANGER_Y);
      ctx.stroke();
      ctx.restore();

      // Aiming Dotted Ricochet Line
      if (!ended && !flying) {
        const pts = traceAimLine();
        const aimPal =
          currentColor === STAR_ID ? '#FDE047' : BAUBLE_COLORS[currentColor % BAUBLE_COLORS.length].light;
        ctx.save();
        ctx.strokeStyle = aimPal;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = -elapsed * 32;
        ctx.beginPath();
        pts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();

        // Target reticle at end of aim ray
        const endPt = pts[pts.length - 1];
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.5 + 0.25 * Math.sin(elapsed * 8);
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, R * 0.68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Anchored Baubles on Hex Grid
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < colsForRow(r); c++) {
          const cell = grid[r][c];
          if (!cell) continue;
          const pos = cellCenter(r, c);
          drawBauble(pos.x, pos.y, cell.color, R);
        }
      }

      // Falling Avalanche Baubles
      for (const fb of fallingBaubles) {
        drawBauble(fb.x, fb.y, fb.color, R * 0.94, 0.92);
      }

      // Flying Projectile Bauble
      if (flying) {
        drawBauble(flying.x, flying.y, flying.color, R);
      }

      // Row Drop Countdown Bar (Right side)
      ctx.save();
      ctx.fillStyle = 'rgba(15, 36, 74, 0.9)';
      ctx.beginPath();
      ctx.roundRect(RIGHT - 114, 478, 102, 62, 14);
      ctx.fill();
      ctx.strokeStyle = dropProgress >= 0.72 ? 'rgba(251, 113, 133, 0.75)' : 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = dropProgress >= 0.72 ? '#FDA4AF' : '#93C5FD';
      ctx.textAlign = 'center';
      ctx.fillText('NEXT DROP', RIGHT - 63, 498);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.beginPath();
      ctx.roundRect(RIGHT - 102, 515, 78, 10, 5);
      ctx.fill();
      const fillW = Math.max(4, Math.min(78, 78 * dropProgress));
      ctx.fillStyle = dropProgress >= 0.72 ? '#EF4444' : '#38BDF8';
      ctx.beginPath();
      ctx.roundRect(RIGHT - 102, 515, fillW, 10, 5);
      ctx.fill();
      ctx.restore();

      // Candy-Cane Cannon Launcher Barrel
      ctx.save();
      ctx.translate(CANNON_X, CANNON_Y);
      ctx.rotate(aimAngle + Math.PI / 2);
      ctx.fillStyle = '#D92B2B';
      ctx.beginPath();
      ctx.roundRect(-12, -36, 24, 38, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-12, -26, 24, 6);
      ctx.fillRect(-12, -13, 24, 6);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -36, 24, 38, 8);
      ctx.stroke();
      ctx.restore();

      // Launcher Base Ring & Current Loaded Bauble
      ctx.save();
      ctx.fillStyle = '#0B3B6D';
      ctx.beginPath();
      ctx.arc(CANNON_X, CANNON_Y + 4, 28, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();

      if (!flying) {
        drawBauble(CANNON_X, CANNON_Y, currentColor, R);
      }

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[460px] aspect-[46/56] rounded-2xl shadow-xl cursor-crosshair touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">
        Aim and click/release (or A/D + Space) to bounce baubles and pop 3+ matching ornaments!
      </p>
    </div>
  );
};
