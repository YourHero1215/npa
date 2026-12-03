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

const W = 860;
const H = 500;
const SEG_LEN = 200;
const DRAW_DISTANCE = 85;
const CAMERA_H = 1000;
const CAMERA_DEPTH = 0.84;
const ROAD_HALF_W = 680;
const HORIZON_Y = H * 0.39;
const PLAYER_Z_OFFSET = 920;

interface TrackObj {
  id: number;
  z: number;
  laneX: number; // -0.78 .. 0.78 across track width
  kind: 'bell' | 'drift' | 'ice';
  seed: number;
}

interface SnowFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  depth: number;
}

interface TrailSpray {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface ProjectedRow {
  idx: number;
  sx: number;
  sy: number;
  sw: number;
  curve: number;
  worldY: number;
  scale: number;
  clipY: number;
}

function getSegmentCurve(segIdx: number): number {
  return (
    Math.sin(segIdx * 0.042) * 1.45 +
    Math.sin(segIdx * 0.017 + 1.1) * 1.15 +
    Math.cos(segIdx * 0.085) * 0.35
  );
}

function getSegmentElevation(segIdx: number): number {
  return (
    Math.sin(segIdx * 0.055) * 280 +
    Math.cos(segIdx * 0.024 + 0.6) * 210
  );
}

export const TurboSleigh: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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

    let playerX = 0; // -1 .. +1
    let playerVelX = 0;
    let targetX: number | null = null;
    const keys: Record<string, boolean> = {};

    let trackZ = 0;
    let speed = 2900;
    let score = 0;
    let distanceMeters = 0;
    let spinOutTimer = 0;
    let spinDir = 1;
    let iceCooldown = 0;
    let elapsed = 0;
    let nextSpawnZ = SEG_LEN * 10;
    let nextObjId = 1;
    let skyParallaxX = 0;
    let ended = false;
    let shake = 0;
    let leanAngle = 0;
    let lastSleighX = W / 2;
    let lastSleighY = H - 83;

