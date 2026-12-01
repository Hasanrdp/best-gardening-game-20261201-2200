// Bramble & Bloom — headless checks of the simulation (no browser, no
// canvas): planting, watering, growth, harvest, season bonuses, winter
// stall, the economy, and determinism. Run: node sim-test.mjs
// Exit 0 means every check passed.
import {
  buySeed, clearPlot, createWorld, endDay, harvest, isMature, plant,
  salePrice, stateSummary, water,
} from './game/src/world.js';
import { morningChores, playUntil } from './game/src/shots.js';
import { CROP_BY_KEY } from './game/src/config.js';

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed += 1; console.log(`  PASS ${name}`); }
  else { failed += 1; console.log(`  FAIL ${name}`); }
}
function eq(name, a, b) { check(`${name} (got ${a}, want ${b})`, a === b); }

console.log('Bramble & Bloom sim checks');

// 1. Planting takes a seed and fills the plot.
{
  const w = createWorld(11);
  w.selectedSeed = 'radish';
  const seedsBefore = w.seeds.radish;
  eq('plant succeeds', plant(w, 0), true);
  eq('seed consumed', w.seeds.radish, seedsBefore - 1);
  eq('plot holds radish', w.plots[0].crop, 'radish');
  eq('plant on planted fails', plant(w, 0), false);
}

// 2. Watering soaks the soil; a dry crop does not grow.
{
  const w = createWorld(11);
  w.selectedSeed = 'carrot';
  plant(w, 5);
  w.plots[5].water = 0;
  const growthBefore = w.plots[5].growth;
  endDay(w);
  eq('dry crop does not grow', w.plots[5].growth, growthBefore);
  water(w, 5);
  eq('water soaks soil', w.plots[5].water, 1);
  endDay(w);
  check('watered crop grows', w.plots[5].growth > 0);
}

// 3. A watered radish is ripe after two days and harvests into the basket.
{
  const w = createWorld(11);
  w.selectedSeed = 'radish';
  plant(w, 0);
  water(w, 0);
  endDay(w);
  water(w, 0);
  endDay(w);
  check('radish ripe after two watered days', isMature(w.plots[0]));
  const basketBefore = w.basket.radish;
  eq('harvest succeeds', harvest(w, 0), true);
  eq('basket gains the yield', w.basket.radish, basketBefore + CROP_BY_KEY.radish.yield);
  eq('plot empty after harvest', w.plots[0].crop, null);
  eq('harvest empty plot fails', harvest(w, 0), false);
}

// 4. In-season crops pay double at dusk.
{
  const w = createWorld(11); // day 1 is spring; radish loves spring
  eq('radish pays double in spring', salePrice(w, 'radish', 1), 12);
  eq('pumpkin pays single in spring', salePrice(w, 'pumpkin', 1), 40);
  w.basket.radish = 2;
  const coinsBefore = w.coins;
  endDay(w);
  eq('dusk sale pays the basket', w.coins, coinsBefore + 24);
  eq('basket empties at dusk', w.basket.radish, 0);
}

// 5. Winter stalls every crop but kale.
{
  const w = createWorld(11);
  w.day = 22; // winter
  w.selectedSeed = 'tomato';
  plant(w, 0);
  w.plots[0].water = 1;
  w.selectedSeed = 'kale';
  plant(w, 1);
  w.plots[1].water = 1;
  endDay(w);
  eq('tomato stalls in winter', w.plots[0].growth, 0);
  check('kale grows in winter', w.plots[1].growth > 0);
}

// 6. Buying seeds costs coins and refuses an empty purse.
{
  const w = createWorld(11);
  w.coins = 3;
  eq('buy radish seed', buySeed(w, 'radish'), true);
  eq('coins deducted', w.coins, 1);
  eq('pumpkin refused when broke', buySeed(w, 'pumpkin'), false);
}

// 7. Weeds block planting until pulled.
{
  const w = createWorld(11);
  w.plots[3].weed = true;
  w.selectedSeed = 'carrot';
  eq('weed blocks planting', plant(w, 3), false);
  eq('clear pulls the weed', clearPlot(w, 3), true);
  eq('plant works after clearing', plant(w, 3), true);
}

// 8. The same seed replays exactly.
{
  const script = (w) => {
    w.selectedSeed = 'tomato';
    plant(w, 2);
    water(w, 2);
    endDay(w);
    w.selectedSeed = 'carrot';
    plant(w, 3);
    water(w, 3);
    endDay(w);
    endDay(w);
  };
  const a = createWorld(42);
  const b = createWorld(42);
  script(a);
  script(b);
  eq('identical replay', stateSummary(a), stateSummary(b));
  const c = createWorld(43);
  script(c);
  check('another seed differs', stateSummary(a) !== stateSummary(c));
}

// 9. The autopilot plays a whole year and earns coins.
{
  const w = createWorld(7);
  playUntil(w, 28);
  morningChores(w, { harvestFirst: true });
  endDay(w);
  check('year ends', w.yearOver);
  check('autopilot earned coins', w.stats.earned > 100);
  check('autopilot harvested crops', w.stats.harvested > 10);
  check('autopilot planted seeds', w.stats.planted > 10);
  console.log(`  year totals: earned=${w.stats.earned} harvested=${w.stats.harvested} planted=${w.stats.planted}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
