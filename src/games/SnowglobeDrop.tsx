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
  drawNorthPoleSky,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';

interface TierDef {
  name: string;
  r: number;
  pts: number;
  color: string;
  rim: string;
}

const TIERS: TierDef[] = [
  { name: 'Peppermint', r: 16, pts: 4, color: '#EF4444', rim: '#FECACA' },
  { name: 'Cranberry', r: 22, pts: 8, color: '#DC2626', rim: '#FCA5A5' },
  { name: 'Cookie', r: 28, pts: 16, color: '#D97706', rim: '#FDE68A' },
  { name: 'Gift Box', r: 35, pts: 32, color: '#16A34A', rim: '#BBF7D0' },
  { name: 'Bauble', r: 43, pts: 64, color: '#0B7AD1', rim: '#BAE6FD' },
  { name: 'Gold Bell', r: 52, pts: 128, color: '#F59E0B', rim: '#FEF08A' },
  { name: 'Jolly Elf', r: 62, pts: 256, color: '#128047', rim: '#A7F3D0' },
  { name: 'Snowman', r: 73, pts: 512, color: '#E0F2FE', rim: '#FFFFFF' },
  { name: 'Wreath', r: 85, pts: 1024, color: '#15803D', rim: '#FDE047' },
  { name: 'North Star', r: 98, pts: 2048, color: '#FACC15', rim: '#FEF9C3' },
];

interface Ball {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  age: number;
  scalePop: number;
}

const W = 500;
const H = 620;
const JAR_L = 80;
const JAR_R = 420;
const JAR_B = 584;
const JAR_T = 136;
const DANGER_Y = 176;