    const objs: TrackObj[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const sprays: TrailSpray[] = [];

    const stars = Array.from({ length: 78 }, (_, i) => ({
      x: ((i * 197 + 43) % (W + 160)) - 80,
      y: 12 + ((i * 89 + 19) % 195),
      r: 0.7 + (i % 4) * 0.42,
      phase: i * 0.85,
    }));

    const snowflakes: SnowFlake[] = Array.from({ length: 68 }, (_, i) => ({
      x: (i * 83) % W,
      y: (i * 57) % H,
      vx: -38 - (i % 5) * 14,
      vy: 75 + (i % 6) * 26,
      r: 0.9 + (i % 3) * 0.65,
      depth: 0.5 + (i % 4) * 0.35,
    }));

    // Pre-seed initial track objects down the snowy valley
    for (let k = 0; k < 18; k++) {
      const r = Math.random();
      const kind: TrackObj['kind'] = r < 0.44 ? 'bell' : r < 0.72 ? 'drift' : 'ice';
      const laneLimit = kind === 'ice' ? 0.62 : 0.74;
      objs.push({
        id: nextObjId++,
        z: nextSpawnZ,
        laneX: Math.random() * (laneLimit * 2) - laneLimit,
        kind,
        seed: Math.random() * 100,
      });
      nextSpawnZ += SEG_LEN * (3.6 + Math.random() * 2.8);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const norm = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2.15;
      targetX = Math.max(-0.96, Math.min(0.96, norm));
    };
    const onPointerLeave = () => {
      targetX = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
        e.preventDefault();
        keys[e.code] = true;
        targetX = null;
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

    // --- Detailed Custom Canvas Art Renderers ---

    const drawMidnightMountains = (parallax: number) => {
      // Far jagged moonlit peaks
      const farShift = ((parallax * 0.25) % W + W) % W;
      for (let pass = -1; pass <= 1; pass++) {
        const ox = pass * W - farShift;
        const farPts: [number, number][] = [
          [0, 212],
          [85, 134],
          [165, 182],
          [260, 108],
          [355, 174],
          [465, 118],
          [560, 176],
          [660, 98],
          [760, 166],
          [860, 132],
          [860, 224],
          [0, 224],
        ];
        ctx.fillStyle = '#142B4F';
        ctx.beginPath();
        ctx.moveTo(ox + farPts[0][0], farPts[0][1]);
        for (let i = 1; i < farPts.length; i++) {
          ctx.lineTo(ox + farPts[i][0], farPts[i][1]);
        }
        ctx.closePath();
        ctx.fill();

        // Moonlit icy ridges on left flanks
        ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
        for (let i = 1; i <= 9; i += 2) {
          const [px, py] = farPts[i];
          const [lx, ly] = farPts[i - 1];
          ctx.beginPath();
          ctx.moveTo(ox + px, py);
          ctx.lineTo(ox + lx + (px - lx) * 0.35, ly + (py - ly) * 0.35);
          ctx.lineTo(ox + px - 12, py + 44);
          ctx.lineTo(ox + px + 6, py + 24);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Closer evergreen treeline ridge
      const nearShift = ((parallax * 0.55) % W + W) % W;
      for (let pass = -1; pass <= 1; pass++) {
        const ox = pass * W - nearShift;
        ctx.fillStyle = '#0D213D';
        ctx.beginPath();
        ctx.moveTo(ox, 232);
        for (let x = 0; x <= W; x += 28) {
          const ridgeH = 182 + Math.sin(x * 0.022) * 14 + Math.cos(x * 0.065) * 9;
          ctx.lineTo(ox + x, ridgeH);
          ctx.lineTo(ox + x + 14, ridgeH + 10);
        }
        ctx.lineTo(ox + W, 236);
        ctx.closePath();
        ctx.fill();
      }
    };

    const drawDetailedSnowPine = (x: number, baseY: number, scale: number, seed: number) => {
      if (scale < 0.03) return;
      ctx.save();
      ctx.translate(x, baseY);
      ctx.scale(scale, scale);

      // Soft moonlit ground shadow
      ctx.fillStyle = 'rgba(7, 17, 36, 0.42)';
      ctx.beginPath();
      ctx.ellipse(10, 2, 54, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      // Textured dark spruce trunk
      const trunkGrad = ctx.createLinearGradient(-10, -45, 10, 0);
      trunkGrad.addColorStop(0, '#451A03');
      trunkGrad.addColorStop(0.5, '#78350F');
      trunkGrad.addColorStop(1, '#271002');
      ctx.fillStyle = trunkGrad;
      ctx.beginPath();
      ctx.moveTo(-10, 2);
      ctx.lineTo(-6, -54);
      ctx.lineTo(6, -54);
      ctx.lineTo(10, 2);
      ctx.closePath();
      ctx.fill();

      // Layered irregular bough tiers with thick curved snow pillows
      const tiers = [
        { y: -34, w: 68, h: 62 },
        { y: -76, w: 54, h: 56 },
        { y: -115, w: 40, h: 50 },
        { y: -150, w: 26, h: 42 },
      ];

      const sway = Math.sin(seed + elapsed * 1.4) * 1.5;
      for (let t = 0; t < tiers.length; t++) {
        const tier = tiers[t];
        const ty = tier.y;
        const tw = tier.w;
        const th = tier.h;

        // Deep pine shadow foliage with jagged bough tips
        const pineGrad = ctx.createLinearGradient(-tw, ty - th, tw, ty);
        pineGrad.addColorStop(0, '#0F4C3A');
        pineGrad.addColorStop(0.55, '#093829');
        pineGrad.addColorStop(1, '#042219');
        ctx.fillStyle = pineGrad;
        ctx.beginPath();
        ctx.moveTo(sway * (t + 1) * 0.3, ty - th);
        ctx.quadraticCurveTo(tw * 0.48, ty - th * 0.42, tw, ty);
        ctx.quadraticCurveTo(tw * 0.55, ty + 8, tw * 0.28, ty + 3);
        ctx.quadraticCurveTo(0, ty + 10, -tw * 0.28, ty + 3);
        ctx.quadraticCurveTo(-tw * 0.55, ty + 8, -tw, ty);
        ctx.quadraticCurveTo(-tw * 0.48, ty - th * 0.42, sway * (t + 1) * 0.3, ty - th);
        ctx.closePath();
        ctx.fill();

        // Moonlit frost-covered upper snow pillow draping over boughs
        const snowGrad = ctx.createLinearGradient(0, ty - th, 0, ty - th * 0.15);
        snowGrad.addColorStop(0, '#F8FAFC');
        snowGrad.addColorStop(0.6, '#CBD5E1');
        snowGrad.addColorStop(1, '#64748B');
        ctx.fillStyle = snowGrad;
        ctx.beginPath();
        ctx.moveTo(sway * (t + 1) * 0.3, ty - th);
        ctx.quadraticCurveTo(tw * 0.38, ty - th * 0.58, tw * 0.72, ty - th * 0.26);
        ctx.quadraticCurveTo(tw * 0.32, ty - th * 0.16, 0, ty - th * 0.34);
        ctx.quadraticCurveTo(-tw * 0.32, ty - th * 0.16, -tw * 0.72, ty - th * 0.26);
        ctx.quadraticCurveTo(-tw * 0.38, ty - th * 0.58, sway * (t + 1) * 0.3, ty - th);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    };

    const drawLanternPost = (x: number, baseY: number, scale: number, side: number) => {
      if (scale < 0.04) return;
      ctx.save();
      ctx.translate(x, baseY);
      ctx.scale(scale, scale);

      // Warm amber snow-pool light on snowbank
      const poolGrad = ctx.createRadialGradient(-side * 18, 0, 2, -side * 18, 0, 62);
      poolGrad.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
      poolGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.12)');
      poolGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(-side * 18, 0, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Timber post + snow base mound
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#451A03';
      ctx.strokeStyle = '#1C0A00';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-4.5, -124, 9, 125);
      ctx.strokeRect(-4.5, -124, 9, 125);

      // Wrought-iron crossarm overhanging the track
      const armDir = -side;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -116);
      ctx.lineTo(armDir * 24, -116);
      ctx.moveTo(0, -98);
      ctx.quadraticCurveTo(armDir * 10, -112, armDir * 18, -116);
      ctx.stroke();

      // Hanging brass carriage lantern
      const lx = armDir * 22;
      const ly = -98;
      const glow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 42);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
      glow.addColorStop(0.35, 'rgba(245, 158, 11, 0.42)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 42, 0, Math.PI * 2);
      ctx.fill();

      // Lantern housing
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(lx - 8, ly - 10);
      ctx.lineTo(lx, ly - 17);
      ctx.lineTo(lx + 8, ly - 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx - 7, ly - 10);
      ctx.lineTo(lx + 7, ly - 10);
      ctx.lineTo(lx + 5, ly + 4);
      ctx.lineTo(lx - 5, ly + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny snow cap atop lantern
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(lx, ly - 15, 7, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawPerspectiveTrackObj = (
      obj: TrackObj,
      sx: number,
      baseY: number,
      scale: number,
    ) => {
      if (scale < 0.04) return;
      ctx.save();
      ctx.translate(sx, baseY);
      ctx.scale(scale, scale);

      if (obj.kind === 'bell') {
        const hover = Math.sin(elapsed * 5 + obj.seed) * 6;
        // Golden reflection pool on snow
        const pool = ctx.createRadialGradient(0, 2, 2, 0, 2, 36);
        pool.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
        pool.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = pool;
        ctx.beginPath();
        ctx.ellipse(0, 2, 36, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(0, -34 + hover);
        ctx.rotate(Math.sin(elapsed * 4.5 + obj.seed) * 0.14);

        // 3D Sculpted Brass Bell
        const bellGrad = ctx.createLinearGradient(-22, -22, 24, 18);
        bellGrad.addColorStop(0, '#FEF08A');
        bellGrad.addColorStop(0.35, '#F59E0B');
        bellGrad.addColorStop(0.75, '#B45309');
        bellGrad.addColorStop(1, '#78350F');
        ctx.fillStyle = bellGrad;
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-11, -20);
        ctx.bezierCurveTo(-12, -4, -18, 8, -24, 15);
        ctx.quadraticCurveTo(0, 22, 24, 15);
        ctx.bezierCurveTo(18, 8, 12, -4, 11, -20);
        ctx.arc(0, -20, 11, 0, Math.PI, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Specular highlight curve on bell
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, -14);
        ctx.quadraticCurveTo(-10, 0, -14, 11);
        ctx.stroke();

        // Dark bell interior & clapper
        ctx.fillStyle = '#451A03';
        ctx.beginPath();
        ctx.ellipse(0, 16, 17, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, 19, 5, 0, Math.PI * 2);
        ctx.fill();

        // Crimson velvet bow on crown
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#7F1D1D';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -29);
        ctx.bezierCurveTo(-14, -38, -16, -22, 0, -27);
        ctx.bezierCurveTo(16, -22, 14, -38, 0, -29);
        ctx.fill();
        ctx.stroke();
      } else if (obj.kind === 'drift') {
        // Wind-sculpted Snowdrift Berm (concave shadow undercut + sharp snow crest)
        ctx.fillStyle = 'rgba(8, 20, 44, 0.48)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 62, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        const driftGrad = ctx.createLinearGradient(-56, -34, 56, 4);
        driftGrad.addColorStop(0, '#E2E8F0');
        driftGrad.addColorStop(0.45, '#CBD5E1');
        driftGrad.addColorStop(1, '#64748B');
        ctx.fillStyle = driftGrad;
        ctx.beginPath();
        ctx.moveTo(-58, 2);
        ctx.bezierCurveTo(-46, -22, -16, -36, 18, -28);
        ctx.bezierCurveTo(42, -22, 54, -8, 58, 2);
        ctx.quadraticCurveTo(0, 8, -58, 2);
        ctx.closePath();
        ctx.fill();

        // Sculpted leeward shadow trough
        ctx.fillStyle = 'rgba(30, 58, 95, 0.55)';
        ctx.beginPath();
        ctx.moveTo(-42, 1);
        ctx.bezierCurveTo(-18, -18, 12, -20, 44, 1);
        ctx.quadraticCurveTo(0, 6, -42, 1);
        ctx.closePath();
        ctx.fill();

        // Crisp sunlit/moonlit windswept ridge highlight
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-48, -4);
        ctx.bezierCurveTo(-24, -28, 6, -33, 42, -14);
        ctx.stroke();
      }

      ctx.restore();
    };

    const drawHeroSleigh = (
      sx: number,
      sy: number,
      bank: number,
      spinAngle: number,
      timeSec: number,
    ) => {
      ctx.save();
      ctx.translate(sx, sy);

      // Ground contact shadow beneath sleigh
      ctx.fillStyle = 'rgba(4, 11, 26, 0.56)';
      ctx.beginPath();
      ctx.ellipse(0, 32, 62, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(bank + spinAngle);

      // Twin Forged Brass & Steel Runners (Rear 3/4 view)
      for (const side of [-1, 1]) {
        const rx = side * 38;
        // Strut supports
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * 24, 12);
        ctx.lineTo(rx, 26);
        ctx.moveTo(side * 20, -4);
        ctx.lineTo(rx + side * 4, 24);
        ctx.stroke();

        // Main steel-shod runner rail with curled rear tip
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(rx + side * 7, 29);
        ctx.lineTo(rx, 26);
        ctx.quadraticCurveTo(rx - side * 2, 16, rx + side * 6, 12);
        ctx.stroke();

        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(rx - side * 2, 29.5);
        ctx.lineTo(rx + side * 7, 29.5);
        ctx.stroke();
      }

      // Twin Under-Deck Brass Rocket Nozzles & Exhaust Plumes
      for (const side of [-1, 1]) {
        const nx = side * 16;
        const ny = 20;

        // Animated Exhaust Plume
        const flameLen = 24 + Math.sin(timeSec * 48 + side) * 5;
        const outerFlame = ctx.createLinearGradient(nx, ny, nx, ny + flameLen);
        outerFlame.addColorStop(0, '#FEF08A');
        outerFlame.addColorStop(0.45, '#F97316');
        outerFlame.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = outerFlame;
        ctx.beginPath();
        ctx.moveTo(nx - 8, ny);
        ctx.quadraticCurveTo(nx - 6, ny + flameLen * 0.55, nx, ny + flameLen);
        ctx.quadraticCurveTo(nx + 6, ny + flameLen * 0.55, nx + 8, ny);
        ctx.closePath();
        ctx.fill();

        // Inner white-hot core
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(nx - 4, ny);
        ctx.lineTo(nx, ny + flameLen * 0.45);
        ctx.lineTo(nx + 4, ny);
        ctx.closePath();
        ctx.fill();

        // Brass Nozzle Bell
        const nozGrad = ctx.createLinearGradient(nx - 9, ny - 10, nx + 9, ny);
        nozGrad.addColorStop(0, '#78350F');
        nozGrad.addColorStop(0.45, '#FBBF24');
        nozGrad.addColorStop(1, '#451A03');
        ctx.fillStyle = nozGrad;
        ctx.strokeStyle = '#290F02';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(nx - 6, ny - 9);
        ctx.lineTo(nx + 6, ny - 9);
        ctx.lineTo(nx + 9, ny + 1);
        ctx.lineTo(nx - 9, ny + 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Sculpted Crimson Lacquered Sleigh Chassis & Curved Side Cowls
      const bodyGrad = ctx.createLinearGradient(-44, -22, 44, 22);
      bodyGrad.addColorStop(0, '#B91C1C');
      bodyGrad.addColorStop(0.32, '#EF4444');
      bodyGrad.addColorStop(0.7, '#DC2626');
      bodyGrad.addColorStop(1, '#7F1D1D');

      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-42, -12);
      ctx.bezierCurveTo(-48, 6, -38, 22, -22, 22);
      ctx.lineTo(22, 22);
      ctx.bezierCurveTo(38, 22, 48, 6, 42, -12);
      ctx.bezierCurveTo(34, -20, 22, -16, 16, -8);
      ctx.lineTo(-16, -8);
      ctx.bezierCurveTo(-22, -16, -34, -20, -42, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold filigree molding band & curled rear deck trim
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-39, -6);
      ctx.bezierCurveTo(-40, 8, -32, 16, -20, 16);
      ctx.lineTo(20, 16);
      ctx.bezierCurveTo(32, 16, 40, 8, 39, -6);
      ctx.stroke();

      // Twin glowing ruby carriage tail-lamps on rear fenders
      for (const side of [-1, 1]) {
        const lx = side * 37;
        const ly = -2;
        const tailGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
        tailGlow.addColorStop(0, 'rgba(252, 165, 165, 0.95)');
        tailGlow.addColorStop(0.45, 'rgba(239, 68, 68, 0.5)');
        tailGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = tailGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FCA5A5';
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Overflowing Burlap Toy Sack + Protruding Presents behind Santa
      ctx.save();
      // Peeking wrapped gifts
      ctx.fillStyle = '#0EA5E9';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 1.4;
      ctx.save();
      ctx.translate(18, -22);
      ctx.rotate(0.22);
      ctx.fillRect(-7, -8, 14, 14);
      ctx.strokeRect(-7, -8, 14, 14);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-1.5, -8, 3, 14);
      ctx.restore();

      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#14532D';
      ctx.save();
      ctx.translate(-17, -21);
      ctx.rotate(-0.24);
      ctx.fillRect(-7, -8, 14, 14);
      ctx.strokeRect(-7, -8, 14, 14);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-1.5, -8, 3, 14);
      ctx.restore();

      // Burlap sack folds
      const sackGrad = ctx.createLinearGradient(-22, -24, 22, 6);
      sackGrad.addColorStop(0, '#B45309');
      sackGrad.addColorStop(0.55, '#92400E');
      sackGrad.addColorStop(1, '#451A03');
      ctx.fillStyle = sackGrad;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-25, 2);
      ctx.bezierCurveTo(-28, -14, -14, -22, 0, -21);
      ctx.bezierCurveTo(14, -22, 28, -14, 25, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Santa in the Cockpit (Rear 3/4 view leaning slightly into turns)
      ctx.save();
      ctx.translate(bank * 14, -10);
      ctx.rotate(bank * 0.45);

      // Broad crimson coat shoulders with white ermine trim
      const coatGrad = ctx.createLinearGradient(-20, -18, 20, 12);
      coatGrad.addColorStop(0, '#EF4444');
      coatGrad.addColorStop(0.6, '#DC2626');
      coatGrad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = coatGrad;
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-21, 8);
      ctx.bezierCurveTo(-22, -10, -14, -18, 0, -18);
      ctx.bezierCurveTo(14, -18, 22, -10, 21, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fluttering golden-striped scarf tail reacting to wind
      const wave = Math.sin(timeSec * 22) * 4;
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.quadraticCurveTo(-18 - bank * 18, -8 + wave, -24 - bank * 28, 3 + wave);
      ctx.lineTo(-16 - bank * 24, 6 + wave);
      ctx.quadraticCurveTo(-11 - bank * 14, -3 + wave * 0.5, -2, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Ermine collar & Santa head / fluffy white hair
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, -17, 13, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.arc(0, -25, 10.5, 0, Math.PI * 2);
      ctx.fill();

      // Tailored Santa Velvet Cap with fur cuff and wind-whipped pom-pom
      const hatTipX = -10 - bank * 24 + Math.sin(timeSec * 19) * 3;
      const hatTipY = -36 + Math.cos(timeSec * 15) * 2;
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-11, -28);
      ctx.quadraticCurveTo(-4, -44, hatTipX, hatTipY);
      ctx.quadraticCurveTo(4, -40, 11, -28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fur cap band
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-12, -31, 24, 6.5, 3.2);
      ctx.fill();
      ctx.stroke();

      // Pom-pom
      ctx.beginPath();
      ctx.arc(hatTipX, hatTipY, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;

      if (!ended) {
        elapsed += dt;
        if (spinOutTimer > 0) spinOutTimer = Math.max(0, spinOutTimer - dt);
        if (iceCooldown > 0) iceCooldown = Math.max(0, iceCooldown - dt);

        const targetSpeed = 2950 + Math.min(1850, elapsed * 38);
        speed += (targetSpeed - speed) * Math.min(1, dt * 4.5);

        // Lock out turning while spinning out on ice; otherwise responsive steering
        let steerInput = 0;
        if (spinOutTimer <= 0) {
          if (keys.ArrowLeft || keys.KeyA) steerInput -= 1;
          if (keys.ArrowRight || keys.KeyD) steerInput += 1;
        }

        if (spinOutTimer > 0) {
          playerVelX *= Math.pow(0.14, dt);
          playerX += playerVelX * dt;
        } else if (steerInput !== 0) {
          playerVelX += steerInput * 6.8 * dt;
          playerVelX = Math.max(-1.65, Math.min(1.65, playerVelX));
          playerX += playerVelX * dt;
        } else if (targetX !== null) {
          const diff = targetX - playerX;
          playerVelX = diff * 9.5;
          playerX += diff * Math.min(1, dt * 11);
        } else {
          playerVelX *= Math.pow(0.001, dt);
          playerX += playerVelX * dt;
        }

        // Gentle centrifugal curve drift
        const curSeg = Math.floor((trackZ + PLAYER_Z_OFFSET) / SEG_LEN);
        const curCurve = getSegmentCurve(curSeg);
        playerX -= curCurve * (speed / 3600) * 0.13 * dt;
        playerX = Math.max(-0.98, Math.min(0.98, playerX));

        const targetLean = spinOutTimer > 0 ? 0 : Math.max(-0.24, Math.min(0.24, playerVelX * 0.14));
        leanAngle += (targetLean - leanAngle) * Math.min(1, dt * 12);

        trackZ += speed * dt;
        skyParallaxX += curCurve * speed * dt * 0.006;
        distanceMeters += (speed * dt) / 48;

        // Use exact projected sleigh screen coordinates from PLAYER_Z_OFFSET for VFX & popups
        const sleighScreenX = lastSleighX;
        const sleighScreenY = lastSleighY;
        const sprayRate = Math.abs(playerVelX) > 0.35 || spinOutTimer > 0 ? 3 : 1;
        for (let s = 0; s < sprayRate; s++) {
          const side = s % 2 === 0 ? -1 : 1;
          sprays.push({
            x: sleighScreenX + side * 36 + (Math.random() - 0.5) * 6,
            y: sleighScreenY + 26 + (Math.random() - 0.5) * 4,
            vx: side * (25 + Math.random() * 55) - playerVelX * 55,
            vy: 30 + Math.random() * 65,
            life: 0.25 + Math.random() * 0.2,
            maxLife: 0.45,
            size: 2.2 + Math.random() * 2,
          });
        }

        // Spawn new track objects far ahead
        while (nextSpawnZ < trackZ + DRAW_DISTANCE * SEG_LEN) {
          const gapBase = Math.max(2.1, 4.1 - elapsed * 0.03);
          const r = Math.random();
          const kind: TrackObj['kind'] = r < 0.44 ? 'bell' : r < 0.72 ? 'drift' : 'ice';
          const laneLimit = kind === 'ice' ? 0.62 : 0.74;
          objs.push({
            id: nextObjId++,
            z: nextSpawnZ,
            laneX: Math.random() * (laneLimit * 2) - laneLimit,
            kind,
            seed: Math.random() * 100,
          });
          nextSpawnZ += SEG_LEN * (gapBase + Math.random() * 2.1);
        }

        // Collision check at exact sleigh world Z (trackZ + PLAYER_Z_OFFSET)
        const hitZMin = trackZ + PLAYER_Z_OFFSET - 125;
        const hitZMax = trackZ + PLAYER_Z_OFFSET + 130;
        for (let i = objs.length - 1; i >= 0; i--) {
          const o = objs[i];
          if (o.z < trackZ + 400) {
            objs.splice(i, 1);
            continue;
          }
          if (o.z >= hitZMin && o.z <= hitZMax) {
            const latDist = Math.abs(o.laneX - playerX);
            const hitWidth = o.kind === 'bell' ? 0.25 : o.kind === 'ice' ? 0.26 : 0.19;
            if (latDist < hitWidth) {
              if (o.kind === 'bell') {
                const pts = 50;
                score += pts;
                sound.playChime(3);
                addBurst(particles, sleighScreenX, sleighScreenY - 12, ['#FDE047', '#F59E0B', '#FFFFFF'], 12);
                addPopup(popups, sleighScreenX, sleighScreenY - 38, `+${pts}`, '#FDE047');
                objs.splice(i, 1);
              } else if (o.kind === 'ice') {
                if (iceCooldown <= 0) {
                  spinOutTimer = 0.88;
                  iceCooldown = 1.05;
                  spinDir = playerX >= o.laneX ? 1 : -1;
                  playerVelX = spinDir * 1.15;
                  speed = Math.max(2200, speed * 0.84);
                  shake = 7;
                  addBurst(particles, sleighScreenX, sleighScreenY + 12, ['#E0F2FE', '#38BDF8', '#FFFFFF'], 16);
                  addPopup(popups, sleighScreenX, sleighScreenY - 38, 'SPIN OUT!', '#7DD3FC');
                }
              } else {
                ended = true;
                shake = 18;
                sound.playHit();
                addBurst(particles, sleighScreenX, sleighScreenY - 10, ['#FFFFFF', '#D92B2B', '#FBBF24'], 26);
                window.setTimeout(() => {
                  callbacksRef.current.onGameOver(
                    score,
                    `Raced ${Math.floor(distanceMeters)}m down the Midnight Alpine Skyway`,
                  );
                }, 360);
                break;
              }
            }
          }
        }

        score += Math.floor(dt * 32);
        const mph = Math.round(speed / 16.5);
        callbacksRef.current.onScoreChange(
          score,
          `${mph} mph · ${Math.floor(distanceMeters)}m`,
        );
      }

      if (shake > 0) shake *= 0.84;
      updateEffects(dt, particles, popups, shockwaves);

      for (let i = sprays.length - 1; i >= 0; i--) {
        const sp = sprays[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) sprays.splice(i, 1);
      }

      for (const fl of snowflakes) {
        fl.x += (fl.vx - playerVelX * 90) * fl.depth * dt;
        fl.y += fl.vy * fl.depth * dt;
        if (fl.x < -10) fl.x += W + 20;
        if (fl.x > W + 10) fl.x -= W + 20;
        if (fl.y > H + 10) {
          fl.y = -8;
          fl.x = Math.random() * W;
        }
      }

      // --- RENDER ---
      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0.35) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // 1. Midnight Arctic Sky + Aurora Borealis + Moon & Stars
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 250);
      skyGrad.addColorStop(0, '#04091A');
      skyGrad.addColorStop(0.52, '#0D1E3E');
      skyGrad.addColorStop(1, '#1A365D');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft swaying Aurora Borealis curtains
      ctx.save();
      for (let ribbon = 0; ribbon < 2; ribbon++) {
        const auroraGrad = ctx.createLinearGradient(0, 24 + ribbon * 20, 0, 145 + ribbon * 18);
        auroraGrad.addColorStop(0, 'rgba(16, 185, 129, 0)');
        auroraGrad.addColorStop(
          0.45,
          ribbon === 0 ? 'rgba(52, 211, 153, 0.2)' : 'rgba(56, 189, 248, 0.16)',
        );
        auroraGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = auroraGrad;
        ctx.beginPath();
        ctx.moveTo(0, 145);
        for (let x = 0; x <= W; x += 24) {
          const waveY =
            54 +
            ribbon * 22 +
            Math.sin(x * 0.008 + elapsed * 0.55 + ribbon * 1.8) * 18 +
            Math.cos(x * 0.019 - elapsed * 0.4) * 9;
          ctx.lineTo(x, waveY);
        }
        ctx.lineTo(W, 175);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Twinkling Stars
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sx = ((st.x - skyParallaxX * 0.12) % W + W) % W;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 1.4 + st.phase));
        ctx.fillStyle =
          i % 4 === 0 ? `rgba(254, 240, 138, ${tw})` : `rgba(226, 232, 240, ${tw * 0.9})`;
        ctx.beginPath();
        ctx.arc(sx, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Parallax Midnight Mountains & Foothills
      drawMidnightMountains(skyParallaxX);

      // 2. Project Pseudo-3D Road Slices Forward from Camera
      const baseSegIdx = Math.floor(trackZ / SEG_LEN);
      const basePercent = (trackZ % SEG_LEN) / SEG_LEN;
      const baseY =
        getSegmentElevation(baseSegIdx) +
        (getSegmentElevation(baseSegIdx + 1) - getSegmentElevation(baseSegIdx)) * basePercent;
      const camX = playerX * 0.72 * ROAD_HALF_W;
      const camY = baseY + CAMERA_H;

      let curveDelta = -(getSegmentCurve(baseSegIdx) * basePercent * 6.5);
      let curveAccum = 0;

      const rows: ProjectedRow[] = [];
      let maxY = H;

      for (let n = 1; n <= DRAW_DISTANCE; n++) {
        const segIdx = baseSegIdx + n;
        const segCurve = getSegmentCurve(segIdx);
        const worldZ = n * SEG_LEN - basePercent * SEG_LEN;
        if (worldZ <= 240) {
          curveAccum += curveDelta;
          curveDelta += segCurve * 6.5;
          continue;
        }

        const worldY = getSegmentElevation(segIdx);
        const scale = CAMERA_DEPTH / worldZ;
        const sx = W / 2 + scale * (curveAccum - camX) * (W * 0.5);
        const sy = HORIZON_Y - scale * (worldY - camY) * (H * 0.5);
        const sw = scale * ROAD_HALF_W * (W * 0.5);

        rows.push({
          idx: segIdx,
          sx,
          sy,
          sw,
          curve: segCurve,
          worldY,
          scale,
          clipY: maxY,
        });

        if (sy < maxY) {
          maxY = sy;
        }

        curveAccum += curveDelta;
        curveDelta += segCurve * 6.5;
      }

      const rowMap = new Map<number, ProjectedRow>();
      for (const r of rows) rowMap.set(r.idx, r);

      // Deep snowfield base fill below lowest visible horizon crest
      const horizonFloorY = Math.max(HORIZON_Y - 10, maxY);
      const groundBaseGrad = ctx.createLinearGradient(0, horizonFloorY, 0, H);
      groundBaseGrad.addColorStop(0, '#10223D');
      groundBaseGrad.addColorStop(1, '#1A3459');
      ctx.fillStyle = groundBaseGrad;
      ctx.fillRect(0, horizonFloorY, W, H - horizonFloorY);

      // Draw Ground & Road Trapezoids Back-to-Front with hill occlusion
      for (let i = rows.length - 1; i >= 1; i--) {
        const far = rows[i];
        const near = rows[i - 1];
        if (far.sy >= near.clipY) continue;
        const clippedNearY = Math.min(near.sy, near.clipY);
        if (clippedNearY <= far.sy) continue;

        const needsClip = near.sy > near.clipY;
        if (needsClip) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, W, near.clipY);
          ctx.clip();
        }

        const alt = Math.floor(near.idx / 2) % 2 === 0;

        // Snowfield shoulder bands (soft wind-rippled alpine snow)
        ctx.fillStyle = alt ? '#132746' : '#172E52';
        ctx.fillRect(0, far.sy, W, clippedNearY - far.sy + 1);

        // Raised Snowbank Berm Outer Edges
        const bermFarW = far.sw * 1.18;
        const bermNearW = near.sw * 1.18;
        ctx.fillStyle = alt ? '#6B8DB5' : '#7FA2C9';
        ctx.beginPath();
        ctx.moveTo(far.sx - bermFarW, far.sy);
        ctx.lineTo(far.sx + bermFarW, far.sy);
        ctx.lineTo(near.sx + bermNearW, near.sy + 1);
        ctx.lineTo(near.sx - bermNearW, near.sy + 1);
        ctx.closePath();
        ctx.fill();

        // Crisp Moonlit Snow Berm Crest Strip
        ctx.fillStyle = alt ? '#CBD5E1' : '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(far.sx - far.sw * 1.08, far.sy);
        ctx.lineTo(far.sx - far.sw * 0.98, far.sy);
        ctx.lineTo(near.sx - near.sw * 0.98, near.sy + 1);
        ctx.lineTo(near.sx - near.sw * 1.08, near.sy + 1);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(far.sx + far.sw * 0.98, far.sy);
        ctx.lineTo(far.sx + far.sw * 1.08, far.sy);
        ctx.lineTo(near.sx + near.sw * 1.08, near.sy + 1);
        ctx.lineTo(near.sx + near.sw * 0.98, near.sy + 1);
        ctx.closePath();
        ctx.fill();

        // Groomed Packed-Ice Rally Track Surface
        ctx.fillStyle = alt ? '#21395C' : '#264168';
        ctx.beginPath();
        ctx.moveTo(far.sx - far.sw, far.sy);
        ctx.lineTo(far.sx + far.sw, far.sy);
        ctx.lineTo(near.sx + near.sw, near.sy + 1);
        ctx.lineTo(near.sx - near.sw, near.sy + 1);
        ctx.closePath();
        ctx.fill();

        // Subtle Moonlit Sheen Down Center + Runner Grooves
        ctx.fillStyle = alt ? 'rgba(186, 230, 253, 0.08)' : 'rgba(186, 230, 253, 0.05)';
        ctx.beginPath();
        ctx.moveTo(far.sx - far.sw * 0.34, far.sy);
        ctx.lineTo(far.sx + far.sw * 0.34, far.sy);
        ctx.lineTo(near.sx + near.sw * 0.34, near.sy + 1);
        ctx.lineTo(near.sx - near.sw * 0.34, near.sy + 1);
        ctx.closePath();
        ctx.fill();

        // Carved sleigh runner track lines
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        for (const grooveX of [-0.52, -0.38, 0.38, 0.52]) {
          ctx.beginPath();
          ctx.moveTo(far.sx + far.sw * grooveX - far.sw * 0.018, far.sy);
          ctx.lineTo(far.sx + far.sw * grooveX + far.sw * 0.018, far.sy);
          ctx.lineTo(near.sx + near.sw * grooveX + near.sw * 0.018, near.sy + 1);
          ctx.lineTo(near.sx + near.sw * grooveX - near.sw * 0.018, near.sy + 1);
          ctx.closePath();
          ctx.fill();
        }

        // Subtle dashed center snow-marker strips
        if (near.idx % 3 < 2) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.35)';
          ctx.beginPath();
          ctx.moveTo(far.sx - far.sw * 0.02, far.sy);
          ctx.lineTo(far.sx + far.sw * 0.02, far.sy);
          ctx.lineTo(near.sx + near.sw * 0.02, near.sy + 1);
          ctx.lineTo(near.sx - near.sw * 0.02, near.sy + 1);
          ctx.closePath();
          ctx.fill();
        }

        if (needsClip) {
          ctx.restore();
        }
      }

      // Draw Flat 3D-Perspective Frozen Ice Sheets directly onto the groomed road surface
      const sampleRoadRow = (zTarget: number) => {
        const seg = Math.floor(zTarget / SEG_LEN);
        const pct = (zTarget % SEG_LEN) / SEG_LEN;
        const r0 = rowMap.get(seg);
        const r1 = rowMap.get(seg + 1);
        if (!r0 || !r1) return null;
        return {
          sx: r0.sx + (r1.sx - r0.sx) * pct,
          sy: r0.sy + (r1.sy - r0.sy) * pct,
          sw: r0.sw + (r1.sw - r0.sw) * pct,
          clipY: r0.clipY,
        };
      };

      const iceObjs = objs.filter((o) => o.kind === 'ice').sort((a, b) => b.z - a.z);
      for (const ice of iceObjs) {
        const zNear = Math.max(trackZ + 260, ice.z - 155);
        const zFar = ice.z + 155;
        if (zFar <= zNear + 20) continue;
        const nearPt = sampleRoadRow(zNear);
        const midPt = sampleRoadRow((zNear + zFar) * 0.5);
        const farPt = sampleRoadRow(zFar);
        if (!nearPt || !midPt || !farPt) continue;
        if (farPt.sy >= nearPt.clipY) continue;

        const halfLane = 0.25;
        const fCx = farPt.sx + farPt.sw * ice.laneX;
        const mCx = midPt.sx + midPt.sw * ice.laneX;
        const nCx = nearPt.sx + nearPt.sw * ice.laneX;
        const fHw = farPt.sw * halfLane;
        const mHw = midPt.sw * halfLane * 1.12;
        const nHw = nearPt.sw * halfLane;
        const bowY = Math.max(1.5, (nearPt.sy - farPt.sy) * 0.08);

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, nearPt.clipY);
        ctx.clip();

        // Contoured flat ice sheet hugging the 3D road curve & slope
        ctx.beginPath();
        ctx.moveTo(fCx - fHw * 0.72, farPt.sy);
        ctx.quadraticCurveTo(fCx, farPt.sy - bowY, fCx + fHw * 0.72, farPt.sy);
        ctx.quadraticCurveTo(mCx + mHw, midPt.sy, nCx + nHw * 0.74, nearPt.sy);
        ctx.quadraticCurveTo(nCx, nearPt.sy + bowY, nCx - nHw * 0.74, nearPt.sy);
        ctx.quadraticCurveTo(mCx - mHw, midPt.sy, fCx - fHw * 0.72, farPt.sy);
        ctx.closePath();

        const iceSurfGrad = ctx.createLinearGradient(
          fCx - mHw,
          farPt.sy,
          nCx + mHw,
          nearPt.sy,
        );
        iceSurfGrad.addColorStop(0, 'rgba(186, 230, 253, 0.85)');
        iceSurfGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.78)');
        iceSurfGrad.addColorStop(1, 'rgba(14, 165, 233, 0.82)');
        ctx.fillStyle = iceSurfGrad;
        ctx.fill();

        // Crisp frosted ice rim
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
        ctx.lineWidth = Math.max(1.1, nearPt.sw * 0.0055);
        ctx.stroke();

        // Clip interior to draw glossy moonlit sheen & hairline surface cracks
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.beginPath();
        ctx.moveTo(fCx - fHw * 0.45, farPt.sy);
        ctx.lineTo(fCx - fHw * 0.05, farPt.sy);
        ctx.lineTo(nCx + nHw * 0.18, nearPt.sy);
        ctx.lineTo(nCx - nHw * 0.22, nearPt.sy);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(240, 249, 255, 0.65)';
        ctx.lineWidth = Math.max(0.9, nearPt.sw * 0.0035);
        ctx.beginPath();
        ctx.moveTo(mCx - mHw * 0.45, midPt.sy - (midPt.sy - farPt.sy) * 0.2);
        ctx.lineTo(mCx + mHw * 0.05, midPt.sy + (nearPt.sy - midPt.sy) * 0.15);
        ctx.lineTo(mCx + mHw * 0.5, midPt.sy - (midPt.sy - farPt.sy) * 0.1);
        ctx.stroke();

        ctx.restore();
      }

