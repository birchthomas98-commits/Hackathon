// Asteroid Miner – basic flight mechanics
// Controls: A / D or Left / Right arrows to rotate, W or Up arrow to thrust, S or Down arrow to slow down / reverse.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// ---------- Assets ----------
const ASSET_PATHS = {
  ship: 'Assets/Ships/hero_ship_redesign.svg',
  enemy: 'Assets/Ships/enemy_ship_redesign.svg',
  copper: 'Assets/Asteroids/asteroid_copper.svg',
  crystal: 'Assets/Asteroids/asteroid_crystal.svg',
  gold: 'Assets/Asteroids/asteroid_gold.svg',
  ice: 'Assets/Asteroids/asteroid_ice.svg',
  stone: 'Assets/Asteroids/asteroid_stone.svg',
  bolt: 'Assets/Hero Ship/Weapons/blue_laser_bolt_sheet.png',
  command_hub: 'Assets/Space stations/command_hub.svg',
  dual_pad_spaceport: 'Assets/Space stations/dual_pad_spaceport.svg',
  mining_refinery: 'Assets/Space stations/mining_refinery.svg',
  radial_docking_hub: 'Assets/Space stations/radial_docking_hub.svg',
  research_outpost: 'Assets/Space stations/research_outpost.svg',
  ring_station: 'Assets/Space stations/ring_station.svg',
  heart_full: 'Assets/UI/heart_full.png',
  heart_half: 'Assets/UI/heart_half.png',
  heart_empty: 'Assets/UI/heart_empty.png',
  bubble_full: 'Assets/UI/bubble_full.png',
  bubble_half: 'Assets/UI/bubble_half.png',
  bubble_empty: 'Assets/UI/bubble_empty.png',
};
const STATION_TYPES = ['command_hub', 'dual_pad_spaceport', 'mining_refinery', 'radial_docking_hub', 'research_outpost', 'ring_station'];
const ASTEROID_TYPES = ['copper', 'crystal', 'gold', 'ice', 'stone'];

const images = {};
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load ' + src));
    img.src = encodeURI(src);
  });
}

// ---------- Settings ----------
// The hero ship sprite is 100x100. The positions below are measured on that sprite
// (in sprite pixels from its centre) and multiplied by SHIP_SCALE.
const SHIP_SCALE = 1.8;
const SHIP_SPRITE_SIZE = 100;
const SHIP_SPRITE_DRAW_WIDTH = 90; // the sprite has a few stray pixels at x = 98-99, so skip them
const TURN_ACCEL = 7.8;        // how quickly the turn builds up (radians per second squared)
const TURN_DAMPING = 2.8;      // how quickly the turn dies away; top turn speed = accel / damping
const THRUST = 420;            // pixels per second squared
const REVERSE_THRUST = 210;    // backwards thrust (half the forward thrust)
const MAX_REVERSE_SPEED = 300; // top speed going backwards, in pixels per second
const REVERSE_FLAME_X = 23.5 * SHIP_SCALE; // reverse thrusters sit on the front of the wing pods
const REVERSE_FLAME_Y = -8 * SHIP_SCALE;   // along the ship (negative = towards the nose)
const REVERSE_FLAME_LENGTH = 30; // pixels
const FLAME_COLOUR = '110, 190, 255'; // r, g, b, used for every thruster flame
const THRUST_FLAME_X = 11.5 * SHIP_SCALE;  // the two main engines
const THRUST_FLAME_Y = 38 * SHIP_SCALE;    // along the ship (positive = towards the tail)
const THRUST_FLAME_LENGTH = 48; // pixels
const DRAG = 0.35;             // gentle damping per second (ship only)
const MAX_SPEED = 750;         // ship top speed in pixels per second
const CHUNK_SIZE = 700;        // world is split into square chunks
const LOAD_CHUNKS = 3;         // chunks kept loaded around the ship
const UNLOAD_CHUNKS = 5;       // chunks further than this are discarded
const SAFE_RADIUS = 220;       // keep the start area clear of asteroids
const SHIP_RADIUS = 0.3 * SHIP_SPRITE_SIZE * SHIP_SCALE;  // collision circle for the ship
const ASTEROID_RADIUS = 0.38 * 96;            // collision circle at scale 1
const SHIP_MASS = 1.5;         // asteroid mass = scale squared
const BOUNCE = 0.5;            // 0 = stops dead, 1 = perfectly bouncy
const COLLISION_PASSES = 2;    // extra passes help with piles of asteroids

// Laser bolts (sprite sheet: 8 frames of 362x114 side by side, bolt points right)
const BOLT_FRAMES = 8;
const BOLT_FRAME_TIME = 0.09;  // seconds per animation frame
const BOLT_SCALE = 0.2;        // sprite scale (about 72px long)
const BOLT_SPEED = 1100;       // pixels per second, added to the ship's velocity
const BOLT_LIFETIME = 1.1;     // seconds before a bolt fades out
const BOLT_RADIUS = 8;         // used for hit detection against asteroids
const FIRE_INTERVAL = 0.16;    // seconds between shots while Space is held
// Mining
const HEALTH_PER_MASS = 40;    // asteroid health = mass x this (bigger rocks take longer)
const BOLT_DAMAGE = 10;        // health removed by each bolt
const FRAGMENT_SIZES = 6;          // artwork per type: <type>_01 (biggest) to <type>_06 (smallest)
const DEBRIS_SCALE = 2.5;          // sprite scale (the fragment art is 24px)
const DEBRIS_SPEED = [100, 260];   // pixels per second they fly outwards at
const DEBRIS_LIFE = [1.0, 1.8];    // seconds before a piece has fully faded
const DEBRIS_FADE_START = 0.4;     // fraction of its life before it starts fading
const DUST_COLOURS = {         // dust tint for each asteroid type (r, g, b)
  enemy: '200, 70, 90',
  copper: '200, 120, 70',
  crystal: '170, 120, 230',
  gold: '235, 195, 80',
  ice: '150, 200, 240',
  stone: '150, 145, 160',
};

// Mining laser (press 2 to select, 1 for the bolts; hold Space to fire)
const MINING_RANGE = 450;        // pixels the beam reaches
const MINING_DPS = 130;          // damage per second to an asteroid (the bolts do about 60)
const MINING_ORIGIN_OFFSET = 62; // how far ahead of the ship's centre the beam starts
const MINING_BEAM_WIDTH = 9;     // pixels, the bright part of the beam
const MINING_COLOUR = '90, 255, 170'; // r, g, b

// Resources (only these asteroid types drop them)
const RESOURCE_TYPES = ['copper', 'gold', 'crystal'];
const RESOURCE_DROP_PER_MASS = [1.5, 3.5]; // min and max drops per unit of asteroid mass
const PICKUP_ART_SIZE = 3;       // which fragment sprite is used for a pickup (0 = _01 ... 5 = _06)
const PICKUP_SCALE = 3.5;        // pickup sprite scale (the art is 24px)
const PICKUP_FLOAT_TIME = [1.5, 2.5]; // seconds they hang around before heading for the ship
const PICKUP_RAMP_TIME = 1.0;    // seconds to ease from floating to heading for the ship
const PICKUP_DRIFT_SPEED = 50;   // pixels per second they float towards the ship
const MAGNET_RANGE = 500;        // within this distance they float faster
const MAGNET_BOOST = 260;        // extra speed when right next to the ship
const COLLECT_RADIUS = 70;       // collected when this close to the ship's centre
const PICKUP_CULL_DISTANCE = 3500; // pickups left this far behind are discarded
const HUD_MARGIN = 16;           // gap between the resource counter and the screen edge

// Ship health and shields
const SHIP_MAX_HEALTH = 100;     // hull points; they don't regenerate
const SHIP_MAX_SHIELD = 60;      // shield points; damage hits the shield first
const SHIELD_REGEN_DELAY = 4;    // seconds after the last hit before the shield starts recharging
const SHIELD_REGEN_RATE = 12;    // shield points per second while recharging
const COLLISION_MIN_SPEED = 60;  // impacts slower than this (pixels per second) do no damage
const COLLISION_DAMAGE_PER_SPEED = 0.06; // damage per pixel/second above that, scaled by the rock's size
const SHIELD_RX = 46 * SHIP_SCALE; // the shield is an oval around the ship (sprite pixels x scale)
const SHIELD_RY = 58 * SHIP_SCALE;
const SHIELD_PIXEL = 4;          // size of the shield's chunky pixels on screen
const SHIELD_FLASH_TIME = 0.6;   // seconds a hit flash lasts
const SHIELD_THICKNESS = 0.05;   // thickness of the shield ring (fraction of its radius)
// Enemy ships (sprite is 100x100; gun positions are measured on it and scaled)
const ENEMY_SCALE = 1.5;
const ENEMY_SPRITE_SIZE = 100;
const ENEMY_RADIUS = 0.34 * ENEMY_SPRITE_SIZE * ENEMY_SCALE; // collision circle
const ENEMY_MASS = 2.2;            // for collisions (a medium asteroid is about 1-2)
const ENEMY_MAX_HEALTH = 60;
const ENEMY_WANDER_SPEED = 130;    // pixels per second while drifting around
const ENEMY_ATTACK_SPEED = 280;    // pixels per second while attacking you
const ENEMY_ACCEL = 350;           // how quickly they speed up and slow down
const ENEMY_TURN_SPEED = 3.0;      // radians per second
const ENEMY_SIGHT_RANGE = 700;     // they notice you inside this distance (asteroids don't block their view)
const ENEMY_LOSE_RANGE = 1200;     // an aggro enemy gives up if you stay further away than this...
const ENEMY_LOSE_TIME = 4;         // ...for this many seconds
const ENEMY_ATTACK_DISTANCE = 320; // distance they like to circle you at
const ENEMY_FIRE_RANGE = 650;
const ENEMY_FIRE_INTERVAL = 0.9;   // seconds between shots (a little random)
const ENEMY_BOLT_SPEED = 520;
const ENEMY_BOLT_LIFE = 1.6;       // seconds
const ENEMY_BOLT_DAMAGE = 8;
const ENEMY_BOLT_RADIUS = 7;
const ENEMY_GUN_SIDE = 27 * ENEMY_SCALE;     // the two wing guns
const ENEMY_GUN_FORWARD = 18 * ENEMY_SCALE;
const ENEMY_MAX_NEARBY = 2;        // how many are allowed near you at once when carrying no resources
const ENEMY_RESOURCES_PER_EXTRA = 10; // one more is allowed for every this many resources you're carrying
const ENEMY_MAX_NEARBY_CAP = 8;    // the most that will ever be allowed near you
const ENEMY_NEARBY_RANGE = 2200;
const ENEMY_SPAWN_INTERVAL = 6;    // seconds between spawn checks
const ENEMY_FIRST_SPAWN = 3;       // seconds until the first one appears
const ENEMY_SPAWN_DISTANCE = [1300, 1700]; // they appear off-screen at this distance
const ENEMY_DESPAWN_DISTANCE = 3500;       // ...and vanish if left this far behind
const EXPLOSION_PIXEL = 6;       // size of the explosion's chunky pixels on screen
const GAME_OVER_DELAY = 1.5;     // seconds after the ship explodes before the game over screen
const STATUS_ICON_SIZE = 30;     // pixels, size of each heart / shield bubble in the top-left corner
const STATUS_ICON_GAP = 4;       // pixels between icons and between the two rows
const POINTS_PER_ICON = 10;      // each heart or bubble represents this much health / shield
const TEST_KEY_DAMAGE = 20;      // TEMPORARY: damage dealt each time H is pressed

// Health bars
const SHOW_FULL_HEALTH_BARS = false; // false = only show a bar once an asteroid is damaged
const HEALTH_BAR_HEIGHT = 5;         // pixels
const HEALTH_BAR_GAP = 12;           // pixels between the asteroid's top and the bar
const HEALTH_BAR_MIN_WIDTH = 28;     // pixels, so tiny fragments still get a readable bar

const IMPACT_TIME = 0.2;       // how long the squish effect lasts (seconds)
const IMPACT_FLATTEN = 0.8;    // how much the bolt compresses along its path (0-1)
const IMPACT_SPREAD = 1.4;     // how much it widens sideways, as extra scale
const GUN_SIDE_OFFSET = 16 * SHIP_SCALE;     // bolts spawn at the tips of the two wing gun barrels
const GUN_FORWARD_OFFSET = 22 * SHIP_SCALE;  // how far ahead of the ship's centre the barrel tips are

// ---------- Input ----------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// ---------- Audio ----------
// Sounds are decoded with the Web Audio API. Browsers only allow audio after the
// first key press or click, so everything starts on that first interaction.
// If the files can't be fetched (e.g. the page was opened straight from disk), plain
// <audio> elements are used instead.
const SOUND_PATHS = {
  bolt_fire_01: 'Assets/Audio pack/bolt_fire_01.wav',
  bolt_fire_02: 'Assets/Audio pack/bolt_fire_02.wav',
  bolt_fire_03: 'Assets/Audio pack/bolt_fire_03.wav',
  enemy_bolt_fire: 'Assets/Audio pack/enemy_bolt_fire.wav',
  asteroid_break: 'Assets/Audio pack/asteroid_break.wav',
  resource_pickup: 'Assets/Audio pack/resource_pickup.wav',
  shield_hit: 'Assets/Audio pack/shield_hit.wav',
  hull_hit_collision_thud: 'Assets/Audio pack/hull_hit_collision_thud.wav',
  ship_explosion: 'Assets/Audio pack/ship_explosion.wav',
  thruster_loop: 'Assets/Audio pack/thruster_loop.wav',
  mining_laser_loop: 'Assets/Audio pack/mining_laser_loop.wav',
  ui_click: 'Assets/Audio pack/ui_click.wav',
};
const SOUND_VOLUME = {
  bolt_fire: 0.45, enemy_bolt_fire: 0.4, asteroid_break: 0.7, resource_pickup: 0.5,
  shield_hit: 0.6, hull_hit_collision_thud: 0.7, ship_explosion: 0.9, ui_click: 0.5,
  thruster_loop: 0.35, mining_laser_loop: 0.4,
};
const SOUND_HEARING_RANGE = 1400;  // pixels; sounds from further away than this are silent
const SOUND_MIN_GAP = 0.06;        // seconds, so rapid repeats of one sound don't stack up

