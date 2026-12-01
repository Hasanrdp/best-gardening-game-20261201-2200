// Bramble & Bloom — everything the eye sees. One canvas, no images, no
// fonts from the network: soil, crops at four growth stages, a gardener
// with a watering can in hand, the season calendar, the seed and harvest
// inventories, and the weather are all drawn from code, so a screenshot
// is always a real render of the game's own state.

import {
  CROPS, CROP_BY_KEY, GARDEN, GRADES, SEASONS, VIEW, WATER_NEED, WEATHER,
  seasonOf, seasonIndexOf, dayInSeason, YEAR_DAYS, DAYS_PER_SEASON,
} from './config.js';
import { isMature, plotRect, stageOf } from './world.js';

// ---- layout: where every panel lives (input.js reads the same numbers) ----
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 80 },
  garden: GARDEN,
  side: { x: 876, y: 96, w: 380 },
  calendar: { x: 876, y: 96, w: 380, h: 170 },
  seeds: { x: 876, y: 276, w: 380, h: 228 },
  basket: { x: 876, y: 510, w: 380, h: 92 },
  tools: { x: 876, y: 612, w: 380, h: 44 },
  log: { x: 876, y: 664, w: 380, h: 32 },
  hint: { x: 24, y: 692, w: 828, h: 20 },
  endDay: { x: 1136, y: 18, w: 120, h: 44 },
};
const SIDEBAR_X = LAYOUT.side.x;
const SIDEBAR_W = LAYOUT.side.w;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(255, 252, 240, 0.92)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 60, 30, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = '#5a3c1e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 12, y + 21);
  }
}

/** Hit regions the input layer uses: seed rows, buy buttons, tools, End Day. */
export function uiHitRegions() {
  const seeds = CROPS.map((c, i) => {
    const y = LAYOUT.seeds.y + 30 + i * 33;
    return {
      key: c.key, row: { x: LAYOUT.seeds.x + 8, y, w: LAYOUT.seeds.w - 16, h: 31 },
      buy: { x: LAYOUT.seeds.x + LAYOUT.seeds.w - 46, y: y + 3, w: 36, h: 25 },
    };
  });
  const tools = ['plant', 'water', 'harvest', 'clear'].map((t, i) => ({
    tool: t, rect: { x: LAYOUT.tools.x + 8 + i * 94, y: LAYOUT.tools.y + 4, w: 86, h: 36 },
  }));
  return { seeds, tools, endDay: LAYOUT.endDay };
}