      // Compute exact sleigh screen coordinates locked to road surface at PLAYER_Z_OFFSET
      const sleighWorldZ = trackZ + PLAYER_Z_OFFSET;
      const sSegIdx = Math.floor(sleighWorldZ / SEG_LEN);
      const sPct = (sleighWorldZ % SEG_LEN) / SEG_LEN;
      const sRowA = rowMap.get(sSegIdx);
      const sRowB = rowMap.get(sSegIdx + 1);
      let sleighDrawX = W / 2 + playerX * 76;
      let sleighDrawY = H - 78;
      if (sRowA && sRowB) {
        const roadCenterX = sRowA.sx + (sRowB.sx - sRowA.sx) * sPct;
        const roadHalfW = sRowA.sw + (sRowB.sw - sRowA.sw) * sPct;
        const roadY = sRowA.sy + (sRowB.sy - sRowA.sy) * sPct;
        sleighDrawX = roadCenterX + roadHalfW * playerX;
        sleighDrawY = Math.min(H - 54, Math.max(H - 115, roadY - 6));
      }
      lastSleighX = sleighDrawX;
      lastSleighY = sleighDrawY;

      // Twin Volumetric Sleigh Headlight Beams cast forward onto the track
      ctx.save();
      for (const side of [-1, 1]) {
        const bx = sleighDrawX + side * 22;
        const by = sleighDrawY - 6;
        const beamGrad = ctx.createLinearGradient(bx, by, bx + side * 40, by - 220);
        beamGrad.addColorStop(0, 'rgba(254, 243, 199, 0.26)');
        beamGrad.addColorStop(0.55, 'rgba(254, 243, 199, 0.08)');
        beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx - 10, by);
        ctx.lineTo(bx + 10, by);
        ctx.lineTo(bx + side * 46 + 56, by - 210);
        ctx.lineTo(bx + side * 46 - 56, by - 210);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const spinAngle = spinOutTimer > 0 ? (1 - spinOutTimer / 0.88) * Math.PI * 2 * spinDir : 0;

