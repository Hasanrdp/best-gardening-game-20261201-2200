// Bramble & Bloom — mouse and keyboard. Clicks land on plots, seed rows,
// buy buttons, tool buttons and the End Day button; keys pick seeds and
// tools, Space ends the day, P pauses, M mutes, Enter starts, R restarts.

import { CROPS } from './config.js';
import { plotAt, TOOLS } from './world.js';
import { uiHitRegions } from './render.js';

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/**
 * Wire a canvas to the game. `hooks` is what the main loop owns: the
 * world, the current screen, and the actions a click or a key triggers.
 */
export function attachInput(canvas, hooks) {
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = canvasPoint(event);
    hooks.onHover(x, y);
  });

  canvas.addEventListener('click', (event) => {
    const { x, y } = canvasPoint(event);
    hooks.onClick(x, y);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key;
    if (key === ' ') { event.preventDefault(); hooks.onKey('space'); return; }
    if (key === 'Enter') { hooks.onKey('enter'); return; }
    const lower = key.toLowerCase();
    if (lower >= '1' && lower <= '6') {
      const crop = CROPS[Number(lower) - 1];
      if (crop) hooks.onKey(`seed:${crop.key}`);
      return;
    }
    if (lower === 'w') { hooks.onKey(`tool:${TOOLS.water}`); return; }
    if (lower === 'e') { hooks.onKey(`tool:${TOOLS.harvest}`); return; }
    if (lower === 'x') { hooks.onKey(`tool:${TOOLS.clear}`); return; }
    if (lower === 'q') { hooks.onKey(`tool:${TOOLS.plant}`); return; }
    if (lower === 'p' || key === 'Escape') { hooks.onKey('pause'); return; }
    if (lower === 'm') { hooks.onKey('mute'); return; }
    if (lower === 'r') { hooks.onKey('restart'); return; }
    if (lower === 'h') { hooks.onKey('help'); return; }
  });
}

/**
 * What a click at canvas point (x, y) hits: a plot, a seed row, a buy
 * button, a tool button, the End Day button, or nothing at all.
 */
export function hitTest(world, x, y) {
  const regions = uiHitRegions();
  if (inside(regions.endDay, x, y)) return { kind: 'endDay' };
  for (const { key, row, buy } of regions.seeds) {
    if (inside(buy, x, y)) return { kind: 'buy', key };
    if (inside(row, x, y)) return { kind: 'seed', key };
  }
  for (const { tool, rect } of regions.tools) {
    if (inside(rect, x, y)) return { kind: 'tool', tool };
  }
  const plot = plotAt(world, x, y);
  if (plot) return { kind: 'plot', ...plot };
  return { kind: 'none' };
}