const audio = { ctx: null, buffers: {}, elements: {}, loops: {}, lastPlayed: {}, started: false };

function startAudio() {
  if (audio.started) {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  audio.started = true;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (AudioCtx) {
    audio.ctx = new AudioCtx();
    audio.ctx.resume();
  }
  for (const [name, src] of Object.entries(SOUND_PATHS)) {
    const useElement = () => { audio.elements[name] = new Audio(encodeURI(src)); };
    if (!audio.ctx) { useElement(); continue; }
    fetch(encodeURI(src))
      .then((r) => r.arrayBuffer())
      .then((data) => new Promise((ok, fail) => audio.ctx.decodeAudioData(data, ok, fail)))
      .then((buffer) => { audio.buffers[name] = buffer; })
      .catch(useElement);
  }
}
window.addEventListener('keydown', startAudio);
window.addEventListener('pointerdown', startAudio);

function soundVolume(name) {
  return SOUND_VOLUME[name] !== undefined ? SOUND_VOLUME[name] : (SOUND_VOLUME[name.replace(/_\d+$/, '')] || 0.5);
}

// Plays a one-shot. `volume` is a multiplier on the sound's own level.
function playSound(name, volume = 1) {
  if (!audio.started || volume <= 0) return;
  const now = performance.now() / 1000;
  if (now - (audio.lastPlayed[name] || 0) < SOUND_MIN_GAP) return;
  audio.lastPlayed[name] = now;
  const level = Math.min(1, soundVolume(name) * volume);
  if (audio.buffers[name]) {
    const src = audio.ctx.createBufferSource();
    const gain = audio.ctx.createGain();
    src.buffer = audio.buffers[name];
    gain.gain.value = level;
    src.connect(gain).connect(audio.ctx.destination);
    src.start();
  } else if (audio.elements[name]) {
    const el = audio.elements[name].cloneNode();
    el.volume = level;
    el.play().catch(() => {});
  }
}

// Plays a one-shot that fades with distance from the ship.
function playSoundAt(name, x, y, volume = 1) {
  const d = Math.hypot(x - ship.x, y - ship.y);
  playSound(name, volume * Math.max(0, 1 - d / SOUND_HEARING_RANGE));
}

// Starts or stops a looping sound, fading it in and out rather than cutting.
function setLoop(name, on) {
  if (!audio.started) return;
  let loop = audio.loops[name];
  if (!loop) {
    if (!on) return;
    if (audio.buffers[name]) {
      const src = audio.ctx.createBufferSource();
      const gain = audio.ctx.createGain();
      src.buffer = audio.buffers[name];
      src.loop = true;
      gain.gain.value = 0;
      src.connect(gain).connect(audio.ctx.destination);
      src.start();
      loop = { src, gain };
    } else if (audio.elements[name]) {
      const el = audio.elements[name].cloneNode();
      el.loop = true;
      el.volume = 0;
      el.play().catch(() => {});
      loop = { el };
    } else {
      return;
    }
    audio.loops[name] = loop;
  }
  const target = on ? soundVolume(name) : 0;
  if (loop.gain) {
    loop.gain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.05);
  } else {
    loop.el.volume += (target - loop.el.volume) * 0.3;
  }
}

function updateAudio() {
  setLoop('thruster_loop', thrusting() || reversing());
  setLoop('mining_laser_loop', beam.active && !ship.dead);
}

// Clicks on the Open and Sell resources buttons make a click sound (they do nothing else yet).
const uiButtons = { open: null, sell: [], warp: null }; // screen rectangles, refreshed every frame
function inRect(r, x, y) { return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  if (gameState !== 'playing') return;
  if (uiButtons.sell.some((r) => inRect(r, x, y))) {
    playSound('ui_click');
    openStationPanel();
  } else if (inRect(uiButtons.open, x, y)) {
    playSound('ui_click');
  } else if (inRect(uiButtons.warp, x, y)) {
    warpToStation();
  }
});

let gameState = 'title'; // 'title' until Play is pressed, then 'playing'
let weapon = 'bolts'; // 'bolts' or 'mining'
window.addEventListener('keydown', (e) => {
  if (e.code === 'Digit1' || e.code === 'Numpad1') weapon = 'bolts';
  if (e.code === 'Digit2' || e.code === 'Numpad2') weapon = 'mining';
  // TEMPORARY test key: press H to damage the ship. Remove once collisions and enemies do this.
  if (e.code === 'KeyH' && !e.repeat && gameState === 'playing') damageShip(TEST_KEY_DAMAGE);
});

const left = () => !ship.dead && (keys.has('KeyA') || keys.has('ArrowLeft'));
const right = () => !ship.dead && (keys.has('KeyD') || keys.has('ArrowRight'));
const thrusting = () => !ship.dead && (keys.has('KeyW') || keys.has('ArrowUp'));
const reversing = () => !ship.dead && (keys.has('KeyS') || keys.has('ArrowDown'));
const firing = () => !ship.dead && keys.has('Space');

// ---------- Infinite asteroid field ----------
// Each chunk's asteroids are generated deterministically from its coordinates.
// Chunks near the ship are loaded and simulated; distant ones are discarded
// and regenerated fresh if the ship returns.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashChunk(cx, cy) {
  let h = Math.imul(cx, 374761393) ^ Math.imul(cy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return h ^ (h >>> 16);
}

// ---------- Space stations (scenery for now) ----------
// One region of the world may hold one station, placed deterministically so it is
// always in the same spot. Stations are rare and are not solid.
const STATION_REGION_SIZE = 3000;   // pixels per region
const STATION_CHANCE = 0.6;         // chance that a region has a station
const STATION_SCALE = 4;            // 128px art drawn at 4x
const STATION_CLEARANCE = 300;      // extra empty space around a station's edge, in pixels
const STATION_RADIUS = 64 * STATION_SCALE * 0.8 + STATION_CLEARANCE; // asteroids keep clear of this
const STATION_CLEAR_RADIUS = 1500;  // no stations this close to the starting point
const stationRegions = new Map();

// Light positions on each station's 128px art: beacons flash, windows glow.
const STATION_LIGHTS = {"command_hub":{"beacons":[[64.7,9.7],[77.5,31.5],[16.4,47.8],[105.0,78.0],[21.5,81.5],[33.5,90.5],[77.0,100.0],[72.5,104.5]],"windows":[[65.6,70.3,12,12],[65.5,44.2,14,5],[94.1,71.5,14,2],[43.3,67.0,8,3],[30.5,67.0,8,3],[95.1,51.4,11,2],[65.7,82.3,7,3],[77.0,94.5,7,2],[24.0,67.0,3,3],[33.5,86.5,4,2],[65.8,71.3,3,3],[68.5,21.5,2,2]]},"dual_pad_spaceport":{"beacons":[[53.4,1.2],[51.0,6.0],[38.5,20.5],[16.5,74.5]],"windows":[[55.5,81.6,10,15],[93.0,32.0,9,14],[25.9,70.0,11,3],[97.6,74.0,10,3],[85.9,30.4,3,10],[41.5,43.0,8,3],[54.7,18.7,8,3],[57.8,60.8,6,6],[113.6,61.5,4,8],[84.5,72.5,6,2],[65.0,59.6,5,2],[107.5,43.7,4,2],[101.8,46.5,4,2],[107.5,46.3,4,2],[10.8,58.0,3,3],[79.2,72.4,3,2]]},"mining_refinery":{"beacons":[[89.5,16.5],[111.5,49.5],[14.5,79.2],[101.5,87.5],[34.0,96.0],[87.6,99.0]],"windows":[[78.6,42.6,12,7],[46.6,83.5,14,4],[95.5,49.1,10,6],[21.9,69.2,11,3],[83.4,82.9,10,3],[77.9,52.2,11,4],[112.3,66.8,6,4],[52.6,48.7,3,9],[24.4,47.0,6,3],[35.2,69.3,7,3],[47.5,93.9,6,3],[66.8,85.5,7,2],[92.3,57.8,4,4],[48.5,30.4,8,4],[40.5,27.0,6,3]]},"radial_docking_hub":{"beacons":[[64.5,3.0],[68.0,7.0],[28.2,74.2],[68.8,101.0]],"windows":[[34.1,88.3,7,9],[99.7,29.0,7,9],[91.6,88.0,6,9],[68.0,21.5,9,2],[50.4,38.3,6,6],[75.7,38.5,6,6],[75.2,62.5,6,6],[82.6,50.4,4,4],[43.5,50.3,4,4],[18.0,57.5,7,2],[107.2,57.5,7,2],[50.4,62.4,6,6],[63.2,68.4,5,3],[63.0,32.5,5,2],[23.4,90.4,4,4],[55.0,50.5,1,8]]},"research_outpost":{"beacons":[[59.0,5.0],[37.5,15.0],[99.0,30.5],[100.5,76.5]],"windows":[[63.6,77.3,12,3],[58.5,51.0,6,3],[104.8,67.3,8,3],[28.5,53.5,8,2],[92.8,67.1,7,3],[81.5,29.5,6,2],[64.0,51.0,3,3],[85.0,40.0,5,1],[65.6,86.0,2,3],[65.4,90.8,2,3]]},"ring_station":{"beacons":[[66.6,8.8],[23.5,47.5],[14.8,62.5],[116.2,62.2],[66.5,111.5]],"windows":[[31.5,62.0,4,5],[100.5,62.0,4,5],[66.5,26.0,6,3],[66.5,98.0,6,3],[85.5,97.2,8,5],[90.6,62.4,7,3],[42.0,62.5,7,2],[46.1,28.1,8,5],[66.5,86.0,2,5],[66.7,78.4,3,4],[66.8,44.8,3,4],[82.9,62.9,3,3],[66.4,38.3,2,4],[73.0,62.0,1,7],[51.0,62.7,3,3],[66.6,34.2,2,3]]}};

function stationsInRegion(rx, ry) {
  const key = rx + ',' + ry;
  if (stationRegions.has(key)) return stationRegions.get(key);
  const rand = mulberry32(hashChunk(rx + 7919, ry - 104729));
  let list = [];
  const present = rand() < STATION_CHANCE;
  const x = (rx + 0.15 + rand() * 0.7) * STATION_REGION_SIZE;
  const y = (ry + 0.15 + rand() * 0.7) * STATION_REGION_SIZE;
  const type = STATION_TYPES[Math.floor(rand() * STATION_TYPES.length)];
  if (present && Math.hypot(x, y) > STATION_CLEAR_RADIUS) list = [{ x, y, type, scale: STATION_SCALE, radius: STATION_RADIUS }];
  stationRegions.set(key, list);
  return list;
}

const STATION_SELL_RANGE = 450;     // how close the ship must be for the sell button to appear

// The closest station to a point that is further than `minDistance` away.
function nearestStation(x, y, minDistance = 0) {
  const rx = Math.floor(x / STATION_REGION_SIZE);
  const ry = Math.floor(y / STATION_REGION_SIZE);
  for (let radius = 1; radius <= 6; radius++) {
    let best = null;
    let bestDist = Infinity;
    for (let j = -radius; j <= radius; j++) {
      for (let i = -radius; i <= radius; i++) {
        for (const st of stationsInRegion(rx + i, ry + j)) {
          const d = Math.hypot(st.x - x, st.y - y);
          if (d > minDistance && d < bestDist) { best = st; bestDist = d; }
        }
      }
    }
    // Regions further out can't hold anything closer than this once the search square is big enough.
    if (best && bestDist <= radius * STATION_REGION_SIZE) return best;
  }
  return null;
}

// Stations in the regions around a world position.
function stationsNear(x, y) {
  const rx = Math.floor(x / STATION_REGION_SIZE);
  const ry = Math.floor(y / STATION_REGION_SIZE);
  const out = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) out.push(...stationsInRegion(rx + i, ry + j));
  return out;
}

function generateChunk(cx, cy, home) {
  const rand = mulberry32(hashChunk(cx, cy));
  const count = 1 + Math.floor(rand() * 3); // 1–3 asteroids per chunk
  const asteroids = [];
  for (let i = 0; i < count; i++) {
    const x = cx * CHUNK_SIZE + rand() * CHUNK_SIZE;
    const y = cy * CHUNK_SIZE + rand() * CHUNK_SIZE;
    const scale = 0.7 + rand() * 1.1;
    const asteroid = {
      x, y,
      vx: 0, vy: 0,
      type: ASTEROID_TYPES[Math.floor(rand() * ASTEROID_TYPES.length)],
      scale,
      radius: ASTEROID_RADIUS * scale,
      mass: scale * scale,
      angle: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.6,
    };
    asteroid.health = asteroid.maxHealth = asteroid.mass * HEALTH_PER_MASS;
    asteroid.home = home; // the chunk this asteroid belongs to
    if (Math.hypot(x, y) < SAFE_RADIUS) continue;
    if (stationsNear(x, y).some((st) => Math.hypot(st.x - x, st.y - y) < st.radius + asteroid.radius)) continue;
    // Don't spawn on top of another asteroid from the same chunk.
    const overlaps = asteroids.some(
      (o) => Math.hypot(o.x - x, o.y - y) < o.radius + asteroid.radius
    );
    if (!overlaps) asteroids.push(asteroid);
  }
  return asteroids;
}

