// Bramble & Bloom — a gardening year. Shared tuning for the whole game:
// the garden grid, the six crops, the four seasons, the weather and the
// economy. Every number the world and the renderer need lives here, so a
// balance change is one edit, never a hunt through the drawing code.

export const VIEW = { width: 1280, height: 720 };

// The garden beds: 8 columns by 5 rows of plots, drawn left of the sidebar.
export const GARDEN = { x: 24, y: 96, cols: 8, rows: 5, plotW: 100, plotH: 112, gap: 4 };

// The year is 28 days: four seasons of seven days each.
export const DAYS_PER_SEASON = 7;
export const SEASONS = [
  { key: 'spring', name: 'Spring', color: '#7ec850', light: '#8ecf6a', sky: ['#a8d8f0', '#dff3d8'], soil: '#6b4a2f' },
  { key: 'summer', name: 'Summer', color: '#e8b93c', light: '#f2c94c', sky: ['#7ec3ee', '#fdf3c0'], soil: '#7a5233' },
  { key: 'autumn', name: 'Autumn', color: '#d97b2f', light: '#e08a3c', sky: ['#e8b98a', '#f7e3c2'], soil: '#6e4527' },
  { key: 'winter', name: 'Winter', color: '#7fa8d0', light: '#9dbfdd', sky: ['#b9cfe4', '#eef3f8'], soil: '#5d4030' },
];

// One real second is one game minute; a day lasts 75 seconds of play.
export const DAY_SECONDS = 75;

// A crop: how long it takes, what it yields, what it sells for, what its
// seed costs, and which season pays double for it. Winter is harsh: only
// kale keeps growing once the frost comes; every other crop stalls.
export const CROPS = [
  { key: 'radish',    name: 'Radish',    days: 2, yield: 2, sell: 6,  seedCost: 2, favoured: ['spring', 'autumn'], leaf: '#4da34d', fruit: '#d94f5c', height: 26 },
  { key: 'carrot',    name: 'Carrot',    days: 3, yield: 2, sell: 9,  seedCost: 3, favoured: ['spring', 'summer'], leaf: '#3f9142', fruit: '#e8822e', height: 30 },
  { key: 'tomato',    name: 'Tomato',    days: 5, yield: 3, sell: 16, seedCost: 5, favoured: ['summer'],           leaf: '#3d7d33', fruit: '#d9382b', height: 44 },
  { key: 'sunflower', name: 'Sunflower', days: 4, yield: 2, sell: 14, seedCost: 4, favoured: ['summer'],           leaf: '#4d8a3d', fruit: '#f2c230', height: 58 },
  { key: 'pumpkin',   name: 'Pumpkin',   days: 7, yield: 1, sell: 40, seedCost: 8, favoured: ['autumn'],           leaf: '#3e7d34', fruit: '#e07b1f', height: 40 },
  { key: 'kale',      name: 'Kale',      days: 4, yield: 2, sell: 12, seedCost: 4, favoured: ['winter', 'autumn'], leaf: '#4d7d6b', fruit: '#6fae8e', height: 34 },
];

export const CROP_BY_KEY = Object.fromEntries(CROPS.map((c) => [c.key, c]));

// Weather: what the sky does, how fast water dries, and how growth fares.
export const WEATHER = {
  sunny:  { name: 'Sunny',  dry: 0.35, growth: 1.0,  icon: '☀' },
  rain:   { name: 'Rain',   dry: 0.0,  growth: 1.25, icon: '☂' },
  cloudy: { name: 'Cloudy', dry: 0.25, growth: 1.0,  icon: '☁' },
  drought:{ name: 'Drought',dry: 0.7,  growth: 0.75, icon: '≋' },
  snow:   { name: 'Snow',   dry: 0.1,  growth: 0.0,  icon: '❄' },
};

// How likely each weather is, per season (weights, not percentages).
export const WEATHER_TABLE = {
  spring: [['rain', 4], ['cloudy', 3], ['sunny', 3]],
  summer: [['sunny', 5], ['drought', 2], ['cloudy', 2], ['rain', 1]],
  autumn: [['cloudy', 4], ['rain', 3], ['sunny', 3]],
  winter: [['snow', 4], ['cloudy', 4], ['sunny', 2]],
};

export const WEED_CHANCE = 0.12;   // per empty plot, per day
export const SNAIL_CHANCE = 0.08;  // per planted plot, per day
export const WATER_NEED = 0.4;     // a crop only grows on a day it is this wet
export const START_COINS = 40;
export const START_SEEDS = { radish: 4, carrot: 3, tomato: 2, sunflower: 2, pumpkin: 1, kale: 2 };
export const YEAR_DAYS = 28;

// Year-end grades, by total coins earned across the whole year. A flawless
// bot season earns a little over 5,000¢, so S stays out of easy reach.
export const GRADES = [
  { min: 4000, grade: 'S', title: 'Master Gardener' },
  { min: 3000, grade: 'A', title: 'Fine Grower' },
  { min: 2000, grade: 'B', title: 'Steady Hands' },
  { min: 1200, grade: 'C', title: 'Sprouting Talent' },
  { min: 0,    grade: 'D', title: 'Learning the Soil' },
];

export function seasonOf(day) {
  return SEASONS[Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function seasonIndexOf(day) {
  return Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}