export const SnowglobeDrop: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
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

    let nextId = 1;
    let score = 0;
    let bestTier = 0;
    let mergesCount = 0;
    let combo = 0;
    let comboTimer = 0;
    let dropCooldown = 0;
    let dangerTimer = 0;
    let aimX = (JAR_L + JAR_R) / 2;
    let moveDir = 0;

    const pickSpawnTier = () => {
      const maxSpawn = score >= 1200 ? 4 : 3;
      const weights = maxSpawn === 4 ? [30, 26, 20, 15, 9] : [34, 29, 22, 15];
      const sum = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * sum;
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i];
        if (r <= 0) return i;
      }
      return 0;
    };

    let currentTier = pickSpawnTier();
    const balls: Ball[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 89 + 19) % (W - 20)) + 10,
      y: ((i * 53 + 13) % (H * 0.65)) + 10,
      r: 0.9 + (i % 3) * 0.55,
      phase: i * 0.7,
    }));

    const clampAimX = (x: number, tier: number) => {
      const r = TIERS[tier].r;
      return Math.max(JAR_L + r + 4, Math.min(JAR_R - r - 4, x));
    };

    const syncHud = () => {
      onScoreRef.current(
        score,
        `Best: ${TIERS[bestTier].name}${combo > 1 ? ` · ${combo}× Chain` : ''}`,
      );
    };
    syncHud();

    const dropBall = () => {
      if (ended || dropCooldown > 0) return;
      sound.startBgm(true);
      const tier = currentTier;
      const x = clampAimX(aimX, tier);
      balls.push({
        id: nextId++,
        tier,
        x,
        y: JAR_T - 20,
        vx: (Math.random() - 0.5) * 14,
        vy: 60,
        rot: 0,
        vr: (Math.random() - 0.5) * 1.6,
        age: 0,
        scalePop: 1.12,
      });
      currentTier = pickSpawnTier();
      dropCooldown = 0.42;
      sound.playTick();
    };

    const clientToLogicalX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      return ((clientX - rect.left) / Math.max(1, rect.width)) * W;
    };

    const onPointerMove = (e: PointerEvent) => {
      aimX = clampAimX(clientToLogicalX(e.clientX), currentTier);
    };
    const onPointerDown = (e: PointerEvent) => {
      e.preventDefault();
      aimX = clampAimX(clientToLogicalX(e.clientX), currentTier);
      dropBall();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' ', 'a', 'A', 'd', 'D'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveDir = -1;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveDir = 1;
      if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Enter') dropBall();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') && moveDir < 0) moveDir = 0;
      if ((e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') && moveDir > 0) moveDir = 0;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const drawOrnamentTier = (
      tier: number,
      x: number,
      y: number,
      scale = 1,
      rot = 0,
    ) => {
      const def = TIERS[tier];
      const r = Math.max(2, def.r * scale);
      ctx.save();
      ctx.translate(x, y);

      // Base sphere colored fill (radial shading stationary in world space)
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.28, def.rim);
      grad.addColorStop(0.68, def.color);
      grad.addColorStop(1, '#0F172A');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Rotating festive ornament motif clipped cleanly inside the sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.rotate(rot);

      if (tier === 0) {
        // Peppermint swirl
        ctx.fillStyle = '#FFFFFF';
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r * 0.88, (k * Math.PI) / 2, (k * Math.PI) / 2 + 0.44);
          ctx.closePath();
          ctx.fill();
        }
      } else if (tier === 1) {
        // Cranberry leaf
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(r * 0.3, -r * 0.62, r * 0.34, r * 0.16, -0.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (tier === 2) {
        // Gingerbread cookie face
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-r * 0.28, -r * 0.18, r * 0.11, 0, Math.PI * 2);
        ctx.arc(r * 0.28, -r * 0.18, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.5, r * 0.08);
        ctx.beginPath();
        ctx.arc(0, r * 0.06, r * 0.34, 0.2, Math.PI - 0.2);
        ctx.stroke();
      } else if (tier === 3) {
        // Gift ribbon cross
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-r * 0.16, -r * 0.88, r * 0.32, r * 1.76);
        ctx.fillRect(-r * 0.88, -r * 0.16, r * 1.76, r * 0.32);
      } else if (tier === 4) {
        // Bauble stripe + gold cap
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = Math.max(2, r * 0.11);
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, 0);
        ctx.quadraticCurveTo(0, r * 0.3, r * 0.85, 0);
        ctx.stroke();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(-r * 0.24, -r * 1.04, r * 0.48, r * 0.22);
      } else if (tier === 5) {
        // Golden Bell silhouette inside
        ctx.fillStyle = '#FEF9C3';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.56);
        ctx.quadraticCurveTo(r * 0.45, -r * 0.45, r * 0.5, r * 0.3);
        ctx.lineTo(-r * 0.5, r * 0.3);
        ctx.quadraticCurveTo(-r * 0.45, -r * 0.45, 0, -r * 0.56);
        ctx.fill();
        ctx.fillStyle = '#D92B2B';
        ctx.beginPath();
        ctx.arc(0, -r * 0.58, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      } else if (tier === 6) {
        // Jolly Elf face & hat
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(0, r * 0.12, r * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D92B2B';
        ctx.beginPath();
        ctx.moveTo(-r * 0.46, -r * 0.14);
        ctx.lineTo(0, -r * 0.72);
        ctx.lineTo(r * 0.46, -r * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#15294B';
        ctx.beginPath();
        ctx.arc(-r * 0.15, r * 0.08, r * 0.07, 0, Math.PI * 2);
        ctx.arc(r * 0.15, r * 0.08, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
      } else if (tier === 7) {
        // Snowman face inside frosty orb
        ctx.fillStyle = '#15294B';
        ctx.beginPath();
        ctx.arc(-r * 0.22, -r * 0.1, r * 0.08, 0, Math.PI * 2);
        ctx.arc(r * 0.22, -r * 0.1, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.35, r * 0.08);
        ctx.lineTo(0, r * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#D92B2B';
        ctx.fillRect(-r * 0.48, r * 0.32, r * 0.96, r * 0.18);
      } else if (tier === 8) {
        // Wreath ring + holly
        ctx.strokeStyle = '#16A34A';
        ctx.lineWidth = r * 0.34;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(0, r * 0.54, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      } else if (tier === 9) {
        // Radiant North Star
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k * Math.PI) / 5 - Math.PI / 2;
          const sr = k % 2 === 0 ? r * 0.66 : r * 0.28;
          if (k === 0) ctx.moveTo(Math.cos(a) * sr, Math.sin(a) * sr);
          else ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
        }
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore(); // Reset rotation so light reflections stay stationary!

      // Stationary top-left specular shading + glossy rim highlight
      const shade = ctx.createRadialGradient(-r * 0.34, -r * 0.34, r * 0.08, 0, 0, r);
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
      shade.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      shade.addColorStop(1, 'rgba(15, 23, 42, 0.26)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.32, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    const stepPhysics = (dt: number) => {
      const substeps = 8;
      const sdt = dt / substeps;
      const gravity = 1040;

      for (let step = 0; step < substeps; step++) {
        for (const b of balls) {
          b.vy += gravity * sdt;
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;
          b.vr = Math.max(-3.6, Math.min(3.6, b.vr));
          b.rot += b.vr * sdt;
          b.vx *= 0.996;
          b.vr *= 0.965;

          const r = TIERS[b.tier].r;
          if (b.x - r < JAR_L) {
            b.x = JAR_L + r;
            b.vx = Math.abs(b.vx) * 0.35;
          } else if (b.x + r > JAR_R) {
            b.x = JAR_R - r;
            b.vx = -Math.abs(b.vx) * 0.35;
          }
          if (b.y + r > JAR_B) {
            b.y = JAR_B - r;
            if (b.vy > 40) b.vy = -b.vy * 0.22;
            else b.vy = 0;
            b.vx *= 0.94;
            b.vr = Math.max(-3.2, Math.min(3.2, b.vx / Math.max(14, r)));
          }
        }

        // Pairwise collisions & merges
        const toRemove = new Set<number>();
        const spawned: Ball[] = [];

        for (let i = 0; i < balls.length; i++) {
          const a = balls[i];
          if (toRemove.has(a.id)) continue;
          const ra = TIERS[a.tier].r;

          for (let j = i + 1; j < balls.length; j++) {
            const b = balls[j];
            if (toRemove.has(b.id)) continue;
            const rb = TIERS[b.tier].r;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            const minDist = ra + rb;

            if (distSq < minDist * minDist) {
              // Merge identical ornaments!
              if (a.tier === b.tier) {
                toRemove.add(a.id);
                toRemove.add(b.id);
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;

                combo = comboTimer > 0 ? Math.min(8, combo + 1) : 1;
                comboTimer = 0.85;
                mergesCount++;

                if (a.tier < TIERS.length - 1) {
                  const nt = a.tier + 1;
                  if (nt > bestTier) bestTier = nt;
                  const pts = TIERS[nt].pts * (1 + (combo - 1) * 0.25);
                  const gained = Math.round(pts);
                  score += gained;

                  const nr = TIERS[nt].r;
                  spawned.push({
                    id: nextId++,
                    tier: nt,
                    x: Math.max(JAR_L + nr, Math.min(JAR_R - nr, mx)),
                    y: Math.min(JAR_B - nr, my),
                    vx: (a.vx + b.vx) * 0.25,
                    vy: -95,
                    rot: 0,
                    vr: (Math.random() - 0.5) * 1.4,
                    age: 0.9,
                    scalePop: 1.24,
                  });
                  addBurst(particles, mx, my, [TIERS[nt].color, TIERS[nt].rim, '#FDE047'], 16, [55, 190]);
                  shockwaves.push({ x: mx, y: my, r: nr * 0.5, alpha: 0.95, color: TIERS[nt].rim });
                  addPopup(
                    popups,
                    mx,
                    my - 8,
                    combo > 1 ? `+${gained} (${combo}×)` : `+${gained}`,
                    '#FEF08A',
                  );
                  sound.playBellNote(nt + combo - 1);
                  if (nt >= 5) sound.playCollect(80);
                } else {
                  // Twin North Star Grand Nova!
                  score += 2500;
                  addBurst(particles, mx, my, ['#FDE047', '#FFFFFF', '#EF4444', '#38BDF8'], 32, [90, 260]);
                  shockwaves.push({ x: mx, y: my, r: 40, alpha: 1, color: '#FDE047' });
                  addPopup(popups, mx, my - 10, 'NORTH STAR NOVA +2500!', '#FDE047');
                  sound.playFanfare();
                }
                syncHud();
                break;
              }

              const dist = Math.max(0.001, Math.sqrt(distSq));
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = minDist - dist;
              const massA = ra * ra;
              const massB = rb * rb;
              const invTotal = 1 / (massA + massB);

              a.x -= nx * overlap * (massB * invTotal);
              a.y -= ny * overlap * (massB * invTotal);
              b.x += nx * overlap * (massA * invTotal);
              b.y += ny * overlap * (massA * invTotal);

              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlongNormal = rvx * nx + rvy * ny;
              if (velAlongNormal < 0) {
                const restitution = 0.24;
                const jImp = (-(1 + restitution) * velAlongNormal) * invTotal;
                a.vx -= jImp * massB * nx;
                a.vy -= jImp * massB * ny;
                b.vx += jImp * massA * nx;
                b.vy += jImp * massA * ny;
                // Gentle damped rolling without runaway angular momentum
                const tx = -ny;
                const ty = nx;
                const vt = rvx * tx + rvy * ty;
                const rollDelta = Math.max(-0.45, Math.min(0.45, vt * 0.006));
                a.vr = Math.max(-3.6, Math.min(3.6, a.vr * 0.92 + rollDelta));
                b.vr = Math.max(-3.6, Math.min(3.6, b.vr * 0.92 - rollDelta));
              }
            }
          }
        }

        if (toRemove.size > 0 || spawned.length > 0) {
          for (let i = balls.length - 1; i >= 0; i--) {
            if (toRemove.has(balls[i].id)) balls.splice(i, 1);
          }
          balls.push(...spawned);
        }
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (moveDir !== 0) {
        aimX = clampAimX(aimX + moveDir * 300 * dt, currentTier);
      }
      if (dropCooldown > 0) dropCooldown = Math.max(0, dropCooldown - dt);
      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }

      for (const b of balls) {
        b.age += dt;
        if (b.scalePop > 1) b.scalePop = Math.max(1, b.scalePop - dt * 1.4);
      }

      stepPhysics(dt);
      updateEffects(dt, particles, popups, shockwaves);

      // Overflow danger check
      let overflowing = false;
      for (const b of balls) {
        if (b.age > 0.9 && b.y - TIERS[b.tier].r < DANGER_Y && Math.abs(b.vy) < 110) {
          overflowing = true;
          break;
        }
      }
      if (overflowing) {
        dangerTimer += dt;
        if (dangerTimer >= 2.2 && !ended) {
          ended = true;
          sound.playHit();
          onGameOverRef.current(
            score,
            `Reached ${TIERS[bestTier].name} with ${mergesCount} festive merges!`,
          );
          return;
        }
      } else {
        dangerTimer = Math.max(0, dangerTimer - dt * 1.6);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { groundY: H - 22 });

      // Snowglobe Jar Backdrop
      ctx.save();
      const jarGrad = ctx.createLinearGradient(0, JAR_T, 0, JAR_B);
      jarGrad.addColorStop(0, 'rgba(234, 245, 252, 0.22)');
      jarGrad.addColorStop(1, 'rgba(186, 230, 253, 0.34)');
      ctx.fillStyle = jarGrad;
      ctx.beginPath();
      ctx.roundRect(JAR_L, JAR_T, JAR_R - JAR_L, JAR_B - JAR_T, [16, 16, 28, 28]);
      ctx.fill();

      // Overflow danger line
      const dangerAlpha = dangerTimer > 0 ? 0.55 + 0.4 * Math.sin(elapsed * 16) : 0.45;
      ctx.strokeStyle = dangerTimer > 0 ? `rgba(239, 68, 68, ${dangerAlpha})` : 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = dangerTimer > 0 ? 3 : 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(JAR_L + 6, DANGER_Y);
      ctx.lineTo(JAR_R - 6, DANGER_Y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Aim drop guideline + held ornament
      if (!ended && dropCooldown <= 0.12) {
        const clampedX = clampAimX(aimX, currentTier);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(clampedX, JAR_T - 20);
        ctx.lineTo(clampedX, JAR_B - 8);
        ctx.stroke();
        ctx.setLineDash([]);
        drawOrnamentTier(currentTier, clampedX, JAR_T - 24, 1, 0);
      }

      // Draw settled balls
      for (const b of balls) {
        drawOrnamentTier(b.tier, b.x, b.y, b.scalePop, b.rot);
      }

      // Glass jar rim + wooden snowglobe pedestal
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(JAR_L, JAR_T);
      ctx.lineTo(JAR_L, JAR_B - 24);
      ctx.quadraticCurveTo(JAR_L, JAR_B, JAR_L + 24, JAR_B);
      ctx.lineTo(JAR_R - 24, JAR_B);
      ctx.quadraticCurveTo(JAR_R, JAR_B, JAR_R, JAR_B - 24);
      ctx.lineTo(JAR_R, JAR_T);
      ctx.stroke();

      // Pedestal
      const ped = ctx.createLinearGradient(0, JAR_B, 0, H);
      ped.addColorStop(0, '#B45309');
      ped.addColorStop(1, '#78350F');
      ctx.fillStyle = ped;
      ctx.beginPath();
      ctx.roundRect(JAR_L - 12, JAR_B - 2, JAR_R - JAR_L + 24, 30, 10);
      ctx.fill();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Danger warning banner if overflowing
      if (dangerTimer > 0) {
        const pct = Math.min(1, dangerTimer / 2.2);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
        ctx.beginPath();
        ctx.roundRect(JAR_L + 70, JAR_T - 12, 200, 22, 8);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 11px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`OVERFLOW! ${Math.ceil((1 - pct) * 2.2)}s`, (JAR_L + JAR_R) / 2, JAR_T + 3);
      }
      ctx.restore();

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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[500px] aspect-[50/62] rounded-2xl border-2 border-[#93C5FD] shadow-lg cursor-crosshair touch-none bg-[#061A3A]"
      />
    </div>
  );
};
