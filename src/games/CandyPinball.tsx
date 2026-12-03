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
  drawGoldenBell,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';

interface Bumper {
  x: number;
  y: number;
  r: number;
  pts: number;
  color: string;
  flash: number;
}

interface DropTarget {
  x: number;
  y: number;
  w: number;
  h: number;
  down: boolean;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kick?: number;
  isCandy?: boolean;
}

const W = 540;
const H = 720;
const WALL_L = 28;
const LANE_WALL_X = 468;
const WALL_R = 512;
const BALL_R = 11;

export const CandyPinball: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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
    let ballsLeft = 3;
    let mult = 1;
    let leftPressed = false;
    let rightPressed = false;
    let plungerHeld = false;
    let plungerCharge = 0;
    let inShooterLane = true;
    let drainCooldown = 0;
    let spinnerAngle = 0;
    let spinnerVel = 0;
    let stallTimer = 0;

    let bx = 490;
    let by = 605;
    let bvx = 0;
    let bvy = 0;

    const noelLit = [false, false, false, false];
    const noelX = [175, 225, 275, 325];

    const bumpers: Bumper[] = [
      { x: 185, y: 220, r: 27, pts: 75, color: '#EF4444', flash: 0 },
      { x: 315, y: 220, r: 27, pts: 75, color: '#16A34A', flash: 0 },
      { x: 250, y: 296, r: 30, pts: 120, color: '#F59E0B', flash: 0 },
    ];

    const targets: DropTarget[] = [
      { x: 52, y: 312, w: 14, h: 30, down: false },
      { x: 52, y: 354, w: 14, h: 30, down: false },
      { x: 52, y: 396, w: 14, h: 30, down: false },
    ];

    // Table geometry walls + slingshots
    const walls: Segment[] = [
      // Left gutter funnel to flipper
      { x1: WALL_L, y1: 560, x2: 158, y2: 642, isCandy: true },
      // Right gutter funnel to flipper
      { x1: LANE_WALL_X, y1: 560, x2: 338, y2: 642, isCandy: true },
      // Left slingshot kicker
      { x1: 76, y1: 486, x2: 142, y2: 576, kick: 470, isCandy: true },
      { x1: 76, y1: 486, x2: 76, y2: 552 },
      { x1: 76, y1: 552, x2: 142, y2: 576 },
      // Right slingshot kicker
      { x1: 420, y1: 486, x2: 354, y2: 576, kick: 470, isCandy: true },
      { x1: 420, y1: 486, x2: 420, y2: 552 },
      { x1: 420, y1: 552, x2: 354, y2: 576 },
      // Top rollover lane dividers (N-O-E-L)
      { x1: 200, y1: 92, x2: 200, y2: 138 },
      { x1: 250, y1: 92, x2: 250, y2: 138 },
      { x1: 300, y1: 92, x2: 300, y2: 138 },
      // Right outer lane guide
      { x1: 405, y1: 250, x2: 438, y2: 345, isCandy: true },
    ];

    const flipL = { px: 162, py: 644, len: 74, angle: 0.48, prevAngle: 0.48 };
    const flipR = { px: 334, py: 644, len: 74, angle: Math.PI - 0.48, prevAngle: Math.PI - 0.48 };

    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const syncHud = () => {
      onScoreRef.current(score, `Balls: ${ballsLeft} · ${mult}× Bonus`);
    };
    syncHud();

    const resetBall = () => {
      bx = 490;
      by = 605;
      bvx = 0;
      bvy = 0;
      inShooterLane = true;
      plungerCharge = 0;
      stallTimer = 0;
    };

    const launchBall = () => {
      if (!inShooterLane || ended) return;
      sound.startBgm(true);
      const power = 980 + Math.max(0.28, plungerCharge) * 620;
      bvy = -power;
      bvx = -8;
      plungerCharge = 0;
      sound.playBounce(1.3);
    };

    const activePointers = new Map<number, 'left' | 'right' | 'plunger'>();
    const pointerZone = (clientX: number): 'left' | 'right' | 'plunger' => {
      const rect = canvas.getBoundingClientRect();
      const lx = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
      if (inShooterLane && lx >= 430) return 'plunger';
      return lx < 252 ? 'left' : 'right';
    };

    const refreshTouchFlags = () => {
      let l = false;
      let r = false;
      let p = false;
      for (const z of activePointers.values()) {
        if (z === 'left') l = true;
        if (z === 'right') r = true;
        if (z === 'plunger') p = true;
      }
      leftPressed = l;
      rightPressed = r;
      if (plungerHeld && !p && inShooterLane) launchBall();
      plungerHeld = p;
    };

    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      sound.startBgm(true);
      const z = pointerZone(e.clientX);
      activePointers.set(e.pointerId, z);
      refreshTouchFlags();
    };
    const onPointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      refreshTouchFlags();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowDown', ' ', 'a', 'A', 'd', 'D', 'z', 'Z', '/'].includes(
          e.key,
        )
      ) {
        e.preventDefault();
      }
      sound.startBgm(true);
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'z' || e.key === 'Z') {
        leftPressed = true;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === '/') {
        rightPressed = true;
      }
      if ((e.key === ' ' || e.key === 'ArrowDown') && inShooterLane) {
        plungerHeld = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'z' || e.key === 'Z') {
        leftPressed = false;
      }
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === '/') {
        rightPressed = false;
      }
      if (e.key === ' ' || e.key === 'ArrowDown') {
        if (plungerHeld && inShooterLane) launchBall();
        plungerHeld = false;
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const collideSegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      segRadius: number,
      restitution: number,
      kick = 0,
      extraVx = 0,
      extraVy = 0,
    ): boolean => {
      const sx = x2 - x1;
      const sy = y2 - y1;
      const lenSq = sx * sx + sy * sy;
      if (lenSq <= 0.0001) return false;
      const t = Math.max(0, Math.min(1, ((bx - x1) * sx + (by - y1) * sy) / lenSq));
      const cx = x1 + t * sx;
      const cy = y1 + t * sy;
      const dx = bx - cx;
      const dy = by - cy;
      const dist = Math.hypot(dx, dy);
      const minD = BALL_R + segRadius;
      if (dist < minD) {
        const nx = dist > 0.001 ? dx / dist : -sy / Math.sqrt(lenSq);
        const ny = dist > 0.001 ? dy / dist : sx / Math.sqrt(lenSq);
        bx = cx + nx * minD;
        by = cy + ny * minD;

        const rvx = bvx - extraVx * t;
        const rvy = bvy - extraVy * t;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          bvx -= (1 + restitution) * vn * nx;
          bvy -= (1 + restitution) * vn * ny;
          bvx += extraVx * t * 0.45;
          bvy += extraVy * t * 0.45;
          if (kick > 0) {
            bvx += nx * kick;
            bvy += ny * kick;
          }
          return true;
        }
      }
      return false;
    };

    const stepPhysics = (dt: number) => {
      const substeps = 8;
      const sdt = dt / substeps;
      const gravity = 760;

      for (let s = 0; s < substeps; s++) {
        // Flipper sweeps
        flipL.prevAngle = flipL.angle;
        flipR.prevAngle = flipR.angle;
        const targetL = leftPressed ? -0.52 : 0.48;
        const targetR = rightPressed ? Math.PI + 0.52 : Math.PI - 0.48;
        const flipSpeed = 20;
        const dL = targetL - flipL.angle;
        flipL.angle += Math.sign(dL) * Math.min(Math.abs(dL), flipSpeed * sdt);
        const dR = targetR - flipR.angle;
        flipR.angle += Math.sign(dR) * Math.min(Math.abs(dR), flipSpeed * sdt);

        const omegaL = (flipL.angle - flipL.prevAngle) / sdt;
        const omegaR = (flipR.angle - flipR.prevAngle) / sdt;

        if (inShooterLane && plungerCharge >= 0 && bvy === 0 && by >= 602) {
          by = 605 + plungerCharge * 42;
          continue;
        }

        bvy += gravity * sdt;
        bx += bvx * sdt;
        by += bvy * sdt;

        // Cap max ball speed
        const spd = Math.hypot(bvx, bvy);
        if (spd > 1180) {
          const sc = 1180 / spd;
          bvx *= sc;
          bvy *= sc;
        }

        // Shooter lane exit check
        if (inShooterLane && bx < LANE_WALL_X - BALL_R && by < 235) {
          inShooterLane = false;
        }

        // Outer cabinet walls + top dome arch
        if (bx - BALL_R < WALL_L) {
          bx = WALL_L + BALL_R;
          bvx = Math.abs(bvx) * 0.72;
        }
        if (bx + BALL_R > WALL_R) {
          bx = WALL_R - BALL_R;
          bvx = -Math.abs(bvx) * 0.72;
        }
        // Shooter divider wall (stops at y = 195 to allow top launch arch!)
        if (by > 195) {
          if (inShooterLane && bx - BALL_R < LANE_WALL_X) {
            bx = LANE_WALL_X + BALL_R;
            bvx = Math.abs(bvx) * 0.6;
          } else if (!inShooterLane && bx + BALL_R > LANE_WALL_X) {
            bx = LANE_WALL_X - BALL_R;
            bvx = -Math.abs(bvx) * 0.7;
          }
        }
        // Shooter floor stop
        if (inShooterLane && by + BALL_R > 662) {
          by = 662 - BALL_R;
          bvy = 0;
          bvx = 0;
        }

        // Top rounded arch (ellipse centered at 270, 210 with rx=242, ry=182)
        if (by < 210) {
          const cx = 270;
          const cy = 210;
          const rx = 242 - BALL_R;
          const ry = 182 - BALL_R;
          const nx = (bx - cx) / rx;
          const ny = (by - cy) / ry;
          const d = Math.hypot(nx, ny);
          if (d > 1) {
            const px = cx + (nx / d) * rx;
            const py = cy + (ny / d) * ry;
            const inx = -(nx / rx);
            const iny = -(ny / ry);
            const ilen = Math.hypot(inx, iny) || 1;
            const ux = inx / ilen;
            const uy = iny / ilen;
            bx = px;
            by = py;
            const vn = bvx * ux + bvy * uy;
            if (vn < 0) {
              bvx -= 1.65 * vn * ux;
              bvy -= 1.65 * vn * uy;
            }
          }
        }

        // Static walls & slingshots
        for (const w of walls) {
          const hit = collideSegment(w.x1, w.y1, w.x2, w.y2, 4, w.kick ? 0.9 : 0.72, w.kick || 0);
          if (hit && w.kick && s === 0) {
            const pts = 40 * mult;
            score += pts;
            addBurst(particles, bx, by, ['#EF4444', '#FFFFFF', '#FDE047'], 8, [40, 140]);
            sound.playBounce(1.15);
            syncHud();
          }
        }

        // Flippers collision
        const tipLx = flipL.px + Math.cos(flipL.angle) * flipL.len;
        const tipLy = flipL.py + Math.sin(flipL.angle) * flipL.len;
        const tipVelLx = -Math.sin(flipL.angle) * flipL.len * omegaL;
        const tipVelLy = Math.cos(flipL.angle) * flipL.len * omegaL;
        if (collideSegment(flipL.px, flipL.py, tipLx, tipLy, 8, 0.55, 0, tipVelLx, tipVelLy)) {
          if (omegaL < -1) sound.playBounce(1.25);
        }

        const tipRx = flipR.px + Math.cos(flipR.angle) * flipR.len;
        const tipRy = flipR.py + Math.sin(flipR.angle) * flipR.len;
        const tipVelRx = -Math.sin(flipR.angle) * flipR.len * omegaR;
        const tipVelRy = Math.cos(flipR.angle) * flipR.len * omegaR;
        if (collideSegment(flipR.px, flipR.py, tipRx, tipRy, 8, 0.55, 0, tipVelRx, tipVelRy)) {
          if (omegaR > 1) sound.playBounce(1.25);
        }

        // Pop Bumpers
        for (const bmp of bumpers) {
          const dx = bx - bmp.x;
          const dy = by - bmp.y;
          const dist = Math.hypot(dx, dy);
          const minD = BALL_R + bmp.r;
          if (dist < minD) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const ny = dist > 0.001 ? dy / dist : -1;
            bx = bmp.x + nx * minD;
            by = bmp.y + ny * minD;
            bvx = nx * 540;
            bvy = ny * 540;
            bmp.flash = 1;
            const pts = bmp.pts * mult;
            score += pts;
            addBurst(particles, bmp.x + nx * bmp.r, bmp.y + ny * bmp.r, [bmp.color, '#FDE047'], 10, [50, 160]);
            shockwaves.push({ x: bmp.x, y: bmp.y, r: bmp.r * 0.9, alpha: 0.9, color: '#FEF08A' });
            addPopup(popups, bmp.x, bmp.y - bmp.r - 4, `+${pts}`, '#FEF08A');
            sound.playBellNote(Math.floor(Math.random() * 6));
            syncHud();
          }
        }

        // Drop Targets
        for (const tg of targets) {
          if (tg.down) continue;
          if (
            bx + BALL_R > tg.x &&
            bx - BALL_R < tg.x + tg.w &&
            by + BALL_R > tg.y &&
            by - BALL_R < tg.y + tg.h
          ) {
            tg.down = true;
            bvx = Math.abs(bvx) * 0.75 + 160;
            const pts = 150 * mult;
            score += pts;
            addBurst(particles, tg.x + tg.w / 2, tg.y + tg.h / 2, ['#D97706', '#FDE047'], 10, [50, 150]);
            addPopup(popups, tg.x + 28, tg.y, `+${pts}`, '#FDE68A');
            sound.playCollect(50);

            if (targets.every((t) => t.down)) {
              score += 600 * mult;
              addPopup(popups, 150, 340, `GINGERBREAD BANK +${600 * mult}!`, '#FDE047');
              sound.playFanfare();
              for (const t of targets) t.down = false;
            }
            syncHud();
          }
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (drainCooldown > 0) drainCooldown -= dt;
      if (plungerHeld && inShooterLane) {
        plungerCharge = Math.min(1, plungerCharge + dt * 1.45);
      }

      for (const bmp of bumpers) {
        if (bmp.flash > 0) bmp.flash = Math.max(0, bmp.flash - dt * 5);
      }

      // Spinner trigger on left orbit
      if (!inShooterLane && Math.abs(bx - 102) < 22 && Math.abs(by - 255) < 12 && Math.abs(bvy) > 80) {
        spinnerVel = Math.max(spinnerVel, Math.min(36, Math.abs(bvy) * 0.04));
      }
      if (spinnerVel > 0.2) {
        const prevTurns = Math.floor(spinnerAngle / Math.PI);
        spinnerAngle += spinnerVel * dt;
        const newTurns = Math.floor(spinnerAngle / Math.PI);
        if (newTurns > prevTurns) {
          score += 25 * mult;
          sound.playTick();
          syncHud();
        }
        spinnerVel *= Math.pow(0.28, dt);
      } else {
        spinnerVel = 0;
      }

      // N-O-E-L rollover detection
      if (!inShooterLane && by > 92 && by < 138) {
        for (let i = 0; i < 4; i++) {
          if (Math.abs(bx - noelX[i]) < 20 && !noelLit[i]) {
            noelLit[i] = true;
            score += 100 * mult;
            sound.playBellNote(i + 2);
            addPopup(popups, noelX[i], 85, ['N', 'O', 'E', 'L'][i], '#FEF08A');
            if (noelLit.every(Boolean)) {
              mult = Math.min(5, mult + 1);
              score += 500 * mult;
              addPopup(popups, 250, 165, `N-O-E-L! ${mult}× MULTIPLIER`, '#4ADE80');
              sound.playFanfare();
              for (let k = 0; k < 4; k++) noelLit[k] = false;
            }
            syncHud();
          }
        }
      }

      stepPhysics(dt);
      updateEffects(dt, particles, popups, shockwaves);

      // Anti-stall helper if ball rests anywhere in upper field
      if (!inShooterLane && Math.hypot(bvx, bvy) < 16 && by < 640) {
        stallTimer += dt;
        if (stallTimer > 1.1) {
          bvx += (Math.random() - 0.5) * 180;
          bvy -= 210;
          stallTimer = 0;
        }
      } else {
        stallTimer = 0;
      }

      // Ball drain check
      if (!inShooterLane && by > H + 16 && drainCooldown <= 0) {
        ballsLeft--;
        drainCooldown = 0.5;
        sound.playHit();
        if (ballsLeft <= 0 && !ended) {
          ended = true;
          onGameOverRef.current(score, `Top multiplier ${mult}× on Candy Cane Pinball!`);
          return;
        }
        mult = Math.max(1, mult - 1);
        resetBall();
        syncHud();
      }

      // Dynamic playfield lamp flashes
      const anyNoelLit = noelLit.some(Boolean);
      const allTargetsUp = targets.every((t) => !t.down);

      // RENDER — Authentic Handcrafted 1990s Physical Holiday Pinball Machine
      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. OUTER WALNUT CABINET & SIDE RAILS
      const cabGrad = ctx.createLinearGradient(0, 0, W, 0);
      cabGrad.addColorStop(0, '#4A2512');
      cabGrad.addColorStop(0.08, '#2C1409');
      cabGrad.addColorStop(0.92, '#2C1409');
      cabGrad.addColorStop(1, '#4A2512');
      ctx.fillStyle = cabGrad;
      ctx.fillRect(0, 0, W, H);

      // Brushed brass lockbar & corner trim brackets
      ctx.fillStyle = '#B8893A';
      ctx.fillRect(0, H - 14, W, 14);
      ctx.fillStyle = '#E5C06E';
      ctx.fillRect(0, H - 14, W, 2.5);
      ctx.fillStyle = '#6E4715';
      ctx.fillRect(0, H - 3, W, 3);

      // Brass cabinet corner rivets
      for (const [rx, ry] of [
        [14, 16],
        [W - 14, 16],
        [14, H - 24],
        [W - 14, H - 24],
      ]) {
        ctx.fillStyle = '#D9AA4E';
        ctx.strokeStyle = '#4A2512';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(rx - 3, ry - 1.5);
        ctx.lineTo(rx + 3, ry + 1.5);
        ctx.stroke();
      }

      // Upper Cabinet Decorative Brass Plates & Holly Sprigs (above dome arch)
      for (const side of [-1, 1]) {
        const cx = side < 0 ? 48 : W - 48;
        const cy = 48;
        ctx.fillStyle = '#14532D';
        ctx.strokeStyle = '#052E16';
        ctx.lineWidth = 1.3;
        for (const ang of [-0.65, 0.1, 0.85]) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(side < 0 ? ang : Math.PI - ang);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(9, -8, 22, -2);
          ctx.quadraticCurveTo(11, 7, 0, 0);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#DC2626';
        ctx.strokeStyle = '#7F1D1D';
        ctx.lineWidth = 0.9;
        for (const [bx0, by0] of [
          [-3, -2],
          [3, 1],
          [-1, 4],
        ]) {
          ctx.beginPath();
          ctx.arc(cx + bx0, cy + by0, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 2. RECESSED WOOD PLAYFIELD WITH SILKSCREENED HOLIDAY ARTWORK
      const defineTableClip = () => {
        ctx.beginPath();
        ctx.moveTo(WALL_L, H - 14);
        ctx.lineTo(WALL_L, 210);
        ctx.ellipse(270, 210, 242, 182, 0, Math.PI, 0, false);
        ctx.lineTo(WALL_R, H - 14);
        ctx.closePath();
      };

      // Inner cabinet shadow lip around arch & walls
      defineTableClip();
      ctx.fillStyle = '#071F17';
      ctx.fill();

      ctx.save();
      defineTableClip();
      ctx.clip();

      // Rich lacquered deep forest-emerald & dark maple wood playfield base
      const pfGrad = ctx.createRadialGradient(248, 320, 40, 248, 350, 420);
      pfGrad.addColorStop(0, '#164E3B');
      pfGrad.addColorStop(0.55, '#0F382A');
      pfGrad.addColorStop(1, '#082018');
      ctx.fillStyle = pfGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle vertical maple wood-grain planks under clearcoat
      ctx.fillStyle = 'rgba(255, 245, 220, 0.025)';
      for (let px = WALL_L; px < WALL_R; px += 28) {
        ctx.fillRect(px, 28, 14, H - 40);
      }

      // Silkscreened Ribbon Orbit Track sweeping around upper dome & center
      ctx.strokeStyle = 'rgba(220, 38, 38, 0.24)';
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.ellipse(248, 215, 176, 134, 0, Math.PI * 0.92, Math.PI * 2.08, false);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(250, 245, 235, 0.16)';
      ctx.lineWidth = 14;
      ctx.setLineDash([14, 14]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Silkscreened North Pole Starburst Artwork behind central playfield
      const medX = 248;
      const medY = 412;
      ctx.save();
      ctx.translate(medX, medY);
      for (let i = 0; i < 16; i++) {
        ctx.rotate(Math.PI / 8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(217, 169, 78, 0.10)' : 'rgba(220, 38, 38, 0.07)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-10, -96);
        ctx.lineTo(10, -96);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Painted golden pin-stripes framing the central multiplier cluster
      ctx.strokeStyle = 'rgba(229, 192, 110, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(medX, medY, 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(medX, medY, 54, 0, Math.PI * 2);
      ctx.stroke();

      // 3. FLUSH INCANDESCENT PLAYFIELD INSERTS (Illuminated Acrylic Lenses)
      const drawLampInsert = (
        lx: number,
        ly: number,
        r: number,
        lit: boolean,
        litColor: string,
        label?: string,
      ) => {
        ctx.save();
        // Dark plastic insert bevel ring
        ctx.fillStyle = '#071711';
        ctx.beginPath();
        ctx.arc(lx, ly, r + 2.2, 0, Math.PI * 2);
        ctx.fill();

        if (lit) {
          const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, r);
          lg.addColorStop(0, '#FFFBEB');
          lg.addColorStop(0.55, litColor);
          lg.addColorStop(1, '#92400E');
          ctx.fillStyle = lg;
        } else {
          ctx.fillStyle = '#193C2F';
        }
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = lit ? '#FEF08A' : '#3A6654';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (label) {
          ctx.fillStyle = lit ? '#2A160B' : '#94B8A8';
          ctx.font = `900 ${Math.round(r * 0.9)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, lx, ly + 0.5);
        }
        ctx.restore();
      };

      // 2x..5x Multiplier Ladder Inserts in Center Playfield
      const multValues = [2, 3, 4, 5];
      for (let i = 0; i < multValues.length; i++) {
        const mx = 194 + i * 36;
        const my = 480 - (i === 1 || i === 2 ? 10 : 0);
        const isOn = mult >= multValues[i];
        drawLampInsert(mx, my, 12, isOn, '#F59E0B', `${multValues[i]}×`);
      }

      // Central Workshop Medallion Badge (shows active multiplier)
      drawLampInsert(medX, medY, 24, mult > 1, '#FBBF24', `${mult}×`);
      ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
      ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BONUS MULTIPLIER', medX, medY + 34);

      // Triangle Arrow Inserts pointing to Spinner, Drop Bank & N-O-E-L Lanes
      const drawArrowInsert = (ax: number, ay: number, ang: number, lit: boolean, color: string) => {
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#071711';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(11, 9);
        ctx.lineTo(0, 4);
        ctx.lineTo(-11, 9);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = lit ? color : '#1B4334';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(8.5, 6.5);
        ctx.lineTo(0, 2);
        ctx.lineTo(-8.5, 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = lit ? '#FEF9C3' : '#3B6655';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      };

      drawArrowInsert(102, 294, 0, spinnerVel > 0.5, '#F87171');
      drawArrowInsert(102, 322, 0, spinnerVel > 5, '#FBBF24');
      drawArrowInsert(108, 368, -Math.PI / 2, allTargetsUp, '#FBBF24');
      drawArrowInsert(250, 166, 0, anyNoelLit, '#4ADE80');

      // Shooter Lane Recessed Groove & Animated Launch Chevrons
      const laneGrad = ctx.createLinearGradient(LANE_WALL_X, 0, WALL_R, 0);
      laneGrad.addColorStop(0, '#071912');
      laneGrad.addColorStop(0.5, '#0D2A1F');
      laneGrad.addColorStop(1, '#071912');
      ctx.fillStyle = laneGrad;
      ctx.fillRect(LANE_WALL_X, 195, WALL_R - LANE_WALL_X, H - 195);

      for (let i = 0; i < 4; i++) {
        const phase = Math.floor(elapsed * 5) % 4;
        const lit = inShooterLane && i === 3 - phase;
        drawArrowInsert(490, 520 - i * 44, 0, lit, '#FDE047');
      }

      // 4. UPPER ARCH WIREFORM GUIDE & N-O-E-L ROLLOVER LANES
      // Curved brushed-steel inner arch guide framing the upper N-O-E-L entry
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(250, 195, 118, Math.PI * 1.12, Math.PI * 1.32);
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Rollover Lane Inserts & Metal Divider Fins
      const letters = ['N', 'O', 'E', 'L'];
      for (let i = 0; i < 4; i++) {
        const lx = noelX[i];
        const lit = noelLit[i];
        // Recessed rollover wire slot
        ctx.strokeStyle = '#05150F';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(lx, 96);
        ctx.lineTo(lx, 134);
        ctx.stroke();
        drawLampInsert(lx, 114, 13, lit, '#F59E0B', letters[i]);
      }

      // Upper Left & Right Mounted Acrylic Plastics (Holly & Snowflake Art)
      const drawPlasticPlate = (
        pts: [number, number][],
        accent: string,
        dots: [number, number][],
      ) => {
        ctx.save();
        // Cast shadow onto playfield
        ctx.translate(3, 5);
        ctx.beginPath();
        pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        const pg = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
        pg.addColorStop(0, '#991B1B');
        pg.addColorStop(1, '#581111');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Inner cream trim line
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Chrome hex post screws
        for (const [dx, dy] of dots) {
          ctx.fillStyle = '#E2E8F0';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(dx, dy, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#64748B';
          ctx.beginPath();
          ctx.arc(dx, dy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      // Right upper rebound plastic behind (405,250)->(438,345)
      drawPlasticPlate(
        [
          [406, 250],
          [458, 256],
          [458, 355],
          [436, 345],
        ],
        '#FEF3C7',
        [
          [414, 260],
          [450, 265],
          [444, 338],
        ],
      );

      // Left Drop-Target Bank Wooden/Brass Housing mounted on WALL_L
      ctx.fillStyle = '#3B1B0D';
      ctx.strokeStyle = '#C89B4B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WALL_L + 2, 302, 24, 134, 4);
      ctx.fill();
      ctx.stroke();

      // Gingerbread Drop Targets
      for (const tg of targets) {
        if (tg.down) {
          ctx.fillStyle = '#06150E';
          ctx.strokeStyle = '#6B4F23';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(tg.x, tg.y, tg.w, tg.h, 3);
          ctx.fill();
          ctx.stroke();
        } else {
          // Cast shadow
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.fillRect(tg.x + 2, tg.y + 3, tg.w, tg.h);
          // Toasted cookie face with icing trim
          ctx.fillStyle = '#B45309';
          ctx.strokeStyle = '#FEF3C7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(tg.x, tg.y, tg.w, tg.h, 3);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(tg.x + tg.w / 2, tg.y + 8.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22C55E';
          ctx.beginPath();
          ctx.arc(tg.x + tg.w / 2, tg.y + tg.h - 8.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. LOWER APRON & SCULPTED INLANE GUIDES
      // Filled dark-crimson / walnut apron triangles below the gutter funnels (eliminates empty voids!)
      const drawApronWing = (pts: [number, number][]) => {
        ctx.save();
        ctx.beginPath();
        pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        const ag = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[0][0], H);
        ag.addColorStop(0, '#5B1414');
        ag.addColorStop(1, '#2D0A0A');
        ctx.fillStyle = ag;
        ctx.fill();
        ctx.strokeStyle = '#D4A34F';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      };
      drawApronWing([
        [WALL_L, 564],
        [158, 646],
        [158, H - 14],
        [WALL_L, H - 14],
      ]);
      drawApronWing([
        [LANE_WALL_X, 564],
        [338, 646],
        [338, H - 14],
        [LANE_WALL_X, H - 14],
      ]);

      // Embedded Printed Instruction Card on Left Apron & Ball-Tray Card on Right Apron
      ctx.save();
      ctx.translate(82, 650);
      ctx.rotate(0.42);
      ctx.fillStyle = '#FAF5EB';
      ctx.strokeStyle = '#C89B4B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-42, -16, 84, 34, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#991B1B';
      ctx.font = '900 8px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CANDY PINBALL', 0, -4);
      ctx.fillStyle = '#334155';
      ctx.font = '700 6.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('A/D FLIP · SPACE LAUNCH', 0, 7);
      ctx.restore();

      // Right Apron Ball-Supply Plaque
      ctx.save();
      ctx.translate(412, 650);
      ctx.rotate(-0.42);
      ctx.fillStyle = '#1E110B';
      ctx.strokeStyle = '#C89B4B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-42, -16, 84, 34, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = '800 7.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BALLS LEFT', 0, -5);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < ballsLeft ? '#E2E8F0' : 'rgba(255, 255, 255, 0.14)';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(-18 + i * 18, 7, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 6. SLINGSHOT KICKER ASSEMBLIES (Rubber Rings + Printed Acrylic Covers + Chrome Posts)
      const drawSlingshot = (pts: [number, number][]) => {
        // Thick cream rubber band wrapping around the 3 posts
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + 2, pts[0][1] + 4);
        ctx.lineTo(pts[1][0] + 2, pts[1][1] + 4);
        ctx.lineTo(pts[2][0] + 2, pts[2][1] + 4);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.closePath();
        ctx.stroke();

        // Inner printed red-and-gold acrylic plastic shield
        const sg = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
        sg.addColorStop(0, '#DC2626');
        sg.addColorStop(1, '#7F1D1D');
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Chrome bumper posts with crimson jewel caps
        for (const [px, py] of pts) {
          ctx.fillStyle = '#E2E8F0';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.arc(px, py, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      drawSlingshot([
        [76, 486],
        [142, 576],
        [76, 552],
      ]);
      drawSlingshot([
        [420, 486],
        [354, 576],
        [420, 552],
      ]);

      // 7. STEEL BALL-GUIDE RAILS & CANDY-CANE INLANE RAILS
      const drawRail = (x1: number, y1: number, x2: number, y2: number, candy: boolean) => {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(x1, y1);
        ctx.rotate(ang);

        // Rail cast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.roundRect(-2, -1, len + 6, 8, 4);
        ctx.fill();

        if (candy) {
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(-4, -4, len + 8, 8, 4);
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#FAF5EB';
          for (let sx = -6; sx < len + 12; sx += 16) {
            ctx.beginPath();
            ctx.moveTo(sx, -5);
            ctx.lineTo(sx + 8, -5);
            ctx.lineTo(sx + 3, 5);
            ctx.lineTo(sx - 5, 5);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          ctx.strokeStyle = '#450A0A';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-4, -4, len + 8, 8, 4);
          ctx.stroke();
        } else {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 6.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(len, 0);
          ctx.stroke();
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 3.2;
          ctx.stroke();
        }

        // End post chrome caps
        for (const px of [0, len]) {
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      };

      for (const w of walls) {
        // Slingshot outlines already drawn by drawSlingshot; draw remaining rails cleanly
        const isSling =
          (w.x1 === 76 || w.x1 === 420) && (w.y1 === 486 || w.y1 === 552);
        if (!isSling) {
          drawRail(w.x1, w.y1, w.x2, w.y2, Boolean(w.isCandy));
        }
      }

      // Shooter Lane Chrome Divider Rail + One-Way Wire Gate at Top (y=195)
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(LANE_WALL_X + 2, 200);
      ctx.lineTo(LANE_WALL_X + 2, H - 14);
      ctx.stroke();

      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(LANE_WALL_X, 200);
      ctx.lineTo(LANE_WALL_X, H - 14);
      ctx.stroke();
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Chrome one-way wire gate flap at shooter exit
      const gateSwing = inShooterLane && by < 235 ? -0.55 : 0;
      ctx.save();
      ctx.translate(LANE_WALL_X, 198);
      ctx.rotate(gateSwing);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(28, -28);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#FDE047';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(LANE_WALL_X, 198, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 8. PEPPERMINT ORBIT SPINNER IN CHROME WIRE BRACKET
      ctx.save();
      ctx.translate(102, 255);
      // Mounting posts flanking spinner
      for (const sx of [-20, 20]) {
        ctx.fillStyle = '#CBD5E1';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, 0);
      ctx.lineTo(20, 0);
      ctx.stroke();

      const spH = Math.max(3, Math.abs(Math.cos(spinnerAngle)) * 18);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-14, -spH / 2 + 3, 28, spH);
      ctx.fillStyle = Math.cos(spinnerAngle) >= 0 ? '#DC2626' : '#FAF5EB';
      ctx.fillRect(-15, -spH / 2, 30, spH);
      ctx.fillStyle = Math.cos(spinnerAngle) >= 0 ? '#FAF5EB' : '#DC2626';
      ctx.fillRect(-5, -spH / 2, 10, spH);
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-15, -spH / 2, 30, spH);
      ctx.restore();

      // 9. CLASSIC SCALLOPED POP BUMPERS WITH CAST SHADOWS & BELL CAPS
      for (const bmp of bumpers) {
        const sc = 1 + bmp.flash * 0.14;
        ctx.save();
        ctx.translate(bmp.x, bmp.y);

        // Soft ambient flash onto surrounding wood when hit
        if (bmp.flash > 0) {
          ctx.fillStyle = `rgba(254, 240, 138, ${bmp.flash * 0.28})`;
          ctx.beginPath();
          ctx.arc(0, 0, bmp.r * 1.7, 0, Math.PI * 2);
          ctx.fill();
        }

        // Cast drop shadow on playfield
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.arc(3, 5, bmp.r + 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale(sc, sc);

        // 12-point molded white scalloped bumper skirt
        ctx.fillStyle = bmp.flash > 0 ? '#FEF08A' : '#F1F5F9';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI) / 12;
          const r = i % 2 === 0 ? bmp.r + 3 : bmp.r - 1.5;
          const vx = Math.cos(a) * r;
          const vy = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Chrome bezel ring + glossy enamel cap
        const domeG = ctx.createRadialGradient(-bmp.r * 0.3, -bmp.r * 0.32, 2, 0, 0, bmp.r - 3);
        domeG.addColorStop(0, '#FFFFFF');
        domeG.addColorStop(0.28, bmp.flash > 0 ? '#FEF08A' : bmp.color);
        domeG.addColorStop(1, '#1E293B');
        ctx.fillStyle = domeG;
        ctx.beginPath();
        ctx.arc(0, 0, bmp.r - 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        drawGoldenBell(ctx, 0, 2, bmp.r * 0.48, 0);
        ctx.restore();
      }

      // 10. COILED SPRING PLUNGER MECHANISM
      const springTop = 616 + plungerCharge * 42;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let i = 0; i <= 7; i++) {
        const sy = springTop + ((692 - springTop) * i) / 7;
        const sx = 490 + (i % 2 === 0 ? -9 : 9);
        if (i === 0) ctx.moveTo(490, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(476, springTop - 2, 28, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#450A0A';
      ctx.beginPath();
      ctx.roundRect(474, springTop - 10, 32, 9, 4);
      ctx.fill();
      ctx.stroke();

      // 11. MOLDED RUBBER-RIMMED CANDY-CANE FLIPPERS
      const drawFlipper = (px: number, py: number, len: number, angle: number) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);

        const buildPath = (pad = 0) => {
          ctx.beginPath();
          ctx.arc(0, 0, 10.5 + pad, Math.PI / 2, -Math.PI / 2, false);
          ctx.lineTo(len, -6.5 - pad);
          ctx.arc(len, 0, 6.5 + pad, -Math.PI / 2, Math.PI / 2, false);
          ctx.closePath();
        };

        // Soft cast shadow onto playfield
        ctx.save();
        ctx.translate(3, 5);
        buildPath(1.5);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
        ctx.fill();
        ctx.restore();

        // Outer crimson rubber ring
        buildPath(2);
        ctx.fillStyle = '#B91C1C';
        ctx.fill();
        ctx.strokeStyle = '#450A0A';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner cream molded plastic bat with red candy-cane stripes
        buildPath(-0.5);
        ctx.fillStyle = '#FAF5EB';
        ctx.fill();
        ctx.save();
        buildPath(-0.5);
        ctx.clip();
        ctx.fillStyle = '#DC2626';
        for (let sx = -8; sx < len + 16; sx += 18) {
          ctx.beginPath();
          ctx.moveTo(sx, -12);
          ctx.lineTo(sx + 7, -12);
          ctx.lineTo(sx + 1, 12);
          ctx.lineTo(sx - 6, 12);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Brass pivot nut
        ctx.fillStyle = '#FBBF24';
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawFlipper(flipL.px, flipL.py, flipL.len, flipL.angle);
      drawFlipper(flipR.px, flipR.py, flipR.len, flipR.angle);

      // 12. CHROME PINBALL WITH REAL PLAYFIELD SHADOW & SPECULAR REFLECTION
      const ballSpd = Math.hypot(bvx, bvy);
      if (ballSpd > 520 && !inShooterLane) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.lineWidth = BALL_R * 1.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - bvx * 0.022, by - bvy * 0.022);
        ctx.stroke();
      }
      // Ball shadow onto playfield
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.arc(bx + 3.5, by + 5, BALL_R, 0, Math.PI * 2);
      ctx.fill();

      const ballGrad = ctx.createRadialGradient(bx - 3.5, by - 3.5, 1.2, bx, by, BALL_R);
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.35, '#E2E8F0');
      ballGrad.addColorStop(0.75, '#64748B');
      ballGrad.addColorStop(1, '#1E293B');
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Overhead playfield glass specular highlight on chrome ball
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(bx - 3.5, by - 3.5, 3, 1.7, -0.6, 0, Math.PI * 2);
      ctx.fill();

      // Subtle shooter prompt inside shooter lane when ready (no floating box!)
      if (inShooterLane) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SPACE / HOLD', 248, 692);
      }

      drawEffects(ctx, particles, popups, shockwaves);

      // Subtle diagonal playfield cover-glass glare streak (physical glass realism)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.beginPath();
      ctx.moveTo(WALL_L, 120);
      ctx.lineTo(WALL_R, 260);
      ctx.lineTo(WALL_R, 330);
      ctx.lineTo(WALL_L, 190);
      ctx.closePath();
      ctx.fill();

      ctx.restore(); // end table clip

      // 13. OUTER DOUBLE BRASS ARCH BEZEL OVERLAY
      ctx.strokeStyle = '#C89B4B';
      ctx.lineWidth = 5;
      defineTableClip();
      ctx.stroke();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1;
      defineTableClip();
      ctx.stroke();

      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[540px] aspect-[3/4] rounded-2xl border-2 border-[#C89B4B] shadow-xl cursor-pointer touch-none bg-[#2C1409]"
      />
    </div>
  );
};
