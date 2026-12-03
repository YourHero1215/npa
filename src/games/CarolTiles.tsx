import React, { useEffect, useRef } from 'react';
import { MiniGameProps } from '../types/arcade';
import {
  ArtParticle,
  ArtPopup,
  ArtShockwave,
  addBurst,
  addPopup,
  drawEffects,
  drawGoldenBell,
  drawNorthPoleSky,
  drawWinterFrostVignette,
  updateEffects,
} from '../utils/santaArt';
import { sound } from '../utils/sound';

interface Tile {
  col: number;
  y: number;
  h: number;
  hit: boolean;
}

export const CarolTiles: React.FC<MiniGameProps> = ({ onScoreChange, onGameOver }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callbacksRef = useRef({ onScoreChange, onGameOver });
  callbacksRef.current = { onScoreChange, onGameOver };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 400;
    const H = 420;
    const COLS = 4;
    const CW = W / COLS;
    const KEYBED_H = 72;
    const KEY_TOP = H - KEYBED_H;
    const KEY_BOTTOM = H - 8;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let score = 0;
    let notesHit = 0;
    let speed = 165;
    let shake = 0;
    let elapsed = 0;
    let ended = false;
    let overTimeout: number | undefined;

    const tiles: Tile[] = [];
    const keyFlash = [0, 0, 0, 0];
    const particles: ArtParticle[] = [];
    const popups: ArtPopup[] = [];
    const shockwaves: ArtShockwave[] = [];
    const colColors = ['#D92B2B', '#128047', '#0B7AD1', '#F59E0B'];
    const keyLabels = ['D', 'F', 'J', 'K'];
    const stars = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 59) % (W - 20)) + 10,
      y: ((i * 43) % (H - 80)) + 10,
      r: 0.9 + (i % 3) * 0.45,
      phase: i * 0.6,
    }));

    const spawnTile = (yPos: number) => {
      tiles.push({ col: Math.floor(Math.random() * COLS), y: yPos, h: 86, hit: false });
    };

    for (let i = 0; i < 5; i++) {
      spawnTile(-96 * i - 40);
    }

    const triggerCol = (col: number) => {
      if (ended) return;
      keyFlash[col] = 1;
      // Only allow clearing a note when it is actively overlapping the on-screen piano key
      let target: Tile | null = null;
      for (const t of tiles) {
        if (!t.hit && t.col === col && t.y + t.h >= KEY_TOP && t.y <= KEY_BOTTOM) {
          if (!target || t.y > target.y) target = t;
        }
      }

      if (target) {
        target.hit = true;
        notesHit += 1;
        const pts = 35 + Math.min(40, Math.floor(notesHit / 4) * 5);
        score += pts;
        speed = Math.min(345, 165 + notesHit * 2.2);
        sound.playChime(notesHit % 8);
        const cx = col * CW + CW / 2;
        const cy = Math.min(KEY_BOTTOM - 10, Math.max(KEY_TOP + 12, target.y + target.h / 2));
        addBurst(particles, cx, cy, [colColors[col], '#FDE047', '#FFFFFF'], 10, [40, 145]);
        addPopup(popups, cx, KEY_TOP - 8, `+${pts}`, '#FDE047');
        callbacksRef.current.onScoreChange(score, `Notes ${notesHit}`);
      } else {
        ended = true;
        shake = 12;
        sound.playHit();
        overTimeout = window.setTimeout(() => {
          callbacksRef.current.onGameOver(score, `Played ${notesHit} festive carol notes!`);
        }, 320);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (ended) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const col = Math.max(0, Math.min(COLS - 1, Math.floor(px / CW)));
      triggerCol(col);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.code;
      if (k === 'KeyD' || k === 'Digit1') triggerCol(0);
      else if (k === 'KeyF' || k === 'Digit2') triggerCol(1);
      else if (k === 'KeyJ' || k === 'Digit3') triggerCol(2);
      else if (k === 'KeyK' || k === 'Digit4') triggerCol(3);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    callbacksRef.current.onScoreChange(0, 'Notes 0');

    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.04);
      lastTime = now;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);
      for (let c = 0; c < COLS; c++) {
        if (keyFlash[c] > 0) keyFlash[c] = Math.max(0, keyFlash[c] - dt * 7);
      }

      if (!ended) {
        elapsed += dt;
        let minY = H;
        for (let i = tiles.length - 1; i >= 0; i--) {
          const t = tiles[i];
          t.y += speed * dt;
          if (t.y < minY) minY = t.y;

          if (!t.hit && t.y > KEY_BOTTOM) {
            ended = true;
            shake = 12;
            sound.playHit();
            overTimeout = window.setTimeout(() => {
              callbacksRef.current.onGameOver(score, `Played ${notesHit} festive carol notes!`);
            }, 320);
            break;
          }
          if (t.y > H + 100) tiles.splice(i, 1);
        }
        while (minY > -100 && !ended) {
          minY -= 96;
          spawnTile(minY);
        }
      }

      updateEffects(dt, particles, popups, shockwaves);

      ctx.save();
      ctx.scale(dpr, dpr);
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      drawNorthPoleSky(ctx, W, H, elapsed, stars, { mountains: false, groundY: H, moonX: W - 44, moonY: 42 });

      // Column lanes with golden frost dividers
      for (let c = 0; c < COLS; c++) {
        ctx.fillStyle = c % 2 === 0 ? 'rgba(15, 33, 66, 0.35)' : 'rgba(11, 59, 117, 0.25)';
        ctx.fillRect(c * CW, 0, CW, KEY_TOP);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(c * CW, 0);
        ctx.lineTo(c * CW, KEY_TOP);
        ctx.stroke();
      }

      // Grand Carol Piano Keybed footer
      const keyGrad = ctx.createLinearGradient(0, KEY_TOP, 0, H);
      keyGrad.addColorStop(0, '#0F2142');
      keyGrad.addColorStop(1, '#1E3A8A');
      ctx.fillStyle = keyGrad;
      ctx.fillRect(0, KEY_TOP, W, KEYBED_H);

      for (let c = 0; c < COLS; c++) {
        const isReady = tiles.some(
          (t) => !t.hit && t.col === c && t.y + t.h >= KEY_TOP && t.y <= KEY_BOTTOM,
        );
        const flash = keyFlash[c];
        const kx = c * CW + 8;
        const kw = CW - 16;
        const ky = KEY_TOP + 8 + flash * 3;
        const kh = KEY_BOTTOM - ky;

        ctx.fillStyle = flash > 0.2 ? '#FEF08A' : isReady ? '#FFFBEB' : 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.roundRect(kx, ky, kw, kh, 8);
        ctx.fill();

        ctx.strokeStyle = isReady ? '#F59E0B' : 'rgba(148, 163, 184, 0.65)';
        ctx.lineWidth = isReady ? 2.5 : 1.5;
        ctx.stroke();
      }

      // Golden strike line at top of keys
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(0, KEY_TOP - 1, W, 3);

      // Glossy beveled bell tiles (drawn so they visibly glide onto the keys)
      for (const t of tiles) {
        const x = t.col * CW + 6;
        const tw = CW - 12;
        if (t.hit) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
          ctx.beginPath();
          ctx.roundRect(x, t.y, tw, t.h, 12);
          ctx.fill();
        } else {
          const onKey = t.y + t.h >= KEY_TOP && t.y <= KEY_BOTTOM;
          ctx.fillStyle = 'rgba(6, 24, 54, 0.4)';
          ctx.beginPath();
          ctx.roundRect(x + 2, t.y + 4, tw, t.h, 12);
          ctx.fill();

          ctx.fillStyle = colColors[t.col];
          ctx.beginPath();
          ctx.roundRect(x, t.y, tw, t.h, 12);
          ctx.fill();

          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.beginPath();
          ctx.roundRect(x + 4, t.y + 4, tw - 8, 12, 6);
          ctx.fill();

          ctx.strokeStyle = onKey ? '#FEF08A' : 'rgba(255, 255, 255, 0.6)';
          ctx.lineWidth = onKey ? 2.5 : 1.4;
          ctx.beginPath();
          ctx.roundRect(x, t.y, tw, t.h, 12);
          ctx.stroke();

          drawGoldenBell(ctx, t.col * CW + CW / 2, t.y + t.h / 2 + 2, 13, 0);
        }
      }

      // Crisp key letter badges anchored on the bottom of each piano key
      for (let c = 0; c < COLS; c++) {
        const kx = c * CW + CW / 2;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.roundRect(kx - 14, H - 30, 28, 18, 5);
        ctx.fill();
        ctx.fillStyle = colColors[c];
        ctx.font = '800 12px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(keyLabels[c], kx, H - 21);
      }

      drawEffects(ctx, particles, popups, shockwaves);
      drawWinterFrostVignette(ctx, W, H);
      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(overTimeout);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <canvas
        ref={canvasRef}
        className="w-full max-w-[380px] aspect-[400/420] rounded-2xl shadow-lg cursor-pointer touch-none select-none border-2 border-[#B3DCF5]"
      />
      <p className="text-xs text-[#476085]">
        Press D / F / J / K (or tap a column) when a Bell Tile reaches its piano key!
      </p>
    </div>
  );
};
