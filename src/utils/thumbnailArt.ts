import { GameId } from '../types/arcade';
import {
  drawCandyCanePaddle,
  drawCoalBomb,
  drawElfSprite,
  drawGiftBox,
  drawGingerbreadSprite,
  drawGoldenBell,
  drawIcicleSpike,
  drawNorthPoleSky,
  drawOrnamentBall,
  drawPineTree,
  drawReindeerSprite,
  drawSantaSleigh,
  drawSnowmanSprite,
  drawTopDownElfSprite,
} from './santaArt';

const W = 480;
const H = 280;

const THUMB_STARS = Array.from({ length: 34 }, (_, i) => ({
  x: ((i * 89 + 23) % (W - 20)) + 10,
  y: ((i * 53 + 11) % 145) + 8,
  r: 0.9 + (i % 3) * 0.45,
  phase: i * 0.7,
}));

const CACHE = new Map<GameId, string>();

function drawCedarTable(ctx: CanvasRenderingContext2D) {
  const evergreen = ctx.createLinearGradient(0, 0, W, H);
  evergreen.addColorStop(0, '#133824');
  evergreen.addColorStop(0.5, '#0E2D24');
  evergreen.addColorStop(1, '#0A2215');
  ctx.fillStyle = evergreen;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(134, 239, 172, 0.1)';
  ctx.lineWidth = 1.6;
  for (let y = 34; y < H; y += 46) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.06)';
  ctx.lineWidth = 1.2;
  for (let y = 14; y < H; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(W * 0.3, y + 4, W * 0.7, y - 4, W, y + 1);
    ctx.stroke();
  }
}

