import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import { sound } from '../utils/sound';
import { drawGoldenBell, drawNorthPoleSky, drawWinterFrostVignette } from '../utils/santaArt';

const W = 660;
const H = 360;
const CEIL_Y = 22;
const FLOOR_Y = 316;
const PLAYER_X = 128;

interface Zapper {
  id: number;
  cx: number;
  cy: number;
  len: number;
  angle: number;
  spin: number;
}

interface Rocket {
  id: number;
  x: number;
  y: number;
  phase: 'TRACK' | 'LOCK' | 'FLY';
  timer: number;
  vx: number;
}

interface Bell {
  x: number;
  y: number;
  collected: boolean;
  bob: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  color: string;
  kind: 'flame' | 'smoke' | 'spark' | 'shell';
  rot: number;
  vrot: number;
}

function distPointToSeg(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.001) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export const ElfJetpack: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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

    let rafId = 0;
    let lastTime = performance.now();
    let ended = false;
    let holding = false;

    let py = FLOOR_Y - 24;
    let vy = 0;
    let dist = 0;
    let bellsCollected = 0;
    let speed = 320;
    let runPhase = 0;
    let nextId = 1;
    let sparkAcc = 0;
    let screenShake = 0;

    let zapperCooldown = 1.45;
    let bellCooldown = 0.75;
    let rocketCooldown = 3.8;

    const zappers: Zapper[] = [];
    const rockets: Rocket[] = [];
    const bells: Bell[] = [];
    const particles: Particle[] = [];
    const stars = Array.from({ length: 44 }, (_, i) => ({
      x: ((i * 89 + 19) % (W - 20)) + 10,
      y: ((i * 53 + 11) % (FLOOR_Y - 50)) + 10,
      r: 0.9 + (i % 3) * 0.5,
      phase: i * 0.7,
    }));

    const emitParticles = (
      x: number,
      y: number,
      count: number,
      colors: string[],
      spreadVx: number,
      baseVy: number,
      kind: Particle['kind'] = 'spark',
      sizeBase = 3,
    ) => {
      for (let i = 0; i < count; i++) {
        const life = kind === 'smoke' ? 0.42 + Math.random() * 0.28 : 0.24 + Math.random() * 0.34;
        particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * spreadVx - 65,
          vy: baseVy + (Math.random() - 0.5) * 85,
          life,
          maxLife: life,
          r: sizeBase + Math.random() * 2.8,
          color: colors[i % colors.length],
          kind,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
        });
      }
    };

    const spawnBellPattern = () => {
      const pattern = Math.floor(Math.random() * 4);
      const baseX = W + 45;
      const baseY = 92 + Math.random() * 140;
      if (pattern === 0) {
        for (let i = 0; i < 8; i++) {
          bells.push({
            x: baseX + i * 32,
            y: Math.max(CEIL_Y + 28, Math.min(FLOOR_Y - 30, baseY + Math.sin(i * 0.65) * 44)),
            collected: false,
            bob: i * 0.6,
          });
        }
      } else if (pattern === 1) {
        const offsets = [
          [0, 0],
          [30, -24],
          [30, 24],
          [60, -44],
          [60, 0],
          [60, 44],
          [90, -24],
          [90, 24],
          [120, 0],
        ];
        for (const [ox, oy] of offsets) {
          bells.push({
            x: baseX + ox,
            y: Math.max(CEIL_Y + 26, Math.min(FLOOR_Y - 28, baseY + oy)),
            collected: false,
            bob: ox * 0.04,
          });
        }
      } else if (pattern === 2) {
        for (let i = 0; i < 6; i++) {
          bells.push({ x: baseX + i * 34, y: baseY - 18, collected: false, bob: i * 0.5 });
          bells.push({ x: baseX + i * 34, y: baseY + 18, collected: false, bob: i * 0.5 + 1 });
        }
      } else {
        // Ascending arch
        for (let i = 0; i < 7; i++) {
          const arc = -Math.sin((i / 6) * Math.PI) * 78;
          bells.push({
            x: baseX + i * 32,
            y: Math.max(CEIL_Y + 28, FLOOR_Y - 54 + arc),
            collected: false,
            bob: i * 0.5,
          });
        }
      }
    };

    const spawnZapper = () => {
      const kind = Math.random();
      const len = 74 + Math.random() * 50;
      let angle = 0;
      let spin = 0;
      if (kind < 0.3) {
        angle = Math.PI / 2;
      } else if (kind < 0.6) {
        angle = (Math.random() < 0.5 ? 1 : -1) * (0.55 + Math.random() * 0.45);
      } else if (kind < 0.82) {
        angle = 0;
      } else {
        angle = Math.random() * Math.PI;
        spin = (Math.random() < 0.5 ? 1 : -1) * (1.25 + Math.random() * 0.75);
      }
      const margin = Math.max(32, Math.abs(Math.sin(angle)) * (len / 2) + 24);
      const cy = CEIL_Y + margin + Math.random() * Math.max(32, FLOOR_Y - CEIL_Y - margin * 2);
      zappers.push({
        id: nextId++,
        cx: W + len / 2 + 36,
        cy,
        len,
        angle,
        spin,
      });
    };

    const triggerHit = () => {
      if (ended) return;
      ended = true;
      screenShake = 0.3;
      sound.playHit();
      emitParticles(PLAYER_X, py, 26, ['#DC2626', '#FBBF24', '#FFFFFF'], 300, -50, 'spark', 4);
      const finalScore = Math.floor(dist / 8) + bellsCollected * 15;
      callbacksRef.current.onScoreChange(
        finalScore,
        `${Math.floor(dist / 10)}m · ${bellsCollected} Bells`,
      );
      callbacksRef.current.onGameOver(
        finalScore,
        `Flew ${Math.floor(dist / 10)}m through the Toy Workshop and collected ${bellsCollected} Golden Bells!`,
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        sound.startBgm(true);
        holding = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        holding = false;
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      sound.startBgm(true);
      holding = true;
    };
    const onPointerUp = () => {
      holding = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    const drawBackground = (timeSec: number) => {
      // Reuse shared North Pole aurora night sky & snowy alpine mountains
      drawNorthPoleSky(ctx, W, H, timeSec, stars, {
        aurora: true,
        mountains: true,
        snowfall: true,
        groundY: FLOOR_Y,
        moonX: W - 62,
        moonY: 42,
      });

      // Clean high-contrast snowy ground runway (1:1 ground speed)
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(0, FLOOR_Y, W, 4);

      const pebbleShift = dist % 64;
      ctx.fillStyle = '#CBD5E1';
      for (let x = -pebbleShift; x < W + 64; x += 64) {
        ctx.fillRect(x + 12, FLOOR_Y + 12, 16, 3);
        ctx.fillRect(x + 42, FLOOR_Y + 24, 10, 3);
      }
    };

    const drawElf = (x: number, y: number, grounded: boolean, jetOn: boolean, timeSec: number) => {
      ctx.save();
      ctx.translate(x, y);

      const tilt = grounded ? 0.05 : Math.max(-0.24, Math.min(0.28, vy * 0.0005));
      ctx.rotate(tilt);

      // Soft ground contact shadow when running near floor
      if (FLOOR_Y - y < 56) {
        const sc = 1 - (FLOOR_Y - y - 22) / 60;
        ctx.save();
        ctx.rotate(-tilt);
        ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * Math.max(0, sc)})`;
        ctx.beginPath();
        ctx.ellipse(0, FLOOR_Y - y, 16 * Math.max(0.4, sc), 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Expressive double-ribbon crimson scarf
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3, -3);
      ctx.quadraticCurveTo(-18, -7 + Math.sin(timeSec * 16) * 5, -34, -2 + Math.cos(timeSec * 14) * 6);
      ctx.stroke();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Copper-and-Candy-Cane Jetpack Tank
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-22, -11, 12, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-20.5, -6, 9, 4);
      ctx.fillRect(-20.5, 2, 9, 4);
      // Brass nozzle bell
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-20, 12);
      ctx.lineTo(-12, 12);
      ctx.lineTo(-10, 16);
      ctx.lineTo(-22, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (jetOn) {
        const fl = 17 + Math.sin(timeSec * 48) * 6;
        const fGrad = ctx.createLinearGradient(0, 16, 0, 16 + fl);
        fGrad.addColorStop(0, '#FEF08A');
        fGrad.addColorStop(0.45, '#F97316');
        fGrad.addColorStop(1, 'rgba(220, 38, 38, 0.2)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(-21, 16);
        ctx.lineTo(-11, 16);
        ctx.lineTo(-16, 16 + fl);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-18.5, 16);
        ctx.lineTo(-13.5, 16);
        ctx.lineTo(-16, 16 + fl * 0.5);
        ctx.closePath();
        ctx.fill();
      }

      // Legs + Boots
      const legA = grounded ? Math.sin(runPhase) * 9 : 6;
      const legB = grounded ? -Math.sin(runPhase) * 9 : -3;
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-2, 10);
      ctx.lineTo(-2 + legA, 21);
      ctx.moveTo(4, 10);
      ctx.lineTo(4 + legB, 21);
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#291005';
      ctx.lineWidth = 1.2;
      for (const lx of [-2 + legA + 2, 4 + legB + 2]) {
        ctx.beginPath();
        ctx.ellipse(lx, 21.5, 4.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Fur-trimmed Elf Tunic
      const tunicG = ctx.createLinearGradient(-10, -7, 10, 12);
      tunicG.addColorStop(0, '#16A34A');
      tunicG.addColorStop(1, '#14532D');
      ctx.fillStyle = tunicG;
      ctx.strokeStyle = '#052E16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-9.5, -7, 20, 19, 6);
      ctx.fill();
      ctx.stroke();

      // White fur collar & gold buckle belt
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(-8, -8, 17, 4, 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-9.5, 3, 20, 4);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(1, 2.5, 5, 5);

      // Forward arm clutching jetpack strap
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(3, -2);
      ctx.lineTo(10, 4);
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(10.5, 4.5, 3, 0, Math.PI * 2);
      ctx.fill();

      // Head + Pointy Elf Ear
      ctx.fillStyle = '#FDBA74';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(-13, -18);
      ctx.lineTo(-6, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(2, -15, 9.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eye + Sparkle + Rosy cheek
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(6.6, -16, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(7.1, -16.6, 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.5)';
      ctx.beginPath();
      ctx.arc(4, -12, 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Iconic Elf Cap with fluffy pom
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, -20);
      ctx.lineTo(12, -20);
      ctx.quadraticCurveTo(2, -31, -7, -33);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-9.5, -22, 23, 4.8, 2.4);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-8, -33, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const drawZapper = (z: Zapper, timeSec: number) => {
      const cos = Math.cos(z.angle);
      const sin = Math.sin(z.angle);
      const half = z.len / 2;
      const x1 = z.cx - cos * half;
      const y1 = z.cy - sin * half;
      const x2 = z.cx + cos * half;
      const y2 = z.cy + sin * half;

      ctx.save();
      // Soft plasma aura
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.28)';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Secondary blue-white electric arc
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      const segs = 8;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const bx = x1 + (x2 - x1) * t;
        const by = y1 + (y2 - y1) * t;
        const jitter =
          i === 0 || i === segs ? 0 : Math.sin(timeSec * 38 + i * 2.5 + z.id) * 6.5;
        const jx = bx - sin * jitter;
        const jy = by + cos * jitter;
        if (i === 0) ctx.moveTo(jx, jy);
        else ctx.lineTo(jx, jy);
      }
      ctx.stroke();

      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Brass-and-Ceramic Tesla Emitter Bulbs at ends
      for (const [ex, ey] of [
        [x1, y1],
        [x2, y2],
      ]) {
        // Outer copper gear collar
        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ex, ey, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner ceramic ring
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
        ctx.fill();

        // Pulsing crimson warning core
        ctx.fillStyle = Math.sin(timeSec * 16 + z.id) > 0 ? '#EF4444' : '#B91C1C';
        ctx.beginPath();
        ctx.arc(ex, ey, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawRocket = (r: Rocket, timeSec: number) => {
      if (r.phase === 'TRACK' || r.phase === 'LOCK') {
        const blink = r.phase === 'LOCK' ? Math.floor(timeSec * 22) % 2 === 0 : true;
        ctx.save();
        ctx.translate(W - 36, r.y);
        // Brass-rimmed Target Warning Badge
        ctx.fillStyle = r.phase === 'LOCK' ? '#DC2626' : '#D97706';
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(19, 15);
        ctx.lineTo(-19, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (blink) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '900 18px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', 0, 2);
        }
        if (r.phase === 'LOCK') {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.36)';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(-22, 0);
          ctx.lineTo(-W + 70, 0);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      // Nutcracker Rocket with wind-up key & painted jaw
      ctx.save();
      ctx.translate(r.x, r.y);

      // Thruster flame
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(22, -6);
      ctx.lineTo(22, 6);
      ctx.lineTo(44 + Math.sin(timeSec * 52) * 7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(22, -3);
      ctx.lineTo(22, 3);
      ctx.lineTo(34 + Math.sin(timeSec * 52) * 4, 0);
      ctx.closePath();
      ctx.fill();

      // Gold fins
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(13, -9);
      ctx.lineTo(26, -17);
      ctx.lineTo(22, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(13, 9);
      ctx.lineTo(26, 17);
      ctx.lineTo(22, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson soldier hull
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, -10.5, 42, 21, 9);
      ctx.fill();
      ctx.stroke();

      // Candy sash & brass buttons
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-3, -9.5, 7, 19);
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(-18, 0, 9, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      ctx.stroke();

      // Angry eye on warhead
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-14, -3, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeSec = now / 1000;

      if (!ended) {
        if (screenShake > 0) screenShake = Math.max(0, screenShake - dt);

        speed = Math.min(550, 320 + dist * 0.0085);
        dist += speed * dt;
        runPhase += dt * (speed / 22);

        const gravity = 1280;
        const thrust = 2680;
        if (holding) {
          vy -= thrust * dt;
        } else {
          vy += gravity * dt;
        }
        vy = Math.max(-460, Math.min(540, vy));
        py += vy * dt;

        const minY = CEIL_Y + 23;
        const maxY = FLOOR_Y - 23;
        if (py < minY) {
          py = minY;
          if (vy < 0) vy = 0;
        }
        if (py >= maxY) {
          py = maxY;
          if (vy > 0) vy = 0;
        }

        // Jetpack exhaust: flame sparks + smoke clouds + candy embers
        if (holding) {
          sparkAcc += dt;
          while (sparkAcc > 0.026) {
            sparkAcc -= 0.026;
            emitParticles(
              PLAYER_X - 16,
              py + 16,
              2,
              ['#FBBF24', '#FEF08A', '#F97316', '#FFFFFF'],
              65,
              150,
              'flame',
              3.2,
            );
            if (Math.random() < 0.45) {
              emitParticles(PLAYER_X - 18, py + 20, 1, ['#CBD5E1', '#F8FAFC'], 45, 90, 'smoke', 4.5);
            }
            if (FLOOR_Y - py < 82) {
              emitParticles(PLAYER_X - 18, FLOOR_Y - 3, 1, ['#F8FAFC', '#FDE047'], 95, -55, 'spark', 2.4);
            }
          }
        }

        // Spawners
        zapperCooldown -= dt;
        if (zapperCooldown <= 0) {
          spawnZapper();
          zapperCooldown = Math.max(0.75, 1.85 - (speed - 320) * 0.003);
        }

        bellCooldown -= dt;
        if (bellCooldown <= 0) {
          spawnBellPattern();
          bellCooldown = 2.3 + Math.random() * 1.3;
        }

        rocketCooldown -= dt;
        if (rocketCooldown <= 0) {
          rockets.push({
            id: nextId++,
            x: W + 40,
            y: py,
            phase: 'TRACK',
            timer: 1.25,
            vx: -(speed + 325),
          });
          rocketCooldown = Math.max(2.1, 4.3 - (speed - 320) * 0.007);
        }

        // Update zappers & collision
        for (let i = zappers.length - 1; i >= 0; i--) {
          const z = zappers[i];
          z.cx -= speed * dt;
          z.angle += z.spin * dt;
          const half = z.len / 2;
          const cos = Math.cos(z.angle);
          const sin = Math.sin(z.angle);
          const d = distPointToSeg(
            PLAYER_X,
            py,
            z.cx - cos * half,
            z.cy - sin * half,
            z.cx + cos * half,
            z.cy + sin * half,
          );
          if (d < 18) {
            triggerHit();
          }
          if (z.cx < -z.len - 60) zappers.splice(i, 1);
        }

        // Update rockets
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.timer -= dt;
          if (r.phase === 'TRACK') {
            r.y += (py - r.y) * Math.min(1, dt * 4.5);
            if (r.timer <= 0) {
              r.phase = 'LOCK';
              r.timer = 0.42;
              sound.playTick();
            }
          } else if (r.phase === 'LOCK') {
            if (r.timer <= 0) {
              r.phase = 'FLY';
              sound.playBounce(1.25);
            }
          } else {
            r.x += r.vx * dt;
            if (Math.random() < 0.65) {
              emitParticles(r.x + 24, r.y, 1, ['#E2E8F0', '#94A3B8'], 35, 0, 'smoke', 4);
            }
            if (Math.hypot(PLAYER_X - r.x, py - r.y) < 22) {
              rockets.splice(i, 1);
              triggerHit();
              continue;
            }
            if (r.x < -80) rockets.splice(i, 1);
          }
        }

        // Update bells
        for (let i = bells.length - 1; i >= 0; i--) {
          const b = bells[i];
          b.x -= speed * dt;
          const by = b.y + Math.sin(timeSec * 4 + b.bob) * 4;
          if (!b.collected && Math.hypot(PLAYER_X - b.x, py - by) < 29) {
            b.collected = true;
            bellsCollected += 1;
            sound.playCollect();
            emitParticles(b.x, by, 7, ['#FBBF24', '#FEF08A', '#FFFFFF'], 130, -45, 'spark', 2.8);
          }
          if (b.collected || b.x < -40) bells.splice(i, 1);
        }

        const score = Math.floor(dist / 8) + bellsCollected * 15;
        callbacksRef.current.onScoreChange(
          score,
          `${Math.floor(dist / 10)}m · ${bellsCollected} Bells`,
        );
      }

      // Particles update
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        if (p.kind === 'smoke') {
          p.r += dt * 7;
        }
        if (p.life <= 0) particles.splice(i, 1);
      }

      // Render crisp DPR scene
      ctx.save();
      ctx.scale(dpr, dpr);
      if (screenShake > 0) {
        const mag = screenShake * 22;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      drawBackground(timeSec);

      for (const b of bells) {
        const by = b.y + Math.sin(timeSec * 4 + b.bob) * 4;
        drawGoldenBell(ctx, b.x, by, 13, Math.sin(timeSec * 3 + b.bob) * 0.14);
      }

      for (const z of zappers) drawZapper(z, timeSec);

      for (const p of particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = p.kind === 'smoke' ? alpha * 0.45 : alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === 'spark') {
          ctx.beginPath();
          ctx.moveTo(0, -p.r * 1.2);
          ctx.lineTo(p.r * 0.65, 0);
          ctx.lineTo(0, p.r * 1.2);
          ctx.lineTo(-p.r * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      drawElf(PLAYER_X, py, py >= FLOOR_Y - 24, holding, timeSec);
      for (const r of rockets) drawRocket(r, timeSec);

      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();

      if (!ended) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  return (
    <div className="w-full flex flex-col items-center gap-2 select-none">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[820px] aspect-[11/6] block rounded-2xl border-2 border-[#CFE6F5] shadow-md touch-none cursor-pointer bg-[#0A192F]"
      />
    </div>
  );
};
