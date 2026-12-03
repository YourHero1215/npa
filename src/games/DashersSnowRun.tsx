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

type ObstacleKind = 'pine1' | 'pine2' | 'pine3' | 'snowman' | 'owl';

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: ObstacleKind;
  flapPhase: number;
}

interface Collectible {
  x: number;
  y: number;
  kind: 'bell' | 'gift';
  taken: boolean;
}

export const DashersSnowRun: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 640;
    const H = 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const GROUND_Y = 276;
    const PLAYER_X = 88;
    const STAND_W = 36;
    const STAND_H = 42;
    const DUCK_W = 46;
    const DUCK_H = 24;

    let playerY = GROUND_Y; // bottom of hooves
    let playerVy = 0;
    let isGrounded = true;
    let isDucking = false;
    let jumpHeld = false;
    let jumpBufferTimer = 0;
    let gallopPhase = 0;

    let speed = 290;
    let distancePts = 0;
    let bonusPts = 0;
    let bellsCount = 0;
    let nextMilestone = 500;
    let lastReportedScore = -1;
    let spawnTimer = 0.9;
    let elapsed = 0;
    let ended = false;
    let endTimer = 0;
    let gameOverSent = false;

    const obstacles: Obstacle[] = [];
    const collectibles: Collectible[] = [];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];

    const snowPebbles = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 31) % W,
      y: GROUND_Y + 8 + (i % 5) * 9,
      w: 5 + (i % 4) * 3,
    }));

    const snowFlakes = Array.from({ length: 36 }, (_, i) => ({
      x: (i * 59) % W,
      y: (i * 41) % GROUND_Y,
      r: 1.1 + (i % 3) * 0.5,
      vy: 28 + (i % 3) * 12,
    }));

    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 89 + 19) % (W - 20)) + 10,
      y: ((i * 47 + 11) % (GROUND_Y - 50)) + 10,
      r: 0.9 + (i % 3) * 0.5,
      phase: i * 0.7,
    }));

    const triggerJump = () => {
      if (ended) return;
      sound.startBgm(true);
      if (isGrounded) {
        isGrounded = false;
        isDucking = false;
        playerVy = -590;
        jumpBufferTimer = 0;
        sound.playBounce(1.3);
        addBurst(particles, PLAYER_X, GROUND_Y - 2, ['#FFFFFF', '#BAE6FD'], 6, [30, 95]);
      } else {
        jumpBufferTimer = 0.12;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (ended) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) {
          jumpHeld = true;
          triggerJump();
        }
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        isDucking = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        jumpHeld = false;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        isDucking = false;
      }
    };

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
      };
    };

    let touchStartY = 0;
    const onPointerDown = (e: PointerEvent) => {
      if (ended) return;
      sound.startBgm(true);
      const { x, y } = toCanvasCoords(e.clientX, e.clientY);
      touchStartY = y;
      // Right/top tap jumps; bottom-left region holds duck on touch/mouse if desired
      if (y > GROUND_Y - 20 && x < W * 0.35) {
        isDucking = true;
      } else {
        jumpHeld = true;
        triggerJump();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (ended || e.buttons === 0) return;
      const { y } = toCanvasCoords(e.clientX, e.clientY);
      if (y - touchStartY > 30) {
        isDucking = true;
        jumpHeld = false;
      }
    };

    const onPointerUp = () => {
      jumpHeld = false;
      isDucking = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const spawnObstaclePattern = () => {
      const totalScore = Math.floor(distancePts) + bonusPts;
      const canOwl = totalScore >= 220;
      const roll = Math.random();

      let ob: Obstacle;
      if (canOwl && roll < 0.28) {
        // Swooping Snow Owl at 3 classic Dino Run heights!
        const heightTier = Math.random();
        const owlY =
          heightTier < 0.34
            ? GROUND_Y - 26 // Jump over
            : heightTier < 0.72
              ? GROUND_Y - 54 // Must duck OR high-jump
              : GROUND_Y - 84; // Safe to run under, punishes careless jumping!
        ob = {
          x: W + 40,
          y: owlY,
          w: 40,
          h: 24,
          kind: 'owl',
          flapPhase: Math.random() * Math.PI * 2,
        };
      } else if (roll < 0.52) {
        ob = { x: W + 40, y: GROUND_Y, w: 30, h: 40, kind: 'pine1', flapPhase: 0 };
      } else if (roll < 0.74) {
        ob = { x: W + 40, y: GROUND_Y, w: 54, h: 42, kind: 'pine2', flapPhase: 0 };
      } else if (roll < 0.9 && totalScore >= 140) {
        ob = { x: W + 40, y: GROUND_Y, w: 72, h: 44, kind: 'pine3', flapPhase: 0 };
      } else {
        ob = { x: W + 40, y: GROUND_Y, w: 32, h: 52, kind: 'snowman', flapPhase: 0 };
      }

      obstacles.push(ob);

      // Chance to place a Golden Bell / Gift either in jump arc above ground obstacle or safely between!
      if (Math.random() < 0.58) {
        const bellY = ob.kind === 'owl' ? GROUND_Y - 24 : GROUND_Y - 88;
        collectibles.push({
          x: ob.x + ob.w / 2,
          y: bellY,
          kind: Math.random() < 0.65 ? 'bell' : 'gift',
          taken: false,
        });
      }
    };

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      elapsed += dt;

      if (!ended) {
        speed = Math.min(640, 295 + elapsed * 7.8);
        distancePts += (speed * dt) / 14;
        gallopPhase += dt * (speed * 0.048);

        if (jumpBufferTimer > 0) jumpBufferTimer -= dt;

        // Player jump & fast-fall gravity
        if (!isGrounded) {
          let gravity = 1750;
          if (isDucking) {
            gravity = 3800; // Snap down fast!
          } else if (!jumpHeld && playerVy < -140) {
            gravity = 2900; // Variable short-hop cut
          }
          playerVy += gravity * dt;
          playerY += playerVy * dt;

          if (playerY >= GROUND_Y) {
            playerY = GROUND_Y;
            playerVy = 0;
            isGrounded = true;
            if (jumpBufferTimer > 0) {
              triggerJump();
            }
          }
        } else if (Math.random() < dt * 18) {
          // Subtle snow hoof puffs while sprinting
          particles.push({
            x: PLAYER_X - 12,
            y: GROUND_Y - 3,
            vx: -speed * 0.35,
            vy: -25 - Math.random() * 25,
            life: 0.25,
            maxLife: 0.25,
            size: 3.5,
            color: '#E0F2FE',
            shape: 'orb',
          });
        }

        // Scroll ground pebbles & snowflakes
        for (const p of snowPebbles) {
          p.x -= speed * dt;
          if (p.x + p.w < 0) p.x += W + 20;
        }
        for (const fl of snowFlakes) {
          fl.y += fl.vy * dt;
          fl.x -= speed * 0.18 * dt;
          if (fl.y > GROUND_Y) fl.y = -4;
          if (fl.x < 0) fl.x += W;
        }

        // Spawn obstacles
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnObstaclePattern();
          const minGap = Math.max(0.56, 1.15 - (speed - 295) * 0.0014);
          spawnTimer = minGap + Math.random() * 0.58;
        }

        // Player hitbox (slightly forgiving inset for great feel!)
        const curW = isGrounded && isDucking ? DUCK_W : STAND_W;
        const curH = isGrounded && isDucking ? DUCK_H : STAND_H;
        const pLeft = PLAYER_X - curW / 2 + 5;
        const pRight = PLAYER_X + curW / 2 - 5;
        const pTop = playerY - curH + 4;
        const pBottom = playerY - 3;

        // Move & check obstacles
        for (let i = obstacles.length - 1; i >= 0; i--) {
          const ob = obstacles[i];
          const obSpeed = ob.kind === 'owl' ? speed * 1.12 : speed;
          ob.x -= obSpeed * dt;
          ob.flapPhase += dt * 11;

          const oLeft = ob.x + 5;
          const oRight = ob.x + ob.w - 5;
          const oTop = ob.y - ob.h + 5;
          const oBottom = ob.y - 2;

          if (pRight > oLeft && pLeft < oRight && pBottom > oTop && pTop < oBottom) {
            ended = true;
            endTimer = 0.85;
            sound.playHit();
            addBurst(particles, PLAYER_X, playerY - curH / 2, ['#FDE047', '#D92B2B', '#FFFFFF'], 24, [70, 230]);
            shockwaves.push({ x: PLAYER_X, y: playerY - curH / 2, r: 12, alpha: 0.9, color: '#FCA5A5' });
            addPopup(popups, PLAYER_X + 20, playerY - 46, 'CRASH!', '#FCA5A5');
            break;
          }

          if (ob.x + ob.w < -40) obstacles.splice(i, 1);
        }

        // Move & collect Bells / Gifts
        for (let i = collectibles.length - 1; i >= 0; i--) {
          const c = collectibles[i];
          c.x -= speed * dt;
          if (!c.taken && Math.hypot(c.x - PLAYER_X, c.y - (playerY - curH / 2)) < 28) {
            c.taken = true;
            bonusPts += 35;
            bellsCount += 1;
            sound.playCollect();
            addBurst(particles, c.x, c.y, ['#FDE047', '#FFFFFF', '#D92B2B'], 10, [50, 150]);
            addPopup(popups, c.x, c.y - 12, '+35', '#FDE047');
          }
          if (c.taken || c.x < -30) collectibles.splice(i, 1);
        }

        const totalScore = Math.floor(distancePts) + bonusPts;
        if (totalScore >= nextMilestone) {
          sound.playFanfare();
          addPopup(popups, W / 2, 74, `${nextMilestone} PTS!`, '#4ADE80');
          nextMilestone += 500;
        }
        if (totalScore !== lastReportedScore) {
          lastReportedScore = totalScore;
          callbacksRef.current.onScoreChange(
            totalScore,
            `${Math.floor(distancePts)}m · ${bellsCount} Bells`,
          );
        }
      } else if (!gameOverSent) {
        endTimer -= dt;
        if (endTimer <= 0) {
          gameOverSent = true;
          const finalScore = Math.floor(distancePts) + bonusPts;
          callbacksRef.current.onGameOver(
            finalScore,
            `Dashed ${Math.floor(distancePts)}m through the North Pole and gathered ${bellsCount} bells`,
          );
          return;
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      // --- RENDER ---
      ctx.save();
      ctx.scale(dpr, dpr);

      // Shared North Pole Midnight Sky + Northern Lights Aurora + Snowy Mountains
      drawNorthPoleSky(ctx, W, H, elapsed, stars, {
        aurora: true,
        mountains: true,
        snowfall: false,
        groundY: GROUND_Y,
        moonX: W - 62,
        moonY: 46,
      });

      // Ground Snowfield
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(0, GROUND_Y, W, 4);

      ctx.fillStyle = '#CBD5E1';
      for (const p of snowPebbles) {
        ctx.fillRect(p.x, p.y, p.w, 3);
      }

      // Snowflakes
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (const fl of snowFlakes) {
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Collectibles (Bells & Gifts)
      for (const c of collectibles) {
        const bob = Math.sin(elapsed * 5 + c.x * 0.05) * 3;
        ctx.save();
        ctx.translate(c.x, c.y + bob);
        if (c.kind === 'bell') {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FBBF24';
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.quadraticCurveTo(10, -8, 10, 5);
          ctx.lineTo(-10, 5);
          ctx.quadraticCurveTo(-10, -8, 0, -10);
          ctx.fill();
          ctx.fillStyle = '#92400E';
          ctx.beginPath();
          ctx.arc(0, 7, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#D92B2B';
          ctx.beginPath();
          ctx.roundRect(-9, -9, 18, 18, 4);
          ctx.fill();
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(-2, -9, 4, 18);
          ctx.fillRect(-9, -2, 18, 4);
        }
        ctx.restore();
      }

      // Obstacles
      for (const ob of obstacles) {
        if (ob.kind === 'pine1' || ob.kind === 'pine2' || ob.kind === 'pine3') {
          const count = ob.kind === 'pine1' ? 1 : ob.kind === 'pine2' ? 2 : 3;
          const step = ob.w / count;
          for (let k = 0; k < count; k++) {
            const tx = ob.x + step * k + step / 2;
            const th = ob.h - (k % 2) * 5;
            ctx.fillStyle = '#78350F';
            ctx.fillRect(tx - 3, GROUND_Y - 8, 6, 8);
            ctx.fillStyle = '#14532D';
            ctx.beginPath();
            ctx.moveTo(tx, GROUND_Y - th);
            ctx.lineTo(tx + 14, GROUND_Y - 7);
            ctx.lineTo(tx - 14, GROUND_Y - 7);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#16A34A';
            ctx.beginPath();
            ctx.moveTo(tx, GROUND_Y - th);
            ctx.lineTo(tx + 11, GROUND_Y - 14);
            ctx.lineTo(tx - 11, GROUND_Y - 14);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.moveTo(tx, GROUND_Y - th);
            ctx.lineTo(tx + 6, GROUND_Y - th + 12);
            ctx.lineTo(tx - 6, GROUND_Y - th + 12);
            ctx.closePath();
            ctx.fill();
          }
        } else if (ob.kind === 'snowman') {
          const sx = ob.x + ob.w / 2;
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#BAE6FD';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(sx, GROUND_Y - 14, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(sx, GROUND_Y - 34, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Festive scarf & top hat
          ctx.fillStyle = '#D92B2B';
          ctx.fillRect(sx - 9, GROUND_Y - 26, 18, 4);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(sx - 11, GROUND_Y - 43, 22, 3);
          ctx.fillRect(sx - 7, GROUND_Y - 53, 14, 10);
          // Carrot nose & eyes
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.moveTo(sx - 2, GROUND_Y - 34);
          ctx.lineTo(sx - 11, GROUND_Y - 32);
          ctx.lineTo(sx - 2, GROUND_Y - 30);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(sx - 4, GROUND_Y - 37, 1.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (ob.kind === 'owl') {
          const cx = ob.x + ob.w / 2;
          const cy = ob.y - ob.h / 2;
          const wingY = Math.sin(ob.flapPhase) * 10;
          ctx.save();
          ctx.translate(cx, cy);
          // Wings
          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.moveTo(-4, 0);
          ctx.quadraticCurveTo(6, -16 + wingY, 18, -4 + wingY);
          ctx.lineTo(6, 4);
          ctx.closePath();
          ctx.fill();
          // Owl body
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = '#7DD3FC';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Beak & fierce eyes
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(-13, -1);
          ctx.lineTo(-19, 2);
          ctx.lineTo(-13, 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.arc(-7, -2, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Ground shadow under Dasher
      const shadowScale = Math.max(0.35, 1 - (GROUND_Y - playerY) / 140);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.beginPath();
      ctx.ellipse(PLAYER_X, GROUND_Y + 3, 18 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Animated Reindeer Hero (Dasher / Rudolph)
      ctx.save();
      const duckNow = isGrounded && isDucking;
      ctx.translate(PLAYER_X, playerY);
      if (duckNow) {
        ctx.translate(0, -11);
      } else {
        const bounce = isGrounded ? Math.abs(Math.sin(gallopPhase)) * 3 : 0;
        ctx.translate(0, -21 - bounce);
      }

      // Flowing red scarf tail
      ctx.strokeStyle = '#D92B2B';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.quadraticCurveTo(-18, -7 + Math.sin(elapsed * 16) * 4, -26, -2 + Math.cos(elapsed * 16) * 3);
      ctx.stroke();

      // Legs (gallop!)
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 4;
      const legSwing = isGrounded ? Math.sin(gallopPhase) * 9 : 6;
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(-12 - legSwing, duckNow ? 10 : 19);
      ctx.moveTo(8, 6);
      ctx.lineTo(11 + legSwing, duckNow ? 10 : 19);
      ctx.stroke();

      // Reindeer torso
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.ellipse(0, 2, duckNow ? 19 : 15, duckNow ? 9 : 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Festive gold collar harness
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(5, -6);
      ctx.lineTo(9, 10);
      ctx.stroke();

      // Head & Snout
      const hx = duckNow ? 17 : 12;
      const hy = duckNow ? -1 : -12;
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(hx, hy, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Antlers
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(hx - 2, hy - 7);
      ctx.lineTo(hx - 5, hy - 18);
      ctx.moveTo(hx - 4, hy - 13);
      ctx.lineTo(hx + 2, hy - 16);
      ctx.stroke();

      // Eye
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(hx + 2, hy - 2, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Glowing Red Nose!
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(hx + 10, hy + 1, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(hx + 10, hy + 1, 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);

      ctx.restore();
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[640px] aspect-[64/34] rounded-2xl shadow-xl cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">
        Press Space / Up / Tap to leap over snowmen &amp; pines, and hold Down / S to duck beneath swooping Snow Owls!
      </p>
    </div>
  );
};