// ---- crops: one recognisable drawing per crop, per growth stage ----
function drawCrop(ctx, crop, stage, cx, baseY, s) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(s, s);
  const leaf = crop.leaf;
  const fruit = crop.fruit;
  if (stage === 0) {
    // Seeds just in: three dots and the first green nubs.
    ctx.fillStyle = '#3d2c1c';
    for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(dx, -2, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 2;
    for (const dx of [-6, 4]) {
      ctx.beginPath(); ctx.moveTo(dx, -3); ctx.quadraticCurveTo(dx - 2, -9, dx - 5, -11); ctx.stroke();
    }
  } else if (stage === 1) {
    // Sprout: a tuft of small leaves.
    ctx.fillStyle = leaf;
    for (const [dx, dy, r] of [[-7, -8, 5], [0, -12, 6], [7, -8, 5]]) {
      ctx.beginPath(); ctx.ellipse(dx, dy, r, r * 1.5, dx * 0.06, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#2f6b2f';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -10); ctx.stroke();
  } else if (stage === 2) {
    // Growing: the plant's own shape, fruit still small and green.
    drawMatureShape(ctx, crop, false);
  } else {
    // Mature: full size, fruit in its ripe colour.
    drawMatureShape(ctx, crop, true);
  }
  ctx.restore();
}

function drawMatureShape(ctx, crop, ripe) {
  const leaf = crop.leaf;
  const fruit = ripe ? crop.fruit : '#7fae5a';
  ctx.strokeStyle = '#2f6b2f';
  ctx.lineWidth = 3;
  switch (crop.key) {
    case 'radish':
      ctx.fillStyle = leaf;
      for (const a of [-0.5, 0, 0.5]) {
        ctx.beginPath(); ctx.ellipse(Math.sin(a) * 10, -14 - Math.cos(a) * 4, 5, 12, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.arc(0, -4, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(-3, -7, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'carrot':
      ctx.fillStyle = leaf;
      for (const a of [-0.6, -0.2, 0.2, 0.6]) {
        ctx.beginPath(); ctx.ellipse(Math.sin(a) * 9, -16 - Math.cos(a) * 3, 4, 13, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
      break;
    case 'tomato':
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.arc(-8, -14, 11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8, -16, 12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -24, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fruit;
      for (const [dx, dy] of [[-9, -10], [9, -12], [0, -20]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 5.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'sunflower': {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -40); ctx.stroke();
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.ellipse(-8, -18, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8, -28, 8, 4, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2c230';
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * 13, -44 + Math.sin(a) * 13, 6, 3.5, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#6b4a1f';
      ctx.beginPath(); ctx.arc(0, -44, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'pumpkin':
      ctx.fillStyle = leaf;
      ctx.beginPath(); ctx.ellipse(-12, -10, 12, 7, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, -12, 12, 7, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(0, -4, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b85c14';
      ctx.lineWidth = 1.5;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath(); ctx.moveTo(dx, -15); ctx.quadraticCurveTo(dx * 1.4, -4, dx, 7); ctx.stroke();
      }
      break;
    case 'kale':
      ctx.fillStyle = leaf;
      for (const [dx, dy, r] of [[-10, -10, 9], [0, -16, 11], [10, -10, 9], [-5, -6, 8], [5, -6, 8]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#3d6b57';
      ctx.lineWidth = 1.5;
      for (const [dx, dy] of [[-10, -10], [0, -16], [10, -10]]) {
        ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx, dy + 6); ctx.stroke();
      }
      break;
    default:
      break;
  }
}

/** A small crop icon for the inventory rows and basket chips. */
export function drawCropIcon(ctx, crop, x, y, size) {
  drawCrop(ctx, crop, 3, x, y + size * 0.55, size / 58);
}

// ---- the gardener: straw hat, apron, and a watering can in hand ----
function drawGardener(ctx, g, t) {
  const bob = g.walking ? Math.sin(t * 14) * 2 : 0;
  const x = g.x;
  const y = g.y + bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.35, 1.35);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Boots and legs.
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(-9, -12, 7, 12);
  ctx.fillRect(2, -12, 7, 12);
  // Apron body.
  ctx.fillStyle = '#3f7d4e';
  rr(ctx, -13, -34, 26, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#f2e3c2';
  rr(ctx, -13, -34, 26, 9, 6);
  ctx.fill();
  // Head and straw hat.
  ctx.fillStyle = '#f0c08a';
  ctx.beginPath(); ctx.arc(0, -42, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(0, -48, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -49, 10, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c94f4f';
  ctx.fillRect(-10, -51, 20, 3);
  // Arm + the watering can, always in hand.
  const tilt = g.watering > 0 ? -0.55 : -0.08;
  const armX = g.facing * 12;
  ctx.strokeStyle = '#f0c08a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(g.facing * 8, -28); ctx.lineTo(armX, -20); ctx.stroke();
  ctx.save();
  ctx.translate(armX + g.facing * 8, -18);
  ctx.rotate(g.facing * tilt);
  ctx.fillStyle = '#5b8db8';
  rr(ctx, -2, -8, 20, 15, 4);
  ctx.fill();
  ctx.fillStyle = '#4a7396';
  ctx.fillRect(15, -6, 12, 4); // spout
  ctx.beginPath(); ctx.arc(27, -4, 3.5, 0, Math.PI * 2); ctx.fill(); // rose
  ctx.strokeStyle = '#3d5f7d';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(8, -8, 7, Math.PI, 0); ctx.stroke(); // handle
  ctx.restore();
  // Digging or reaching pose.
  if (g.digging > 0) {
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-g.facing * 10, -26); ctx.lineTo(-g.facing * 18, -8); ctx.stroke();
  }
  ctx.restore();
}

// ---- the renderer: particles, floaters and the whole frame ----
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  const floaters = [];
  let time = 0;

  function spawnDrops(x, y, n = 14) {
    for (let i = 0; i < n; i += 1) {
      particles.push({
        kind: 'drop', x: x + (Math.random() - 0.5) * 36, y: y - 6,
        vx: (Math.random() - 0.5) * 30, vy: 90 + Math.random() * 60,
        life: 0.5 + Math.random() * 0.3, max: 0.8, size: 2.5,
      });
    }
  }
  function spawnSparkle(x, y, n = 12) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60 - 30,
        life: 0.6, max: 0.6, size: 3,
      });
    }
  }
  function spawnPuff(x, y, n = 8) {
    for (let i = 0; i < n; i += 1) {
      particles.push({
        kind: 'puff', x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 20, vy: -15 - Math.random() * 20,
        life: 0.5, max: 0.5, size: 5,
      });
    }
  }
  function addFloater(text, x, y, color = '#2f6b2f') {
    floaters.push({ text, x, y, life: 1.6, max: 1.6, color });
  }

  function drawWeather(dt, world) {
    // Ambient weather: rain streaks, snowflakes, spring petals, autumn leaves.
    const w = world.weather;
    const spawnRate = w === 'rain' ? 90 : w === 'snow' ? 40 : (world.day <= 7 ? 6 : (seasonIndexOf(world.day) === 2 ? 8 : 0));
    if (Math.random() < (spawnRate * dt) / 1 && particles.length < 400) {
      const x = Math.random() * VIEW.width;
      if (w === 'rain') particles.push({ kind: 'rain', x, y: -10, vx: -30, vy: 420, life: 2, max: 2, size: 9 });
      else if (w === 'snow') particles.push({ kind: 'snow', x, y: -10, vx: -12, vy: 36, life: 8, max: 8, size: 3 });
      else if (seasonIndexOf(world.day) === 0) particles.push({ kind: 'petal', x, y: -10, vx: -16, vy: 26, life: 9, max: 9, size: 4 });
      else if (seasonIndexOf(world.day) === 2) particles.push({ kind: 'leaf', x, y: -10, vx: -20, vy: 34, life: 9, max: 9, size: 4 });
    }
  }

  function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') p.vy += 120 * dt;
      if (p.kind === 'petal' || p.kind === 'leaf') p.x += Math.sin(time * 2 + p.y * 0.05) * 12 * dt;
    }
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      f.life -= dt;
      f.y -= 22 * dt;
      if (f.life <= 0) floaters.splice(i, 1);
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      if (p.kind === 'drop') {
        ctx.fillStyle = `rgba(90, 160, 220, ${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(242, 194, 48, ${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'puff') {
        ctx.fillStyle = `rgba(120, 90, 50, ${a * 0.6})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'rain') {
        ctx.strokeStyle = `rgba(120, 170, 220, ${a * 0.8})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 3, p.y + p.size); ctx.stroke();
      } else if (p.kind === 'snow') {
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'petal') {
        ctx.fillStyle = `rgba(244, 170, 200, ${a * 0.9})`;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.6, p.y * 0.02, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'leaf') {
        ctx.fillStyle = `rgba(217, 123, 47, ${a * 0.9})`;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.6, p.y * 0.02, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const f of floaters) {
      const a = Math.max(0, Math.min(1, f.life / f.max));
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = f.color;
      ctx.globalAlpha = a;
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }
  }

  function drawBackground(world) {
    const season = seasonOf(world.day);
    const t = world.timeOfDay;
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, season.sky[0]);
    grad.addColorStop(1, season.sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun by time of day.
    const sunX = 90 + t * 1050;
    const sunY = 150 - Math.sin(t * Math.PI) * 90;
    ctx.fillStyle = '#f7d774';
    ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(247, 215, 116, 0.35)';
    ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
    // Rolling hills and a wooden fence behind the beds.
    ctx.fillStyle = season.key === 'winter' ? '#dfe9f2' : '#8fbf6a';
    ctx.beginPath(); ctx.moveTo(0, 660); ctx.quadraticCurveTo(320, 600, 640, 650);
    ctx.quadraticCurveTo(960, 695, 1280, 640); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
    ctx.fillStyle = season.key === 'winter' ? '#c9d8e6' : '#7aa958';
    ctx.beginPath(); ctx.moveTo(0, 690); ctx.quadraticCurveTo(420, 650, 800, 685);
    ctx.quadraticCurveTo(1080, 705, 1280, 675); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5a35';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(1280, 92); ctx.stroke();
    ctx.fillStyle = '#8a6a42';
    for (let x = 40; x < 1280; x += 90) ctx.fillRect(x, 74, 8, 22);
    // Evening tint as the day runs down.
    if (t > 0.72) {
      ctx.fillStyle = `rgba(30, 30, 80, ${(t - 0.72) * 0.9})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (t > 0.5) {
      ctx.fillStyle = `rgba(240, 170, 60, ${(t - 0.5) * 0.12})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawGarden(world) {
    const season = seasonOf(world.day);
    // Grass base under the beds.
    ctx.fillStyle = season.key === 'winter' ? '#d5e2ee' : '#69a84f';
    rr(ctx, GARDEN.x - 12, GARDEN.y - 12, GARDEN.cols * (GARDEN.plotW + GARDEN.gap) + 16, GARDEN.rows * (GARDEN.plotH + GARDEN.gap) + 40, 16);
    ctx.fill();
    for (let row = 0; row < GARDEN.rows; row += 1) {
      for (let col = 0; col < GARDEN.cols; col += 1) {
        const r = plotRect(col, row);
        const plot = world.plots[row * GARDEN.cols + col];
        // Soil: darker when wet, pale when dry.
        const wet = plot.water;
        const base = season.soil;
        ctx.fillStyle = base;
        rr(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.fill();
        ctx.fillStyle = `rgba(20, 10, 0, ${(1 - wet) * 0.25})`;
        rr(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.fill();
        ctx.fillStyle = `rgba(120, 180, 255, ${wet * 0.18})`;
        rr(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.fill();
        // Tilled furrows.
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 2;
        for (let fy = r.y + 16; fy < r.y + r.h - 8; fy += 18) {
          ctx.beginPath(); ctx.moveTo(r.x + 8, fy); ctx.lineTo(r.x + r.w - 8, fy); ctx.stroke();
        }
        // Thirsty marker: a droplet when a planted crop is dry.
        if (plot.crop !== null && plot.water < WATER_NEED) {
          ctx.fillStyle = '#6fb7e8';
          ctx.beginPath(); ctx.arc(r.x + r.w - 14, r.y + 14, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('!', r.x + r.w - 14, r.y + 18);
        }
        // The crop itself, at its stage — big and centred on its bed.
        if (plot.crop !== null) {
          const crop = CROP_BY_KEY[plot.crop];
          const stage = stageOf(plot);
          drawCrop(ctx, crop, stage, r.x + r.w / 2, r.y + r.h - 12, 1.5);
          if (isMature(plot)) {
            ctx.fillStyle = '#f2c230';
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('RIPE', r.x + r.w / 2, r.y + 16);
          }
        }
        // Weeds and snails.
        if (plot.weed) {
          ctx.strokeStyle = '#5d7d2e';
          ctx.lineWidth = 2.5;
          for (const dx of [-14, 0, 14]) {
            ctx.beginPath(); ctx.moveTo(r.x + r.w / 2 + dx, r.y + r.h - 12);
            ctx.quadraticCurveTo(r.x + r.w / 2 + dx - 6, r.y + r.h - 34, r.x + r.w / 2 + dx - 10, r.y + r.h - 44);
            ctx.stroke();
          }
          ctx.fillStyle = '#4d6b22';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('WEED', r.x + r.w / 2, r.y + 16);
        }
        if (plot.snail) {
          ctx.fillStyle = '#c98f5f';
          ctx.beginPath(); ctx.arc(r.x + r.w - 20, r.y + r.h - 16, 9, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#8a5a35';
          ctx.beginPath(); ctx.arc(r.x + r.w - 20, r.y + r.h - 16, 5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#5a3c1e';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(r.x + r.w - 28, r.y + r.h - 12); ctx.lineTo(r.x + r.w - 12, r.y + r.h - 12); ctx.stroke();
        }
      }
    }
  }

  function drawTopBar(world) {
    ctx.fillStyle = 'rgba(60, 40, 18, 0.88)';
    rr(ctx, 12, 8, 1256, 64, 12);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f7e9c8';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Bramble & Bloom', 28, 40);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#d8c9a3';
    ctx.fillText('a gardening year', 28, 61);
    // Season + day.
    const season = seasonOf(world.day);
    ctx.fillStyle = season.color;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${season.name} · Day ${world.day} of ${YEAR_DAYS}`, 330, 38);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`Day ${dayInSeason(world.day)} of ${DAYS_PER_SEASON} in ${season.name}`, 330, 60);
    // Day progress bar.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    rr(ctx, 620, 30, 180, 10, 5); ctx.fill();
    ctx.fillStyle = '#f2c230';
    rr(ctx, 620, 30, 180 * world.timeOfDay, 10, 5); ctx.fill();
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('daylight', 620, 60);
    // Weather.
    const w = WEATHER[world.weather];
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(w.icon, 830, 42);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#f7e9c8';
    ctx.fillText(w.name, 858, 40);
    // Coins.
    ctx.fillStyle = '#f2c230';
    ctx.beginPath(); ctx.arc(990, 34, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5a10';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('¢', 990, 39);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f7e9c8';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${world.coins}`, 1010, 42);
    // End Day button.
    const b = LAYOUT.endDay;
    ctx.fillStyle = '#e07b1f';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('End Day ⏎', b.x + b.w / 2, b.y + 28);
    ctx.textAlign = 'left';
  }

  function drawCalendar(world) {
    const p = LAYOUT.calendar;
    panel(ctx, p.x, p.y, p.w, p.h, "The season's calendar");
    const cellW = 46;
    const cellH = 26;
    const gap = 4;
    const x0 = p.x + 14;
    const y0 = p.y + 30;
    for (let s = 0; s < 4; s += 1) {
      const season = SEASONS[s];
      ctx.fillStyle = season.color;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(season.name.slice(0, 3), x0 - 2, y0 + s * (cellH + gap) + 18);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const day = s * DAYS_PER_SEASON + d + 1;
        const cx = x0 + 34 + d * (cellW + gap);
        const cy = y0 + s * (cellH + gap);
        const isToday = day === world.day;
        const isPast = day < world.day;
        ctx.fillStyle = isToday ? season.color : season.color + '55';
        rr(ctx, cx, cy, cellW, cellH, 6);
        ctx.fill();
        if (isPast) {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          rr(ctx, cx, cy, cellW, cellH, 6);
          ctx.fill();
        }
        if (isToday) {
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          rr(ctx, cx, cy, cellW, cellH, 6);
          ctx.stroke();
        }
        ctx.fillStyle = isToday ? '#fff' : '#3a2c14';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${day}`, cx + cellW / 2, cy + 18);
      }
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7a6a4a';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Harvests pay double in a crop’s favourite season.', p.x + 12, p.y + p.h - 6);
  }

  function drawSeeds(world) {
    const p = LAYOUT.seeds;
    panel(ctx, p.x, p.y, p.w, p.h, 'Seed pouch — click a row to plant it');
    const regions = uiHitRegions().seeds;
    CROPS.forEach((crop, i) => {
      const r = regions[i].row;
      const selected = world.selectedSeed === crop.key;
      ctx.fillStyle = selected ? '#f2e3b8' : (i % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0)');
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#b8860b';
        ctx.lineWidth = 2;
        rr(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.stroke();
      }
      drawCropIcon(ctx, crop, r.x + 8, r.y + 2, 26);
      ctx.fillStyle = '#3a2c14';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(crop.name, r.x + 40, r.y + 19);
      const season = seasonOf(world.day);
      const fav = crop.favoured.includes(season.key);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = fav ? '#2f7d2f' : '#7a6a4a';
      ctx.fillText(`${crop.days}d · ${crop.sell}¢${fav ? ' ×2!' : ''}`, r.x + 128, r.y + 19);
      ctx.fillStyle = '#3a2c14';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`×${world.seeds[crop.key]}`, r.x + r.w - 52, r.y + 19);
      // Buy button.
      const b = regions[i].buy;
      const afford = world.coins >= crop.seedCost;
      ctx.fillStyle = afford ? '#4d8a3d' : '#9a9a9a';
      rr(ctx, b.x, b.y, b.w, b.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`+${crop.seedCost}¢`, b.x + b.w / 2, b.y + 17);
      ctx.textAlign = 'left';
    });
  }

  function drawBasket(world) {
    const p = LAYOUT.basket;
    panel(ctx, p.x, p.y, p.w, p.h, 'Harvest basket — sells itself at dusk');
    let x = p.x + 14;
    let any = false;
    for (const crop of CROPS) {
      const count = world.basket[crop.key];
      if (count <= 0) continue;
      any = true;
      drawCropIcon(ctx, crop, x, p.y + 32, 26);
      ctx.fillStyle = '#3a2c14';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`×${count}`, x + 30, p.y + 56);
      x += 58;
    }
    if (!any) {
      ctx.fillStyle = '#7a6a4a';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('Empty — ripe crops go here, then sell at dusk.', p.x + 14, p.y + 54);
    }
    if (world.lastSale) {
      ctx.fillStyle = '#2f7d2f';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`Last dusk: +${world.lastSale.coins}¢`, p.x + p.w - 12, p.y + p.h - 10);
      ctx.textAlign = 'left';
    }
  }

  function drawTools(world) {
    const p = LAYOUT.tools;
    const regions = uiHitRegions().tools;
    const labels = { plant: '🌱 Plant', water: '💧 Water', harvest: '🧺 Pick', clear: '✂ Clear' };
    for (const { tool, rect } of regions) {
      const active = world.tool === tool;
      ctx.fillStyle = active ? '#e07b1f' : 'rgba(255, 252, 240, 0.92)';
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fill();
      ctx.strokeStyle = active ? '#b85c14' : 'rgba(90, 60, 30, 0.35)';
      ctx.lineWidth = 1.5;
      rr(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.stroke();
      ctx.fillStyle = active ? '#fff' : '#5a3c1e';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(labels[tool], rect.x + rect.w / 2, rect.y + 23);
    }
    ctx.textAlign = 'left';
  }

  function drawLog(world) {
    const p = LAYOUT.log;
    ctx.fillStyle = '#5a4a30';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = world.log.slice(-2);
    lines.forEach((line, i) => ctx.fillText(line, p.x + 4, p.y + 14 + i * 15));
  }

  function drawHint() {
    ctx.fillStyle = '#5a4a30';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Click a bed to plant, water or pick · 1–6 pick a seed · W water · Space ends the day · P pause · M sound', LAYOUT.hint.x, LAYOUT.hint.y + 13);
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(30, 45, 20, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(255, 252, 240, 0.95)';
    rr(ctx, 290, 150, 700, 420, 18);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    rr(ctx, 290, 150, 700, 420, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a5a22';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText('Bramble & Bloom', 640, 225);
    ctx.fillStyle = '#7a5a35';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('A gardening year — 28 days, four seasons, one plot of your own', 640, 262);
    ctx.fillStyle = '#3a2c14';
    ctx.font = '17px system-ui, sans-serif';
    const lines = [
      'Plant seeds, keep the soil wet, and pick each crop when it is ripe.',
      'A crop pays DOUBLE in its favourite season — but winter freezes',
      'everything except kale. Weeds sneak onto empty beds; snails nibble',
      'your crops. Earn 4,000¢ across the year to become a Master Gardener.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 310 + i * 26));
    ctx.fillStyle = '#e07b1f';
    rr(ctx, 490, 440, 300, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Start gardening ▶', 640, 474);
    ctx.fillStyle = '#7a6a4a';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Click or press Enter — mouse and keyboard, no network, no account', 640, 530);
    ctx.textAlign = 'left';
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(20, 30, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('Paused', 640, 340);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to keep gardening', 640, 380);
    ctx.textAlign = 'left';
  }

  function drawSummary(world) {
    ctx.fillStyle = 'rgba(30, 45, 20, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(255, 252, 240, 0.97)';
    rr(ctx, 340, 110, 600, 500, 18);
    ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2;
    rr(ctx, 340, 110, 600, 500, 18);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3a5a22';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('The year is done!', 640, 170);
    const grade = gradeFor(world.stats.earned);
    ctx.fillStyle = '#e07b1f';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText(`Grade ${grade.grade}`, 640, 250);
    ctx.fillStyle = '#3a2c14';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(grade.title, 640, 285);
    ctx.font = '18px system-ui, sans-serif';
    const rows = [
      `Coins earned: ${world.stats.earned}¢`,
      `Crops harvested: ${world.stats.harvested}`,
      `Seeds planted: ${world.stats.planted} · beds watered: ${world.stats.watered}`,
      `Weeds pulled: ${world.stats.weedsPulled} · snails shooed: ${world.stats.snailsRemoved}`,
    ];
    rows.forEach((row, i) => ctx.fillText(row, 640, 330 + i * 30));
    ctx.fillStyle = '#7a6a4a';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press R to plant a new year', 640, 560);
    ctx.textAlign = 'left';
  }

  function gradeFor(earned) {
    for (const g of GRADES) if (earned >= g.min) return g;
    return GRADES[GRADES.length - 1];
  }

  function render(world, screen, dt) {
    time += dt;
    drawBackground(world);
    drawGarden(world);
    drawGardener(ctx, world.gardener, time);
    drawParticles();
    drawTopBar(world);
    drawCalendar(world);
    drawSeeds(world);
    drawBasket(world);
    drawTools(world);
    drawLog(world);
    drawHint();
    if (screen === 'title') drawTitle(world);
    else if (screen === 'pause') drawPause();
    else if (screen === 'summary') drawSummary(world);
  }

  function update(dt, world) {
    drawWeather(dt, world);
    stepParticles(dt);
  }

  return {
    render, update, spawnDrops, spawnSparkle, spawnPuff, addFloater,
    get time() { return time; },
  };
}
