// Bramble & Bloom — the garden itself. Pure simulation, no DOM and no
// canvas: the node tests import this file directly, and the browser loop
// drives it with tick() and endDay(). Everything random comes from the
// world's own seeded RNG, so a seed replays exactly.

import {
  CROPS, CROP_BY_KEY, DAY_SECONDS, GARDEN, SEASONS, START_COINS,
  START_SEEDS, WEATHER, WEATHER_TABLE, WEED_CHANCE, SNAIL_CHANCE,
  WATER_NEED, YEAR_DAYS, seasonOf, seasonIndexOf,
} from './config.js';
import { makeRng } from './random.js';

export const TOOLS = { plant: 'plant', water: 'water', harvest: 'harvest', clear: 'clear' };

function emptyPlot() {
  return { crop: null, growth: 0, water: 0.5, weed: false, snail: false, justWatered: 0, justPlanted: 0, justHarvested: 0 };
}

/** A fresh garden: 40 empty plots, a starter purse and starter seeds. */
export function createWorld(seed = 1) {
  const rng = makeRng(seed);
  const plots = [];
  for (let i = 0; i < GARDEN.cols * GARDEN.rows; i += 1) plots.push(emptyPlot());
  const world = {
    seed,
    rng,
    day: 1,
    timeOfDay: 0.25, // the day opens in the morning
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    basket: Object.fromEntries(CROPS.map((c) => [c.key, 0])),
    plots,
    weather: rollWeather(rng, 1),
    stats: { earned: 0, harvested: 0, planted: 0, watered: 0, weedsPulled: 0, snailsRemoved: 0 },
    gardener: {
      x: GARDEN.x + 60, y: GARDEN.y + GARDEN.rows * (GARDEN.plotH + GARDEN.gap) + 26,
      tx: GARDEN.x + 60, ty: GARDEN.y + GARDEN.rows * (GARDEN.plotH + GARDEN.gap) + 26,
      facing: 1, watering: 0, digging: 0, reaching: 0, walking: false,
    },
    tool: TOOLS.plant,
    selectedSeed: 'radish',
    dayOver: false,
    yearOver: false,
    lastSale: null, // { coins, lines: [{crop, count, each, total}] } of the last day-end sale
    events: [],
    log: [],
  };
  return world;
}

export function plotIndex(col, row) {
  return row * GARDEN.cols + col;
}

export function plotRect(col, row) {
  return {
    x: GARDEN.x + col * (GARDEN.plotW + GARDEN.gap),
    y: GARDEN.y + row * (GARDEN.plotH + GARDEN.gap),
    w: GARDEN.plotW,
    h: GARDEN.plotH,
  };
}

/** The plot under a canvas point, or null when the point is not on a bed. */
export function plotAt(world, px, py) {
  for (let row = 0; row < GARDEN.rows; row += 1) {
    for (let col = 0; col < GARDEN.cols; col += 1) {
      const r = plotRect(col, row);
      if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) {
        return { col, row, index: plotIndex(col, row), rect: r, plot: world.plots[plotIndex(col, row)] };
      }
    }
  }
  return null;
}

export function isMature(plot) {
  return plot.crop !== null && plot.growth >= 1;
}

/** Growth stage 0..3: seed, sprout, growing, mature. */
export function stageOf(plot) {
  if (plot.crop === null) return -1;
  if (plot.growth >= 1) return 3;
  if (plot.growth >= 0.66) return 2;
  if (plot.growth >= 0.3) return 1;
  return 0;
}

export function seasonName(world) {
  return seasonOf(world.day).name;
}

function rollWeather(rng, day) {
  const season = seasonOf(day);
  return rng.weighted(WEATHER_TABLE[season.key]);
}

function note(world, text) {
  world.log.push(text);
  if (world.log.length > 6) world.log.shift();
}

/** Send the gardener strolling to a canvas point. */
export function walkTo(world, x, y) {
  const g = world.gardener;
  g.tx = x;
  g.ty = y;
  g.facing = x >= g.x ? 1 : -1;
}