const chunks = new Map(); // "cx,cy" -> { cx, cy, asteroids }
let asteroids = [];       // flat list of every loaded asteroid

function updateChunks() {
  const scx = Math.floor(ship.x / CHUNK_SIZE);
  const scy = Math.floor(ship.y / CHUNK_SIZE);

  for (let cy = scy - LOAD_CHUNKS; cy <= scy + LOAD_CHUNKS; cy++) {
    for (let cx = scx - LOAD_CHUNKS; cx <= scx + LOAD_CHUNKS; cx++) {
      const key = cx + ',' + cy;
      if (!chunks.has(key)) {
        const chunk = { cx, cy, asteroids: [] };
        chunk.asteroids = generateChunk(cx, cy, chunk);
        chunks.set(key, chunk);
      }
    }
  }

  for (const [key, chunk] of chunks) {
    if (Math.abs(chunk.cx - scx) > UNLOAD_CHUNKS || Math.abs(chunk.cy - scy) > UNLOAD_CHUNKS) {
      chunks.delete(key);
    }
  }

  asteroids = [];
  for (const chunk of chunks.values()) asteroids.push(...chunk.asteroids);
}

// ---------- Trading and upgrades ----------
// Resources are sold at stations for credits, and credits buy upgrades. Every upgrade
// has levels 1-5. All the numbers below can be tuned.
const RESOURCE_PRICES = { copper: 8, crystal: 15, gold: 25 }; // credits per unit
const UPGRADE_MAX_LEVEL = 5;
const UPGRADE_COSTS = [100, 220, 400, 650, 1000];             // cost of levels 1 to 5

const upgrades = {
  damage: 0, fireRate: 0, mining: 0, shield: 0, recharge: 0, hull: 0, thrusters: 0, turning: 0, magnet: 0,
};
const lvl = (id) => upgrades[id];

// The effective stats, used everywhere in place of the base constants.
const boltDamage = () => BOLT_DAMAGE * (1 + 0.2 * lvl('damage'));
const fireInterval = () => FIRE_INTERVAL * (1 - 0.1 * lvl('fireRate'));
const miningDps = () => MINING_DPS * (1 + 0.2 * lvl('mining'));
const maxShield = () => SHIP_MAX_SHIELD + 20 * lvl('shield');
const shieldRegenRate = () => SHIELD_REGEN_RATE * (1 + 0.3 * lvl('recharge'));
const shieldRegenDelay = () => SHIELD_REGEN_DELAY - 0.3 * lvl('recharge');
const maxHealth = () => SHIP_MAX_HEALTH + 20 * lvl('hull');
const thrustPower = () => THRUST * (1 + 0.1 * lvl('thrusters'));
const reverseThrustPower = () => REVERSE_THRUST * (1 + 0.1 * lvl('thrusters'));
const maxSpeed = () => MAX_SPEED * (1 + 0.06 * lvl('thrusters'));
const turnAccel = () => TURN_ACCEL * (1 + 0.1 * lvl('turning'));
const magnetRange = () => MAGNET_RANGE * (1 + 0.3 * lvl('magnet'));
const collectRadius = () => COLLECT_RADIUS * (1 + 0.1 * lvl('magnet'));

// `show(level)` describes the stat at that level, so the panel can show "now -> next".
const UPGRADE_LIST = [
  { id: 'damage', name: 'Pulse Cannon damage', show: (l) => (BOLT_DAMAGE * (1 + 0.2 * l)).toFixed(0) + ' per bolt' },
  { id: 'fireRate', name: 'Fire rate', show: (l) => (1 / (FIRE_INTERVAL * (1 - 0.1 * l))).toFixed(1) + ' shots/s' },
  { id: 'mining', name: 'Mining Laser power', show: (l) => (MINING_DPS * (1 + 0.2 * l)).toFixed(0) + ' dmg/s' },
  { id: 'shield', name: 'Shield strength', show: (l) => (SHIP_MAX_SHIELD + 20 * l) + ' shield' },
  { id: 'recharge', name: 'Shield recharge', show: (l) => (SHIELD_REGEN_RATE * (1 + 0.3 * l)).toFixed(0) + '/s after ' + (SHIELD_REGEN_DELAY - 0.3 * l).toFixed(1) + 's' },
  { id: 'hull', name: 'Hull armour', show: (l) => (SHIP_MAX_HEALTH + 20 * l) + ' hull' },
  { id: 'thrusters', name: 'Thruster power', show: (l) => '+' + (l * 10) + '% thrust, +' + (l * 6) + '% top speed' },
  { id: 'turning', name: 'Turning speed', show: (l) => '+' + (l * 10) + '% turn power' },
  { id: 'magnet', name: 'Resource magnet', show: (l) => (MAGNET_RANGE * (1 + 0.3 * l)).toFixed(0) + 'px pull range' },
];

function sellResource(type, amount) {
  const n = Math.min(amount, resources[type]);
  if (n <= 0) return;
  resources[type] -= n;
  credits += n * RESOURCE_PRICES[type];
}

function sellEverything() {
  for (const type of Object.keys(RESOURCE_PRICES)) sellResource(type, resources[type]);
}

const REPAIR_COST_PER_POINT = 2; // credits for each missing point of hull

function repairCost() {
  return Math.ceil(Math.max(0, maxHealth() - ship.health) * REPAIR_COST_PER_POINT);
}

// One click restores the hull completely, for a price based on the damage.
function repairHull() {
  const cost = repairCost();
  if (cost <= 0 || credits < cost) return false;
  credits -= cost;
  ship.health = maxHealth();
  return true;
}

function buyUpgrade(id) {
  const level = upgrades[id];
  if (level >= UPGRADE_MAX_LEVEL) return false;
  const cost = UPGRADE_COSTS[level];
  if (credits < cost) return false;
  credits -= cost;
  upgrades[id]++;
  // A stronger shield or hull arrives full of the extra points.
  if (id === 'shield') ship.shield += 20;
  if (id === 'hull') ship.health += 20;
  return true;
}

// ---------- State ----------
const ship = {
  x: 0, y: 0, vx: 0, vy: 0, angle: 0, angVel: 0, // angle 0 = pointing up
  health: maxHealth(),
  shield: maxShield(),
  shieldCooldown: 0, // seconds until the shield starts recharging again
  dead: false,       // true from the moment the hull hits 0 until you respawn
  deadTime: 0,       // seconds since the ship was destroyed
};
let time = 0;
let bolts = [];
let impacts = []; // bolts squashing against an asteroid
let dust = [];    // dust clouds and specks from broken asteroids
let debris = [];  // rock fragments flying out of broken asteroids
let pickups = []; // resources floating towards the ship
let shieldHits = []; // recent hits flashing on the ship's shield
let enemies = [];     // enemy ships
let enemyBolts = [];  // red bolts fired by enemies
let enemySpawnTimer = ENEMY_FIRST_SPAWN;
const beam = { active: false, x0: 0, y0: 0, x1: 0, y1: 0, hit: null }; // the mining laser this frame
const resources = { copper: 0, gold: 0, crystal: 0 }; // what the player has collected
let credits = 0; // earned by selling resources at stations (selling is not built yet)
let fireCooldown = 0;
let reverseFiring = false; // true while the reverse thrusters are actually pushing
let nextGunSide = -1; // alternates between the left (-1) and right (1) wing

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false; // keep the pixel art crisp
}
window.addEventListener('resize', resize);

// ---------- Collisions ----------
// Called when the ship hits something. Harder hits on bigger rocks do more damage.
function shipCollision(other, impactSpeed, angle) {
  if (impactSpeed < COLLISION_MIN_SPEED) return;
  const damage = (impactSpeed - COLLISION_MIN_SPEED) * COLLISION_DAMAGE_PER_SPEED * Math.sqrt(other.mass);
  damageShip(damage, angle);
}

// Circle-vs-circle collisions that exchange momentum according to mass.
// `a` and `b` need x, y, vx, vy, radius and mass.
function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return;

  const dist = Math.sqrt(distSq) || 0.0001;
  const nx = dx / dist; // points from a to b
  const ny = dy / dist;

  const invA = 1 / a.mass;
  const invB = 1 / b.mass;
  const invSum = invA + invB;

  // Separate the pair, the lighter one moving further.
  const overlap = minDist - dist;
  a.x -= nx * overlap * (invA / invSum);
  a.y -= ny * overlap * (invA / invSum);
  b.x += nx * overlap * (invB / invSum);
  b.y += ny * overlap * (invB / invSum);

  // Exchange momentum only if they are moving towards each other.
  const relVel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (relVel >= 0) return;

  if (a === ship || b === ship) {
    // Work out which way the other body is, as seen from the ship.
    const other = a === ship ? b : a;
    const side = a === ship ? 1 : -1;
    shipCollision(other, -relVel, Math.atan2(ny * side, nx * side));
  }

  const impulse = (-(1 + BOUNCE) * relVel) / invSum;
  a.vx -= impulse * invA * nx;
  a.vy -= impulse * invA * ny;
  b.vx += impulse * invB * nx;
  b.vy += impulse * invB * ny;
}

function resolveCollisions() {
  const shipBody = ship;
  for (let pass = 0; pass < COLLISION_PASSES; pass++) {
    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      if (!shipBody.dead) collide(shipBody, a);
      for (let j = i + 1; j < asteroids.length; j++) {
        collide(a, asteroids[j]);
      }
    }

    // Enemy ships bump into you, the asteroids and each other.
    for (let k = 0; k < enemies.length; k++) {
      const e = enemies[k];
      if (e.dead) continue;
      if (!shipBody.dead) collide(shipBody, e);
      for (const a of asteroids) collide(e, a);
      for (let m = k + 1; m < enemies.length; m++) {
        if (!enemies[m].dead) collide(e, enemies[m]);
      }
    }
  }
}

// ---------- Weapons ----------
// Fires one bolt, alternating between the left and right wing.
function fireBolt() {
  playSound('bolt_fire_0' + (1 + Math.floor(Math.random() * 3)));
  const dirX = Math.sin(ship.angle);   // direction the ship is facing
  const dirY = -Math.cos(ship.angle);
  const sideX = Math.cos(ship.angle);  // points out of the ship's right wing
  const sideY = Math.sin(ship.angle);
  const side = nextGunSide;
  nextGunSide = -nextGunSide;
  bolts.push({
    x: ship.x + dirX * GUN_FORWARD_OFFSET + sideX * GUN_SIDE_OFFSET * side,
    y: ship.y + dirY * GUN_FORWARD_OFFSET + sideY * GUN_SIDE_OFFSET * side,
    vx: ship.vx + dirX * BOLT_SPEED,
    vy: ship.vy + dirY * BOLT_SPEED,
    age: 0,
  });
}

