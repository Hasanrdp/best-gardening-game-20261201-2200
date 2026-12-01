// Bramble & Bloom — the four screenshot scenes. Each one plays the real
// rules forward from a fresh world with a fixed seed, steered by a simple
// autopilot (clear weeds and snails, water what is dry, plant what the
// season rewards), so every frame is what a short game really looks like
// and the same seed always gives the same frame. The last staged day is
// never harvested, so ripe crops stay on screen for the camera.

import { CROPS, CROP_BY_KEY, seasonOf } from './config.js';
import { hashSeed } from './random.js';
import {
  buySeed, clearPlot, createWorld, endDay, harvest, isMature, plant,
  plotRect, smartAction, tick, water,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SUMMARY = 'summary';

/** Crops the current season pays double for, best value first. */
function favouredCrops(world) {
  const season = seasonOf(world.day);
  return [...CROPS]
    .filter((c) => c.favoured.includes(season.key))
    .sort((a, b) => (b.sell / b.days) - (a.sell / a.days));
}

/** One morning's chores: clear, water, plant — no harvesting. */
function morningChores(world, { harvestFirst }) {
  const plots = world.plots;
  for (let i = 0; i < plots.length; i += 1) {
    if (plots[i].weed || plots[i].snail) clearPlot(world, i);
  }
  if (harvestFirst) {
    for (let i = 0; i < plots.length; i += 1) {
      if (isMature(plots[i])) harvest(world, i);
    }
  }
  for (let i = 0; i < plots.length; i += 1) {
    if (plots[i].crop !== null && plots[i].water < 0.99) water(world, i);
  }
  // Top the pouch up so a couple of seeds of each crop stay in hand, then
  // plant the season's favourites first — never the last seed of a crop.
  for (const crop of CROPS) {
    while (world.seeds[crop.key] < 6 && world.coins >= crop.seedCost * 2) buySeed(world, crop.key);
  }
  const order = [...favouredCrops(world), ...CROPS];
  const seen = new Set();
  for (const crop of order) {
    if (seen.has(crop.key)) continue;
    seen.add(crop.key);
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].crop !== null || plots[i].weed) continue;
      if (world.seeds[crop.key] <= 1) break;
      world.selectedSeed = crop.key;
      plant(world, i);
    }
  }
}

/**
 * The last morning before the camera: clear, water, and pick every third
 * ripe crop into the basket — the rest stay ripe on screen, and nothing
 * new is planted, so the frame shows the garden as it grew.
 */
function finalDay(world) {
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].weed || world.plots[i].snail) clearPlot(world, i);
  }
  for (let i = 0; i < world.plots.length; i += 1) {
    if (isMature(world.plots[i]) && i % 3 === 0) harvest(world, i);
  }
  for (let i = 0; i < world.plots.length; i += 1) {
    if (world.plots[i].crop !== null && world.plots[i].water < 0.99) water(world, i);
  }
}

/** Play whole days, harvesting each morning, until the world reaches `day`. */
function playUntil(world, day) {
  while (world.day < day && !world.yearOver) {
    morningChores(world, { harvestFirst: true });
    endDay(world);
  }
}

/** Pose the gardener beside a watered plot near the garden's middle, can tilted, for the camera. */
function poseWatering(world) {
  let target = -1;
  for (let row = 1; row <= 3 && target < 0; row += 1) {
    for (let col = 3; col <= 4 && target < 0; col += 1) {
      const i = row * 8 + col;
      if (world.plots[i].crop !== null && world.plots[i].water >= 0.99) target = i;
    }
  }
  if (target < 0) {
    for (let i = 0; i < world.plots.length; i += 1) {
      if (world.plots[i].crop !== null && world.plots[i].water >= 0.99) { target = i; break; }
    }
  }
  if (target < 0) target = 0;
  const r = plotRect(target % 8, Math.floor(target / 8));
  const g = world.gardener;
  g.x = r.x + r.w / 2 + 54;
  g.y = r.y + r.h + 18;
  g.tx = g.x;
  g.ty = g.y;
  g.facing = -1;
  g.watering = 0.7;
  return target;
}

function stageSpring(world) {
  playUntil(world, 7);
  finalDay(world);
  world.timeOfDay = 0.45;
  const splash = poseWatering(world);
  return { screen: SCREEN_PLAY, splash };
}

function stageSummer(world) {
  playUntil(world, 11);
  finalDay(world);
  world.timeOfDay = 0.5;
  const splash = poseWatering(world);
  return { screen: SCREEN_PLAY, splash };
}

function stageAutumn(world) {
  playUntil(world, 19);
  finalDay(world);
  world.timeOfDay = 0.62;
  const splash = poseWatering(world);
  return { screen: SCREEN_PLAY, splash };
}

function stageWinter(world) {
  playUntil(world, 28);
  morningChores(world, { harvestFirst: true });
  endDay(world); // closes the year: the summary screen
  world.timeOfDay = 0.8;
  return { screen: SCREEN_SUMMARY, splash: -1 };
}

/**
 * Stage the named scene on a fresh world and return what to draw over it.
 * `seed` fixes the weather, weeds and snails; the scene name picks the day.
 */
export function stageShot(name, seed = 1) {
  const sceneSeed = hashSeed(`bramble-bloom:${name}:${seed}`);
  const world = createWorld(sceneSeed);
  if (name === 'summer') return { world, ...stageSummer(world) };
  if (name === 'autumn') return { world, ...stageAutumn(world) };
  if (name === 'winter') return { world, ...stageWinter(world) };
  return { world, ...stageSpring(world) };
}

// Re-exported for the node tests: the autopilot's daily routine.
export { morningChores, playUntil, smartAction, tick, CROP_BY_KEY };