/** Plant the selected seed on an empty, weed-free plot. */
export function plant(world, index) {
  const plot = world.plots[index];
  const crop = CROP_BY_KEY[world.selectedSeed];
  if (plot.crop !== null) return fail(world, 'Already planted here');
  if (plot.weed) return fail(world, 'Pull the weed first');
  if (world.seeds[crop.key] <= 0) return fail(world, `No ${crop.name} seeds — buy more`);
  world.seeds[crop.key] -= 1;
  plot.crop = crop.key;
  plot.growth = 0;
  plot.justPlanted = 1;
  world.stats.planted += 1;
  world.gardener.digging = 0.5;
  const r = plotRect(index % GARDEN.cols, Math.floor(index / GARDEN.cols));
  walkTo(world, r.x + r.w / 2, r.y + r.h + 14);
  world.events.push({ type: 'plant', index });
  note(world, `Planted ${crop.name}`);
  return true;
}

/** Water a plot: its soil is soaked through, ready to grow on. */
export function water(world, index) {
  const plot = world.plots[index];
  if (plot.crop === null && !plot.weed) return fail(world, 'Nothing to water here');
  if (plot.water >= 0.99) return fail(world, 'Already soaked');
  plot.water = 1;
  plot.justWatered = 1;
  world.stats.watered += 1;
  world.gardener.watering = 0.7;
  const r = plotRect(index % GARDEN.cols, Math.floor(index / GARDEN.cols));
  walkTo(world, r.x + r.w / 2, r.y + r.h + 14);
  world.events.push({ type: 'water', index });
  return true;
}

/** Harvest a mature crop into the basket; it sells at the end of the day. */
export function harvest(world, index) {
  const plot = world.plots[index];
  if (plot.crop === null) return fail(world, 'Nothing to harvest here');
  if (!isMature(plot)) return fail(world, 'Not ripe yet — keep watering');
  const crop = CROP_BY_KEY[plot.crop];
  const season = seasonOf(world.day);
  const bonus = crop.favoured.includes(season.key);
  const count = crop.yield;
  world.basket[crop.key] += count;
  world.stats.harvested += count;
  plot.crop = null;
  plot.growth = 0;
  plot.snail = false;
  plot.justHarvested = 1;
  world.gardener.reaching = 0.5;
  const r = plotRect(index % GARDEN.cols, Math.floor(index / GARDEN.cols));
  walkTo(world, r.x + r.w / 2, r.y + r.h + 14);
  world.events.push({ type: 'harvest', index, crop: crop.key, count, bonus });
  note(world, `Harvested ${count} ${crop.name}${bonus ? ' — in season!' : ''}`);
  return true;
}

/** Pull a weed, or shoo a snail off a planted plot. */
export function clearPlot(world, index) {
  const plot = world.plots[index];
  if (plot.weed) {
    plot.weed = false;
    world.stats.weedsPulled += 1;
    world.events.push({ type: 'weed', index });
    note(world, 'Pulled a weed');
    return true;
  }
  if (plot.snail) {
    plot.snail = false;
    world.stats.snailsRemoved += 1;
    world.events.push({ type: 'snail', index });
    note(world, 'Shooed a snail away');
    return true;
  }
  return fail(world, 'Nothing to clear here');
}

/** Buy one seed of a crop, if the purse allows it. */
export function buySeed(world, key) {
  const crop = CROP_BY_KEY[key];
  if (!crop) return false;
  if (world.coins < crop.seedCost) {
    fail(world, `Need ${crop.seedCost} coins for ${crop.name} seed`);
    return false;
  }
  world.coins -= crop.seedCost;
  world.seeds[key] += 1;
  world.events.push({ type: 'buy', crop: key });
  note(world, `Bought ${crop.name} seed`);
  return true;
}

/** The sensible thing to do on a plot with one click. */
export function smartAction(world, index) {
  const plot = world.plots[index];
  if (plot.weed || plot.snail) return clearPlot(world, index);
  if (isMature(plot)) return harvest(world, index);
  if (plot.crop !== null) {
    if (plot.water < 0.99) return water(world, index);
    return fail(world, 'Watered and growing — check back tomorrow');
  }
  return plant(world, index);
}

/** The tool the player picked, applied to a plot. */
export function applyTool(world, index) {
  if (world.tool === TOOLS.water) return water(world, index);
  if (world.tool === TOOLS.harvest) return harvest(world, index);
  if (world.tool === TOOLS.clear) return clearPlot(world, index);
  return plant(world, index);
}

function fail(world, message) {
  world.events.push({ type: 'error', message });
  note(world, message);
  return false;
}

