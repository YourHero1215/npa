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

const GRID = 8;

type MotifKind = 'gift' | 'holly' | 'snowflake' | 'star' | 'peppermint' | 'gingerbread' | 'sugarplum';

interface BlockStyle {
  base: string;
  light: string;
  dark: string;
  glow: string;
  motif: MotifKind;
}

const BLOCK_STYLES: BlockStyle[] = [
  { base: '#D92B2B', light: '#FB7185', dark: '#881337', glow: 'rgba(225, 29, 72, 0.5)', motif: 'gift' },
  { base: '#15803D', light: '#4ADE80', dark: '#064E3B', glow: 'rgba(22, 163, 74, 0.5)', motif: 'holly' },
  { base: '#0284C7', light: '#7DD3FC', dark: '#0C4A6E', glow: 'rgba(14, 165, 233, 0.5)', motif: 'snowflake' },
  { base: '#D97706', light: '#FDE047', dark: '#78350F', glow: 'rgba(245, 158, 11, 0.5)', motif: 'star' },
  { base: '#E11D48', light: '#FDA4AF', dark: '#9F1239', glow: 'rgba(244, 63, 94, 0.5)', motif: 'peppermint' },
  { base: '#B45309', light: '#F59E0B', dark: '#6B2F06', glow: 'rgba(217, 119, 6, 0.45)', motif: 'gingerbread' },
  { base: '#7C3AED', light: '#C4B5FD', dark: '#4C1D95', glow: 'rgba(139, 92, 246, 0.5)', motif: 'sugarplum' },
];

const SHAPE_POOL: { cells: number[][]; weight: number }[] = [
  { cells: [[1]], weight: 4 },
  { cells: [[1, 1]], weight: 6 },
  { cells: [[1], [1]], weight: 6 },
  { cells: [[1, 1, 1]], weight: 7 },
  { cells: [[1], [1], [1]], weight: 7 },
  { cells: [[1, 1, 1, 1]], weight: 5 },
  { cells: [[1], [1], [1], [1]], weight: 5 },
  { cells: [[1, 1, 1, 1, 1]], weight: 3 },
  { cells: [[1], [1], [1], [1], [1]], weight: 3 },
  { cells: [[1, 1], [1, 1]], weight: 8 },
  { cells: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], weight: 3 },
  { cells: [[1, 1, 1], [1, 1, 1]], weight: 4 },
  { cells: [[1, 1], [1, 1], [1, 1]], weight: 4 },
  { cells: [[1, 1], [1, 0]], weight: 6 },
  { cells: [[1, 1], [0, 1]], weight: 6 },
  { cells: [[1, 0], [1, 1]], weight: 6 },
  { cells: [[0, 1], [1, 1]], weight: 6 },
  { cells: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], weight: 4 },
  { cells: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], weight: 4 },
  { cells: [[1, 1, 1], [1, 0, 0], [1, 0, 0]], weight: 4 },
  { cells: [[1, 1, 1], [0, 0, 1], [0, 0, 1]], weight: 4 },
  { cells: [[1, 0], [1, 0], [1, 1]], weight: 5 },
  { cells: [[0, 1], [0, 1], [1, 1]], weight: 5 },
  { cells: [[1, 1, 1], [1, 0, 0]], weight: 5 },
  { cells: [[1, 1, 1], [0, 0, 1]], weight: 5 },
  { cells: [[1, 1, 1], [0, 1, 0]], weight: 5 },
  { cells: [[0, 1, 0], [1, 1, 1]], weight: 5 },
  { cells: [[1, 0], [1, 1], [1, 0]], weight: 5 },
  { cells: [[0, 1], [1, 1], [0, 1]], weight: 5 },
  { cells: [[1, 1, 0], [0, 1, 1]], weight: 4 },
  { cells: [[0, 1, 1], [1, 1, 0]], weight: 4 },
  { cells: [[1, 0], [1, 1], [0, 1]], weight: 4 },
  { cells: [[0, 1], [1, 1], [1, 0]], weight: 4 },
];

interface TrayPiece {
  shape: number[][];
  styleIdx: number;
  cellCount: number;
  rows: number;
  cols: number;
  used: boolean;
  spawnAnim: number;
}

interface ClearingTile {
  r: number;
  c: number;
  styleIdx: number;
  progress: number;
  delay: number;
}

interface PlacedPulse {
  r: number;
  c: number;
  life: number;
}

interface FallingFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

function countCells(shape: number[][]): number {
  let n = 0;
  for (const row of shape) {
    for (const v of row) {
      if (v) n++;
    }
  }
  return n;
}