// Where along the segment (x1, y1) -> (x2, y2) it first enters the circle at
// (cx, cy) with radius r. Returns 0-1, or null if the segment misses.
function segmentCircleHit(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const fx = x1 - cx;
  const fy = y1 - cy;
  const a = dx * dx + dy * dy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0; // already inside
  if (a === 0) return null;
  const b = 2 * (fx * dx + fy * dy);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

// ---------- Ship health and shields ----------
// Everything that can hurt the ship (collisions, enemy fire) should call this.
// Damage is taken by the shield first; whatever is left goes to the hull.
// `angle` is the direction (in the world, from the ship) the hit came from; it
// decides where the shield flashes. If it's left out the flash is placed at random.
function damageShip(amount, angle = Math.random() * Math.PI * 2) {
  if (amount <= 0 || ship.health <= 0) return;

  const absorbed = Math.min(ship.shield, amount);
  ship.shield -= absorbed;
  if (absorbed > 0) {
    shieldHits.push({ angle, strength: Math.min(1, 0.5 + absorbed / 40), age: 0 });
  }
  ship.health = Math.max(0, ship.health - (amount - absorbed));
  if (absorbed > 0) playSound('shield_hit');
  if (amount - absorbed > 0) playSound('hull_hit_collision_thud');
  ship.shieldCooldown = shieldRegenDelay(); // being hit pauses the recharge

  if (ship.health <= 0) destroyShip();
}

// ---------- Destruction, game over and respawn ----------
let explosions = []; // each: { flashAge, x, y, particles }
let gameOverShown = false;
let gameOverScreen = null;

const FIRE_PALETTE = ['#ffffff', '#ffe9a0', '#ffb040', '#ff6a1e', '#c8321c', '#5a2a2a', '#2a2230'];
const HULL_PALETTE = ['#e8e4e0', '#e8e4e0', '#f08030', '#f08030', '#7a8a96', '#2a2e3a']; // matches the ship's colours
const ENEMY_HULL_PALETTE = ['#8a6a85', '#6b4f66', '#c8323c', '#c8323c', '#3b2a3c', '#ff5a5a']; // matches the enemy's colours

function destroyShip() {
  playSound('ship_explosion');
  ship.dead = true;
  ship.deadTime = 0;
  ship.vx = ship.vy = ship.angVel = 0;
  reverseFiring = false;
  keys.clear();
  spawnExplosion(ship.x, ship.y, HULL_PALETTE, 1);
}

// A pixel explosion: a flash plus fire pixels and chunks of hull in the given colours.
function spawnExplosion(x, y, hullPalette, size) {
  const px = EXPLOSION_PIXEL;
  const boom = { flashAge: 0, x, y, size, particles: [] };

  // A burst of fire pixels that cools from white to red to smoke...
  for (let i = 0; i < Math.round(90 * size); i++) {
    const dir = Math.random() * Math.PI * 2;
    const speed = (40 + Math.random() * 380) * size;
    boom.particles.push({
      kind: 'fire',
      x: x + Math.cos(dir) * Math.random() * 30 * size,
      y: y + Math.sin(dir) * Math.random() * 30 * size,
      vx: Math.cos(dir) * speed,
      vy: Math.sin(dir) * speed,
      size: px * (1 + Math.floor(Math.random() * 3)),
      life: 0.5 + Math.random() * 0.9,
      age: 0,
    });
  }
  // ...and larger pieces of hull that tumble outwards.
  for (let i = 0; i < Math.round(26 * size); i++) {
    const dir = Math.random() * Math.PI * 2;
    const speed = (60 + Math.random() * 260) * size;
    boom.particles.push({
      kind: 'hull',
      colour: hullPalette[Math.floor(Math.random() * hullPalette.length)],
      x: x + Math.cos(dir) * Math.random() * 40 * size,
      y: y + Math.sin(dir) * Math.random() * 40 * size,
      vx: Math.cos(dir) * speed,
      vy: Math.sin(dir) * speed,
      size: px * (1 + Math.floor(Math.random() * 3)),
      life: 0.9 + Math.random() * 1.0,
      age: 0,
    });
  }
  explosions.push(boom);
}

function updateExplosion(dt) {
  const slow = Math.max(0, 1 - 2.6 * dt);
  for (const boom of explosions) {
    boom.flashAge += dt;
    boom.particles = boom.particles.filter((q) => {
      q.age += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= slow;
      q.vy *= slow;
      return q.age < q.life;
    });
  }
  explosions = explosions.filter((boom) => boom.flashAge < 0.4 || boom.particles.length > 0);
}

function showGameOver() {
  gameOverShown = true;
  if (!gameOverScreen) gameOverScreen = createGameOverScreen();
  gameOverScreen.style.display = 'flex';
  void gameOverScreen.offsetWidth; // let the browser register the change so the fade-in plays
  gameOverScreen.style.opacity = '1';
}

function createGameOverScreen() {
  const font = 'ui-monospace, Menlo, Consolas, monospace';
  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', display: 'none', opacity: '0',
    flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '32px',
    background: 'rgba(5, 4, 10, 0.72)', fontFamily: font, transition: 'opacity 0.8s',
  });

  const title = document.createElement('div');
  title.textContent = 'GAME OVER';
  Object.assign(title.style, {
    fontSize: '72px', fontWeight: 'bold', letterSpacing: '0.15em',
    color: '#ff5a4a', textShadow: '5px 5px 0 #3a0f12', userSelect: 'none',
  });

  const button = document.createElement('button');
  button.textContent = 'RESPAWN';
  const idle = { background: '#1c2a44', color: '#e8f0ff', borderColor: '#8cc8ff' };
  const hover = { background: '#2e4a78', color: '#ffffff', borderColor: '#d8efff' };
  Object.assign(button.style, {
    padding: '14px 40px', fontFamily: font, fontSize: '22px', fontWeight: 'bold',
    letterSpacing: '0.15em', border: '3px solid', cursor: 'pointer',
    boxShadow: '5px 5px 0 #05040a', ...idle,
  });
  button.addEventListener('mouseenter', () => Object.assign(button.style, hover));
  button.addEventListener('mouseleave', () => Object.assign(button.style, idle));
  button.addEventListener('click', respawn);

  overlay.append(title, button);
  document.body.appendChild(overlay);
  return overlay;
}

// Back to the start with a full hull and shield. Resources you've collected are kept.
function respawn() {
  Object.assign(ship, {
    x: 0, y: 0, vx: 0, vy: 0, angle: 0, angVel: 0,
    health: maxHealth(), shield: maxShield(), shieldCooldown: 0,
    dead: false, deadTime: 0,
  });
  shieldHits = [];
  bolts = [];
  explosions = [];
  enemies = [];
  enemyBolts = [];
  enemySpawnTimer = ENEMY_FIRST_SPAWN;
  keys.clear();
  gameOverShown = false;
  if (gameOverScreen) {
    gameOverScreen.style.opacity = '0';
    gameOverScreen.style.display = 'none';
  }
  updateChunks();
}

function updateShipStatus(dt) {
  if (ship.dead) {
    ship.deadTime += dt;
    if (!gameOverShown && ship.deadTime >= GAME_OVER_DELAY) showGameOver();
    return;
  }
  shieldHits = shieldHits.filter((h) => (h.age += dt) < SHIELD_FLASH_TIME);

  if (ship.shieldCooldown > 0) {
    ship.shieldCooldown = Math.max(0, ship.shieldCooldown - dt);
  } else if (ship.shield < maxShield()) {
    ship.shield = Math.min(maxShield(), ship.shield + shieldRegenRate() * dt);
  }
}

// ---------- Enemy ships ----------
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function spawnEnemy() {
  const angle = Math.random() * Math.PI * 2;
  const dist = ENEMY_SPAWN_DISTANCE[0] + Math.random() * (ENEMY_SPAWN_DISTANCE[1] - ENEMY_SPAWN_DISTANCE[0]);
  enemies.push({
    isEnemy: true, type: 'enemy', dead: false,
    x: ship.x + Math.cos(angle) * dist,
    y: ship.y + Math.sin(angle) * dist,
    vx: 0, vy: 0,
    angle: Math.random() * Math.PI * 2, // 0 = pointing up
    radius: ENEMY_RADIUS, mass: ENEMY_MASS,
    health: ENEMY_MAX_HEALTH, maxHealth: ENEMY_MAX_HEALTH,
    aggro: false,       // true once it has spotted you
    lostTimer: 0,       // how long you've been out of its range
    wanderHeading: Math.random() * Math.PI * 2, // the way it is drifting (0 = up)
    wanderTimer: Math.random() * 2,             // time until it changes direction a little
    fireCooldown: 1,
    gunSide: 1,         // alternates between its two guns
    orbitDir: Math.random() < 0.5 ? -1 : 1, // which way it circles you
  });
}

// The more resources you carry, the more alien ships come for them. Selling brings it back down.
function enemyLimit() {
  const carried = resources.copper + resources.gold + resources.crystal;
  return Math.min(ENEMY_MAX_NEARBY_CAP, ENEMY_MAX_NEARBY + Math.floor(carried / ENEMY_RESOURCES_PER_EXTRA));
}

function updateEnemies(dt) {
  enemySpawnTimer -= dt;
  if (enemySpawnTimer <= 0) {
    enemySpawnTimer = ENEMY_SPAWN_INTERVAL;
    if (!ship.dead) {
      const nearby = enemies.filter((e) => Math.hypot(e.x - ship.x, e.y - ship.y) < ENEMY_NEARBY_RANGE).length;
      if (nearby < enemyLimit()) spawnEnemy();
    }
  }

  enemies = enemies.filter((e) => !e.dead && Math.hypot(e.x - ship.x, e.y - ship.y) < ENEMY_DESPAWN_DISTANCE);
  for (const e of enemies) updateEnemy(e, dt);
}

function updateEnemy(e, dt) {
  const dx = ship.x - e.x;
  const dy = ship.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;

  // ---- Has it spotted you (or lost you)? ----
  if (ship.dead) {
    e.aggro = false;
  } else if (!e.aggro) {
    if (dist < ENEMY_SIGHT_RANGE) {
      e.aggro = true;
      e.lostTimer = 0;
    }
  } else if (dist > ENEMY_LOSE_RANGE) {
    e.lostTimer += dt;
    if (e.lostTimer > ENEMY_LOSE_TIME) e.aggro = false;
  } else {
    e.lostTimer = 0;
  }

  let desiredX = 0;
  let desiredY = 0;
  let faceAngle = e.angle;

  if (e.aggro) {
    // Aim a little ahead of where you're going, face that way and circle you.
    const lead = Math.min(dist / ENEMY_BOLT_SPEED, 1.2) * 0.6;
    const aimX = ship.x + ship.vx * lead;
    const aimY = ship.y + ship.vy * lead;
    faceAngle = Math.atan2(aimX - e.x, -(aimY - e.y));
    e.aimX = aimX;
    e.aimY = aimY;

    const ux = -dx / dist; // from you towards the enemy
    const uy = -dy / dist;
    const rot = e.orbitDir * 0.6;
    const orbitX = ship.x + (ux * Math.cos(rot) - uy * Math.sin(rot)) * ENEMY_ATTACK_DISTANCE;
    const orbitY = ship.y + (ux * Math.sin(rot) + uy * Math.cos(rot)) * ENEMY_ATTACK_DISTANCE;
    const toX = orbitX - e.x;
    const toY = orbitY - e.y;
    const toDist = Math.hypot(toX, toY) || 1;
    const speed = Math.min(ENEMY_ATTACK_SPEED, toDist * 2);
    desiredX = (toX / toDist) * speed;
    desiredY = (toY / toDist) * speed;
  } else {
    // Wander aimlessly: keep drifting, changing direction a little every few seconds.
    e.wanderTimer -= dt;
    if (e.wanderTimer <= 0) {
      e.wanderHeading += (Math.random() - 0.5) * 2.4;
      e.wanderTimer = 1.5 + Math.random() * 2;
    }
    desiredX = Math.sin(e.wanderHeading) * ENEMY_WANDER_SPEED;
    desiredY = -Math.cos(e.wanderHeading) * ENEMY_WANDER_SPEED;
    if (Math.hypot(e.vx, e.vy) > 20) faceAngle = Math.atan2(e.vx, -e.vy);
  }

  // ---- Steer around asteroids ----
  let avoidX = 0;
  let avoidY = 0;
  for (const a of asteroids) {
    if (a.dead) continue;
    const ax = e.x - a.x;
    const ay = e.y - a.y;
    const d = Math.hypot(ax, ay) || 1;
    const safe = a.radius + e.radius + 120;
    if (d < safe) {
      const push = (1 - d / safe) * ENEMY_ATTACK_SPEED * 1.5;
      desiredX += (ax / d) * push;
      desiredY += (ay / d) * push;
      avoidX += (ax / d) * push;
      avoidY += (ay / d) * push;
    }
  }
  if (!e.aggro && Math.hypot(avoidX, avoidY) > 30) {
    e.wanderHeading = Math.atan2(avoidX, -avoidY); // head away from the rock
  }
  const desiredSpeed = Math.hypot(desiredX, desiredY);
  const maxSpeed = ENEMY_ATTACK_SPEED * 1.2;
  if (desiredSpeed > maxSpeed) {
    desiredX *= maxSpeed / desiredSpeed;
    desiredY *= maxSpeed / desiredSpeed;
  }

  // ---- Move: ease the velocity towards what it wants, and turn smoothly ----
  let dvx = desiredX - e.vx;
  let dvy = desiredY - e.vy;
  const dv = Math.hypot(dvx, dvy);
  const maxDv = ENEMY_ACCEL * dt;
  if (dv > maxDv) {
    dvx *= maxDv / dv;
    dvy *= maxDv / dv;
  }
  e.vx += dvx;
  e.vy += dvy;
  e.x += e.vx * dt;
  e.y += e.vy * dt;

  const turnLeft = wrapAngle(faceAngle - e.angle);
  const maxTurn = ENEMY_TURN_SPEED * dt;
  e.angle += Math.max(-maxTurn, Math.min(maxTurn, turnLeft * Math.min(1, 10 * dt)));

  // ---- Shoot when it is lined up on you ----
  e.fireCooldown = Math.max(0, e.fireCooldown - dt);
  if (e.aggro && !ship.dead && dist < ENEMY_FIRE_RANGE && e.fireCooldown === 0 &&
      Math.abs(wrapAngle(faceAngle - e.angle)) < 0.2) {
    fireEnemyBolt(e);
    e.fireCooldown = ENEMY_FIRE_INTERVAL * (0.8 + Math.random() * 0.4);
  }
}

function fireEnemyBolt(e) {
  playSoundAt('enemy_bolt_fire', e.x, e.y);
  const side = e.gunSide;
  e.gunSide = -e.gunSide;
  const dirX = Math.sin(e.angle);
  const dirY = -Math.cos(e.angle);
  const sideX = Math.cos(e.angle);
  const sideY = Math.sin(e.angle);
  const muzzleX = e.x + dirX * ENEMY_GUN_FORWARD + sideX * ENEMY_GUN_SIDE * side;
  const muzzleY = e.y + dirY * ENEMY_GUN_FORWARD + sideY * ENEMY_GUN_SIDE * side;

  // Shoot from the gun towards where it is aiming (never more than a little off
  // the way the ship is facing), with a small random error so it isn't perfect.
  const toAim = Math.atan2(e.aimX - muzzleX, -(e.aimY - muzzleY));
  const offFacing = Math.max(-0.25, Math.min(0.25, wrapAngle(toAim - e.angle)));
  const aim = e.angle + offFacing + (Math.random() - 0.5) * 0.07;

  enemyBolts.push({
    x: muzzleX,
    y: muzzleY,
    vx: Math.sin(aim) * ENEMY_BOLT_SPEED,
    vy: -Math.cos(aim) * ENEMY_BOLT_SPEED,
    age: 0,
  });
}