function drawFeltTable(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#0A2215';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#0E2D24';
  ctx.beginPath();
  ctx.roundRect(14, 12, W - 28, H - 24, 14);
  ctx.fill();
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawStar5(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke = '#92400E',
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFrostGoblin(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#4ADE80';
  ctx.strokeStyle = '#14532D';
  ctx.lineWidth = 2;
  // Ears
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, -r * 0.15);
  ctx.lineTo(-r * 1.35, -r * 0.5);
  ctx.lineTo(-r * 0.7, r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(r * 0.85, -r * 0.15);
  ctx.lineTo(r * 1.35, -r * 0.5);
  ctx.lineTo(r * 0.7, r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Head
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-r * 0.34, -r * 0.12, r * 0.24, 0, Math.PI * 2);
  ctx.arc(r * 0.34, -r * 0.12, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.12, r * 0.11, 0, Math.PI * 2);
  ctx.arc(r * 0.3, -r * 0.12, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  // Cheeky toothy grin
  ctx.fillStyle = '#14532D';
  ctx.beginPath();
  ctx.arc(0, r * 0.28, r * 0.42, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-r * 0.24, r * 0.28, r * 0.16, r * 0.16);
  ctx.fillRect(r * 0.08, r * 0.28, r * 0.16, r * 0.16);
  ctx.restore();
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  faceUp: boolean,
  borderColor: string,
) {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 4, w, h, 10);
  ctx.fill();

  ctx.fillStyle = faceUp ? '#FFFDF7' : '#B91C1C';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();

  if (!faceUp) {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x + w / 2 - 4, y + 2, 8, h - 4);
    ctx.fillRect(x + 2, y + h / 2 - 4, w - 4, 8);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function renderScene(ctx: CanvasRenderingContext2D, gameId: GameId) {
  ctx.clearRect(0, 0, W, H);

  switch (gameId) {
    case 'chimney-drop': {
      drawNorthPoleSky(ctx, W, H, 1.4, THUMB_STARS, { groundY: 222, moonX: 416, moonY: 54 });
      // Snowy gabled rooftop
      ctx.fillStyle = '#7F1D1D';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(46, H);
      ctx.lineTo(240, 186);
      ctx.lineTo(434, H);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(46, H);
      ctx.lineTo(240, 186);
      ctx.lineTo(434, H);
      ctx.lineTo(410, H - 10);
      ctx.lineTo(240, 200);
      ctx.lineTo(70, H - 10);
      ctx.closePath();
      ctx.fill();

      // Brick chimney
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2;
      ctx.fillRect(210, 152, 60, 56);
      ctx.strokeRect(210, 152, 60, 56);
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.roundRect(202, 144, 76, 14, 4);
      ctx.fill();
      ctx.stroke();
      // Smoke puffs
      for (const [sx, sy, sr] of [[254, 130, 9], [272, 114, 12], [292, 98, 14]]) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sleigh & falling gift
      drawSantaSleigh(ctx, 132, 64, -0.06, false, true);
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(240, 74);
      ctx.lineTo(240, 142);
      ctx.stroke();
      ctx.setLineDash([]);
      drawGiftBox(ctx, 240, 108, 34, '#15803D', '#FDE047', 0.08);
      break;
    }

    case 'aurora-glider': {
      drawNorthPoleSky(ctx, W, H, 2.2, THUMB_STARS, {
        aurora: true,
        groundY: 236,
        moonX: 74,
        moonY: 52,
      });
      // Bold northern lights shimmer bands
      const aur = ctx.createLinearGradient(90, 24, 420, 150);
      aur.addColorStop(0, 'rgba(16, 185, 129, 0.36)');
      aur.addColorStop(0.5, 'rgba(56, 189, 248, 0.32)');
      aur.addColorStop(1, 'rgba(167, 243, 208, 0.16)');
      ctx.fillStyle = aur;
      ctx.beginPath();
      ctx.moveTo(0, 82);
      ctx.bezierCurveTo(140, 26, 290, 110, W, 38);
      ctx.lineTo(W, 104);
      ctx.bezierCurveTo(280, 165, 150, 76, 0, 128);
      ctx.closePath();
      ctx.fill();

      drawPineTree(ctx, 56, 224, 1.15, true);
      drawPineTree(ctx, 428, 226, 1.1, false);
      // Shimmering aurora hoops
      for (const [hx, hy, rx, ry] of [
        [248, 120, 22, 54],
        [366, 96, 18, 44],
      ]) {
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(hx, hy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      drawSantaSleigh(ctx, 138, 128, -0.14, true, false);
      break;
    }

    case 'turbo-sleigh': {
      drawNorthPoleSky(ctx, W, H, 1.2, THUMB_STARS, {
        aurora: true,
        mountains: true,
        groundY: 112,
        moonX: 392,
        moonY: 42,
      });

      // Snowfield & curving midnight packed-ice rally track
      ctx.fillStyle = '#132746';
      ctx.fillRect(0, 112, W, H - 112);

      // Snowbank outer berm
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(192, 112);
      ctx.quadraticCurveTo(232, 175, 444, H);
      ctx.lineTo(36, H);
      ctx.quadraticCurveTo(175, 175, 224, 112);
      ctx.closePath();
      ctx.fill();

      // Groomed packed-ice track
      const trackGrad = ctx.createLinearGradient(0, 112, 0, H);
      trackGrad.addColorStop(0, '#1E3A5F');
      trackGrad.addColorStop(1, '#2B4C7E');
      ctx.fillStyle = trackGrad;
      ctx.beginPath();
      ctx.moveTo(198, 112);
      ctx.quadraticCurveTo(228, 175, 424, H);
      ctx.lineTo(56, H);
      ctx.quadraticCurveTo(180, 175, 218, 112);
      ctx.closePath();
      ctx.fill();

      // Warm lantern glow pools on snowbanks
      for (const [lx, ly] of [
        [106, 184],
        [368, 186],
      ]) {
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
        lg.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
        lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#451A03';
        ctx.fillRect(lx - 2, ly - 32, 4, 34);
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(lx, ly - 34, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      drawPineTree(ctx, 52, 194, 1.25, false);
      drawPineTree(ctx, 428, 198, 1.3, false);

      // Flat 3D-perspective frozen ice sheet on the road surface
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(164, 152);
      ctx.quadraticCurveTo(192, 148, 222, 152);
      ctx.quadraticCurveTo(234, 168, 226, 186);
      ctx.quadraticCurveTo(186, 191, 148, 185);
      ctx.quadraticCurveTo(146, 168, 164, 152);
      ctx.closePath();
      const iceGrad = ctx.createLinearGradient(152, 150, 228, 188);
      iceGrad.addColorStop(0, 'rgba(186, 230, 253, 0.85)');
      iceGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.78)');
      iceGrad.addColorStop(1, 'rgba(14, 165, 233, 0.85)');
      ctx.fillStyle = iceGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      drawGoldenBell(ctx, 294, 148, 16, 0.14);

      // Headlight beams forward
      const beam = ctx.createLinearGradient(240, 212, 240, 126);
      beam.addColorStop(0, 'rgba(254, 243, 199, 0.34)');
      beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(212, 214);
      ctx.lineTo(268, 214);
      ctx.lineTo(318, 126);
      ctx.lineTo(162, 126);
      ctx.closePath();
      ctx.fill();

      // Rear-3/4 sculpted rocket sleigh & Santa
      ctx.save();
      ctx.translate(240, 224);
      ctx.fillStyle = 'rgba(4, 11, 26, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 52, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rocket flames
      for (const sx of [-14, 14]) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(sx - 6, 18);
        ctx.lineTo(sx, 40);
        ctx.lineTo(sx + 6, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(sx - 3, 18);
        ctx.lineTo(sx, 30);
        ctx.lineTo(sx + 3, 18);
        ctx.closePath();
        ctx.fill();
      }

      // Runners
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-34, 22);
      ctx.lineTo(-28, 10);
      ctx.moveTo(34, 22);
      ctx.lineTo(28, 10);
      ctx.stroke();

      // Sculpted sleigh body
      const hull = ctx.createLinearGradient(-36, -16, 36, 18);
      hull.addColorStop(0, '#B91C1C');
      hull.addColorStop(0.5, '#EF4444');
      hull.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = hull;
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-36, -10);
      ctx.bezierCurveTo(-40, 6, -32, 18, -18, 18);
      ctx.lineTo(18, 18);
      ctx.bezierCurveTo(32, 18, 40, 6, 36, -10);
      ctx.quadraticCurveTo(0, -16, -36, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-33, -4);
      ctx.quadraticCurveTo(0, 14, 33, -4);
      ctx.stroke();

      // Santa coat & velvet hat from behind
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(0, -10, 15, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(-10, -24, 20, 5, 2.5);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-9, -23);
      ctx.quadraticCurveTo(-2, -36, -8, -38);
      ctx.quadraticCurveTo(3, -33, 9, -23);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-8, -38, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'orbit-dash': {
      drawNorthPoleSky(ctx, W, H, 1, THUMB_STARS, { aurora: false, mountains: false, moonX: 430, moonY: 42 });
      const cx = W / 2;
      const cy = H / 2;
      // Orbital tracks
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy, 108, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.beginPath();
      ctx.arc(cx, cy, 66, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      drawStar5(ctx, cx, cy, 32, 14, '#FBBF24', '#92400E');
      drawTopDownElfSprite(ctx, cx + 106, cy - 12, -Math.PI / 2, 1.35, 0.4);
      drawGoldenBell(ctx, cx - 78, cy - 72, 16, -0.2);
      drawCoalBomb(ctx, cx - 56, cy + 36, 15, 0.4);
      drawCoalBomb(ctx, cx + 48, cy + 96, 15, 1.2);
      break;
    }

    case 'sky-hopper': {
      drawNorthPoleSky(ctx, W, H, 1.8, THUMB_STARS, { aurora: true, mountains: false, moonX: 416, moonY: 46 });
      const plats = [
        [70, 224, '#15803D'],
        [285, 186, '#0284C7'],
        [135, 128, '#DC2626'],
        [295, 76, '#15803D'],
      ] as const;
      for (const [px, py, col] of plats) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(px, py, 108, 20, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.roundRect(px + 4, py + 2, 100, 6, 4);
        ctx.fill();
      }
      // Golden spring coil on platform 2
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(324, 186);
      ctx.lineTo(354, 178);
      ctx.lineTo(324, 170);
      ctx.lineTo(354, 162);
      ctx.stroke();

      drawReindeerSprite(ctx, 188, 100, 1.35, 1, 0.7);
      drawGoldenBell(ctx, 350, 48, 16, 0.15);
      break;
    }

    case 'reindeer-flappy': {
      drawNorthPoleSky(ctx, W, H, 1.2, THUMB_STARS, { groundY: 244, moonX: 66, moonY: 48 });
      // Candy-cane chimney pillars
      for (const [px, topH, botY] of [
        [216, 78, 186],
        [372, 104, 212],
      ]) {
        const drawPillar = (y: number, h: number, capAtBottom: boolean) => {
          ctx.fillStyle = '#DC2626';
          ctx.strokeStyle = '#7F1D1D';
          ctx.lineWidth = 2.2;
          ctx.fillRect(px, y, 54, h);
          ctx.save();
          ctx.beginPath();
          ctx.rect(px, y, 54, h);
          ctx.clip();
          ctx.fillStyle = '#FFFFFF';
          for (let sy = y - 30; sy < y + h + 30; sy += 24) {
            ctx.beginPath();
            ctx.moveTo(px, sy);
            ctx.lineTo(px + 54, sy + 16);
            ctx.lineTo(px + 54, sy + 26);
            ctx.lineTo(px, sy + 10);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
          ctx.strokeRect(px, y, 54, h);
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.roundRect(px - 6, capAtBottom ? y + h - 14 : y, 66, 16, 5);
          ctx.fill();
          ctx.stroke();
        };
        drawPillar(0, topH, true);
        drawPillar(botY, 244 - botY, false);
      }
      drawGoldenBell(ctx, 243, 132, 16, 0);
      drawSantaSleigh(ctx, 114, 132, -0.22, false, true);
      break;
    }

    case 'reindeer-dash': {
      drawNorthPoleSky(ctx, W, H, 1.3, THUMB_STARS, {
        aurora: true,
        mountains: true,
        groundY: 214,
        moonX: 420,
        moonY: 46,
      });
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(0, 224, W, 6);
      drawPineTree(ctx, 418, 198, 1.05, true);
      drawSnowmanSprite(ctx, 304, 214, 1.0, false);
      // Swooping Snow Owl overhead
      ctx.save();
      ctx.translate(362, 82);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, -2);
      ctx.quadraticCurveTo(-36, -24, -44, -6);
      ctx.quadraticCurveTo(-24, 4, -12, 4);
      ctx.moveTo(12, -2);
      ctx.quadraticCurveTo(36, -24, 44, -6);
      ctx.quadraticCurveTo(24, 4, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(4, 2);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dasher mid-leap
      ctx.save();
      ctx.translate(140, 150);
      ctx.rotate(-0.22);
      drawReindeerSprite(ctx, 0, 0, 1.45, 1, 1.1);
      ctx.restore();
      drawGoldenBell(ctx, 242, 114, 15, 0.15);
      break;
    }

    case 'toy-turret': {
      drawNorthPoleSky(ctx, W, H, 1.5, THUMB_STARS, { groundY: 228, moonX: 74, moonY: 46 });
      // Stone workshop wall battlement
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 222, W, 58);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 218, W, 8);
      // Turret base & candy-cane barrel
      ctx.save();
      ctx.translate(240, 224);
      ctx.rotate(-0.42);
      drawCandyCanePaddle(ctx, -11, -68, 22, 68, false);
      ctx.restore();
      ctx.fillStyle = '#D97706';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(240, 228, 34, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      // Glowing snow-bolts & Frost Goblins
      for (const [bx, by] of [[274, 148], [308, 108]]) {
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawFrostGoblin(ctx, 354, 76, 22);
      drawFrostGoblin(ctx, 136, 94, 19);
      drawSnowmanSprite(ctx, 404, 152, 0.95, true);
      break;
    }

    case 'starlight-defender': {
      drawNorthPoleSky(ctx, W, H, 0.8, THUMB_STARS, { aurora: true, mountains: false, moonX: 416, moonY: 44 });
      // Ice Bat squadron
      for (const [bx, by, boss] of [
        [136, 74, false],
        [240, 62, true],
        [344, 74, false],
      ] as const) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = boss ? '#7C3AED' : '#0284C7';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(36, -18);
        ctx.lineTo(24, 10);
        ctx.lineTo(0, 18);
        ctx.lineTo(-24, 10);
        ctx.lineTo(-36, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(-8, 0, 3.2, 0, Math.PI * 2);
        ctx.arc(8, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Twin laser bolts
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(224, 114, 6, 30);
      ctx.fillRect(250, 114, 6, 30);
      drawSantaSleigh(ctx, 240, 224, 0, true, false);
      break;
    }

    case 'neon-breaker': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#0F2537';
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(22, 14, W - 44, H - 28, 12);
      ctx.fill();
      ctx.stroke();

      const rows = [
        ['#DC2626', '#DC2626', '#F59E0B', '#DC2626', '#DC2626'],
        ['#15803D', '#15803D', '#15803D', '#15803D', '#15803D'],
        ['#0284C7', '#0284C7', null, '#0284C7', '#0284C7'],
      ];
      rows.forEach((row, r) =>
        row.forEach((col, c) => {
          if (!col) return;
          const bx = 46 + c * 80;
          const by = 32 + r * 30;
          ctx.fillStyle = col;
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(bx, by, 70, 22, 5);
          ctx.fill();
          ctx.stroke();
        }),
      );
      // Falling x3 capsule
      ctx.fillStyle = '#15803D';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(216, 134, 48, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('×3', 240, 150);

      // Ball & candy-cane sleigh paddle
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(312, 174, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCandyCanePaddle(ctx, 166, 230, 148, 18, false);
      break;
    }

    case 'snowman-bouncer': {
      drawNorthPoleSky(ctx, W, H, 1.4, THUMB_STARS, { groundY: 238, moonX: 60, moonY: 48 });
      // Yeti Boss & Ice Shields
      drawSnowmanSprite(ctx, 240, 96, 1.45, true);
      for (const sx of [78, 192, 306]) {
        ctx.fillStyle = '#7DD3FC';
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx, 118, 96, 22, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(240, 174, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawCandyCanePaddle(ctx, 166, 222, 148, 20, false);
      break;
    }

    case 'candy-slash': {
      drawNorthPoleSky(ctx, W, H, 1.0, THUMB_STARS, { aurora: false, mountains: false, moonX: 422, moonY: 48 });
      // Sliced Gingerbread halves + Gift + Bell + Coal Bomb
      ctx.save();
      ctx.translate(154, 138);
      ctx.rotate(-0.28);
      drawGingerbreadSprite(ctx, 0, 0, 1.55);
      ctx.restore();

      drawGiftBox(ctx, 304, 118, 48, '#DC2626', '#FDE047', 0.16);
      drawGoldenBell(ctx, 232, 74, 22, -0.2);
      drawCoalBomb(ctx, 388, 192, 22, 0.4);

      // Crisp metallic katana slash arc
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(64, 214);
      ctx.quadraticCurveTo(232, 108, 412, 64);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    }

    case 'frost-laser': {
      drawNorthPoleSky(ctx, W, H, 1.3, THUMB_STARS, { aurora: true, mountains: false, moonX: 420, moonY: 46 });
      const cx = W / 2;
      const cy = H / 2 + 12;
      // Glowing North Star Core & Golden Mirror Arc
      drawStar5(ctx, cx, cy, 28, 12, '#FBBF24', '#78350F');
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy, 64, -Math.PI * 0.78, -Math.PI * 0.22);
      ctx.stroke();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Incoming & deflected frost bolt
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(116, 76);
      ctx.lineTo(220, 96);
      ctx.lineTo(354, 56);
      ctx.stroke();
      drawSnowmanSprite(ctx, 92, 106, 0.95, false);
      drawSnowmanSprite(ctx, 386, 104, 0.95, true);
      break;
    }

    case 'icicle-dodge': {
      drawNorthPoleSky(ctx, W, H, 1.5, THUMB_STARS, { groundY: 222, moonX: 424, moonY: 46 });
      // Frozen lake floor
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(0, 222, W, 58);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(0, 222, W, 6);
      // Falling icicles
      drawIcicleSpike(ctx, 136, 20, 38, 126);
      drawIcicleSpike(ctx, 344, 46, 36, 118);
      drawIcicleSpike(ctx, 240, 0, 28, 78);

      drawElfSprite(ctx, 240, 204, 1.5, '#DC2626');
      drawGiftBox(ctx, 186, 204, 26, '#15803D', '#FDE047', 0);
      break;
    }

    case 'candy-pinball': {
      drawCedarTable(ctx);
      // Mahogany cabinet + green felt inlaid playfield
      ctx.fillStyle = '#0D4A2F';
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(76, 10, 328, H - 20, [130, 130, 18, 18]);
      ctx.fill();
      ctx.stroke();

      // N-O-E-L lane bulbs
      ['N', 'O', 'E', 'L'].forEach((ch, idx) => {
        const lx = 172 + idx * 44;
        ctx.fillStyle = idx % 2 === 0 ? '#FBBF24' : '#334155';
        ctx.beginPath();
        ctx.arc(lx, 50, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = idx % 2 === 0 ? '#451A03' : '#F8FAFC';
        ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ch, lx, 54);
      });
      // Three pop bumpers
      for (const [bx, by, col] of [
        [188, 112, '#DC2626'],
        [292, 112, '#15803D'],
        [240, 154, '#F59E0B'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(bx, by, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Silver pinball & dual candy-cane flippers
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(244, 198, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(154, 224);
      ctx.rotate(0.32);
      drawCandyCanePaddle(ctx, 0, -7, 74, 14, false);
      ctx.restore();
      ctx.save();
      ctx.translate(326, 224);
      ctx.rotate(-0.32);
      drawCandyCanePaddle(ctx, -74, -7, 74, 14, false);
      ctx.restore();
      break;
    }

    case 'polar-hockey': {
      drawCedarTable(ctx);
      // Frozen Ice Rink
      ctx.fillStyle = '#E6F4FE';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(26, 18, W - 52, H - 36, 46);
      ctx.fill();
      ctx.stroke();

      // Center line & circle
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(W / 2, 22);
      ctx.lineTo(W / 2, H - 22);
      ctx.stroke();
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 42, 0, Math.PI * 2);
      ctx.stroke();

      // Goal creases
      ctx.strokeStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(30, H / 2, 36, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(W - 30, H / 2, 36, Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();

      // Player & AI Mallets
      for (const [mx, my, col, rim] of [
        [124, 144, '#DC2626', '#FDE047'],
        [356, 134, '#0284C7', '#BAE6FD'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(mx, my, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = rim;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(mx, my, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Peppermint puck
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(254, 114, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'present-catcher': {
      drawNorthPoleSky(ctx, W, H, 1.1, THUMB_STARS, { groundY: 234, moonX: 416, moonY: 48 });
      drawPineTree(ctx, 48, 218, 1.15, true);
      drawPineTree(ctx, 434, 222, 1.05, false);
      drawGiftBox(ctx, 142, 74, 34, '#15803D', '#FDE047', -0.14);
      drawGiftBox(ctx, 314, 96, 36, '#DC2626', '#FEF08A', 0.14);
      drawGoldenBell(ctx, 238, 60, 18, 0.12);
      drawCoalBomb(ctx, 384, 152, 17, 0.7);
      // Open red velvet Santa sack at bottom
      ctx.save();
      ctx.translate(238, 222);
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-42, -18, 84, 42, [8, 8, 22, 22]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-44, -20, 88, 9);
      ctx.restore();
      break;
    }

    case 'sleigh-snake': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#EFF8FE';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(22, 16, W - 44, H - 32, 14);
      ctx.fill();
      ctx.stroke();

      // Gift train snake winding toward golden bell
      drawGiftBox(ctx, 88, 184, 34, '#15803D', '#FFFFFF', 0);
      drawGiftBox(ctx, 132, 184, 34, '#0284C7', '#FFFFFF', 0);
      drawGiftBox(ctx, 176, 184, 34, '#D97706', '#FFFFFF', 0);
      drawGiftBox(ctx, 176, 140, 34, '#DC2626', '#FDE047', 0);
      drawGiftBox(ctx, 220, 140, 34, '#15803D', '#FDE047', 0);
      drawElfSprite(ctx, 272, 140, 1.3, '#DC2626');
      drawGoldenBell(ctx, 376, 140, 22, 0.12);
      break;
    }



    case 'jingle-pac': {
      // Classic holly-trimmed sapphire Pac-Man maze
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(14, 14, W - 28, H - 28, 10);
      ctx.stroke();

      // Maze walls
      ctx.fillStyle = '#1E3A8A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      for (const [wx, wy, ww, wh] of [
        [52, 48, 112, 34],
        [316, 48, 112, 34],
        [52, 184, 112, 34],
        [316, 184, 112, 34],
        [198, 92, 84, 86],
      ]) {
        ctx.beginPath();
        ctx.roundRect(wx, wy, ww, wh, 8);
        ctx.fill();
        ctx.stroke();
      }

      // Peppermint dots & North Star power pellets
      for (let px = 86; px <= 394; px += 38) {
        if (px > 184 && px < 296) continue;
        ctx.fillStyle = '#FECACA';
        ctx.beginPath();
        ctx.arc(px, 134, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawStar5(ctx, 36, 42, 11, 5, '#FDE047');
      drawStar5(ctx, 444, 42, 11, 5, '#FDE047');

      // Chomping Jingle Pac hero
      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(154, 134);
      ctx.arc(154, 134, 24, 0.45, Math.PI * 2 - 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson & Ice-blue Frost Ghosts
      for (const [gx, gy, col] of [
        [342, 134, '#DC2626'],
        [406, 134, '#38BDF8'],
      ] as const) {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, gy - 4, 20, Math.PI, 0);
        ctx.lineTo(gx + 20, gy + 18);
        ctx.lineTo(gx + 8, gy + 11);
        ctx.lineTo(gx, gy + 18);
        ctx.lineTo(gx - 8, gy + 11);
        ctx.lineTo(gx - 20, gy + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(gx - 7, gy - 6, 4.5, 0, Math.PI * 2);
        ctx.arc(gx + 7, gy - 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(gx - 8, gy - 6, 2, 0, Math.PI * 2);
        ctx.arc(gx + 6, gy - 6, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'chroma-flood': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(126, 16, 228, 248, 12);
      ctx.fill();
      ctx.stroke();

      const palette = ['#15803D', '#DC2626', '#0284C7', '#F59E0B', '#7C3AED'];
      const grid = [
        [0, 0, 0, 3, 2],
        [0, 0, 1, 3, 4],
        [0, 2, 1, 4, 3],
        [4, 2, 0, 1, 2],
        [3, 1, 0, 2, 1],
      ];
      grid.forEach((row, r) =>
        row.forEach((ci, c) => {
          ctx.fillStyle = palette[ci];
          ctx.beginPath();
          ctx.roundRect(142 + c * 40, 28 + r * 36, 36, 32, 6);
          ctx.fill();
        }),
      );
      palette.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(160 + i * 40, 232, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }

    case 'stack-tower': {
      drawNorthPoleSky(ctx, W, H, 1.3, THUMB_STARS, { groundY: 238, moonX: 418, moonY: 48 });
      drawPineTree(ctx, 56, 222, 1.15, true);
      drawPineTree(ctx, 424, 222, 1.15, false);
      const blocks = [
        { y: 204, w: 200, c: '#DC2626' },
        { y: 170, w: 184, c: '#15803D' },
        { y: 136, w: 168, c: '#D97706' },
        { y: 102, w: 152, c: '#0284C7' },
      ];
      for (const b of blocks) {
        ctx.fillStyle = b.c;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(240 - b.w / 2, b.y, b.w, 32, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(233, b.y + 1, 14, 30);
      }
      // Sliding top gift box
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(190, 56, 152, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(259, 57, 14, 30);
      break;
    }

    case 'hexa-swap': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#0A2215';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(72, 18, 336, 244, 14);
      ctx.fill();
      ctx.stroke();

      // Festive Christmas ornaments match-3 grid
      const cells = [
        ['bauble', '#DC2626'],
        ['star', '#FBBF24'],
        ['bell', '#F59E0B'],
        ['cube', '#15803D'],
        ['diamond', '#0284C7'],
        ['bauble', '#DC2626'],
        ['bauble', '#DC2626'],
        ['bauble', '#DC2626'],
        ['hex', '#9333EA'],
        ['star', '#FBBF24'],
        ['cube', '#15803D'],
        ['diamond', '#0284C7'],
      ] as const;
      cells.forEach(([kind, col], idx) => {
        const r = Math.floor(idx / 4);
        const c = idx % 4;
        const cx = 128 + c * 74;
        const cy = 62 + r * 74;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#0E2D24' : '#0A221B';
        ctx.beginPath();
        ctx.roundRect(cx - 32, cy - 32, 64, 64, 10);
        ctx.fill();
        if (r === 1 && c <= 2) {
          ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
          ctx.beginPath();
          ctx.roundRect(cx - 30, cy - 30, 60, 60, 10);
          ctx.fill();
        }
        if (kind === 'bauble') drawOrnamentBall(ctx, cx, cy, 20, col);
        else if (kind === 'bell') drawGoldenBell(ctx, cx, cy, 19, 0);
        else if (kind === 'star') drawStar5(ctx, cx, cy, 22, 10, col);
        else if (kind === 'cube') drawGiftBox(ctx, cx, cy, 34, col, '#FDE047');
        else if (kind === 'hex') drawOrnamentBall(ctx, cx, cy, 20, col, '#FDE047');
        else {
          ctx.fillStyle = col;
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 22);
          ctx.lineTo(cx + 22, cy);
          ctx.lineTo(cx, cy + 22);
          ctx.lineTo(cx - 22, cy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      });
      break;
    }

    case 'memory-matrix': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#0A2215';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(114, 16, 252, 248, 14);
      ctx.fill();
      ctx.stroke();

      const litSet = new Set([0, 2, 4, 7]);
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const tx = 132 + c * 74;
        const ty = 34 + r * 74;
        const lit = litSet.has(i);
        ctx.fillStyle = lit ? '#15803D' : '#0E2D24';
        ctx.strokeStyle = lit ? '#FBBF24' : 'rgba(134, 239, 172, 0.28)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(tx, ty, 64, 64, 10);
        ctx.fill();
        ctx.stroke();
        if (lit) {
          drawGoldenBell(ctx, tx + 32, ty + 32, 16, 0);
        }
      }
      break;
    }

    case 'sleigh-2048': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#0A2215';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(114, 16, 252, 248, 14);
      ctx.fill();
      ctx.stroke();

      const tiles = [
        { r: 0, c: 0, val: '2', bg: '#FEE2E2', fg: '#991B1B' },
        { r: 0, c: 1, val: '8', bg: '#15803D', fg: '#FFFFFF' },
        { r: 1, c: 0, val: '64', bg: '#DC2626', fg: '#FFFFFF' },
        { r: 1, c: 1, val: '256', bg: '#D97706', fg: '#FFFFFF' },
      ];
      for (const t of tiles) {
        const tx = 132 + t.c * 112;
        const ty = 34 + t.r * 112;
        ctx.fillStyle = t.bg;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(tx, ty, 100, 100, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = t.fg;
        ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t.val, tx + 50, ty + 60);
      }
      break;
    }

    case 'tree-lights': {
      drawNorthPoleSky(ctx, W, H, 1.0, THUMB_STARS, { aurora: false, mountains: false });
      ctx.fillStyle = '#064E3B';
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(62, 22, 356, 236, 16);
      ctx.fill();
      ctx.stroke();

      // Golden copper circuit path from North Star to glowing bulbs
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(128, 92);
      ctx.lineTo(240, 92);
      ctx.lineTo(240, 186);
      ctx.lineTo(352, 186);
      ctx.stroke();

      drawStar5(ctx, 128, 92, 26, 12, '#FDE047');
      drawOrnamentBall(ctx, 352, 186, 22, '#DC2626', '#FEF08A');
      drawOrnamentBall(ctx, 352, 92, 20, '#334155', '#64748B');
      break;
    }

    case 'toymaker-song': {
      drawCedarTable(ctx);
      const pads = [
        [76, 26, '#DC2626', true],
        [248, 26, '#15803D', false],
        [76, 146, '#0284C7', false],
        [248, 146, '#D97706', false],
      ] as const;
      for (const [px, py, col, active] of pads) {
        ctx.fillStyle = col;
        ctx.strokeStyle = active ? '#FEF08A' : '#0F172A';
        ctx.lineWidth = active ? 4 : 2.5;
        ctx.beginPath();
        ctx.roundRect(px, py, 156, 108, 16);
        ctx.fill();
        ctx.stroke();
        drawGoldenBell(ctx, px + 78, py + 54, 24, active ? -0.18 : 0);
      }
      break;
    }

    case 'toy-block-blast': {
      drawNorthPoleSky(ctx, W, H, 1.0, THUMB_STARS, {
        aurora: true,
        mountains: true,
        groundY: 205,
        moonX: 54,
        moonY: 42,
      });

      // Candy-cane striped toybox outer frame
      ctx.fillStyle = '#B91C1C';
      ctx.beginPath();
      ctx.roundRect(112, 22, 256, 240, 16);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(112, 22, 256, 240, 16);
      ctx.clip();
      ctx.fillStyle = '#FFFDF9';
      for (let sx = -180; sx < 440; sx += 22) {
        ctx.beginPath();
        ctx.moveTo(112 + sx, 22);
        ctx.lineTo(123 + sx, 22);
        ctx.lineTo(50 + sx, 262);
        ctx.lineTo(39 + sx, 262);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Evergreen board interior
      ctx.fillStyle = '#0A2215';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(118, 28, 244, 228, 12);
      ctx.fill();
      ctx.stroke();

      // Top pine garland + fairy lights
      const lightCols = ['#FDE047', '#EF4444', '#38BDF8', '#4ADE80'];
      for (let i = 0; i < 15; i++) {
        const gx = 122 + i * 16.8;
        ctx.fillStyle = i % 2 === 0 ? '#14532D' : '#166534';
        ctx.beginPath();
        ctx.ellipse(gx, 22, 12, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 8; i++) {
        const lx = 138 + i * 29;
        ctx.fillStyle = lightCols[i % lightCols.length];
        ctx.beginPath();
        ctx.arc(lx, 23, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Center velvet bow
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.ellipse(229, 20, 10, 6, -0.25, 0, Math.PI * 2);
      ctx.ellipse(251, 20, 10, 6, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(240, 21, 4.5, 0, Math.PI * 2);
      ctx.fill();

      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#0E2D24' : '#0A221B';
          ctx.beginPath();
          ctx.roundRect(130 + c * 44, 38 + r * 42, 40, 38, 6);
          ctx.fill();
        }
      }
      const placed: [number, number, string, string][] = [
        [0, 0, '#D92B2B', 'gift'],
        [0, 1, '#D97706', 'star'],
        [0, 2, '#D97706', 'star'],
        [0, 3, '#D97706', 'star'],
        [0, 4, '#D92B2B', 'gift'],
        [1, 0, '#D92B2B', 'gift'],
        [2, 0, '#0284C7', 'snow'],
        [2, 3, '#15803D', 'holly'],
        [2, 4, '#15803D', 'holly'],
        [3, 3, '#15803D', 'holly'],
        [3, 4, '#0284C7', 'snow'],
      ];
      for (const [r, c, col, kind] of placed) {
        const bx = 130 + c * 44;
        const by = 38 + r * 42;
        ctx.fillStyle = col;
        ctx.strokeStyle = r === 0 ? '#FEF08A' : 'rgba(255,255,255,0.45)';
        ctx.lineWidth = r === 0 ? 2 : 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, 40, 38, 6);
        ctx.fill();
        ctx.stroke();

        if (kind === 'gift') {
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(bx + 17, by, 6, 38);
          ctx.fillRect(bx, by + 16, 40, 6);
        } else if (kind === 'star') {
          ctx.fillStyle = '#FEF9C3';
          ctx.beginPath();
          ctx.arc(bx + 20, by + 19, 6, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'snow') {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx + 12, by + 19);
          ctx.lineTo(bx + 28, by + 19);
          ctx.moveTo(bx + 20, by + 11);
          ctx.lineTo(bx + 20, by + 27);
          ctx.stroke();
        } else if (kind === 'holly') {
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(bx + 17, by + 20, 3, 0, Math.PI * 2);
          ctx.arc(bx + 23, by + 20, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'sleigh-tetris': {
      drawNorthPoleSky(ctx, W, H, 1.1, THUMB_STARS, { aurora: false, mountains: false });
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(128, 12, 224, 256, 12);
      ctx.fill();
      ctx.stroke();

      const bs = 36;
      const pieces: [number, number, string][] = [
        [2, 1, '#DC2626'],
        [3, 1, '#DC2626'],
        [4, 1, '#DC2626'],
        [3, 2, '#DC2626'],
        [0, 5, '#15803D'],
        [1, 5, '#15803D'],
        [2, 5, '#0284C7'],
        [3, 5, '#F59E0B'],
        [4, 5, '#F59E0B'],
        [5, 5, '#F59E0B'],
      ];
      for (const [c, r, col] of pieces) {
        const bx = 132 + c * bs;
        const by = 28 + r * bs;
        drawGiftBox(ctx, bx + bs / 2, by + bs / 2, bs - 4, col, '#FDE047');
      }
      break;
    }

    case 'carol-tiles': {
      drawCedarTable(ctx);
      ctx.fillStyle = '#FFFDF7';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(68, 10, 344, 260, 12);
      ctx.fill();
      ctx.stroke();

      for (let i = 1; i < 4; i++) {
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(68 + i * 86, 12);
        ctx.lineTo(68 + i * 86, 268);
        ctx.stroke();
      }
      // Brass strike bar
      ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
      ctx.fillRect(70, 212, 340, 32);

      const tiles: [number, number, string][] = [
        [0, 28, '#DC2626'],
        [1, 108, '#15803D'],
        [2, 52, '#0284C7'],
        [3, 168, '#D97706'],
      ];
      for (const [colIdx, ty, col] of tiles) {
        const tx = 76 + colIdx * 86;
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(tx, ty, 70, 84, 10);
        ctx.fill();
        ctx.stroke();
        drawGoldenBell(ctx, tx + 35, ty + 42, 18, 0);
      }
      break;
    }

    case 'toy-match': {
      drawFeltTable(ctx);
      const cards = [
        { r: 0, c: 0, up: false, icon: 'none' },
        { r: 0, c: 1, up: true, icon: 'bell' },
        { r: 0, c: 2, up: false, icon: 'none' },
        { r: 1, c: 0, up: true, icon: 'tree' },
        { r: 1, c: 1, up: false, icon: 'none' },
        { r: 1, c: 2, up: true, icon: 'tree' },
      ] as const;
      for (const cd of cards) {
        const cx = 74 + cd.c * 118;
        const cy = 28 + cd.r * 116;
        drawCardShell(ctx, cx, cy, 96, 102, cd.up, cd.up ? '#F59E0B' : '#7F1D1D');
        if (cd.icon === 'bell') drawGoldenBell(ctx, cx + 48, cy + 52, 24, 0);
        if (cd.icon === 'tree') drawPineTree(ctx, cx + 48, cy + 62, 1.25, true);
      }
      break;
    }

    case 'bauble-pop': {
      drawNorthPoleSky(ctx, W, H, 1.1, THUMB_STARS, { aurora: false, mountains: false });
      const topCluster: [number, number, string][] = [
        [144, 54, '#E11D48'],
        [198, 54, '#E11D48'],
        [252, 54, '#16A34A'],
        [306, 54, '#0284C7'],
        [171, 100, '#F59E0B'],
        [225, 100, '#16A34A'],
        [279, 100, '#0284C7'],
        [333, 100, '#E11D48'],
      ];
      for (const [ox, oy, col] of topCluster) {
        drawOrnamentBall(ctx, ox, oy, 24, col);
      }
      // Aiming dotted bank shot & flying bauble
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(240, 242);
      ctx.lineTo(148, 118);
      ctx.stroke();
      ctx.setLineDash([]);
      drawOrnamentBall(ctx, 186, 168, 20, '#E11D48');
      drawCandyCanePaddle(ctx, 212, 240, 56, 22, false);
      break;
    }

    case 'snowglobe-drop': {
      drawCedarTable(ctx);
      drawNorthPoleSky(ctx, W, H, 1.1, THUMB_STARS, { aurora: false, mountains: false });
      // Glass dome jar + walnut base
      ctx.fillStyle = 'rgba(224, 242, 254, 0.2)';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(136, 22, 208, 206, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(122, 224, 236, 30, 8);
      ctx.fill();
      ctx.stroke();

      drawOrnamentBall(ctx, 194, 188, 28, '#15803D');
      drawSnowmanSprite(ctx, 286, 212, 1.1, false);
      drawOrnamentBall(ctx, 238, 140, 22, '#0284C7');
      // Claw & hanging ornament
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(240, 44);
      ctx.lineTo(240, 88);
      ctx.stroke();
      ctx.setLineDash([]);
      drawOrnamentBall(ctx, 240, 54, 18, '#DC2626');
      break;
    }

    case 'elf-jetpack': {
      drawNorthPoleSky(ctx, W, H, 1.2, THUMB_STARS, {
        aurora: true,
        mountains: true,
        groundY: 226,
        moonX: 406,
        moonY: 44,
      });

      // Clean snowfield strip
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 226, W, H - 226);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(0, 226, W, 5);

      // Tesla Tinsel Zapper
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(318, 66);
      ctx.lineTo(366, 176);
      ctx.stroke();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      for (const [zx, zy] of [
        [318, 66],
        [366, 176],
      ]) {
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.arc(zx, zy, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(zx, zy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Jetpack Elf + thruster flame + bells
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(98, 134);
      ctx.lineTo(116, 134);
      ctx.lineTo(107, 182);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(96, 102, 18, 34, 6);
      ctx.fill();
      ctx.stroke();
      drawElfSprite(ctx, 126, 116, 1.38, '#DC2626');
      drawGoldenBell(ctx, 212, 82, 13, -0.1);
      drawGoldenBell(ctx, 252, 74, 13, 0.08);
      drawGoldenBell(ctx, 412, 148, 13, 0.12);
      break;
    }
  }
}

export function getGameThumbnailDataUrl(gameId: GameId): string {
  const cached = CACHE.get(gameId);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  renderScene(ctx, gameId);
  const url = canvas.toDataURL('image/png');
  CACHE.set(gameId, url);
  return url;
}