      const drawSleighAndSprays = () => {
        // Snow Roostertail Sprays behind Sleigh Runners
        for (const sp of sprays) {
          const alpha = Math.max(0, sp.life / sp.maxLife);
          ctx.fillStyle = `rgba(226, 232, 240, ${alpha * 0.78})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size * (0.6 + 0.5 * alpha), 0, Math.PI * 2);
          ctx.fill();
        }
        // Hero Rear-3/4 Perspective Rocket Sleigh & Santa
        drawHeroSleigh(sleighDrawX, sleighDrawY, leanAngle, spinAngle, elapsed);
      };

      // 3. Depth-Sort & Draw Roadside Scenery (Trees, Lantern Posts) + Track Objects + Sleigh Back-to-Front
      let sleighDrawn = false;
      for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        const segIdx = row.idx;

        if (!sleighDrawn && segIdx <= sSegIdx) {
          drawSleighAndSprays();
          sleighDrawn = true;
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, row.clipY);
        ctx.clip();

        // Trackside Alpine Pines
        if (segIdx % 2 === 0) {
          const leftOffset = 1.48 + ((segIdx * 37) % 100) * 0.015;
          const rightOffset = 1.48 + ((segIdx * 53) % 100) * 0.015;
          const treeScale = row.sw * 0.0033;
          drawDetailedSnowPine(row.sx - row.sw * leftOffset, row.sy, treeScale * (0.9 + (segIdx % 3) * 0.14), segIdx);
          drawDetailedSnowPine(row.sx + row.sw * rightOffset, row.sy, treeScale * (0.95 + ((segIdx + 1) % 3) * 0.14), segIdx + 5);
        }

        // Warm Lantern Posts spaced gently every 16 segments
        if (segIdx % 16 === 0) {
          const postScale = row.sw * 0.0028;
          drawLanternPost(row.sx - row.sw * 1.15, row.sy, postScale, -1);
          drawLanternPost(row.sx + row.sw * 1.15, row.sy, postScale, 1);
        }

        // Sub-segment interpolated upright track objects occupying this segment
        for (const o of objs) {
          if (o.kind === 'ice') continue;
          const objSeg = Math.floor(o.z / SEG_LEN);
          if (objSeg === segIdx) {
            const nextRow = rowMap.get(segIdx + 1);
            const pct = (o.z % SEG_LEN) / SEG_LEN;
            const interpSx = nextRow ? row.sx + (nextRow.sx - row.sx) * pct : row.sx;
            const interpSy = nextRow ? row.sy + (nextRow.sy - row.sy) * pct : row.sy;
            const interpSw = nextRow ? row.sw + (nextRow.sw - row.sw) * pct : row.sw;
            const objScreenX = interpSx + interpSw * o.laneX;
            const objScale = interpSw * 0.0035;
            drawPerspectiveTrackObj(o, objScreenX, interpSy, objScale);
          }
        }

        ctx.restore();
      }
      if (!sleighDrawn) {
        drawSleighAndSprays();
      }

      // 6. Multi-depth Blowing Arctic Snowfall
      ctx.save();
      for (const fl of snowflakes) {
        ctx.fillStyle = `rgba(241, 245, 249, ${0.28 + fl.depth * 0.25})`;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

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
        className="w-full max-w-[780px] aspect-[86/50] rounded-2xl shadow-xl cursor-ew-resize touch-none select-none border-2 border-[#C89B4B] bg-[#04091A]"
      />
      <p className="text-xs text-[#476085]">Steer with mouse, touch, or A / D / Arrow keys</p>
    </div>
  );
};