/** Value of one harvested crop, with the in-season double. */
export function salePrice(world, key, count) {
  const crop = CROP_BY_KEY[key];
  const season = seasonOf(world.day);
  const each = crop.sell * (crop.favoured.includes(season.key) ? 2 : 1);
  return each * count;
}

/**
 * Close the day: sell the basket, grow every watered crop, dry the soil,
 * roll tomorrow's weather, and let weeds and snails in. Returns the sale.
 */
export function endDay(world) {
  if (world.yearOver) return null;
  const season = seasonOf(world.day);
  const weather = WEATHER[world.weather];

  // Sell the basket.
  let coins = 0;
  const lines = [];
  for (const crop of CROPS) {
    const count = world.basket[crop.key];
    if (count <= 0) continue;
    const total = salePrice(world, crop.key, count);
    coins += total;
    lines.push({ crop: crop.key, name: crop.name, count, each: total / count, total });
    world.basket[crop.key] = 0;
  }
  world.coins += coins;
  world.stats.earned += coins;
  world.lastSale = coins > 0 ? { coins, lines } : null;

  // Grow what is wet enough; winter stalls everything but kale.
  for (const plot of world.plots) {
    if (plot.crop === null) continue;
    const crop = CROP_BY_KEY[plot.crop];
    const frozen = season.key === 'winter' && crop.key !== 'kale';
    if (!frozen && plot.water >= WATER_NEED) {
      plot.growth = Math.min(1, plot.growth + (weather.growth / crop.days));
    }
    if (plot.snail) plot.growth = Math.max(0, plot.growth - 0.2);
    plot.water = Math.max(0, plot.water - weather.dry);
    if (world.weather === 'rain') plot.water = 1;
    plot.justWatered = 0;
    plot.justPlanted = 0;
    plot.justHarvested = 0;
  }

  // Weeds on empty plots, snails on planted ones.
  for (const plot of world.plots) {
    if (plot.crop === null && !plot.weed && world.rng.chance(WEED_CHANCE)) plot.weed = true;
    else if (plot.crop !== null && !plot.snail && world.rng.chance(SNAIL_CHANCE)) plot.snail = true;
  }

  world.day += 1;
  world.timeOfDay = 0.25;
  if (world.day > YEAR_DAYS) {
    world.yearOver = true;
    world.day = YEAR_DAYS;
    world.events.push({ type: 'yearEnd' });
  } else {
    world.weather = rollWeather(world.rng, world.day);
    world.events.push({ type: 'newDay', day: world.day, weather: world.weather });
  }
  return world.lastSale;
}

/** Advance the clock; the day ends itself when its time runs out. */
export function tick(world, dt) {
  if (world.yearOver || world.dayOver) return;
  world.timeOfDay += dt / DAY_SECONDS;
  const g = world.gardener;
  const dx = g.tx - g.x;
  const dy = g.ty - g.y;
  const dist = Math.hypot(dx, dy);
  const speed = 260;
  if (dist > 4) {
    const step = Math.min(dist, speed * dt);
    g.x += (dx / dist) * step;
    g.y += (dy / dist) * step;
    g.walking = true;
    g.facing = dx >= 0 ? 1 : -1;
  } else {
    g.walking = false;
  }
  if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);
  if (g.digging > 0) g.digging = Math.max(0, g.digging - dt);
  if (g.reaching > 0) g.reaching = Math.max(0, g.reaching - dt);
  if (world.timeOfDay >= 1) {
    world.timeOfDay = 1;
    endDay(world);
  }
}

/** A short, stable summary of the whole state, for determinism checks. */
export function stateSummary(world) {
  const plots = world.plots.map((p) => [
    p.crop ?? '-', p.growth.toFixed(3), p.water.toFixed(2), p.weed ? 'w' : '', p.snail ? 's' : '',
  ].join(':')).join('|');
  return [
    `day=${world.day}`, `coins=${world.coins}`, `weather=${world.weather}`,
    `seeds=${CROPS.map((c) => world.seeds[c.key]).join(',')}`,
    `basket=${CROPS.map((c) => world.basket[c.key]).join(',')}`,
    `earned=${world.stats.earned}`, `plots=${plots}`,
  ].join('\n');
}

export { SEASONS, seasonIndexOf };
