export interface ArtParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rot?: number;
  vrot?: number;
  shape?: 'spark' | 'orb' | 'flake';
}

export interface ArtPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ArtShockwave {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

export function addBurst(
  particles: ArtParticle[],
  x: number,
  y: number,
  colors: string[],
  count = 12,
  speedRange: [number, number] = [50, 175],
) {
  const shapes: ('spark' | 'orb' | 'flake')[] = ['spark', 'orb', 'flake'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
    const life = 0.32 + Math.random() * 0.34;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 30,
      life,
      maxLife: life,
      size: 2.6 + Math.random() * 3.4,
      color: colors[i % colors.length],
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 12,
      shape: shapes[i % shapes.length],
    });
  }
}

export function addPopup(
  popups: ArtPopup[],
  x: number,
  y: number,
  text: string,
  color = '#FEF08A',
) {
  popups.push({
    x,
    y,
    vy: -44,
    text,
    color,
    life: 0.72,
    maxLife: 0.72,
  });
}

export function updateEffects(
  dt: number,
  particles: ArtParticle[],
  popups: ArtPopup[],
  shockwaves: ArtShockwave[],
) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 245 * dt;
    p.vx *= 0.96;
    if (p.rot !== undefined && p.vrot !== undefined) p.rot += p.vrot * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = popups.length - 1; i >= 0; i--) {
    const pop = popups[i];
    pop.y += pop.vy * dt;
    pop.vy *= 0.96;
    pop.life -= dt;
    if (pop.life <= 0) popups.splice(i, 1);
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.r += 175 * dt;
    sw.alpha -= dt * 2.6;
    if (sw.alpha <= 0) shockwaves.splice(i, 1);
  }
}