function updateEnemyBolts(dt) {
  enemyBolts = enemyBolts.filter((b) => {
    b.age += dt;
    if (b.age > ENEMY_BOLT_LIFE) return false;
    const prevX = b.x;
    const prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (!ship.dead &&
        segmentCircleHit(prevX, prevY, b.x, b.y, ship.x, ship.y, SHIP_RADIUS + ENEMY_BOLT_RADIUS) !== null) {
      damageShip(ENEMY_BOLT_DAMAGE, Math.atan2(b.y - ship.y, b.x - ship.x));
      return false;
    }
    for (const a of asteroids) {
      if (a.dead) continue;
      if (segmentCircleHit(prevX, prevY, b.x, b.y, a.x, a.y, a.radius + ENEMY_BOLT_RADIUS) !== null) return false;
    }
    return true;
  });
}

function damageEnemy(e, amount) {
  if (e.dead) return;
  e.health -= amount;
  if (!ship.dead) {
    e.aggro = true; // being shot gets its attention
    e.lostTimer = 0;
  }
  if (e.health <= 0) {
    e.dead = true;
    playSoundAt('ship_explosion', e.x, e.y);
    spawnExplosion(e.x, e.y, ENEMY_HULL_PALETTE, 0.8);
  }
}

// ---------- Mining ----------
function damageAsteroid(a, amount) {
  if (a.dead) return;
  a.health -= amount;
  if (a.health <= 0) breakAsteroid(a);
}

function breakAsteroid(a) {
  a.dead = true;
  playSoundAt('asteroid_break', a.x, a.y);
  const list = a.home.asteroids;
  const index = list.indexOf(a);
  if (index !== -1) list.splice(index, 1);

  spawnDust(a);

  spawnDebris(a);
  if (RESOURCE_TYPES.includes(a.type)) spawnResources(a);
}

// Drops a random number of resources, more from heavier asteroids.
function spawnResources(a) {
  const min = Math.max(1, Math.round(a.mass * RESOURCE_DROP_PER_MASS[0]));
  const max = Math.max(min, Math.round(a.mass * RESOURCE_DROP_PER_MASS[1]) + 1);
  const count = min + Math.floor(Math.random() * (max - min + 1));
  for (let i = 0; i < count; i++) {
    const dir = Math.random() * Math.PI * 2;
    const burst = 60 + Math.random() * 120; // a small push outwards that dies away
    pickups.push({
      type: a.type,
      x: a.x + Math.cos(dir) * a.radius * 0.3,
      y: a.y + Math.sin(dir) * a.radius * 0.3,
      burstX: a.vx * 0.5 + Math.cos(dir) * burst,
      burstY: a.vy * 0.5 + Math.sin(dir) * burst,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 6,
      floatTime: PICKUP_FLOAT_TIME[0] + Math.random() * (PICKUP_FLOAT_TIME[1] - PICKUP_FLOAT_TIME[0]),
      phase: Math.random() * Math.PI * 2,
      age: 0,
    });
  }
}

function updatePickups(dt) {
  pickups = pickups.filter((p) => {
    p.age += dt;
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const dist = Math.hypot(dx, dy) || 0.0001;

    if (dist < collectRadius() && !ship.dead) {
      resources[p.type]++;
      playSound('resource_pickup');
      return false;
    }
    if (dist > PICKUP_CULL_DISTANCE) return false;

    // At first the pickup just floats where the asteroid broke. After its float
    // time it eases into heading for the ship, a little faster the closer it gets.
    const ramp = Math.max(0, Math.min(1, (p.age - p.floatTime) / PICKUP_RAMP_TIME));
    const pull = ramp * (PICKUP_DRIFT_SPEED + MAGNET_BOOST * Math.max(0, 1 - dist / magnetRange()));
    const burstFade = Math.exp(-1.2 * p.age);
    const bob = Math.sin(p.age * 2 + p.phase) * 14 * (1 - ramp); // gentle sideways wobble
    p.x += (p.burstX * burstFade + (dx / dist) * pull + bob) * dt;
    p.y += (p.burstY * burstFade + (dy / dist) * pull + Math.cos(p.age * 1.7 + p.phase) * 14 * (1 - ramp)) * dt;
    p.angle += p.spin * dt;
    return true;
  });
}

