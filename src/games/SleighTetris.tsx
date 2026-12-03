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
  drawPineTree,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

const COLS = 10;
const ROWS = 16;

const SHAPES: number[][][] = [
  [[1, 1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[1, 1, 0], [0, 1, 1]],
];

const PIECE_COLORS = ['#D92B2B', '#F59E0B', '#128047', '#0B7AD1', '#A855F7', '#06B6D4', '#EC4899'];

export const SleighTetris: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };
  const actionsRef = useRef<{ move?: (dx: number) => void; rotate?: () => void; drop?: () => void }>({});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const CELL = 24;
    const W = COLS * CELL + 130;
    const H = ROWS * CELL;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const grid: (string | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    let score = 0;
    let linesCleared = 0;
    let dropTimer = 0;
    let elapsed = 0;
    let ended = false;
    let overTimeout: number | undefined;

    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const stars = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 67) % (W - 20)) + 10,
      y: ((i * 41) % (H - 30)) + 10,
      r: 0.9 + (i % 3) * 0.45,
      phase: i * 0.5,
    }));

    const makePiece = () => {
      const idx = Math.floor(Math.random() * SHAPES.length);
      return {
        shape: SHAPES[idx].map((r) => [...r]),
        color: PIECE_COLORS[idx],
        x: Math.floor((COLS - SHAPES[idx][0].length) / 2),
        y: 0,
      };
    };

    let cur = makePiece();
    let nextPiece = makePiece();

    const collides = (shape: number[][], px: number, py: number) => {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const gx = px + c;
          const gy = py + r;
          if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
          if (gy >= 0 && grid[gy][gx]) return true;
        }
      }
      return false;
    };

    const lockPiece = () => {
      for (let r = 0; r < cur.shape.length; r++) {
        for (let c = 0; c < cur.shape[r].length; c++) {
          if (!cur.shape[r][c]) continue;
          const gy = cur.y + r;
          const gx = cur.x + c;
          if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
            grid[gy][gx] = cur.color;
          }
        }
      }

      let clearedNow = 0;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (grid[r].every((c) => c !== null)) {
          grid.splice(r, 1);
          grid.unshift(Array(COLS).fill(null));
          clearedNow += 1;
          addBurst(particles, (COLS * CELL) / 2, r * CELL + 12, ['#FDE047', '#FFFFFF', '#D92B2B'], 16, [60, 200]);
          r += 1;
        }
      }

      if (clearedNow > 0) {
        const pts = [0, 100, 260, 480, 800][clearedNow] || clearedNow * 220;
        score += pts;
        linesCleared += clearedNow;
        sound.playCrush(1.1);
        sound.playChime(clearedNow);
        addPopup(popups, (COLS * CELL) / 2, 160, `+${pts} (${clearedNow}L)`, '#FDE047');
      } else {
        score += 15;
        sound.playTick();
      }

      cur = nextPiece;
      nextPiece = makePiece();
      if (collides(cur.shape, cur.x, cur.y)) {
        ended = true;
        sound.playHit();
        overTimeout = window.setTimeout(() => {
          callbacksRef.current.onGameOver(score, `Packed ${linesCleared} full toy rows into Santa's Sleigh`);
        }, 340);
      }
      callbacksRef.current.onScoreChange(score, `Rows ${linesCleared}`);
    };

    const move = (dx: number) => {
      if (ended) return;
      if (!collides(cur.shape, cur.x + dx, cur.y)) {
        cur.x += dx;
        sound.playTick();
      }
    };

    const rotate = () => {
      if (ended) return;
      const rot = cur.shape[0].map((_, c) => cur.shape.map((row) => row[c]).reverse());
      if (!collides(rot, cur.x, cur.y)) {
        cur.shape = rot;
        sound.playBounce(1.2);
      } else if (!collides(rot, cur.x - 1, cur.y)) {
        cur.shape = rot;
        cur.x -= 1;
        sound.playBounce(1.2);
      } else if (!collides(rot, cur.x + 1, cur.y)) {
        cur.shape = rot;
        cur.x += 1;
        sound.playBounce(1.2);
      }
    };

    const hardDrop = () => {
      if (ended) return;
      while (!collides(cur.shape, cur.x, cur.y + 1)) {
        cur.y += 1;
        score += 2;
      }
      lockPiece();
    };

    actionsRef.current = { move, rotate, drop: hardDrop };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        move(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        move(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        rotate();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        if (!collides(cur.shape, cur.x, cur.y + 1)) {
          cur.y += 1;
          score += 1;
        } else {
          lockPiece();
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) hardDrop();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    callbacksRef.current.onScoreChange(0, 'Rows 0');

    let lastTime = performance.now();
    let rafId = 0;

    const drawToyBlock = (x: number, y: number, color: string) => {
      const sz = CELL - 2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, sz, sz, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + 2, y + CELL - 6, sz - 2, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(x + 3, y + 3, sz - 4, 5);
      // Crossed gift ribbons
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(x + CELL / 2 - 1.5, y + 2, 3, sz - 2);
      ctx.fillRect(x + 2, y + CELL / 2 - 1.5, sz - 2, 3);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, sz, sz, 5);
      ctx.stroke();
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (!ended) {
        elapsed += dt;
        const interval = Math.max(0.18, 0.56 - linesCleared * 0.015);
        dropTimer += dt;
        if (dropTimer >= interval) {
          dropTimer -= interval;
          if (!collides(cur.shape, cur.x, cur.y + 1)) {
            cur.y += 1;
          } else {
            lockPiece();
          }
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { mountains: false, groundY: H, moonX: W - 40, moonY: H - 48 });

      // Well background with faint sleigh cargo grid
      const wellGrad = ctx.createLinearGradient(0, 0, 0, H);
      wellGrad.addColorStop(0, 'rgba(11, 36, 71, 0.92)');
      wellGrad.addColorStop(1, 'rgba(15, 58, 108, 0.92)');
      ctx.fillStyle = wellGrad;
      ctx.fillRect(0, 0, COLS * CELL, H);

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.1)';
      ctx.lineWidth = 1;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          ctx.strokeRect(c * CELL, r * CELL, CELL, CELL);
        }
      }

      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(1, 1, COLS * CELL - 2, H - 2);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const col = grid[r][c];
          if (col) drawToyBlock(c * CELL, r * CELL, col);
        }
      }

      // Ghost drop shadow preview
      let ghostY = cur.y;
      while (!collides(cur.shape, cur.x, ghostY + 1)) ghostY += 1;
      if (ghostY > cur.y) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
        ctx.lineWidth = 1.5;
        for (let r = 0; r < cur.shape.length; r++) {
          for (let c = 0; c < cur.shape[r].length; c++) {
            if (cur.shape[r][c]) {
              ctx.beginPath();
              ctx.roundRect((cur.x + c) * CELL + 2, (ghostY + r) * CELL + 2, CELL - 4, CELL - 4, 4);
              ctx.fill();
              ctx.stroke();
            }
          }
        }
      }

      // Active piece
      for (let r = 0; r < cur.shape.length; r++) {
        for (let c = 0; c < cur.shape[r].length; c++) {
          if (cur.shape[r][c]) {
            drawToyBlock((cur.x + c) * CELL, (cur.y + r) * CELL, cur.color);
          }
        }
      }

      // Framed Next Gift Card & miniature pine tree accent
      const panelX = COLS * CELL + 12;
      ctx.fillStyle = 'rgba(15, 33, 66, 0.85)';
      ctx.beginPath();
      ctx.roundRect(panelX, 14, 108, 128, 12);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.font = '800 11px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NEXT GIFT', panelX + 54, 34);
      const pw = nextPiece.shape[0].length * CELL;
      const offsetX = panelX + 54 - pw / 2;
      for (let r = 0; r < nextPiece.shape.length; r++) {
        for (let c = 0; c < nextPiece.shape[r].length; c++) {
          if (nextPiece.shape[r][c]) {
            drawToyBlock(offsetX + c * CELL, 54 + r * CELL, nextPiece.color);
          }
        }
      }
      ctx.textAlign = 'left';
      drawPineTree(ctx, panelX + 54, H - 30, 0.8, true);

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
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[370px] aspect-[370/384] rounded-2xl shadow-lg touch-none select-none border-2 border-[#B3DCF5]"
      />
      <div className="flex items-center gap-2 sm:hidden">
        <button type="button" onClick={() => actionsRef.current.move?.(-1)} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">←</button>
        <button type="button" onClick={() => actionsRef.current.rotate?.()} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">↻</button>
        <button type="button" onClick={() => actionsRef.current.drop?.()} className="px-3 py-1.5 rounded-lg bg-[#F59E0B] font-bold text-white">Drop</button>
        <button type="button" onClick={() => actionsRef.current.move?.(1)} className="px-3 py-1.5 rounded-lg bg-[#EAF5FC] font-bold text-[#0F4272]">→</button>
      </div>
      <p className="text-xs text-[#476085]">Arrow keys to move/rotate &amp; Spacebar to hard-drop Gift Blocks into Santa&apos;s cargo hold!</p>
    </div>
  );
};