function pickWeightedShape(): number[][] {
  let total = 0;
  for (const item of SHAPE_POOL) total += item.weight;
  let roll = Math.random() * total;
  for (const item of SHAPE_POOL) {
    roll -= item.weight;
    if (roll <= 0) return item.cells;
  }
  return SHAPE_POOL[0].cells;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  if (w <= 0 || h <= 0) return;
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawChristmasBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  style: BlockStyle,
  alpha = 1,
  highlight = false,
) {
  if (size <= 2 || alpha <= 0.01) return;
  const pad = Math.min(size * 0.16, Math.max(0.6, size * 0.055));
  const bx = x + pad;
  const by = y + pad;
  const bw = size - pad * 2;
  const bh = size - pad * 2;
  if (bw <= 2 || bh <= 2) return;
  const radius = Math.max(2, Math.min(size * 0.18, bw / 2, bh / 2));
  const cx = bx + bw / 2;
  const cy = by + bh / 2;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Soft drop shadow
  roundRectPath(ctx, bx + 0.5, by + 1.5, bw, bh, radius);
  ctx.fillStyle = 'rgba(4, 10, 24, 0.35)';
  ctx.fill();

  // Base richly shaded tile
  const grad = ctx.createLinearGradient(bx, by, bx + bw * 0.25, by + bh);
  grad.addColorStop(0, style.light);
  grad.addColorStop(0.32, style.base);
  grad.addColorStop(1, style.dark);

  roundRectPath(ctx, bx, by, bw, bh, radius);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip interior for Christmas pattern motifs
  ctx.save();
  roundRectPath(ctx, bx, by, bw, bh, radius);
  ctx.clip();

  if (style.motif === 'peppermint') {
    // Crisp diagonal cream peppermint candy stripes
    ctx.fillStyle = '#FFFDF9';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-Math.PI / 4);
    const step = Math.max(5, bw * 0.34);
    for (let sx = -bw * 1.4; sx < bw * 1.4; sx += step * 2) {
      ctx.fillRect(sx, -bh * 1.4, step * 0.92, bh * 2.8);
    }
    ctx.restore();
    // Subtle crimson shading vignette over stripes
    const glaze = ctx.createLinearGradient(bx, by, bx, by + bh);
    glaze.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    glaze.addColorStop(0.6, 'rgba(225, 29, 72, 0.08)');
    glaze.addColorStop(1, 'rgba(136, 19, 55, 0.26)');
    ctx.fillStyle = glaze;
    ctx.fillRect(bx, by, bw, bh);
  } else if (style.motif === 'gift') {
    // Satin gold gift ribbon cross + delicate center bow
    const rw = Math.max(2.6, bw * 0.18);
    const ribGrad = ctx.createLinearGradient(cx - rw, by, cx + rw, by + bh);
    ribGrad.addColorStop(0, '#FEF08A');
    ribGrad.addColorStop(0.5, '#F59E0B');
    ribGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = ribGrad;
    ctx.fillRect(cx - rw / 2, by, rw, bh);
    ctx.fillRect(bx, cy - rw / 2, bw, rw);
    if (bw >= 14) {
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(0.8, bw * 0.03);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + side * rw * 0.72, cy - rw * 0.35, rw * 0.7, rw * 0.45, side * 0.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, rw * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style.motif === 'holly') {
    // Embossed inner bevel + sculpted holly leaves & ruby berries
    const r = bw * 0.26;
    if (bw >= 14) {
      ctx.fillStyle = '#86EFAC';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 0.9;
      for (const ang of [-0.55, 0.55]) {
        ctx.save();
        ctx.translate(cx, cy + 1);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.7, -r * 0.8, r * 1.15, -r * 0.15);
        ctx.quadraticCurveTo(r * 0.55, r * 0.55, 0, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#7F1D1D';
      for (const [ox, oy] of [[-r * 0.22, r * 0.2], [r * 0.22, r * 0.2], [0, -r * 0.18]]) {
        ctx.beginPath();
        ctx.arc(cx + ox, cy + oy, Math.max(1.5, bw * 0.075), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (style.motif === 'snowflake') {
    // Crystal 6-arm snowflake etched in frost
    if (bw >= 12) {
      const arm = bw * 0.3;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = Math.max(1.1, bw * 0.055);
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const ax = cx + Math.cos(a) * arm;
        const ay = cy + Math.sin(a) * arm;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ax, ay);
        if (bw >= 22) {
          const midX = cx + Math.cos(a) * arm * 0.6;
          const midY = cy + Math.sin(a) * arm * 0.6;
          ctx.moveTo(midX, midY);
          ctx.lineTo(midX + Math.cos(a + 0.7) * arm * 0.34, midY + Math.sin(a + 0.7) * arm * 0.34);
          ctx.moveTo(midX, midY);
          ctx.lineTo(midX + Math.cos(a - 0.7) * arm * 0.34, midY + Math.sin(a - 0.7) * arm * 0.34);
        }
        ctx.stroke();
      }
    }
  } else if (style.motif === 'star') {
    // Embossed Christmas 5-point star
    if (bw >= 12) {
      const outerR = bw * 0.31;
      const innerR = outerR * 0.44;
      ctx.fillStyle = '#FEF9C3';
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(0.8, bw * 0.035);
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (style.motif === 'gingerbread') {
    // Royal icing stitched inner frame + crimson gumdrop center
    const inset = Math.max(2, bw * 0.16);
    if (bw > inset * 2.4) {
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.9)';
      ctx.lineWidth = Math.max(1.2, bw * 0.055);
      ctx.setLineDash([Math.max(2, bw * 0.11), Math.max(1.8, bw * 0.09)]);
      roundRectPath(ctx, bx + inset, by + inset, bw - inset * 2, bh - inset * 2, Math.max(1.5, radius * 0.55));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (bw >= 14) {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.8, bw * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(cx - bw * 0.17, cy, Math.max(1.2, bw * 0.065), 0, Math.PI * 2);
      ctx.arc(cx + bw * 0.17, cy, Math.max(1.2, bw * 0.065), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style.motif === 'sugarplum') {
    // Silver filigree diamond ornament & pearl jewel
    if (bw >= 12) {
      const r = bw * 0.3;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
      ctx.lineWidth = Math.max(1, bw * 0.045);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.5, bw * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Glossy top crystal glaze across all holiday blocks
  if (bw > 6 && bh > 6) {
    roundRectPath(ctx, bx + 2, by + 1.5, bw - 4, bh * 0.32, Math.max(1, radius * 0.6));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fill();
  }
  ctx.restore();

  // Crisp beveled outer rim
  roundRectPath(ctx, bx, by, bw, bh, radius);
  ctx.strokeStyle = highlight ? '#FEF08A' : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = highlight ? 2.2 : 1.1;
  ctx.stroke();

  ctx.restore();
}

function drawGarlandCrown(ctx: CanvasRenderingContext2D, boardX: number, boardY: number, boardW: number, elapsed: number) {
  const topY = boardY - 11;
  const lightColors = ['#FDE047', '#EF4444', '#38BDF8', '#4ADE80', '#FB923C'];

  // Pine needle garland swoops draped across the top of the toybox frame
  ctx.save();
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const gx = boardX - 6 + t * (boardW + 12);
    const sag = Math.sin(t * Math.PI * 2) * 5;
    const gy = topY - 10 + Math.abs(sag) * 0.55;
    ctx.fillStyle = i % 2 === 0 ? '#14532D' : '#166534';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 14, 9, (i % 3 - 1) * 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
    ctx.beginPath();
    ctx.ellipse(gx - 2, gy - 3, 7, 3.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Twinkling fairy light bulbs along the garland
  for (let i = 0; i < 11; i++) {
    const t = (i + 0.5) / 11;
    const lx = boardX + t * boardW;
    const ly = topY - 6 + Math.abs(Math.sin(t * Math.PI * 2)) * 3;
    const col = lightColors[i % lightColors.length];
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 4.2 + i * 1.1);

    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 11);
    glow.addColorStop(0, col);
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.save();
    ctx.globalAlpha = pulse * 0.75;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(lx - 1, ly - 1, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center Crimson Velvet Bow & Holly Berry Medallion
  const bx = boardX + boardW / 2;
  const by = topY - 12;
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 1.6;
  // Ribbon tails
  ctx.beginPath();
  ctx.moveTo(bx - 4, by + 2);
  ctx.lineTo(bx - 19, by + 20);
  ctx.lineTo(bx - 9, by + 17);
  ctx.lineTo(bx, by + 5);
  ctx.lineTo(bx + 9, by + 17);
  ctx.lineTo(bx + 19, by + 20);
  ctx.lineTo(bx + 4, by + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bow loops
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(bx + side * 14, by - 2, 13, 8, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#FDE047';
  ctx.strokeStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const ToyBlockBlast: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 480;
    const H = 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const CELL = 46;
    const BOARD_W = GRID * CELL; // 368
    const BOARD_X = (W - BOARD_W) / 2; // 56
    const BOARD_Y = 58;
    const TRAY_Y = 446;
    const TRAY_H = 100;
    const SLOT_W = 132;
    const SLOT_GAP = 14;
    const TRAY_START_X = (W - (SLOT_W * 3 + SLOT_GAP * 2)) / 2; // 28

    const board: number[][] = Array.from({ length: GRID }, () => Array(GRID).fill(-1));

    let score = 0;
    let linesTotal = 0;
    let combo = 0;
    let bestCombo = 0;
    let streakGrace = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let elapsed = 0;
    let ended = false;
    let noMovesTimer = 0;
    let gameOverCalled = false;

    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const clearingTiles: ClearingTile[] = [];
    const placedPulses: PlacedPulse[] = [];

    const stars = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 73) % (W - 20)) + 10,
      y: ((i * 47) % (H - 30)) + 10,
      r: 0.8 + (i % 3) * 0.45,
      phase: i * 0.7,
    }));

    const flakes: FallingFlake[] = Array.from({ length: 36 }, (_, i) => ({
      x: (i * 53) % W,
      y: (i * 41) % H,
      vx: -10 - (i % 4) * 5,
      vy: 24 + (i % 5) * 11,
      r: 1.1 + (i % 3) * 0.7,
      alpha: 0.3 + (i % 4) * 0.14,
    }));

    const canPlaceAt = (shape: number[][], startR: number, startC: number): boolean => {
      for (let r = 0; r < shape.length; r++) {
        for (let c = 0; c < shape[r].length; c++) {
          if (!shape[r][c]) continue;
          const gr = startR + r;
          const gc = startC + c;
          if (gr < 0 || gr >= GRID || gc < 0 || gc >= GRID) return false;
          if (board[gr][gc] !== -1) return false;
        }
      }
      return true;
    };

    const canPlaceAnywhere = (shape: number[][]): boolean => {
      const rows = shape.length;
      const cols = shape[0].length;
      for (let r = 0; r <= GRID - rows; r++) {
        for (let c = 0; c <= GRID - cols; c++) {
          if (canPlaceAt(shape, r, c)) return true;
        }
      }
      return false;
    };

    const findFittingShape = (): number[][] | null => {
      const shuffled = [...SHAPE_POOL].sort(() => Math.random() - 0.5);
      for (const item of shuffled) {
        if (canPlaceAnywhere(item.cells)) return item.cells;
      }
      return null;
    };

    const createPiece = (shape?: number[][]): TrayPiece => {
      const s = shape ?? pickWeightedShape();
      return {
        shape: s,
        styleIdx: Math.floor(Math.random() * BLOCK_STYLES.length),
        cellCount: countCells(s),
        rows: s.length,
        cols: s[0].length,
        used: false,
        spawnAnim: 1,
      };
    };

    let tray: TrayPiece[] = [createPiece(), createPiece(), createPiece()];
    callbacksRef.current.onScoreChange(0, '0 Lines');

    const triggerGameOver = () => {
      if (ended) return;
      ended = true;
      noMovesTimer = 0.85;
      sound.playHit();
      addPopup(popups, W / 2, BOARD_Y + BOARD_W / 2, 'NO MOVES LEFT!', '#FCA5A5');
    };

    const checkRemainingMoves = () => {
      const unused = tray.filter((p) => !p.used);
      if (unused.length === 0) {
        const nextTray = [createPiece(), createPiece(), createPiece()];
        if (!nextTray.some((p) => canPlaceAnywhere(p.shape))) {
          const playable = findFittingShape();
          if (playable) {
            nextTray[Math.floor(Math.random() * 3)] = createPiece(playable);
          }
        }
        tray = nextTray;
        if (!tray.some((p) => canPlaceAnywhere(p.shape))) {
          triggerGameOver();
        }
      } else {
        if (!unused.some((p) => canPlaceAnywhere(p.shape))) {
          triggerGameOver();
        }
      }
    };

    let selectedSlot: number | null = null;
    let draggingSlot: number | null = null;
    let dragPointerX = 0;
    let dragPointerY = 0;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragMoved = false;
    let dragIsTouch = false;
    let hoverRow: number | null = null;
    let hoverCol: number | null = null;

    const computeSnapGrid = (
      piece: TrayPiece,
      worldCenterX: number,
      worldCenterY: number,
    ): { row: number; col: number } | null => {
      const topLeftX = worldCenterX - (piece.cols * CELL) / 2;
      const topLeftY = worldCenterY - (piece.rows * CELL) / 2;
      const col = Math.round((topLeftX - BOARD_X) / CELL);
      const row = Math.round((topLeftY - BOARD_Y) / CELL);
      if (canPlaceAt(piece.shape, row, col)) {
        return { row, col };
      }
      return null;
    };

    const computePendingClears = (
      shape: number[][],
      startR: number,
      startC: number,
    ): { rows: number[]; cols: number[] } => {
      const fullRows: number[] = [];
      const fullCols: number[] = [];

      for (let r = 0; r < GRID; r++) {
        let full = true;
        for (let c = 0; c < GRID; c++) {
          const filledByPiece =
            r >= startR &&
            r < startR + shape.length &&
            c >= startC &&
            c < startC + shape[0].length &&
            shape[r - startR][c - startC] === 1;
          if (board[r][c] === -1 && !filledByPiece) {
            full = false;
            break;
          }
        }
        if (full) fullRows.push(r);
      }

      for (let c = 0; c < GRID; c++) {
        let full = true;
        for (let r = 0; r < GRID; r++) {
          const filledByPiece =
            r >= startR &&
            r < startR + shape.length &&
            c >= startC &&
            c < startC + shape[0].length &&
            shape[r - startR][c - startC] === 1;
          if (board[r][c] === -1 && !filledByPiece) {
            full = false;
            break;
          }
        }
        if (full) fullCols.push(c);
      }

      return { rows: fullRows, cols: fullCols };
    };

    const placePiece = (slotIdx: number, startR: number, startC: number) => {
      const piece = tray[slotIdx];
      if (!piece || piece.used || !canPlaceAt(piece.shape, startR, startC)) return;

      piece.used = true;
      selectedSlot = null;
      hoverRow = null;
      hoverCol = null;

      let sumX = 0;
      let sumY = 0;
      for (let r = 0; r < piece.rows; r++) {
        for (let c = 0; c < piece.cols; c++) {
          if (!piece.shape[r][c]) continue;
          const gr = startR + r;
          const gc = startC + c;
          board[gr][gc] = piece.styleIdx;
          placedPulses.push({ r: gr, c: gc, life: 0.25 });
          sumX += BOARD_X + gc * CELL + CELL / 2;
          sumY += BOARD_Y + gr * CELL + CELL / 2;
        }
      }

      const placePts = piece.cellCount * 10;
      score += placePts;

      const centerX = sumX / piece.cellCount;
      const centerY = sumY / piece.cellCount;

      const fullRows: number[] = [];
      const fullCols: number[] = [];
      for (let r = 0; r < GRID; r++) {
        if (board[r].every((v) => v !== -1)) fullRows.push(r);
      }
      for (let c = 0; c < GRID; c++) {
        let colFull = true;
        for (let r = 0; r < GRID; r++) {
          if (board[r][c] === -1) {
            colFull = false;
            break;
          }
        }
        if (colFull) fullCols.push(c);
      }

      const lineCount = fullRows.length + fullCols.length;

      if (lineCount > 0) {
        combo += 1;
        streakGrace = 2;
        if (combo > bestCombo) bestCombo = combo;
        linesTotal += lineCount;

        const baseClearPts =
          lineCount === 1 ? 100 : lineCount === 2 ? 300 : lineCount === 3 ? 600 : 1000 + (lineCount - 4) * 400;
        const comboMult = 1 + (combo - 1) * 0.5;
        const clearPts = Math.round(baseClearPts * comboMult);
        score += clearPts;

        const clearedKeys = new Set<string>();
        fullRows.forEach((r) => {
          for (let c = 0; c < GRID; c++) {
            const key = `${r},${c}`;
            if (!clearedKeys.has(key)) {
              clearedKeys.add(key);
              clearingTiles.push({
                r,
                c,
                styleIdx: board[r][c],
                progress: 0,
                delay: c * 0.022,
              });
            }
          }
        });
        fullCols.forEach((c) => {
          for (let r = 0; r < GRID; r++) {
            const key = `${r},${c}`;
            if (!clearedKeys.has(key)) {
              clearedKeys.add(key);
              clearingTiles.push({
                r,
                c,
                styleIdx: board[r][c],
                progress: 0,
                delay: r * 0.022,
              });
            }
          }
        });

        for (const r of fullRows) {
          for (let c = 0; c < GRID; c++) {
            const st = BLOCK_STYLES[board[r][c]] ?? BLOCK_STYLES[0];
            addBurst(
              particles,
              BOARD_X + c * CELL + CELL / 2,
              BOARD_Y + r * CELL + CELL / 2,
              [st.light, '#FDE047', '#FFFFFF'],
              5,
              [70, 210],
            );
          }
          shockwaves.push({
            x: BOARD_X + BOARD_W / 2,
            y: BOARD_Y + r * CELL + CELL / 2,
            r: 20,
            alpha: 0.9,
            color: '#FDE047',
          });
        }
        for (const c of fullCols) {
          for (let r = 0; r < GRID; r++) {
            const st = BLOCK_STYLES[board[r][c]] ?? BLOCK_STYLES[0];
            addBurst(
              particles,
              BOARD_X + c * CELL + CELL / 2,
              BOARD_Y + r * CELL + CELL / 2,
              [st.light, '#38BDF8', '#FFFFFF'],
              5,
              [70, 210],
            );
          }
          shockwaves.push({
            x: BOARD_X + c * CELL + CELL / 2,
            y: BOARD_Y + BOARD_W / 2,
            r: 20,
            alpha: 0.9,
            color: '#38BDF8',
          });
        }

        for (const r of fullRows) {
          for (let c = 0; c < GRID; c++) board[r][c] = -1;
        }
        for (const c of fullCols) {
          for (let r = 0; r < GRID; r++) board[r][c] = -1;
        }

        const allClear = board.every((row) => row.every((cell) => cell === -1));
        if (allClear) {
          score += 1500;
          addBurst(particles, W / 2, BOARD_Y + BOARD_W / 2, ['#FDE047', '#4ADE80', '#38BDF8', '#FB7185'], 44, [100, 320]);
          addPopup(popups, W / 2, BOARD_Y + BOARD_W / 2 - 22, 'ALL CLEAR! +1500', '#4ADE80');
          sound.playFanfare();
        } else if (lineCount >= 2 || combo >= 3) {
          sound.playFanfare();
        } else {
          sound.playCrush(1.0);
          sound.playChime(combo);
        }

        shakeTime = Math.min(0.28, 0.1 + lineCount * 0.045);
        shakeMag = Math.min(8, 2.5 + lineCount * 1.5);

        const banner =
          lineCount >= 4
            ? `MEGA BLAST! +${clearPts}`
            : lineCount === 3
              ? `TRIPLE BLAST! +${clearPts}`
              : lineCount === 2
                ? `DOUBLE BLAST! +${clearPts}`
                : combo >= 2
                  ? `COMBO x${combo}! +${clearPts}`
                  : `+${clearPts}`;
        addPopup(popups, Math.max(95, Math.min(W - 95, centerX)), Math.max(BOARD_Y + 34, centerY - 12), banner, '#FDE047');
      } else {
        if (streakGrace > 0) {
          streakGrace -= 1;
          if (streakGrace === 0) combo = 0;
        } else {
          combo = 0;
        }
        sound.playTick();
        addPopup(popups, centerX, centerY, `+${placePts}`, '#E0F2FE');
      }

      callbacksRef.current.onScoreChange(
        score,
        `${linesTotal} Lines${combo > 1 ? ` · Combo x${combo}` : ''}`,
      );
      checkRemainingMoves();
    };

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ended) return;
      sound.startBgm(true);
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      dragIsTouch = e.pointerType === 'touch';

      if (y >= TRAY_Y - 14) {
        for (let i = 0; i < 3; i++) {
          if (tray[i].used) continue;
          const sx = TRAY_START_X + i * (SLOT_W + SLOT_GAP);
          if (x >= sx - 6 && x <= sx + SLOT_W + 6) {
            draggingSlot = i;
            dragStartX = x;
            dragStartY = y;
            dragPointerX = x;
            dragPointerY = y - (dragIsTouch ? 48 : 0);
            dragMoved = false;
            canvas.setPointerCapture?.(e.pointerId);
            sound.playTick();
            return;
          }
        }
      }

      if (selectedSlot !== null && !tray[selectedSlot]?.used) {
        const piece = tray[selectedSlot];
        const snap = computeSnapGrid(piece, x, y);
        if (snap) {
          placePiece(selectedSlot, snap.row, snap.col);
        } else {
          selectedSlot = null;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (ended) return;
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);

      if (draggingSlot !== null) {
        if (Math.hypot(x - dragStartX, y - dragStartY) > 7) {
          dragMoved = true;
        }
        dragPointerX = x;
        dragPointerY = y - (dragIsTouch ? 48 : 0);
        const piece = tray[draggingSlot];
        const snap = computeSnapGrid(piece, dragPointerX, dragPointerY);
        if (snap) {
          hoverRow = snap.row;
          hoverCol = snap.col;
        } else {
          hoverRow = null;
          hoverCol = null;
        }
      } else if (selectedSlot !== null && !tray[selectedSlot]?.used) {
        const piece = tray[selectedSlot];
        const snap = computeSnapGrid(piece, x, y);
        if (snap) {
          hoverRow = snap.row;
          hoverCol = snap.col;
        } else {
          hoverRow = null;
          hoverCol = null;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (ended || draggingSlot === null) return;
      const slot = draggingSlot;
      const piece = tray[slot];
      draggingSlot = null;

      if (dragMoved) {
        const snap = computeSnapGrid(piece, dragPointerX, dragPointerY);
        if (snap) {
          placePiece(slot, snap.row, snap.col);
        } else {
          hoverRow = null;
          hoverCol = null;
        }
      } else {
        selectedSlot = selectedSlot === slot ? null : slot;
        hoverRow = null;
        hoverCol = null;
      }

      if (canvas.hasPointerCapture?.(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    };

    const onPointerCancel = () => {
      draggingSlot = null;
      hoverRow = null;
      hoverCol = null;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

      for (const p of tray) {
        if (p.spawnAnim > 0) p.spawnAnim = Math.max(0, p.spawnAnim - dt * 4.5);
      }
      for (let i = placedPulses.length - 1; i >= 0; i--) {
        placedPulses[i].life -= dt;
        if (placedPulses[i].life <= 0) placedPulses.splice(i, 1);
      }
      for (let i = clearingTiles.length - 1; i >= 0; i--) {
        const ct = clearingTiles[i];
        if (ct.delay > 0) {
          ct.delay -= dt;
        } else {
          ct.progress += dt * 4.2;
          if (ct.progress >= 1) clearingTiles.splice(i, 1);
        }
      }
      for (const fl of flakes) {
        fl.x += fl.vx * dt;
        fl.y += fl.vy * dt;
        if (fl.x < -8) fl.x += W + 16;
        if (fl.y > H + 8) {
          fl.y = -6;
          fl.x = Math.random() * W;
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      if (ended && !gameOverCalled) {
        noMovesTimer -= dt;
        if (noMovesTimer <= 0) {
          gameOverCalled = true;
          callbacksRef.current.onGameOver(
            score,
            `Cleared ${linesTotal} lines · Best Combo x${Math.max(1, bestCombo)}`,
          );
          return;
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (shakeTime > 0) {
        const dx = (Math.random() - 0.5) * shakeMag * 2;
        const dy = (Math.random() - 0.5) * shakeMag * 2;
        ctx.translate(dx, dy);
      }

      // 1. Midnight North Pole Village Sky + Aurora + Snow Hills
      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        aurora: true,
        mountains: true,
        groundY: H - 115,
        moonX: 54,
        moonY: 42,
      });

      // Softly drifting snowflakes in the night backdrop
      for (const fl of flakes) {
        ctx.fillStyle = `rgba(241, 245, 249, ${fl.alpha})`;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Handcrafted North Pole Toybox Board Frame (Candy-cane molding + Mahogany + Brass corners)
      ctx.save();
      // Candy-cane outer border frame
      roundRectPath(ctx, BOARD_X - 11, BOARD_Y - 11, BOARD_W + 22, BOARD_W + 22, 18);
      ctx.fillStyle = '#B91C1C';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#FFFDF9';
      for (let sx = -BOARD_W; sx < BOARD_W * 2; sx += 24) {
        ctx.beginPath();
        ctx.moveTo(BOARD_X + sx, BOARD_Y - 14);
        ctx.lineTo(BOARD_X + sx + 12, BOARD_Y - 14);
        ctx.lineTo(BOARD_X + sx - 42, BOARD_Y + BOARD_W + 14);
        ctx.lineTo(BOARD_X + sx - 54, BOARD_Y + BOARD_W + 14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Inner carved evergreen & brass bezel
      roundRectPath(ctx, BOARD_X - 6, BOARD_Y - 6, BOARD_W + 12, BOARD_W + 12, 14);
      const frameGrad = ctx.createLinearGradient(BOARD_X, BOARD_Y, BOARD_X, BOARD_Y + BOARD_W);
      frameGrad.addColorStop(0, '#133824');
      frameGrad.addColorStop(1, '#0A2215');
      ctx.fillStyle = frameGrad;
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Brass corner rivets
      for (const [rx, ry] of [
        [BOARD_X - 4, BOARD_Y - 4],
        [BOARD_X + BOARD_W + 4, BOARD_Y - 4],
        [BOARD_X - 4, BOARD_Y + BOARD_W + 4],
        [BOARD_X + BOARD_W + 4, BOARD_Y + BOARD_W + 4],
      ]) {
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Pine & Holly Garland Crown with twinkling fairy lights across top of board
      drawGarlandCrown(ctx, BOARD_X, BOARD_Y, BOARD_W, elapsed);

      // Compute preview pending clears if hovering valid spot
      const activeSlot = draggingSlot !== null && dragMoved ? draggingSlot : selectedSlot;
      const activePiece = activeSlot !== null ? tray[activeSlot] : null;
      const pending =
        activePiece && !activePiece.used && hoverRow !== null && hoverCol !== null
          ? computePendingClears(activePiece.shape, hoverRow, hoverCol)
          : { rows: [], cols: [] };
      const pendingRowSet = new Set(pending.rows);
      const pendingColSet = new Set(pending.cols);

      // Solid Frosted Evergreen Recessed Grid Cells & Placed Christmas Blocks
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const cx = BOARD_X + c * CELL;
          const cy = BOARD_Y + r * CELL;

          const isAlt = (r + c) % 2 === 0;
          roundRectPath(ctx, cx + 2, cy + 2, CELL - 4, CELL - 4, 7);
          ctx.fillStyle = isAlt ? '#0E2D24' : '#0A221B';
          ctx.fill();
          ctx.strokeStyle = 'rgba(134, 239, 172, 0.14)';
          ctx.lineWidth = 1;
          ctx.stroke();

          if (board[r][c] !== -1) {
            const willClear = pendingRowSet.has(r) || pendingColSet.has(c);
            const st = BLOCK_STYLES[board[r][c]];
            drawChristmasBlock(ctx, cx, cy, CELL, st, 1, willClear);
          }
        }
      }

      // Snap Ghost Preview on Board
      if (activePiece && !activePiece.used && hoverRow !== null && hoverCol !== null) {
        const st = BLOCK_STYLES[activePiece.styleIdx];
        const clearsSomething = pending.rows.length > 0 || pending.cols.length > 0;
        for (let r = 0; r < activePiece.rows; r++) {
          for (let c = 0; c < activePiece.cols; c++) {
            if (!activePiece.shape[r][c]) continue;
            const gx = BOARD_X + (hoverCol + c) * CELL;
            const gy = BOARD_Y + (hoverRow + r) * CELL;
            drawChristmasBlock(ctx, gx, gy, CELL, st, clearsSomething ? 0.78 : 0.52, clearsSomething);
          }
        }
      }

      // Glowing golden starlight beams on rows/cols about to blast!
      if (pending.rows.length > 0 || pending.cols.length > 0) {
        const pulse = 0.24 + 0.16 * Math.sin(elapsed * 12);
        ctx.save();
        ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
        for (const r of pending.rows) {
          roundRectPath(ctx, BOARD_X + 2, BOARD_Y + r * CELL + 2, BOARD_W - 4, CELL - 4, 8);
          ctx.fill();
        }
        for (const c of pending.cols) {
          roundRectPath(ctx, BOARD_X + c * CELL + 2, BOARD_Y + 2, CELL - 4, BOARD_W - 4, 8);
          ctx.fill();
        }
        ctx.restore();
      }

      // Placement quick flash
      for (const pl of placedPulses) {
        ctx.save();
        ctx.strokeStyle = '#FEF08A';
        ctx.globalAlpha = pl.life * 2.8;
        ctx.lineWidth = 2.5;
        roundRectPath(
          ctx,
          BOARD_X + pl.c * CELL + 2,
          BOARD_Y + pl.r * CELL + 2,
          CELL - 4,
          CELL - 4,
          7,
        );
        ctx.stroke();
        ctx.restore();
      }

      // Clearing pop animations
      for (const ct of clearingTiles) {
        if (ct.delay > 0) continue;
        const scale = Math.max(0, 1 - ct.progress);
        const s = CELL * scale;
        const offset = (CELL - s) / 2;
        const st = BLOCK_STYLES[ct.styleIdx] ?? BLOCK_STYLES[0];
        drawChristmasBlock(
          ctx,
          BOARD_X + ct.c * CELL + offset,
          BOARD_Y + ct.r * CELL + offset,
          s,
          st,
          scale,
          true,
        );
      }
      ctx.restore();

      // 3. Snow-Dusted Toy Workshop Shelf (Bottom 3-Piece Tray)
      for (let i = 0; i < 3; i++) {
        const sx = TRAY_START_X + i * (SLOT_W + SLOT_GAP);
        const piece = tray[i];
        const isSelected = selectedSlot === i;
        const isDragged = draggingSlot === i && dragMoved;

        ctx.save();
        roundRectPath(ctx, sx, TRAY_Y, SLOT_W, TRAY_H, 16);
        const slotGrad = ctx.createLinearGradient(sx, TRAY_Y, sx, TRAY_Y + TRAY_H);
        if (isSelected) {
          slotGrad.addColorStop(0, 'rgba(20, 83, 45, 0.92)');
          slotGrad.addColorStop(1, 'rgba(6, 44, 24, 0.95)');
        } else {
          slotGrad.addColorStop(0, 'rgba(13, 35, 68, 0.88)');
          slotGrad.addColorStop(1, 'rgba(7, 20, 44, 0.92)');
        }
        ctx.fillStyle = slotGrad;
        ctx.fill();

        // Frosted snow cap rim on top of each toy shelf slot
        ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
        roundRectPath(ctx, sx + 8, TRAY_Y + 2, SLOT_W - 16, 5, 2.5);
        ctx.fill();

        ctx.strokeStyle = isSelected ? '#FDE047' : 'rgba(200, 155, 75, 0.6)';
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        roundRectPath(ctx, sx, TRAY_Y, SLOT_W, TRAY_H, 16);
        ctx.stroke();
        ctx.restore();

        if (!piece.used && !isDragged) {
          const canFit = canPlaceAnywhere(piece.shape);
          const maxDim = Math.max(piece.rows, piece.cols);
          const miniCell = Math.min(24, Math.floor(SLOT_H_LIMIT(SLOT_W, TRAY_H) / maxDim));
          const popScale = 1 - piece.spawnAnim * 0.35;
          const cellSize = miniCell * popScale;
          const pw = piece.cols * cellSize;
          const ph = piece.rows * cellSize;
          const ox = sx + (SLOT_W - pw) / 2;
          const oy = TRAY_Y + (TRAY_H - ph) / 2;
          const st = BLOCK_STYLES[piece.styleIdx];

          for (let r = 0; r < piece.rows; r++) {
            for (let c = 0; c < piece.cols; c++) {
              if (!piece.shape[r][c]) continue;
              drawChristmasBlock(
                ctx,
                ox + c * cellSize,
                oy + r * cellSize,
                cellSize,
                st,
                canFit ? 1 : 0.36,
                isSelected,
              );
            }
          }
        }
      }

      // 4. Floating Dragged Christmas Block Piece
      if (draggingSlot !== null && dragMoved) {
        const piece = tray[draggingSlot];
        if (piece && !piece.used) {
          const st = BLOCK_STYLES[piece.styleIdx];
          const pw = piece.cols * CELL;
          const ph = piece.rows * CELL;
          const ox = dragPointerX - pw / 2;
          const oy = dragPointerY - ph / 2;
          ctx.save();
          ctx.shadowColor = st.glow;
          ctx.shadowBlur = 16;
          for (let r = 0; r < piece.rows; r++) {
            for (let c = 0; c < piece.cols; c++) {
              if (!piece.shape[r][c]) continue;
              drawChristmasBlock(ctx, ox + c * CELL, oy + r * CELL, CELL, st, 0.95, true);
            }
          }
          ctx.restore();
        }
      }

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
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[480px] aspect-[6/7] rounded-2xl shadow-xl cursor-grab active:cursor-grabbing touch-none select-none border-2 border-[#C89B4B]"
      />
      <p className="text-xs text-[#476085]">
        Drag festive blocks onto the 8×8 board (or tap a piece, then tap the board) to clear rows &amp; columns!
      </p>
    </div>
  );
};

function SLOT_H_LIMIT(slotW: number, trayH: number): number {
  return Math.min(slotW - 22, trayH - 18);
}