// The asteroid splits into fragment sprites that fly outwards and fade away.
function spawnDebris(a) {
  const count = 6 + Math.round(a.scale * 3);
  const startAngle = Math.random() * Math.PI * 2;
  for (let k = 0; k < count; k++) {
    // A couple of big pieces, then a mix of everything smaller.
    const size = k < 2 ? k : 1 + Math.floor(Math.random() * (FRAGMENT_SIZES - 1));
    const dir = startAngle + (k / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
    // Smaller pieces fly a little faster than big ones.
    const speed = (DEBRIS_SPEED[0] + Math.random() * (DEBRIS_SPEED[1] - DEBRIS_SPEED[0])) * (0.8 + size * 0.08);
    debris.push({
      type: a.type,
      size,
      x: a.x + Math.cos(dir) * a.radius * 0.4,
      y: a.y + Math.sin(dir) * a.radius * 0.4,
      vx: a.vx * 0.6 + Math.cos(dir) * speed,
      vy: a.vy * 0.6 + Math.sin(dir) * speed,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 8,
      scale: DEBRIS_SCALE * (0.8 + 0.2 * Math.sqrt(a.scale)),
      life: DEBRIS_LIFE[0] + Math.random() * (DEBRIS_LIFE[1] - DEBRIS_LIFE[0]),
      age: 0,
    });
  }
}

function updateDebris(dt) {
  const slow = Math.max(0, 1 - 0.9 * dt);
  debris = debris.filter((d) => {
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= slow;
    d.vy *= slow;
    d.angle += d.spin * dt;
    return d.age < d.life;
  });
}

function spawnDust(a) {
  const colour = DUST_COLOURS[a.type] || DUST_COLOURS.stone;
  const size = Math.sqrt(a.scale);

  // Soft puffs that billow outwards and fade.
  const puffs = Math.round(8 + a.scale * 8);
  for (let i = 0; i < puffs; i++) {
    const dir = Math.random() * Math.PI * 2;
    const speed = 20 + Math.random() * 110;
    const dist = Math.random() * a.radius * 0.6;
    dust.push({
      kind: 'puff', colour,
      x: a.x + Math.cos(dir) * dist,
      y: a.y + Math.sin(dir) * dist,
      vx: a.vx * 0.5 + Math.cos(dir) * speed,
      vy: a.vy * 0.5 + Math.sin(dir) * speed,
      size: (7 + Math.random() * 10) * size,
      life: 0.6 + Math.random() * 0.6,
      age: 0,
    });
  }

  // Small bright specks that shoot out faster.
  const specks = Math.round(10 + a.scale * 8);
  for (let i = 0; i < specks; i++) {
    const dir = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 220;
    dust.push({
      kind: 'speck', colour,
      x: a.x, y: a.y,
      vx: a.vx * 0.5 + Math.cos(dir) * speed,
      vy: a.vy * 0.5 + Math.sin(dir) * speed,
      size: 2 + Math.random() * 2,
      life: 0.35 + Math.random() * 0.45,
      age: 0,
    });
  }
}

function updateDust(dt) {
  const slow = Math.max(0, 1 - 2.2 * dt);
  dust = dust.filter((d) => {
    d.age += dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= slow;
    d.vy *= slow;
    return d.age < d.life;
  });
}

// Distance along a ray (unit direction dx, dy) to the first point it enters a circle.
function rayCircleHit(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = fx * dx + fy * dy;
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : (c <= 0 ? 0 : null);
}

function updateMiningLaser(dt) {
  beam.active = weapon === 'mining' && firing();
  beam.hit = null;
  if (!beam.active) return;

  const dirX = Math.sin(ship.angle);
  const dirY = -Math.cos(ship.angle);
  beam.x0 = ship.x + dirX * MINING_ORIGIN_OFFSET;
  beam.y0 = ship.y + dirY * MINING_ORIGIN_OFFSET;

  // The beam stops at the nearest asteroid in its path.
  let reach = MINING_RANGE;
  for (const a of asteroids.concat(enemies)) {
    if (a.dead) continue;
    const t = rayCircleHit(beam.x0, beam.y0, dirX, dirY, a.x, a.y, a.radius);
    if (t !== null && t < reach) {
      reach = t;
      beam.hit = a;
    }
  }
  beam.x1 = beam.x0 + dirX * reach;
  beam.y1 = beam.y0 + dirY * reach;

  if (beam.hit) {
    const target = beam.hit;
    // Sparks of the rock's colour fly back off the contact point.
    if (Math.random() < dt * 60) {
      const colour = DUST_COLOURS[target.type] || DUST_COLOURS.stone;
      const dir = Math.atan2(-dirY, -dirX) + (Math.random() - 0.5) * 2.2;
      const speed = 80 + Math.random() * 160;
      dust.push({
        kind: 'speck', colour,
        x: beam.x1, y: beam.y1,
        vx: target.vx * 0.5 + Math.cos(dir) * speed,
        vy: target.vy * 0.5 + Math.sin(dir) * speed,
        size: 2 + Math.random() * 2,
        life: 0.2 + Math.random() * 0.25,
        age: 0,
      });
    }
    damageTarget(target, miningDps() * dt);
  }
}

function damageTarget(target, amount) {
  if (target.isEnemy) damageEnemy(target, amount);
  else damageAsteroid(target, amount);
}

function updateBolts(dt) {
  fireCooldown = Math.max(0, fireCooldown - dt);
  if (weapon === 'bolts' && firing() && fireCooldown === 0) {
    fireBolt();
    fireCooldown = fireInterval();
  }

  bolts = bolts.filter((b) => {
    b.age += dt;
    if (b.age > BOLT_LIFETIME) return false;

    const prevX = b.x;
    const prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Bolts stop when they hit an asteroid (checked along the path travelled
    // this frame so fast bolts can't skip through).
    for (const a of asteroids.concat(enemies)) {
      if (a.dead) continue;
      const t = segmentCircleHit(prevX, prevY, b.x, b.y, a.x, a.y, a.radius + BOLT_RADIUS);
      if (t === null) continue;

      // Snap the bolt's head to the asteroid's surface and start the squish.
      const hitX = prevX + (b.x - prevX) * t - a.x;
      const hitY = prevY + (b.y - prevY) * t - a.y;
      const len = Math.hypot(hitX, hitY) || 1;
      impacts.push({
        asteroid: a,
        ox: (hitX / len) * a.radius * 1.05, // offset from the asteroid's centre,
        oy: (hitY / len) * a.radius * 1.05, // so the effect moves with the rock
        angle: Math.atan2(b.vy, b.vx),
        frame: Math.floor(b.age / BOLT_FRAME_TIME) % BOLT_FRAMES,
        age: 0,
      });
      damageTarget(a, boltDamage());
      return false;
    }
    return true;
  });

  impacts = impacts.filter((i) => (i.age += dt) < IMPACT_TIME);
}

// ---------- Update ----------
function update(dt) {
  time += dt;
  updateAudio();
  updateWarp(dt);

  // The ship eases into a turn and keeps swinging for a moment after you let go.
  const turn = (right() ? 1 : 0) - (left() ? 1 : 0);
  ship.angVel += turn * turnAccel() * dt;
  ship.angVel *= Math.exp(-TURN_DAMPING * dt);
  ship.angle += ship.angVel * dt;

  if (thrusting()) {
    ship.vx += Math.sin(ship.angle) * thrustPower() * dt;
    ship.vy -= Math.cos(ship.angle) * thrustPower() * dt;
  }

  // Reverse thrust slows the ship down and then pushes it backwards, more gently
  // than forward thrust and up to a lower top speed.
  reverseFiring = false;
  if (reversing()) {
    const dirX = Math.sin(ship.angle);
    const dirY = -Math.cos(ship.angle);
    const forwardSpeed = ship.vx * dirX + ship.vy * dirY; // negative = going backwards
    const push = Math.min(reverseThrustPower() * dt, forwardSpeed + MAX_REVERSE_SPEED);
    if (push > 0) {
      ship.vx -= dirX * push;
      ship.vy -= dirY * push;
      reverseFiring = true;
    }
  }

  const damping = Math.max(0, 1 - DRAG * dt);
  ship.vx *= damping;
  ship.vy *= damping;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpeed()) {
    ship.vx *= maxSpeed() / speed;
    ship.vy *= maxSpeed() / speed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  for (const a of asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
  }

  updateEnemies(dt);
  resolveCollisions();
  updateChunks();
  updateBolts(dt);
  updateEnemyBolts(dt);
  updateMiningLaser(dt);
  updateDust(dt);
  updateDebris(dt);
  updatePickups(dt);
  updateShipStatus(dt);
  updateExplosion(dt);
}

// ---------- Draw ----------
function drawSprite(img, x, y, scale, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawHealthBars(camX, camY) {
  for (const a of asteroids.concat(enemies)) {
    if (a.dead) continue;
    if (!SHOW_FULL_HEALTH_BARS && a.health >= a.maxHealth) continue;

    const x = a.x - camX;
    const y = a.y - camY;
    const margin = a.radius * 1.5;
    if (x < -margin || x > window.innerWidth + margin ||
        y < -margin || y > window.innerHeight + margin) continue;

    const fraction = Math.max(0, a.health / a.maxHealth);
    const width = Math.max(HEALTH_BAR_MIN_WIDTH, a.radius * 1.8);
    const left = Math.round(x - width / 2);
    const top = Math.round(y - a.radius - HEALTH_BAR_GAP - HEALTH_BAR_HEIGHT);

    // Dark backing with a thin border, then the coloured fill (green -> red).
    ctx.fillStyle = 'rgba(5, 4, 10, 0.75)';
    ctx.fillRect(left - 1, top - 1, width + 2, HEALTH_BAR_HEIGHT + 2);
    ctx.fillStyle = 'hsl(' + Math.round(fraction * 120) + ', 85%, 55%)';
    ctx.fillRect(left, top, Math.round(width * fraction), HEALTH_BAR_HEIGHT);
  }
}

function drawDebris(camX, camY) {
  for (const d of debris) {
    const p = d.age / d.life;
    const fade = p < DEBRIS_FADE_START ? 1 : 1 - (p - DEBRIS_FADE_START) / (1 - DEBRIS_FADE_START);
    ctx.globalAlpha = Math.max(0, fade);
    drawSprite(images.fragments[d.type][d.size], d.x - camX, d.y - camY, d.scale, d.angle);
  }
  ctx.globalAlpha = 1;
}

function drawMiningBeam(camX, camY) {
  if (!beam.active) return;
  const x0 = beam.x0 - camX;
  const y0 = beam.y0 - camY;
  const x1 = beam.x1 - camX;
  const y1 = beam.y1 - camY;
  const flicker = 1 + 0.15 * Math.sin(time * 45) + 0.1 * Math.sin(time * 77);
  const fadeEnd = beam.hit ? 1 : 0; // a beam hitting nothing fades out at its tip

  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, 'rgba(' + MINING_COLOUR + ', 1)');
  gradient.addColorStop(1, 'rgba(' + MINING_COLOUR + ', ' + (fadeEnd ? 1 : 0.1) + ')');

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Soft outer glow, then the main beam, then a white-hot core.
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = gradient;
  ctx.lineWidth = MINING_BEAM_WIDTH * 3.2 * flicker;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

  ctx.globalAlpha = 0.7;
  ctx.lineWidth = MINING_BEAM_WIDTH * flicker;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = 'rgba(235, 255, 245, ' + (fadeEnd ? 1 : 0.5) + ')';
  ctx.lineWidth = MINING_BEAM_WIDTH * 0.35;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

  // A bright flare where the beam is cutting into the rock.
  if (beam.hit) {
    const r = MINING_BEAM_WIDTH * 1.8 * flicker;
    const glow = ctx.createRadialGradient(x1, y1, 0, x1, y1, r * 2);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    glow.addColorStop(0.35, 'rgba(' + MINING_COLOUR + ', 0.6)');
    glow.addColorStop(1, 'rgba(' + MINING_COLOUR + ', 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x1, y1, r * 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// One flickering teardrop flame. `dir` is -1 for a flame pointing towards the nose,
// 1 for one pointing towards the tail. Drawn in the ship's rotated coordinates.
function drawFlame(x, baseY, length, dir, flicker) {
  const len = length * flicker;
  // Wide soft glow, then a narrower bright flame.
  [[1.9, 0.3], [1, 0.95]].forEach(([widthScale, alpha]) => {
    const halfW = 5.5 * widthScale;
    const gradient = ctx.createLinearGradient(0, baseY, 0, baseY + dir * len);
    gradient.addColorStop(0, 'rgba(235, 248, 255, ' + alpha + ')');
    gradient.addColorStop(0.35, 'rgba(' + FLAME_COLOUR + ', ' + alpha * 0.85 + ')');
    gradient.addColorStop(1, 'rgba(' + FLAME_COLOUR + ', 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x - halfW, baseY);
    ctx.quadraticCurveTo(x - halfW * 0.9, baseY + dir * len * 0.55, x, baseY + dir * len);
    ctx.quadraticCurveTo(x + halfW * 0.9, baseY + dir * len * 0.55, x + halfW, baseY);
    ctx.closePath();
    ctx.fill();
  });
}

// Thruster flames: from the rear engines when thrusting forwards, and from the
// wings (pointing forwards) when the reverse thrust is pushing.
function drawThrusterFlames(cx, cy) {
  const forward = thrusting();
  if (!forward && !reverseFiring) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ship.angle);
  ctx.globalCompositeOperation = 'lighter';

  [-1, 1].forEach((side, i) => {
    const flicker = 1 + 0.18 * Math.sin(time * 55 + i * 2) + 0.12 * Math.sin(time * 91 + i);
    if (forward) {
      drawFlame(side * THRUST_FLAME_X, THRUST_FLAME_Y, THRUST_FLAME_LENGTH, 1, flicker);
    }
    if (reverseFiring) {
      drawFlame(side * REVERSE_FLAME_X, REVERSE_FLAME_Y, REVERSE_FLAME_LENGTH, -1, flicker);
    }
  });
  ctx.restore();
}

function drawEnemies(camX, camY) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const e of enemies) {
    const x = e.x - camX;
    const y = e.y - camY;
    const margin = e.radius * 2;
    if (x < -margin || x > w + margin || y < -margin || y > h + margin) continue;
    drawSprite(images.enemy, x, y, ENEMY_SCALE, e.angle);
  }
}

// Red bolts: a glowing streak trailing behind the bolt's head.
function drawEnemyBolts(camX, camY) {
  if (enemyBolts.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const b of enemyBolts) {
    const speed = Math.hypot(b.vx, b.vy);
    const tailX = b.x - (b.vx / speed) * 34 - camX;
    const tailY = b.y - (b.vy / speed) * 34 - camY;
    const headX = b.x - camX;
    const headY = b.y - camY;
    const layers = [[14, 0.22, '255, 60, 60'], [7, 0.8, '255, 90, 70'], [3, 1, '255, 235, 225']];
    for (const [width, alpha, colour] of layers) {
      ctx.strokeStyle = 'rgba(' + colour + ', ' + alpha + ')';
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(headX, headY);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPickups(camX, camY) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const p of pickups) {
    const x = p.x - camX;
    const y = p.y - camY;
    if (x < -40 || x > w + 40 || y < -40 || y > h + 40) continue;
    drawSprite(images.fragments[p.type][PICKUP_ART_SIZE], x, y, PICKUP_SCALE, p.angle);
  }
}

// Resource counter in the top-right corner.
// Top-right: credits and resources, with an Open (inventory) button beneath.
const HUD_PANEL_WIDTH = 200;
function drawHud() {
  const rows = [
    ['Credits', credits],
    ['Copper', resources.copper],
    ['Crystals', resources.crystal],
    ['Gold', resources.gold],
  ];
  const rowH = 30;
  const pad = 14;
  const panelW = HUD_PANEL_WIDTH;
  const panelH = rows.length * rowH + pad * 2 - 6;
  const left = window.innerWidth - HUD_MARGIN - panelW;
  const top = HUD_MARGIN;

  ctx.save();
  ctx.fillStyle = 'rgba(5, 4, 10, 0.65)';
  ctx.fillRect(left, top, panelW, panelH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, top + 0.5, panelW - 1, panelH - 1);

  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], i) => {
    const cy = top + pad + rowH * i + rowH / 2 - 3;
    ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(232, 240, 255, 0.7)';
    ctx.fillText(label, left + pad, cy);
    ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8f0ff';
    ctx.fillText(String(value), left + panelW - pad, cy + 1);
  });

  // Open button (opens the inventory once that exists).
  const btnH = 44;
  const btnTop = top + panelH + 10;
  uiButtons.open = { x: left, y: btnTop, w: panelW, h: btnH };
  ctx.fillStyle = 'rgba(5, 4, 10, 0.65)';
  ctx.fillRect(left, btnTop, panelW, btnH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.strokeRect(left + 0.5, btnTop + 0.5, panelW - 1, btnH - 1);
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f0ff';
  ctx.fillText('Open', left + panelW / 2, btnTop + btnH / 2 + 1);
  ctx.restore();
}

// Shield bubbles (top row) and hull hearts (row below) in the top-left corner.
function drawStatusRow(prefix, value, max, top) {
  // Up to 10 icons; beyond 100 points each icon is worth more so the row stays the same size.
  const count = Math.min(10, Math.ceil(max / POINTS_PER_ICON));
  const perIcon = max / count;
  for (let i = 0; i < count; i++) {
    const r = (value - i * perIcon) / perIcon;
    const state = r >= 0.75 ? 'full' : (r > 0 ? 'half' : 'empty');
    const img = images[prefix + '_' + state];
    ctx.drawImage(img, HUD_MARGIN + i * (STATUS_ICON_SIZE + STATUS_ICON_GAP), top, STATUS_ICON_SIZE, STATUS_ICON_SIZE);
  }
}

function drawStatusBars() {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  drawStatusRow('bubble', ship.shield, maxShield(), HUD_MARGIN);
  drawStatusRow('heart', ship.health, maxHealth(), HUD_MARGIN + STATUS_ICON_SIZE + STATUS_ICON_GAP);
  ctx.restore();
}

// Shows which weapon is selected (keys 1 and 2) along the bottom of the screen.
function drawWeaponSelector() {
  const options = [['bolts', '1', ['Pulse', 'Cannon']], ['mining', '2', ['Mining', 'Laser']], ['warp', '3', ['Warp to', 'Station']]];
  const size = 88;
  const gap = 16;
  const totalW = options.length * size + (options.length - 1) * gap;
  const top = window.innerHeight - HUD_MARGIN - size;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  options.forEach(([name, key, lines], i) => {
    const left = Math.round((window.innerWidth - totalW) / 2 + i * (size + gap));
    const isWarp = name === 'warp';
    if (isWarp) uiButtons.warp = { x: left, y: top, w: size, h: size };
    const active = isWarp ? performance.now() < warpFlashUntil : weapon === name;
    ctx.fillStyle = active ? 'rgba(40, 70, 110, 0.75)' : 'rgba(5, 4, 10, 0.6)';
    ctx.fillRect(left, top, size, size);
    ctx.strokeStyle = active ? 'rgba(140, 200, 255, 0.9)' : 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(left + 0.5, top + 0.5, size - 1, size - 1);
    ctx.fillStyle = active ? 'rgba(255, 255, 255, 0.8)' : 'rgba(232, 240, 255, 0.4)';
    ctx.font = 'bold 11px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('[' + key + ']', left + size / 2, top + 14);
    ctx.fillStyle = active ? '#ffffff' : 'rgba(232, 240, 255, 0.55)';
    ctx.font = 'bold 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(lines[0], left + size / 2, top + size / 2 + 4);
    ctx.fillText(lines[1], left + size / 2, top + size / 2 + 21);
  });
  ctx.restore();
}

function drawDust(camX, camY) {
  for (const d of dust) {
    const p = d.age / d.life;
    const x = d.x - camX;
    const y = d.y - camY;
    if (d.kind === 'puff') {
      ctx.fillStyle = 'rgba(' + d.colour + ', ' + (0.5 * (1 - p)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(x, y, d.size * (1 + p * 1.2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(' + d.colour + ', ' + (1 - p).toFixed(3) + ')';
      ctx.fillRect(x - d.size / 2, y - d.size / 2, d.size, d.size);
    }
  }
}

function drawStationLights(st, sx, sy) {
  const lights = STATION_LIGHTS[st.type];
  if (!lights) return;
  const u = st.scale;
  const offset = st.x * 0.0013;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;

  // Windows and panels: a warm glow that pulses gently, each at its own pace.
  lights.windows.forEach((w, j) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * (1.1 + (j % 4) * 0.35) + j * 1.9 + offset * 7);
    const wx = sx + (w[0] - 64) * u;
    const wy = sy + (w[1] - 64) * u;
    const ww = w[2] * u;
    const wh = w[3] * u;
    ctx.fillStyle = 'rgba(255, 200, 110, ' + (0.12 + 0.28 * pulse).toFixed(3) + ')';
    ctx.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    ctx.fillStyle = 'rgba(255, 170, 70, ' + (0.04 + 0.06 * pulse).toFixed(3) + ')';
    ctx.fillRect(wx - ww / 2 - 4, wy - wh / 2 - 4, ww + 8, wh + 8);
  });

  // Beacons on the tips: sharp red-orange flashes with a soft glow, out of step with each other.
  lights.beacons.forEach((b, i) => {
    const period = 1.5 + (i % 3) * 0.4;
    const t = (((time / period) + i * 0.29 + offset) % 1 + 1) % 1;
    if (t > 0.22) return;
    const k = 1 - t / 0.22;
    const bx = sx + (b[0] - 64) * u;
    const by = sy + (b[1] - 64) * u;
    const r = 34 * (0.6 + 0.4 * k);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    g.addColorStop(0, 'rgba(255, 90, 50, ' + (0.85 * k).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255, 60, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - r, by - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(255, 235, 210, ' + k.toFixed(3) + ')';
    ctx.fillRect(bx - u * 0.75, by - u * 0.75, u * 1.5, u * 1.5);
  });
  ctx.restore();
}

// A "Sell resources" button floats above any station the ship is close to.
function drawStationPrompts(camX, camY) {
  uiButtons.sell = [];
  if (ship.dead) return;
  for (const st of stationsNear(ship.x, ship.y)) {
    if (Math.hypot(st.x - ship.x, st.y - ship.y) > STATION_SELL_RANGE) continue;
    const w = 170;
    const h = 38;
    // Sits just above the station, but is kept on screen while the ship is in range.
    const cx = Math.min(Math.max(Math.round(st.x - camX), w / 2 + 8), window.innerWidth - w / 2 - 8);
    const top = Math.max(Math.round(st.y - camY - 64 * st.scale - h - 14), 8);
    uiButtons.sell.push({ x: cx - w / 2, y: top, w, h });
    ctx.save();
    ctx.fillStyle = 'rgba(40, 70, 110, 0.85)';
    ctx.fillRect(cx - w / 2, top, w, h);
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2 + 0.5, top + 0.5, w - 1, h - 1);
    ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Sell resources', cx, top + h / 2 + 1);
    ctx.restore();
  }
}

function drawBolts(camX, camY) {
  const sheet = images.bolt;
  const frameW = sheet.width / BOLT_FRAMES;
  const frameH = sheet.height;
  const w = frameW * BOLT_SCALE;
  const h = frameH * BOLT_SCALE;

  ctx.save();
  ctx.imageSmoothingEnabled = true; // the bolt is scaled down a lot, so smooth it
  for (const b of bolts) {
    const frame = Math.floor(b.age / BOLT_FRAME_TIME) % BOLT_FRAMES;
    const fade = Math.min(1, (BOLT_LIFETIME - b.age) / 0.2);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(b.x - camX, b.y - camY);
    ctx.rotate(Math.atan2(b.vy, b.vx)); // the sprite points right
    // Centre the sprite so its bright head sits at the bolt's position.
    ctx.drawImage(sheet, frame * frameW, 0, frameW, frameH, -w * 0.8, -h / 2, w, h);
    ctx.restore();
  }

  // Bolts that have hit something: flatten against the surface and spread out.
  ctx.globalCompositeOperation = 'lighter'; // adds a bright flash
  for (const i of impacts) {
    const p = i.age / IMPACT_TIME;
    const ease = 1 - Math.pow(1 - p, 3); // fast squash, then settles
    ctx.save();
    ctx.globalAlpha = 1 - p * p;
    ctx.translate(i.asteroid.x + i.ox - camX, i.asteroid.y + i.oy - camY);
    ctx.rotate(i.angle);
    ctx.scale(1 - IMPACT_FLATTEN * ease, 1 + IMPACT_SPREAD * ease);
    // The bolt's head is at the origin, so it compresses towards the surface.
    ctx.drawImage(sheet, i.frame * frameW, 0, frameW, frameH, -w * 0.8, -h / 2, w, h);
    ctx.restore();
  }
  ctx.restore();
}

// A shield made of chunky pixels around the ship. It only shows when it has just
// been hit: the ring flashes brightest where the hit landed and fades away.
function drawShieldEffect(cx, cy) {
  if (shieldHits.length === 0) return;

  const hits = shieldHits.map((h) => {
    const p = h.age / SHIELD_FLASH_TIME;
    return { cos: Math.cos(h.angle), sin: Math.sin(h.angle), fade: Math.pow(1 - p, 1.5) * h.strength, p };
  });
  const cosA = Math.cos(ship.angle);
  const sinA = Math.sin(ship.angle);
  const reach = Math.max(SHIELD_RX, SHIELD_RY) * 1.15;
  const size = SHIELD_PIXEL;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const startX = Math.round(cx) - Math.ceil(reach / size) * size;
  const startY = Math.round(cy) - Math.ceil(reach / size) * size;
  const end = Math.ceil(reach / size) * 2;

  for (let j = 0; j <= end; j++) {
    for (let i = 0; i <= end; i++) {
      const px = startX + i * size;
      const py = startY + j * size;
      const dx = px + size / 2 - cx;
      const dy = py + size / 2 - cy;

      // Position in the ship's own (rotated) frame, so the oval turns with the ship.
      const lx = dx * cosA + dy * sinA;
      const ly = -dx * sinA + dy * cosA;
      const d = Math.hypot(lx / SHIELD_RX, ly / SHIELD_RY);
      const dist = Math.hypot(dx, dy) || 1;

      let intensity = 0;
      for (const h of hits) {
        // The ring swells slightly outwards as the flash fades.
        if (Math.abs(d - (1 + 0.06 * h.p)) > SHIELD_THICKNESS) continue;
        const facing = Math.max(0, (dx * h.cos + dy * h.sin) / dist);
        intensity = Math.max(intensity, (0.22 + 0.9 * Math.pow(facing, 6)) * h.fade);
      }
      if (intensity <= 0.04) continue;

      // Snap to a few brightness levels so it reads as pixel art.
      const level = Math.min(4, Math.ceil(intensity * 4)) / 4;
      ctx.fillStyle = level > 0.75
        ? 'rgba(225, 248, 255, ' + level + ')'
        : 'rgba(90, 190, 255, ' + level + ')';
      ctx.fillRect(px, py, size, size);
    }
  }
  ctx.restore();
}

// The explosion: a quick expanding flash, then fire and hull pixels flying outwards.
// Everything is snapped to a pixel grid so it reads as pixel art.
function drawExplosion(camX, camY) {
  const px = EXPLOSION_PIXEL;
  const snap = (v) => Math.round(v / px) * px;

  for (const boom of explosions) {
    // Expanding flash disc (additive), brightest in the middle.
    const FLASH_TIME = 0.4;
    if (boom.flashAge < FLASH_TIME) {
      const p = boom.flashAge / FLASH_TIME;
      const radius = (20 + 130 * (1 - Math.pow(1 - p, 3))) * boom.size;
      const cx = snap(boom.x - camX);
      const cy = snap(boom.y - camY);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cells = Math.ceil(radius / px);
      for (let j = -cells; j <= cells; j++) {
        for (let i = -cells; i <= cells; i++) {
          const d = Math.hypot(i * px, j * px) / radius;
          if (d > 1) continue;
          const heat = 1 - d;
          const alpha = Math.min(1, (0.25 + heat) * (1 - p));
          ctx.fillStyle = heat > 0.55
            ? 'rgba(255, 250, 225, ' + alpha + ')'
            : 'rgba(255, 150, 50, ' + alpha * 0.8 + ')';
          ctx.fillRect(cx + i * px, cy + j * px, px, px);
        }
      }
      ctx.restore();
    }

    for (const q of boom.particles) {
      const p = q.age / q.life;
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.fillStyle = q.kind === 'fire'
        ? FIRE_PALETTE[Math.min(FIRE_PALETTE.length - 1, Math.floor(p * FIRE_PALETTE.length))]
        : q.colour;
      ctx.fillRect(snap(q.x - camX), snap(q.y - camY), q.size, q.size);
    }
    ctx.globalAlpha = 1;
  }
}

function drawShip(x, y) {
  const img = images.ship;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  const size = SHIP_SPRITE_SIZE * SHIP_SCALE;
  ctx.drawImage(
    img,
    0, 0, SHIP_SPRITE_DRAW_WIDTH, SHIP_SPRITE_SIZE,
    -size / 2, -size / 2, SHIP_SPRITE_DRAW_WIDTH * SHIP_SCALE, size
  );
  ctx.restore();
}

function draw() {
  const w = window.innerWidth;
  const h = window.innerHeight;

  ctx.fillStyle = '#05040a';
  ctx.fillRect(0, 0, w, h);

  // The camera is locked to the ship, which stays in the centre of the screen.
  const camX = ship.x - w / 2;
  const camY = ship.y - h / 2;

  for (const st of stationsNear(ship.x, ship.y)) {
    const sx = st.x - camX;
    const sy = st.y - camY;
    const margin = 64 * st.scale;
    if (sx < -margin || sx > w + margin || sy < -margin || sy > h + margin) continue;
    drawSprite(images[st.type], sx, sy, st.scale, 0);
    drawStationLights(st, sx, sy);
  }

  for (const a of asteroids) {
    const sx = a.x - camX;
    const sy = a.y - camY;
    const margin = a.radius * 1.5;
    if (sx < -margin || sx > w + margin || sy < -margin || sy > h + margin) continue;
    drawSprite(images[a.type], sx, sy, a.scale, a.angle + a.spin * time);
  }

  drawEnemies(camX, camY);
  drawDebris(camX, camY);
  drawPickups(camX, camY);
  drawDust(camX, camY);
  drawHealthBars(camX, camY);
  drawBolts(camX, camY);
  drawEnemyBolts(camX, camY);
  drawMiningBeam(camX, camY);
  drawExplosion(camX, camY);

  if (gameState !== 'title' && !ship.dead) {
    drawThrusterFlames(w / 2, h / 2); // drawn first so the ship covers the flames' base
    drawShip(w / 2, h / 2);
    drawShieldEffect(w / 2, h / 2);
  }

  if (gameState !== 'title') {
    drawWarpFx(w, h);
    drawStationPrompts(camX, camY);
    drawHud();
    drawStatusBars();
    drawWeaponSelector();
  }
}

// ---------- Warp to the nearest station (key 3) ----------
let warpFlashUntil = 0; // when the Warp slot stops flashing

// The warp has two parts: streaks rush in towards the ship (WARP_OUT_TIME), the ship
// jumps, then a flash and shock rings burst out at the other end (WARP_IN_TIME).
const WARP_OUT_TIME = 0.5;  // seconds of build-up before the jump
const WARP_IN_TIME = 0.75;  // seconds of burst after arriving
let warpFx = null;          // null, or { phase: 'out' | 'in', t, station }
const warpStreaks = (() => {
  const rand = mulberry32(4242);
  return Array.from({ length: 70 }, () => ({ angle: rand() * Math.PI * 2, k: 0.35 + rand() * 0.65, w: 1 + Math.floor(rand() * 3) }));
})();

function warpToStation() {
  if (gameState !== 'playing' || ship.dead || warpFx) return;
  // Skip a station you're already at, so pressing it again goes to the next one.
  const st = nearestStation(ship.x, ship.y, STATION_SELL_RANGE);
  if (!st) return;
  warpFx = { phase: 'out', t: 0, station: st };
  warpFlashUntil = performance.now() + 350;
}

function updateWarp(dt) {
  if (!warpFx) return;
  if (ship.dead) { warpFx = null; return; }
  warpFx.t += dt;
  if (warpFx.phase === 'out' && warpFx.t >= WARP_OUT_TIME) {
    const st = warpFx.station;
    ship.x = st.x;
    ship.y = st.y + 380; // just below the station, inside the range where the sell button appears
    ship.vx = ship.vy = ship.angVel = 0;
    ship.angle = 0;
    updateChunks();
    warpFx = { phase: 'in', t: 0, station: st };
  } else if (warpFx.phase === 'in' && warpFx.t >= WARP_IN_TIME) {
    warpFx = null;
  }
}

// Drawn on top of the world, around the ship in the middle of the screen.
function drawWarpFx(w, h) {
  if (!warpFx) return;
  const cx = w / 2;
  const cy = h / 2;
  const reach = Math.hypot(w, h) / 2;
  const out = warpFx.phase === 'out';
  const p = Math.min(1, warpFx.t / (out ? WARP_OUT_TIME : WARP_IN_TIME));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'butt';

  // Streaks: rush inwards while charging, burst outwards after the jump.
  for (const s of warpStreaks) {
    const ease = out ? p * p : 1 - (1 - p) * (1 - p);
    const head = out ? 40 + reach * (1 - ease) * (0.3 + 0.7 * s.k) : 40 + reach * ease * (0.4 + 0.8 * s.k);
    const length = out ? (30 + 320 * p) * s.k : 360 * (1 - p) * s.k + 10;
    const from = out ? head : head - length;
    const to = out ? head + length : head;
    const a = out ? 0.25 + 0.75 * p : 1 - p;
    ctx.strokeStyle = 'rgba(' + (out ? '150, 225, 255' : '255, 235, 200') + ', ' + a.toFixed(3) + ')';
    ctx.lineWidth = s.w * (out ? 1 + p : 2 - p);
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(s.angle) * Math.max(0, from), cy - Math.cos(s.angle) * Math.max(0, from));
    ctx.lineTo(cx + Math.sin(s.angle) * to, cy - Math.cos(s.angle) * to);
    ctx.stroke();
  }

  // Rings: one shrinks around the ship while charging; two shock rings expand after the jump.
  if (out) {
    ctx.strokeStyle = 'rgba(160, 230, 255, ' + (0.2 + 0.8 * p).toFixed(3) + ')';
    ctx.lineWidth = 3 + 7 * p;
    ctx.beginPath();
    ctx.arc(cx, cy, 40 + 380 * (1 - p) * (1 - p), 0, Math.PI * 2);
    ctx.stroke();
  } else {
    for (let i = 0; i < 2; i++) {
      const q = Math.max(0, p - i * 0.18);
      ctx.strokeStyle = 'rgba(255, 240, 210, ' + ((1 - q) * (1 - q)).toFixed(3) + ')';
      ctx.lineWidth = 10 * (1 - q) + 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 30 + 650 * q, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Screen flash: builds up before the jump and fades after it.
  const flash = out ? p * p * p * 0.85 : (1 - p) * (1 - p) * 0.95;
  if (flash > 0.005) {
    ctx.fillStyle = (out ? 'rgba(190, 235, 255, ' : 'rgba(255, 250, 235, ') + flash.toFixed(3) + ')';
    ctx.fillRect(0, 0, w, h);
  }
}

window.addEventListener('keydown', (e) => {
  if ((e.code === 'Digit3' || e.code === 'Numpad3') && !e.repeat) warpToStation();
});

// ---------- Station panel ----------
// Opens over the game (which pauses) with a Trade tab and an Upgrades tab.
let stationPanel = null;
let stationTab = 'trade';

function openStationPanel() {
  if (gameState !== 'playing') return;
  gameState = 'station';
  keys.clear();
  setLoop('thruster_loop', false);
  setLoop('mining_laser_loop', false);
  if (!stationPanel) stationPanel = createStationPanel();
  stationTab = 'trade';
  stationPanel.style.display = 'flex';
  renderStationPanel();
}

function closeStationPanel() {
  if (gameState !== 'station') return;
  gameState = 'playing';
  keys.clear();
  last = performance.now();
  stationPanel.style.display = 'none';
}

window.addEventListener('keydown', (e) => { if (e.code === 'Escape') closeStationPanel(); });

function createStationPanel() {
  const font = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';
  const style = document.createElement('style');
  style.textContent = `
    #station-panel button { font-family: ${font}; font-weight: bold; cursor: pointer; border: 2px solid #8cc8ff;
      background: #1c2a44; color: #e8f0ff; padding: 8px 14px; font-size: 13px; letter-spacing: 0.08em; }
    #station-panel button:hover:not(:disabled) { background: #2e4a78; color: #fff; }
    #station-panel button:disabled { opacity: 0.35; cursor: default; }
    #station-panel button.tab { background: transparent; border-color: #4a5778; color: #8a93a6; }
    #station-panel button.tab.active { background: #2e4a78; border-color: #8cc8ff; color: #fff; }
    #station-panel .row { display: flex; align-items: center; gap: 14px; padding: 10px 12px; border: 1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.04); margin-bottom: 8px; }
    #station-panel .grow { flex: 1; min-width: 0; }
    #station-panel .dim { color: #8a93a6; font-size: 12px; }
    #station-panel .pips { color: #ffa63c; letter-spacing: 0.15em; }
  `;
  document.head.appendChild(style);

  const overlay = document.createElement('div');
  overlay.id = 'station-panel';
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '25', display: 'none', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(5,4,10,0.6)', fontFamily: font, color: '#e8f0ff',
  });
  const box = document.createElement('div');
  box.id = 'station-box';
  Object.assign(box.style, {
    width: 'min(720px, 94vw)', maxHeight: '88vh', overflowY: 'auto', padding: '20px 22px',
    background: '#0b0d1a', border: '3px solid #8cc8ff', boxShadow: '8px 8px 0 #05040a',
  });
  overlay.appendChild(box);
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) closeStationPanel(); });
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.act;
    if (act === 'close') { closeStationPanel(); return; }
    if (act === 'tab') stationTab = btn.dataset.tab;
    else if (act === 'sell') sellResource(btn.dataset.type, Number(btn.dataset.amount));
    else if (act === 'sellall') sellEverything();
    else if (act === 'buy') buyUpgrade(btn.dataset.id);
    else if (act === 'repair') repairHull();
    playSound('ui_click');
    renderStationPanel();
  });
  document.body.appendChild(overlay);
  return overlay;
}

