// Bramble & Bloom — the game loop. Owns the screen (title, play, pause,
// summary), wires input to the world, turns world events into sounds and
// particles, and stages a screenshot scene when the page opens with
// ?shot=<scene>&seed=<n>: it paints that scene twice and sets
// window.__shotReady, the flag the screenshot runner waits for.

import { VIEW } from './config.js';
import {
  applyTool, buySeed, createWorld, endDay, plotRect, smartAction,
  tick as worldTick,
} from './world.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { attachInput, hitTest } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const renderer = createRenderer(canvas);
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

let world;
let screen = 'title';
let hoverPlot = -1;
let lastFrame = performance.now();

if (shotName) {
  const staged = stageShot(shotName, seed);
  world = staged.world;
  screen = staged.screen;
  if (staged.splash >= 0) {
    const r = plotRect(staged.splash % 8, Math.floor(staged.splash / 8));
    renderer.spawnDrops(r.x + r.w / 2, r.y + r.h / 2, 16);
  }
  // Paint twice, exactly as the game loop would, then signal readiness.
  renderer.render(world, screen, 1 / 60);
  renderer.update(1 / 60, world);
  renderer.render(world, screen, 1 / 60);
  window.__shotReady = true;
} else {
  world = createWorld((Date.now() % 2147483647) || 1);
  requestAnimationFrame(frame);
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (screen === 'play') {
    worldTick(world, dt);
    drainEvents();
    if (world.yearOver) screen = 'summary';
  }
  renderer.update(dt, world);
  renderer.render(world, screen, dt);
  if (screen === 'play' && hoverPlot >= 0) {
    const ctx = canvas.getContext('2d');
    const r = plotRect(hoverPlot % 8, Math.floor(hoverPlot / 8));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 10);
    ctx.stroke();
  }
  requestAnimationFrame(frame);
}

/** Turn the world's queued events into sounds, particles and floaters. */
function drainEvents() {
  for (const event of world.events.splice(0)) {
    if (event.type === 'plant') {
      audio.plant();
      const r = plotRect(event.index % 8, Math.floor(event.index / 8));
      renderer.spawnPuff(r.x + r.w / 2, r.y + r.h - 12);
    } else if (event.type === 'water') {
      audio.water();
      const r = plotRect(event.index % 8, Math.floor(event.index / 8));
      renderer.spawnDrops(r.x + r.w / 2, r.y + r.h / 2, 16);
    } else if (event.type === 'harvest') {
      audio.harvest();
      const r = plotRect(event.index % 8, Math.floor(event.index / 8));
      renderer.spawnSparkle(r.x + r.w / 2, r.y + r.h / 2);
    } else if (event.type === 'buy') {
      audio.buy();
    } else if (event.type === 'error') {
      audio.error();
    } else if (event.type === 'weed' || event.type === 'snail') {
      audio.weed();
    } else if (event.type === 'newDay') {
      audio.dayEnd();
      if (world.lastSale) {
        renderer.addFloater(`+${world.lastSale.coins}¢ at dusk`, 1060, 60, '#2f7d2f');
      }
    } else if (event.type === 'yearEnd') {
      audio.dayEnd();
    }
  }
}

function startGame() {
  audio.unlock();
  if (screen === 'title') screen = 'play';
}

function restartYear() {
  world = createWorld((Date.now() % 2147483647) || 1);
  screen = 'play';
  hoverPlot = -1;
}

function closeDay() {
  if (screen !== 'play') return;
  endDay(world);
  drainEvents();
  if (world.yearOver) screen = 'summary';
}

attachInput(canvas, {
  onHover(x, y) {
    if (screen !== 'play') { hoverPlot = -1; return; }
    const hit = hitTest(world, x, y);
    hoverPlot = hit.kind === 'plot' ? hit.index : -1;
  },
  onClick(x, y) {
    audio.unlock();
    if (screen === 'title') { startGame(); return; }
    if (screen === 'pause') { screen = 'play'; return; }
    if (screen === 'summary') return;
    const hit = hitTest(world, x, y);
    if (hit.kind === 'endDay') { audio.click(); closeDay(); return; }
    if (hit.kind === 'seed') {
      world.selectedSeed = hit.key;
      world.tool = 'plant';
      audio.click();
      return;
    }
    if (hit.kind === 'buy') { buySeed(world, hit.key); drainEvents(); return; }
    if (hit.kind === 'tool') { world.tool = hit.tool; audio.click(); return; }
    if (hit.kind === 'plot') {
      const ok = world.tool === 'plant' ? smartAction(world, hit.index) : applyTool(world, hit.index);
      if (ok) drainEvents();
      else drainEvents();
    }
  },
  onKey(action) {
    if (action === 'enter') {
      if (screen === 'title') startGame();
      else if (screen === 'summary') restartYear();
      return;
    }
    if (action === 'space') {
      if (screen === 'title') startGame();
      else closeDay();
      return;
    }
    if (action === 'pause') {
      if (screen === 'play') screen = 'pause';
      else if (screen === 'pause') screen = 'play';
      return;
    }
    if (action === 'mute') { audio.toggleMute(); return; }
    if (action === 'restart') {
      if (screen === 'summary' || screen === 'title') restartYear();
      return;
    }
    if (action.startsWith('seed:')) {
      world.selectedSeed = action.slice(5);
      world.tool = 'plant';
      return;
    }
    if (action.startsWith('tool:')) {
      world.tool = action.slice(5);
      return;
    }
  },
});

// For the browser play-test: inspect the live world from the console.
window.__game = {
  get world() { return world; },
  get screen() { return screen; },
  newYear: restartYear,
};