export function drawEffects(
  ctx: CanvasRenderingContext2D,
  particles: ArtParticle[],
  popups: ArtPopup[],
  shockwaves: ArtShockwave[],
) {
  for (const sw of shockwaves) {
    const r = Math.max(0.5, sw.r);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = Math.max(0, sw.alpha * 0.75);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of particles) {
    const ratio = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.15);
    ctx.translate(p.x, p.y);
    if (p.rot !== undefined) ctx.rotate(p.rot);
    const sz = Math.max(1, p.size * (0.4 + 0.6 * ratio));

    if (p.shape === 'orb') {
      // Crisp cel-shaded puff / ember
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, sz * 0.54, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    } else if (p.shape === 'flake') {
      // Crisp beveled confetti / snow chip
      ctx.fillStyle = p.color;
      ctx.fillRect(-sz * 0.55, -sz * 0.35, sz * 1.1, sz * 0.7);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(-sz * 0.55, -sz * 0.35, sz * 1.1, sz * 0.7);
    } else {
      // Sharp diamond shard (no generic 4-point AI star)
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.8);
      ctx.lineTo(sz * 0.45, 0);
      ctx.lineTo(0, sz * 0.8);
      ctx.lineTo(-sz * 0.45, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  for (const pop of popups) {
    const alpha = Math.max(0, Math.min(1, (pop.life / pop.maxLife) * 1.4));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(11, 23, 42, 0.88)';
    ctx.fillText(pop.text, pop.x + 1.2, pop.y + 1.5);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

export function drawMoonAndStars(
  ctx: CanvasRenderingContext2D,
  _w: number,
  stars: { x: number; y: number; r: number; phase: number }[],
  elapsed: number,
  _moonX?: number,
  _moonY?: number,
) {
  for (let i = 0; i < stars.length; i++) {
    const st = stars[i];
    const twinkle = 0.42 + 0.58 * Math.abs(Math.sin(elapsed * 1.5 + st.phase));
    ctx.fillStyle =
      i % 5 === 0
        ? `rgba(254, 243, 199, ${twinkle})`
        : i % 3 === 0
          ? `rgba(224, 242, 254, ${twinkle})`
          : `rgba(255, 255, 255, ${twinkle * 0.9})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y, Math.max(0.5, st.r * 0.85), 0, Math.PI * 2);
    ctx.fill();
  }
}

export interface SkyOptions {
  aurora?: boolean;
  mountains?: boolean;
  snowfall?: boolean;
  groundY?: number;
  moonX?: number;
  moonY?: number;
  topColor?: string;
  midColor?: string;
  botColor?: string;
}

export function drawNorthPoleSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  elapsed: number,
  stars: { x: number; y: number; r: number; phase: number }[],
  opts: SkyOptions = {},
) {
  const {
    aurora = true,
    mountains = true,
    snowfall = true,
    groundY = h - 26,
    moonX = w - 54,
    moonY = 46,
    topColor = '#0A192F',
    midColor = '#16355E',
    botColor = '#285A8C',
  } = opts;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, topColor);
  sky.addColorStop(0.55, midColor);
  sky.addColorStop(1, botColor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle high-latitude atmospheric horizon glow / faint curtain rays
  if (aurora) {
    ctx.save();
    const mist = ctx.createLinearGradient(0, h * 0.14, 0, h * 0.56);
    mist.addColorStop(0, 'rgba(110, 231, 183, 0)');
    mist.addColorStop(0.45, 'rgba(110, 231, 183, 0.09)');
    mist.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.14, w, h * 0.42);

    for (let i = 0; i < 6; i++) {
      const rx = ((i * 94 + Math.sin(elapsed * 0.35 + i) * 18) % (w + 60)) - 30;
      const rayGrad = ctx.createLinearGradient(rx, h * 0.12, rx, h * 0.48);
      rayGrad.addColorStop(0, 'rgba(167, 243, 208, 0)');
      rayGrad.addColorStop(0.5, 'rgba(110, 231, 183, 0.08)');
      rayGrad.addColorStop(1, 'rgba(110, 231, 183, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rx, h * 0.12);
      ctx.lineTo(rx + 26, h * 0.12);
      ctx.lineTo(rx + 42, h * 0.48);
      ctx.lineTo(rx + 12, h * 0.48);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawMoonAndStars(ctx, w, stars, elapsed, moonX, moonY);

  // Illustrated faceted alpine mountain ridges with lit snow slopes
  if (mountains && groundY > 70) {
    ctx.save();
    const farPeaks: [number, number][] = [
      [0, groundY - 34],
      [w * 0.17, groundY - 82],
      [w * 0.35, groundY - 42],
      [w * 0.55, groundY - 92],
      [w * 0.76, groundY - 48],
      [w * 0.91, groundY - 76],
      [w, groundY - 38],
    ];
    ctx.fillStyle = '#1E4673';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (const [px, py] of farPeaks) ctx.lineTo(px, py);
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();

    // Moonlit left snow ridges on far peaks
    ctx.fillStyle = 'rgba(203, 229, 248, 0.36)';
    for (let i = 1; i < farPeaks.length - 1; i += 2) {
      const [px, py] = farPeaks[i];
      const [lx, ly] = farPeaks[i - 1];
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(lx + (px - lx) * 0.45, ly + (py - ly) * 0.45);
      ctx.lineTo(px - 4, py + 24);
      ctx.closePath();
      ctx.fill();
    }

    // Near pine-ridge foothills
    const nearPeaks: [number, number][] = [
      [0, groundY - 22],
      [w * 0.24, groundY - 54],
      [w * 0.46, groundY - 25],
      [w * 0.7, groundY - 58],
      [w * 0.89, groundY - 28],
      [w, groundY - 40],
    ];
    ctx.fillStyle = '#122E50';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (const [px, py] of nearPeaks) ctx.lineTo(px, py);
    ctx.lineTo(w, groundY);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp snow rim along foothills
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(nearPeaks[0][0], nearPeaks[0][1]);
    for (let i = 1; i < nearPeaks.length; i++) {
      ctx.lineTo(nearPeaks[i][0], nearPeaks[i][1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Delicate ambient snowfall
  if (snowfall) {
    ctx.save();
    for (let i = 0; i < 22; i++) {
      const sx = ((i * 71 + elapsed * (12 + (i % 4) * 5) + Math.sin(elapsed * 0.9 + i) * 12) % (w + 16)) - 8;
      const sy = ((i * 59 + elapsed * (20 + (i % 5) * 6)) % (h + 16)) - 8;
      const sr = 0.9 + (i % 3) * 0.55;
      ctx.fillStyle = `rgba(241, 245, 249, ${0.22 + (i % 3) * 0.12})`;
      ctx.beginPath();
      ctx.arc(sx < 0 ? sx + w : sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawWinterFrostVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) {
  // Crisp printed cabinet edge — zero muddy radial AI vignette or glowing inner stroke
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);
  ctx.restore();
}

export function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  decorated = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground cast shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.beginPath();
  ctx.ellipse(2, 17, 16, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wood trunk with outline & bark grain
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = '#3B1A06';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-4.5, 6, 9, 12, 1.5);
  ctx.fill();
  ctx.stroke();

  const tiers = [
    { top: -34, bot: -8, hw: 13 },
    { top: -21, bot: 3, hw: 18 },
    { top: -8, bot: 12, hw: 23 },
  ];
  for (const t of tiers) {
    // Rich pine silhouette with ink outline
    ctx.fillStyle = '#15803D';
    ctx.strokeStyle = '#064E3B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, t.top);
    ctx.quadraticCurveTo(t.hw * 0.55, (t.top + t.bot) * 0.52, t.hw, t.bot);
    ctx.quadraticCurveTo(0, t.bot + 3, -t.hw, t.bot);
    ctx.quadraticCurveTo(-t.hw * 0.55, (t.top + t.bot) * 0.52, 0, t.top);
    ctx.closePath();
    ctx.fill();

    // Right shadow half
    ctx.fillStyle = '#0F5C32';
    ctx.beginPath();
    ctx.moveTo(0, t.top);
    ctx.quadraticCurveTo(t.hw * 0.55, (t.top + t.bot) * 0.52, t.hw, t.bot);
    ctx.quadraticCurveTo(t.hw * 0.35, t.bot + 1.5, 0, t.bot + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp scalloped snow ledge on bough tip
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.moveTo(0, t.top);
    ctx.lineTo(t.hw * 0.44, t.top + (t.bot - t.top) * 0.42);
    ctx.quadraticCurveTo(t.hw * 0.18, t.top + (t.bot - t.top) * 0.3, 0, t.top + (t.bot - t.top) * 0.39);
    ctx.quadraticCurveTo(-t.hw * 0.18, t.top + (t.bot - t.top) * 0.3, -t.hw * 0.44, t.top + (t.bot - t.top) * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  if (decorated) {
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-10, -11);
    ctx.quadraticCurveTo(0, -6, 11, -10);
    ctx.moveTo(-15, 2);
    ctx.quadraticCurveTo(0, 8, 16, 3);
    ctx.stroke();

    const ornaments = [
      { ox: -5.5, oy: -12, c: '#DC2626' },
      { ox: 6, oy: -5, c: '#F59E0B' },
      { ox: -9, oy: 4, c: '#0284C7' },
      { ox: 7.5, oy: 6.5, c: '#DC2626' },
      { ox: 0, oy: 1, c: '#FDE047' },
    ];
    for (const o of ornaments) {
      ctx.fillStyle = o.c;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(o.ox, o.oy, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      const r = k % 2 === 0 ? 5 : 2.2;
      if (k === 0) ctx.moveTo(Math.cos(a) * r, -36 + Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, -36 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawGiftBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  ribbon = '#FDE047',
  rot = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const hs = size / 2;
  const r = Math.max(2, size * 0.12);

  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-hs + 2, -hs + 3, size, size, r);
  ctx.fill();

  // Main wrapped box
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-hs, -hs, size, size, r);
  ctx.fill();

  // Lower crease shadow & folded paper bevel
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.beginPath();
  ctx.roundRect(-hs, size * 0.08, size, hs - size * 0.08, [0, 0, r, r]);
  ctx.fill();

  // Crisp satin ribbon cross
  const rw = Math.max(3.2, size * 0.21);
  ctx.fillStyle = ribbon;
  ctx.fillRect(-rw / 2, -hs, rw, size);
  ctx.fillRect(-hs, -rw / 2, size, rw);

  // Ribbon shadow edge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.fillRect(rw * 0.2, -hs, rw * 0.3, size);

  // Bow loops with crisp outline
  ctx.fillStyle = ribbon;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-size * 0.17, -hs - 2.2, size * 0.17, size * 0.1, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(size * 0.17, -hs - 2.2, size * 0.17, size * 0.1, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp ink border (replaces glowing translucent white stroke)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-hs, -hs, size, size, r);
  ctx.stroke();
  ctx.restore();
}

export function drawGoldenBell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tilt = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Clapper
  ctx.fillStyle = '#78350F';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, r * 0.84, Math.max(1.5, r * 0.26), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brass bell body (two-tone warm brass + dark ink outline)
  const grad = ctx.createLinearGradient(-r, -r, r, r);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.45, '#F59E0B');
  grad.addColorStop(1, '#B45309');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.92);
  ctx.quadraticCurveTo(r * 0.82, -r * 0.8, r * 0.86, r * 0.45);
  ctx.lineTo(r * 1.06, r * 0.72);
  ctx.quadraticCurveTo(0, r * 0.82, -r * 1.06, r * 0.72);
  ctx.lineTo(-r * 0.86, r * 0.45);
  ctx.quadraticCurveTo(-r * 0.82, -r * 0.8, 0, -r * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Crisp metallic glint line
  ctx.strokeStyle = '#FEF9C3';
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, -r * 0.42);
  ctx.quadraticCurveTo(-r * 0.48, r * 0.05, -r * 0.44, r * 0.38);
  ctx.stroke();

  // Holly leaves + berry crown
  ctx.fillStyle = '#15803D';
  ctx.strokeStyle = '#064E3B';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(-r * 0.28, -r * 0.94, r * 0.23, r * 0.11, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(r * 0.28, -r * 0.94, r * 0.23, r * 0.11, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.arc(0, -r * 0.94, Math.max(1.2, r * 0.2), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSantaSleigh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tilt = 0,
  boosting = false,
  withReindeer = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  if (boosting) {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-25, -2);
    ctx.lineTo(-46 - Math.random() * 10, 4);
    ctx.lineTo(-25, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(-25, 1);
    ctx.lineTo(-37 - Math.random() * 6, 4);
    ctx.lineTo(-25, 7);
    ctx.closePath();
    ctx.fill();
  }

  if (withReindeer) {
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(22, 2);
    ctx.quadraticCurveTo(38, 6, 54, -2);
    ctx.stroke();

    ctx.save();
    ctx.translate(62, -4);
    ctx.strokeStyle = '#572408';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(1, -18);
    ctx.moveTo(3, -13);
    ctx.lineTo(8, -17);
    ctx.stroke();

    ctx.strokeStyle = '#572408';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(-14, 10);
    ctx.moveTo(4, 5);
    ctx.lineTo(9, 10);
    ctx.stroke();

    ctx.fillStyle = '#92400E';
    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-12, -3, 20, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10, -5, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#DC2626';
    ctx.fillRect(3, -2, 5, 6);
    ctx.fillStyle = '#FBBF24';
    ctx.beginPath();
    ctx.arc(7, 5, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(11.5, -6.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(12, -6.5, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(17.5, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Green toy sack
  ctx.fillStyle = '#15803D';
  ctx.strokeStyle = '#064E3B';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(-13, -7, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Santa coat, face, beard, hat
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(2, -7, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(4, -14, 5.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(6.2, -15, 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(6, -11.5, 5.2, 0, Math.PI);
  ctx.fill();

  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(-2, -16.5);
  ctx.lineTo(3, -27);
  ctx.lineTo(10, -16.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(-2.5, -18, 13, 3.2, 1.6);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(3, -27, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Classic lacquered red wooden sleigh hull
  const hull = ctx.createLinearGradient(0, -5, 0, 14);
  hull.addColorStop(0, '#DC2626');
  hull.addColorStop(1, '#7F1D1D');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-25, -4);
  ctx.lineTo(22, -4);
  ctx.quadraticCurveTo(29, -4, 24, 12);
  ctx.lineTo(-22, 12);
  ctx.quadraticCurveTo(-28, 6, -25, -4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#450A0A';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-23, 0, 46, 3);
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, 12);
  ctx.lineTo(-14, 17);
  ctx.moveTo(12, 12);
  ctx.lineTo(12, 17);
  ctx.stroke();

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, 17);
  ctx.lineTo(24, 17);
  ctx.quadraticCurveTo(32, 17, 30, 10);
  ctx.stroke();

  ctx.restore();
}

export function drawSnowmanSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  isBoss = false,
  wobble = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(Math.sin(wobble) * 0.06);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const lower = ctx.createRadialGradient(-4, -15, 2, 0, -11, 14);
  lower.addColorStop(0, '#FFFFFF');
  lower.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = lower;
  ctx.strokeStyle = isBoss ? '#4C1D95' : '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -11, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#572408';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, -15);
  ctx.lineTo(-19, -21);
  ctx.moveTo(11, -15);
  ctx.lineTo(19, -21);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, -14, 1.8, 0, Math.PI * 2);
  ctx.arc(0, -8, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isBoss ? '#6D28D9' : '#DC2626';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-10.5, -24, 21, 5.2, 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(4, -22, 5.2, 11, 2);
  ctx.fill();
  ctx.stroke();

  const head = ctx.createRadialGradient(-3, -34, 2, 0, -31, 10);
  head.addColorStop(0, '#FFFFFF');
  head.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = head;
  ctx.strokeStyle = isBoss ? '#4C1D95' : '#334155';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -31, 9.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(248, 113, 113, 0.55)';
  ctx.beginPath();
  ctx.arc(-6, -29.5, 1.8, 0, Math.PI * 2);
  ctx.arc(5, -29.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-3.5, -33, 1.7, 0, Math.PI * 2);
  ctx.arc(2.5, -33, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EA580C';
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1, -30.2);
  ctx.lineTo(-11.5, -28);
  ctx.lineTo(-1, -25.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-11.5, -40.5, 23, 3.8, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-7, -51.5, 14, 11.5, [2.5, 2.5, 0, 0]);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = isBoss ? '#8B5CF6' : '#DC2626';
  ctx.fillRect(-6.5, -43.5, 13, 3);

  ctx.restore();
}

export function drawElfSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  hatColor = '#128047',
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 13, 11, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tunicGrad = ctx.createLinearGradient(0, -4, 0, 12);
  tunicGrad.addColorStop(0, '#22c55e');
  tunicGrad.addColorStop(1, '#15803d');
  ctx.fillStyle = tunicGrad;
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-10, -4, 20, 16, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-10, -5, 20, 4, 2);
  ctx.roundRect(-10, 8, 20, 3.5, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-10.5, 2, 21, 3);
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-3.5, 1.2, 7, 4.6, 1);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#c2410c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-7, -10);
  ctx.lineTo(-13, -13);
  ctx.lineTo(-7, -6);
  ctx.moveTo(7, -10);
  ctx.lineTo(13, -13);
  ctx.lineTo(7, -6);
  ctx.fill();
  ctx.stroke();

  const headGrad = ctx.createRadialGradient(-1, -11, 1, 0, -9, 8);
  headGrad.addColorStop(0, '#ffedd5');
  headGrad.addColorStop(1, '#fdba74');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, -9.5, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
  ctx.beginPath();
  ctx.arc(-4.5, -7.5, 1.8, 0, Math.PI * 2);
  ctx.arc(4.5, -7.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-2.6, -10.5, 1.4, 0, Math.PI * 2);
  ctx.arc(2.6, -10.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-3, -11, 0.5, 0, Math.PI * 2);
  ctx.arc(2.2, -11, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, -8, 2.2, 0.1, Math.PI - 0.1);
  ctx.stroke();

  const hatGrad = ctx.createLinearGradient(-8, -14, 8, -28);
  hatGrad.addColorStop(0, hatColor);
  hatGrad.addColorStop(1, '#047857');
  ctx.fillStyle = hatGrad;
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-9, -14.5);
  ctx.quadraticCurveTo(2, -24, 5, -29);
  ctx.quadraticCurveTo(-1, -21, 9, -14.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-9.5, -16.5, 19, 4.5, 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(5, -29, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawGingerbreadSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  isGolem = false,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const dough = ctx.createLinearGradient(0, -22, 0, 18);
  dough.addColorStop(0, isGolem ? '#92400E' : '#C27832');
  dough.addColorStop(1, isGolem ? '#572408' : '#7C3E0E');
  ctx.fillStyle = dough;
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  ctx.roundRect(-16, -4, 32, 8, 4);
  ctx.roundRect(-10, 4, 8, 14, 4);
  ctx.roundRect(2, 4, 8, 14, 4);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-9, -6, 18, 18, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -14, 9.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-3.5, -15, 2, 0, Math.PI * 2);
  ctx.arc(3.5, -15, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-3.5, -15, 0.9, 0, Math.PI * 2);
  ctx.arc(3.5, -15, 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -12, 3.5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.fillStyle = isGolem ? '#9333EA' : '#DC2626';
  ctx.beginPath();
  ctx.arc(0, -1, 2.3, 0, Math.PI * 2);
  ctx.arc(0, 5.2, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-13.5, -2.5);
  ctx.lineTo(-13.5, 2.5);
  ctx.moveTo(13.5, -2.5);
  ctx.lineTo(13.5, 2.5);
  ctx.stroke();

  ctx.restore();
}

export function drawCoalBomb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  elapsed: number,
  rot = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Faceted cast-iron / anthracite lump
  const coalGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r);
  coalGrad.addColorStop(0, '#475569');
  coalGrad.addColorStop(0.6, '#1E293B');
  coalGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = coalGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, -r * 0.3);
  ctx.lineTo(r * 0.3, r * 0.3);
  ctx.moveTo(r * 0.3, -r * 0.3);
  ctx.lineTo(-r * 0.3, r * 0.3);
  ctx.stroke();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.quadraticCurveTo(r * 0.3, -r * 1.25, r * 0.45, -r * 1.15);
  ctx.stroke();

  const pulse = Math.max(1.5, 2.8 + Math.sin(elapsed * 18) * 1.1);
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.arc(r * 0.48, -r * 1.15, pulse + 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(r * 0.48, -r * 1.15, pulse * 0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawReindeerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  facing = 1,
  phase = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const legSwing = Math.sin(phase) * 4;
  ctx.strokeStyle = '#572408';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(-12 - legSwing, 12);
  ctx.moveTo(8, 4);
  ctx.lineTo(10 + legSwing, 12);
  ctx.stroke();

  ctx.fillStyle = '#92400E';
  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-15, -8, 28, 15, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(-1, 3, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(12, -10, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.roundRect(5, -6, 6, 9, 2);
  ctx.fill();
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(9.5, 3, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#572408';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(9, -17);
  ctx.lineTo(6, -27);
  ctx.moveTo(7.5, -22);
  ctx.lineTo(2, -24);
  ctx.moveTo(13, -17);
  ctx.lineTo(17, -27);
  ctx.moveTo(15, -22);
  ctx.lineTo(20, -24);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(13.5, -11.5, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(14.1, -11.5, 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(20.5, -9, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawCarrotSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(15, -4);
  ctx.moveTo(8, 0);
  ctx.lineTo(16, 0);
  ctx.moveTo(8, 0);
  ctx.lineTo(14, 4);
  ctx.stroke();

  ctx.fillStyle = '#EA580C';
  ctx.strokeStyle = '#7C2D12';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.quadraticCurveTo(0, -6.5, 8, -4.5);
  ctx.quadraticCurveTo(10, 0, 8, 4.5);
  ctx.quadraticCurveTo(0, 6.5, -12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawSnowflakeCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  isGold = false,
  rot = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const mainColor = isGold ? '#FBBF24' : '#F8FAFC';
  const rimColor = isGold ? '#B45309' : '#0284C7';

  ctx.strokeStyle = rimColor;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2.6, r * 0.24);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = mainColor;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = Math.max(1.6, r * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();

    ctx.lineWidth = Math.max(1.2, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.72);
    ctx.lineTo(0, -r * 0.5);
    ctx.lineTo(r * 0.28, -r * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r * 0.25), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.5, r * 0.12), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSootCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  elapsed: number,
) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-r * 0.55, r * 0.2, r * 0.68, 0, Math.PI * 2);
  ctx.arc(r * 0.55, r * 0.2, r * 0.68, 0, Math.PI * 2);
  ctx.arc(0, -r * 0.25, r * 0.82, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(-r * 0.28, 0, r * 0.16, 0, Math.PI * 2);
  ctx.arc(r * 0.28, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fill();

  if (Math.sin(elapsed * 11 + x) > 0.35) {
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(2, r * 0.18);
    ctx.lineTo(-4, r * 0.62);
    ctx.lineTo(1, r * 0.62);
    ctx.lineTo(-2, r * 1.05);
    ctx.lineTo(6, r * 0.5);
    ctx.lineTo(1, r * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawCandyCanePaddle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  activeGreen = false,
) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 4, w, h, h / 2);
  ctx.fill();

  ctx.fillStyle = activeGreen ? '#15803D' : '#DC2626';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#F8FAFC';
  for (let sx = x - 12; sx < x + w + 20; sx += 20) {
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx + 9, y);
    ctx.lineTo(sx + 3, y + h);
    ctx.lineTo(sx - 6, y + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(x, y + h * 0.66, w, h * 0.34);
  ctx.restore();

  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(x + h / 2, y + h / 2, h * 0.32, 0, Math.PI * 2);
  ctx.arc(x + w - h / 2, y + h / 2, h * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawIcicleSpike(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.save();
  ctx.fillStyle = '#BAE6FD';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0284C7';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#0C4A6E';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function drawWreathSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
) {
  ctx.save();
  ctx.translate(x, y);

  ctx.strokeStyle = '#064E3B';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(0, 1.5, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, ry, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-rx * 0.65, -ry * 0.55, 2.5, 0, Math.PI * 2);
  ctx.arc(rx * 0.65, -ry * 0.55, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawOrnamentBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  highlight = '#FFFFFF',
) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = '#D97706';
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-r * 0.34, -r * 1.18, r * 0.68, r * 0.35, 1.5);
  ctx.fill();
  ctx.stroke();

  const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.12, 0, 0, r);
  grad.addColorStop(0, highlight);
  grad.addColorStop(0.32, color);
  grad.addColorStop(1, '#1E293B');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1, r), 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function drawTopDownElfSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingAngle = 0,
  scale = 1,
  timeSec = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(facingAngle);

  const stride = Math.sin(timeSec * 14);
  const hatSway = Math.sin(timeSec * 9.5) * 2.4;

  // Soft overhead drop shadow
  ctx.fillStyle = 'rgba(3, 10, 26, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-2, 2.5, 17, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stepping curled-toe leather boots peeking below hem
  for (const side of [-1, 1]) {
    const bootX = 2 + stride * side * 4.5;
    const bootY = side * 6.2;
    ctx.fillStyle = '#3F2312';
    ctx.strokeStyle = '#1C0E06';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(bootX + 2, bootY, 5.2, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tiny brass shoe buckle
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(bootX + 2.5, bootY - 1.3, 2, 2.6);
  }

  // Flowing emerald velvet cloak tail trailing behind (-X)
  const cloakWave = Math.sin(timeSec * 11) * 1.8;
  const cloakGrad = ctx.createLinearGradient(-19, 0, 2, 0);
  cloakGrad.addColorStop(0, '#064E3B');
  cloakGrad.addColorStop(0.55, '#15803D');
  cloakGrad.addColorStop(1, '#166534');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#052E16';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-4, -9.5);
  ctx.quadraticCurveTo(-15, -11.5, -18.5, -5.5 + cloakWave * 0.4);
  ctx.quadraticCurveTo(-20.5, cloakWave * 0.6, -18.5, 5.5 + cloakWave * 0.4);
  ctx.quadraticCurveTo(-15, 11.5, -4, 9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold embroidered cloak border
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-16.5, -6.5 + cloakWave * 0.35);
  ctx.quadraticCurveTo(-19, cloakWave * 0.6, -16.5, 6.5 + cloakWave * 0.35);
  ctx.stroke();

  // Extended swinging arms & crimson winter mittens
  for (const side of [-1, 1]) {
    const armReach = 4.2 - stride * side * 3.2;
    const armY = side * 10.6;
    ctx.save();
    ctx.translate(armReach, armY);
    ctx.rotate(side * -0.25);

    // Emerald sleeve
    const sleeveGrad = ctx.createLinearGradient(-6, -3, 6, 3);
    sleeveGrad.addColorStop(0, '#15803D');
    sleeveGrad.addColorStop(1, '#22C55E');
    ctx.fillStyle = sleeveGrad;
    ctx.strokeStyle = '#064E3B';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-6.5, -2.9, 10, 5.8, 2.8);
    ctx.fill();
    ctx.stroke();

    // Plush white sleeve cuff
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(1.5, -3.1, 3.2, 6.2, 1.5);
    ctx.fill();
    ctx.stroke();

    // Crimson mitten
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = '#7F1D1D';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(6.3, 0, 3.3, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Broad tailored emerald tunic shoulders seen from above
  const tunicGrad = ctx.createRadialGradient(2, -2, 1, 0, 0, 12.5);
  tunicGrad.addColorStop(0, '#4ADE80');
  tunicGrad.addColorStop(0.45, '#16A34A');
  tunicGrad.addColorStop(1, '#14532D');
  ctx.fillStyle = tunicGrad;
  ctx.strokeStyle = '#052E16';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(0.5, 0, 9.2, 11.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark leather belt & golden buckle peeking on lower torso rim
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0.5, 0, 9.2, Math.PI * 0.65, Math.PI * 1.35);
  ctx.stroke();

  // Scalloped snow-white ermine collar around shoulders
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    const rx = 2.2 + Math.cos(a) * 6.8;
    const ry = Math.sin(a) * 8.4;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.quadraticCurveTo(2.2 + Math.cos(a - 0.31) * 8.6, Math.sin(a - 0.31) * 10.2, rx, ry);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pointed Elf ears extending left & right
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#FDBA74';
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2.5, side * 6.8);
    ctx.quadraticCurveTo(0.5, side * 12.2, -1.8, side * 14.5);
    ctx.quadraticCurveTo(4.2, side * 11.4, 5.2, side * 6.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner ear crease
    ctx.strokeStyle = 'rgba(194, 65, 12, 0.5)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(1.8, side * 8.2);
    ctx.lineTo(0, side * 12.1);
    ctx.stroke();
  }

  // Forward peeking face / nose tip & rosy cheek contour (+X)
  const faceGrad = ctx.createRadialGradient(5.5, 0, 1, 4, 0, 7.5);
  faceGrad.addColorStop(0, '#FFEDD5');
  faceGrad.addColorStop(1, '#FDBA74');
  ctx.fillStyle = faceGrad;
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(4.8, 0, 6.2, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cute button nose pointing forward (+X)
  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.arc(10.4, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheeks peeking from top-down angle
  ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
  ctx.beginPath();
  ctx.ellipse(8.2, -3.8, 1.5, 1.1, 0.2, 0, Math.PI * 2);
  ctx.ellipse(8.2, 3.8, 1.5, 1.1, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Chestnut auburn hair fringe peeking in front of cap cuff
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.arc(4.2, 0, 7.1, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.fill();

  // Plush white fleece cap trim ring
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(2.8, 0, 6.8, 7.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sculpted Crimson Velvet Pointed Elf Cap seen from above, sweeping back to trailing bell
  const hatGrad = ctx.createLinearGradient(-15, -6, 7, 6);
  hatGrad.addColorStop(0, '#991B1B');
  hatGrad.addColorStop(0.5, '#DC2626');
  hatGrad.addColorStop(1, '#EF4444');
  ctx.fillStyle = hatGrad;
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(2.6, -6.9);
  ctx.bezierCurveTo(9.5, -5.5, 9.5, 5.5, 2.6, 6.9);
  ctx.bezierCurveTo(-4.5, 7.2, -10.5, 3 + hatSway * 0.5, -16.5, hatSway);
  ctx.bezierCurveTo(-10.5, -3 + hatSway * 0.5, -4.5, -7.2, 2.6, -6.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Satin fabric highlight fold along top crown of cap
  ctx.strokeStyle = 'rgba(254, 202, 202, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4.2, -2.1);
  ctx.quadraticCurveTo(-4, -1.2 + hatSway * 0.35, -12, hatSway * 0.8);
  ctx.stroke();

  // Golden sleigh-bell / pom-pom on trailing cap tip
  const bellGrad = ctx.createRadialGradient(-17.4, hatSway - 0.8, 0.4, -16.8, hatSway, 3.2);
  bellGrad.addColorStop(0, '#FEF9C3');
  bellGrad.addColorStop(0.55, '#F59E0B');
  bellGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = bellGrad;
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-16.8, hatSway, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