function renderStationPanel() {
  const box = stationPanel.querySelector('#station-box');
  const names = { copper: 'Copper', crystal: 'Crystals', gold: 'Gold' };
  let html = '<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px">' +
    '<div style="font-size:22px;font-weight:bold;letter-spacing:0.12em;flex:1">SPACE STATION</div>' +
    '<div style="font-size:18px;color:#ffd76a">' + credits + ' credits</div></div>' +
    '<div style="display:flex;gap:8px;margin-bottom:16px">' +
    '<button class="tab' + (stationTab === 'trade' ? ' active' : '') + '" data-act="tab" data-tab="trade">TRADE</button>' +
    '<button class="tab' + (stationTab === 'upgrades' ? ' active' : '') + '" data-act="tab" data-tab="upgrades">UPGRADES</button>' +
    '<button class="tab' + (stationTab === 'repair' ? ' active' : '') + '" data-act="tab" data-tab="repair">REPAIR</button></div>';

  if (stationTab === 'trade') {
    let total = 0;
    for (const type of Object.keys(RESOURCE_PRICES)) {
      const have = resources[type];
      total += have * RESOURCE_PRICES[type];
      html += '<div class="row"><div class="grow"><div>' + names[type] + '</div>' +
        '<div class="dim">' + RESOURCE_PRICES[type] + ' credits each</div></div>' +
        '<div style="width:70px;text-align:right">x ' + have + '</div>' +
        '<button data-act="sell" data-type="' + type + '" data-amount="1"' + (have < 1 ? ' disabled' : '') + '>SELL 1</button>' +
        '<button data-act="sell" data-type="' + type + '" data-amount="' + have + '"' + (have < 1 ? ' disabled' : '') + '>SELL ALL</button></div>';
    }
    html += '<div style="margin-top:14px"><button data-act="sellall"' + (total === 0 ? ' disabled' : '') +
      '>SELL EVERYTHING FOR ' + total + ' CREDITS</button></div>';
  } else if (stationTab === 'repair') {
    const missing = Math.ceil(maxHealth() - ship.health);
    const cost = repairCost();
    html += '<div class="row"><div class="grow"><div>Hull</div>' +
      '<div class="dim">' + Math.ceil(ship.health) + ' / ' + maxHealth() + (missing > 0 ? '  (' + missing + ' damage, ' + REPAIR_COST_PER_POINT + ' credits per point)' : '  (undamaged)') + '</div></div>' +
      '<button data-act="repair"' + (cost <= 0 || credits < cost ? ' disabled' : '') + '>' +
      (cost <= 0 ? 'NO REPAIRS NEEDED' : 'REPAIR HULL ' + cost) + '</button></div>';
    if (cost > 0 && credits < cost) html += '<div class="dim" style="margin-top:8px">Not enough credits: you need ' + (cost - credits) + ' more.</div>';
  } else {
    for (const u of UPGRADE_LIST) {
      const level = upgrades[u.id];
      const maxed = level >= UPGRADE_MAX_LEVEL;
      const cost = maxed ? 0 : UPGRADE_COSTS[level];
      html += '<div class="row"><div class="grow"><div>' + u.name + ' <span class="pips">' +
        '■'.repeat(level) + '□'.repeat(UPGRADE_MAX_LEVEL - level) + '</span></div>' +
        '<div class="dim">' + u.show(level) + (maxed ? ' (max)' : '  →  ' + u.show(level + 1)) + '</div></div>' +
        '<button data-act="buy" data-id="' + u.id + '"' + (maxed || credits < cost ? ' disabled' : '') + '>' +
        (maxed ? 'MAX' : 'BUY ' + cost) + '</button></div>';
    }
  }
  html += '<div style="margin-top:18px;text-align:right"><button data-act="close">CLOSE (ESC)</button></div>';
  box.innerHTML = html;
}

// ---------- Title screen ----------
// Before Play is pressed the real asteroid field and a station drift slowly behind the title.
const TITLE_DRIFT_SPEED = 38; // pixels per second

function updateTitle(dt) {
  time += dt;
  ship.x += TITLE_DRIFT_SPEED * dt;
  ship.y -= TITLE_DRIFT_SPEED * 0.12 * dt;
  updateChunks();
}

function startGame() {
  if (gameState !== 'title') return;
  gameState = 'playing';
  startAudio();
  Object.assign(ship, { x: 0, y: 0, vx: 0, vy: 0, angle: 0, angVel: 0 });
  keys.clear();
  enemySpawnTimer = ENEMY_FIRST_SPAWN;
  updateChunks();
  last = performance.now();
  if (titleScreen) {
    titleScreen.style.opacity = '0';
    setTimeout(() => { titleScreen.style.display = 'none'; }, 450);
  }
}

let titleScreen = null;
function createTitleScreen() {
  const font = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';
  const style = document.createElement('style');
  style.textContent = `
    @keyframes title-blink { 0%, 55% { opacity: 1; } 56%, 100% { opacity: 0.35; } }
    @keyframes title-glow { 0%, 100% { text-shadow: 4px 4px 0 #5a2208, 8px 8px 0 #05040a, 0 0 24px rgba(255,140,50,0.35); }
                            50% { text-shadow: 4px 4px 0 #5a2208, 8px 8px 0 #05040a, 0 0 38px rgba(255,140,50,0.7); } }
    .title-key { display: inline-block; min-width: 26px; padding: 3px 7px; margin: 0 2px; border: 2px solid #8a93a6;
                 border-bottom-width: 4px; background: #1c2230; color: #e8f0ff; font-size: 13px; text-align: center; }
  `;
  document.head.appendChild(style);

  const overlay = document.createElement('div');
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', zIndex: '30', display: 'flex', flexDirection: 'column',
    alignItems: 'center', justifyContent: 'center', gap: '22px', fontFamily: font, textAlign: 'center',
    background: 'radial-gradient(ellipse at centre, rgba(5,4,10,0.35) 0%, rgba(5,4,10,0.8) 100%)',
    transition: 'opacity 0.45s', userSelect: 'none',
  });

  // CRT scanlines across the whole screen.
  const scan = document.createElement('div');
  Object.assign(scan.style, {
    position: 'absolute', inset: '0', pointerEvents: 'none',
    background: 'repeating-linear-gradient(to bottom, rgba(0,0,0,0) 0, rgba(0,0,0,0) 2px, rgba(0,0,0,0.22) 3px, rgba(0,0,0,0) 4px)',
  });

  const top = document.createElement('div');
  top.textContent = '\u2605  1 PLAYER  \u2605';
  Object.assign(top.style, { color: '#8cc8ff', fontSize: '15px', letterSpacing: '0.4em', animation: 'title-blink 1.6s steps(1) infinite' });

  const title = document.createElement('div');
  title.innerHTML = 'ASTEROID<br>MINER';
  Object.assign(title.style, {
    fontSize: 'clamp(48px, 11vw, 120px)', fontWeight: '900', lineHeight: '0.95', letterSpacing: '0.08em',
    color: '#ffa63c', animation: 'title-glow 3s ease-in-out infinite',
  });

  const tagline = document.createElement('div');
  tagline.textContent = 'FLY.  MINE.  SURVIVE.';
  Object.assign(tagline.style, { color: '#8cc8ff', fontSize: '20px', letterSpacing: '0.35em' });

  const play = document.createElement('button');
  play.textContent = '\u25B6  PLAY';
  const idle = { background: '#c8501e', color: '#fff3e0', borderColor: '#ffd9a0' };
  const hover = { background: '#ff7a2e', color: '#ffffff', borderColor: '#ffffff' };
  Object.assign(play.style, {
    marginTop: '10px', padding: '16px 56px', fontFamily: font, fontSize: '30px', fontWeight: 'bold',
    letterSpacing: '0.2em', border: '4px solid', cursor: 'pointer', boxShadow: '6px 6px 0 #05040a', ...idle,
  });
  play.addEventListener('mouseenter', () => Object.assign(play.style, hover));
  play.addEventListener('mouseleave', () => Object.assign(play.style, idle));
  play.addEventListener('click', startGame);

  const hint = document.createElement('div');
  hint.innerHTML =
    '<span class="title-key">W</span><span class="title-key">S</span> thrust / reverse &nbsp;&nbsp;' +
    '<span class="title-key">A</span><span class="title-key">D</span> turn &nbsp;&nbsp;' +
    '<span class="title-key">SPACE</span> fire &nbsp;&nbsp;' +
    '<span class="title-key">1</span><span class="title-key">2</span> weapons';
  Object.assign(hint.style, { color: '#9aa4b8', fontSize: '14px', lineHeight: '2.2', maxWidth: '90vw' });

  const enter = document.createElement('div');
  enter.textContent = 'PRESS ENTER OR CLICK PLAY';
  Object.assign(enter.style, { color: '#6c7690', fontSize: '12px', letterSpacing: '0.3em', animation: 'title-blink 1.6s steps(1) infinite' });

  overlay.append(scan, top, title, tagline, play, hint, enter);
  document.body.appendChild(overlay);
  window.addEventListener('keydown', (e) => { if (e.code === 'Enter' && gameState === 'title') startGame(); });
  return overlay;
}

// ---------- Main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (gameState === 'playing') update(dt);
  else if (gameState === 'title') updateTitle(dt);
  draw();
  requestAnimationFrame(frame);
}

async function start() {
  resize();
  ship.radius = SHIP_RADIUS;
  ship.mass = SHIP_MASS;
  updateChunks();
  const entries = Object.entries(ASSET_PATHS);
  const loaded = await Promise.all(entries.map(([, src]) => loadImage(src)));
  entries.forEach(([name], i) => { images[name] = loaded[i]; });

  // Fragment art: Assets/Asteroids/Fragments/<type>/<type>_01.svg ... _06.svg
  images.fragments = {};
  await Promise.all(ASTEROID_TYPES.map(async (type) => {
    const files = [];
    for (let n = 1; n <= FRAGMENT_SIZES; n++) {
      files.push(loadImage('Assets/Asteroids/Fragments/' + type + '/' + type + '_' + String(n).padStart(2, '0') + '.svg'));
    }
    images.fragments[type] = await Promise.all(files);
  }));
  // Open on a station so the title screen has something to look at.
  const stations = stationsNear(0, 0).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  if (stations.length) {
    ship.x = stations[0].x - 650;
    ship.y = stations[0].y + 120;
    updateChunks();
  }
  titleScreen = createTitleScreen();
  last = performance.now();
  requestAnimationFrame(frame);
}

start().catch((err) => {
  console.error(err);
  document.body.insertAdjacentText('beforeend', String(err));
});
