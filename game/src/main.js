// Ondrelune — The Ember Run
// A dusk mail flight over salt terraces and a river delta. You fly a brass-and-canvas
// post plane, thread the ember rings strung over the Ondrelune flats, then bring her
// home to the strip before the light goes. Original game, art and sound; no libraries.
//
// Controls: mouse steers (move to bank and climb), W/S throttle, arrows also steer,
// Q/E rudder, F flaps, B brake, C camera (chase / cockpit), P pause, R restart, M mute.

const cv = document.getElementById('sky');
const ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
function angNorm(a) { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; }

// ---------- deterministic noise ----------
function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u),
              lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v);
}
function fbm(x, z) {
  return vnoise(x, z) * 0.55 + vnoise(x * 2.13 + 7, z * 2.13 + 3) * 0.3 +
         vnoise(x * 4.7 + 13, z * 4.7 + 9) * 0.15;
}

// ---------- the Ondrelune flats ----------
// World axes: x east, z north, y up, metres. The strip sits on the salt pan at the
// origin, heading north. A river winds in from the north-west, mesas rise east,
// terraced salt pans step down to the south-west shore.
const STRIP = { x: 0, z: 0, len: 900, wid: 46, head: 0 }; // heading 0 = north (+z)
function riverDist(x, z) {
  const cx = -1400 + Math.sin(z * 0.00045) * 900 + Math.sin(z * 0.0016) * 260;
  return Math.abs(x - cx);
}
function terrainH(x, z) {
  const dStrip = Math.hypot(x - STRIP.x, z - STRIP.z);
  // broad swell, stronger to the east where the mesas stand
  let h = fbm(x * 0.00022 + 3, z * 0.00022) * 90;
  const east = clamp((x - 1200) / 2600, 0, 1);
  const mesa = Math.pow(fbm(x * 0.00035 + 21, z * 0.00035 + 5), 2.2) * 620 * east;
  h += mesa;
  // terraced salt pans to the south-west: quantised steps
  const sw = clamp((-x - 300) / 2200, 0, 1) * clamp((-z + 400) / 2200, 0, 1);
  if (sw > 0) {
    const step = Math.floor(h / 14) * 14 + 6;
    h = lerp(h, step, sw * 0.85);
  }
  // river channel carves down to water level
  const rd = riverDist(x, z);
  const chan = clamp(1 - rd / 420, 0, 1);
  h = lerp(h, -4, chan * chan * 0.96);
  // the salt pan around the strip is dead flat
  const flat = clamp(1 - (dStrip - 500) / 900, 0, 1);
  h = lerp(h, 0, flat * flat);
  // far rim so the horizon closes
  const rim = clamp((Math.hypot(x, z) - 9000) / 5000, 0, 1);
  h += rim * rim * 900;
  return h;
}
function biome(x, z, h, slope) {
  const rd = riverDist(x, z);
  if (h < 1.2 && rd < 330) return [0.16, 0.42, 0.5];            // river water
  if (h < 3 && Math.hypot(x, z) < 1500) return [0.93, 0.87, 0.76]; // salt pan
  const n = fbm(x * 0.0016 + 31, z * 0.0016);
  if (slope > 0.55) return [0.45, 0.3, 0.24];                  // mesa rock
  if (h > 260) return [0.62, 0.42, 0.3];                       // high scrub rock
  if (h > 90) return [0.55, 0.44, 0.28];                       // dry grass bench
  if (rd < 700) return [0.3, 0.48, 0.3];                       // riverine green
  // patchwork fields near the flats
  const cell = hash2(Math.floor(x / 420), Math.floor(z / 420));
  if (cell > 0.72) return [0.72, 0.58, 0.3];
  if (cell > 0.45) return [0.42, 0.52, 0.3];
  return [0.58 + n * 0.1, 0.5, 0.32];
}

// ---------- routes ----------
const ROUTES = [
  { name: 'First Light Post', rings: 8, wind: 2, par: 240,
    blurb: 'Eight low rings over the pans and the river bend. A gentle evening.' },
  { name: 'Mesa Circuit', rings: 11, wind: 5, par: 300,
    blurb: 'Eleven rings climbing the eastern mesas. Mind the crosswind.' },
  { name: 'The Long Ember', rings: 14, wind: 8, par: 360,
    blurb: 'Fourteen rings, high and far, with a gusty westerly. Earn the lamp.' },
];
function buildRings(routeIdx) {
  const n = ROUTES[routeIdx].rings, rings = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const ang = -0.5 + t * (Math.PI * 1.55) + routeIdx * 0.35;
    const rad = 1500 + Math.sin(t * Math.PI) * (1700 + routeIdx * 700);
    const x = Math.sin(ang) * rad + Math.sin(i * 2.7) * 260;
    const z = 900 + Math.cos(ang) * rad * 0.82;
    const ground = terrainH(x, z);
    const y = Math.max(ground + 130, 170 + Math.sin(t * Math.PI * 2.2) * 90 + routeIdx * 45);
    rings.push({ x, y, z, r: 34 - routeIdx * 3, passed: false, pulse: i * 0.7 });
  }
  // face each ring along the route direction
  for (let i = 0; i < n; i++) {
    const a = rings[Math.max(0, i - 1)], b = rings[Math.min(n - 1, i + 1)];
    rings[i].yaw = Math.atan2(b.x - a.x, b.z - a.z);
  }
  return rings;
}

// ---------- plane + game state ----------
const plane = {
  x: 0, y: 2.2, z: -STRIP.len / 2 + 60, yaw: 0, pitch: 0, roll: 0,
  speed: 0, throttle: 0, vy: 0, flaps: 0, gearDown: true, onGround: true,
};
const game = {
  mode: 'title', route: 0, rings: [], nextRing: 0, score: 0, time: 0,
  camera: 'chase', msg: '', msgT: 0, shake: 0, landed: null, best: {},
  windDir: 0.8, gust: 0, started: false, paused: false, muted: false,
};
try { game.best = JSON.parse(localStorage.getItem('ondrelune-best') || '{}'); } catch (e) { game.best = {}; }

function resetFlight(routeIdx) {
  game.route = routeIdx;
  game.rings = buildRings(routeIdx);
  game.nextRing = 0; game.score = 0; game.time = 0; game.landed = null;
  game.paused = false; game.started = false;
  Object.assign(plane, { x: 0, y: 2.2, z: -STRIP.len / 2 + 60, yaw: 0, pitch: 0,
    roll: 0, speed: 0, throttle: 0, vy: 0, flaps: 0, onGround: true });
  say(ROUTES[routeIdx].name + ' — throttle up with W, lift off past 55 kt');
}
function say(text, secs) { game.msg = text; game.msgT = secs || 4.5; }

// ---------- input ----------
const keys = {};
let mouseX = 0, mouseY = 0, mouseSeen = false, mouseSteer = true;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  audioWake();
  if (game.mode === 'title') {
    if (e.code === 'Digit1') startRoute(0);
    if (e.code === 'Digit2') startRoute(1);
    if (e.code === 'Digit3') startRoute(2);
    if (e.code === 'Enter' || e.code === 'Space') startRoute(game.route);
  } else if (game.mode === 'done') {
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyR') { game.mode = 'title'; }
  } else {
    if (e.code === 'KeyC') { game.camera = game.camera === 'chase' ? 'cockpit' : 'chase'; say(game.camera === 'chase' ? 'Chase view' : 'Cockpit view', 1.6); }
    if (e.code === 'KeyF') { plane.flaps = plane.flaps ? 0 : 1; say(plane.flaps ? 'Flaps down' : 'Flaps up', 1.6); }
    if (e.code === 'KeyP' || e.code === 'Escape') game.paused = !game.paused;
    if (e.code === 'KeyR') resetFlight(game.route);
    if (e.code === 'KeyM') { game.muted = !game.muted; say(game.muted ? 'Sound off' : 'Sound on', 1.4); }
    if (e.code === 'KeyT') { mouseSteer = !mouseSteer; say(mouseSteer ? 'Mouse steering on' : 'Mouse steering off — arrows fly her', 2); }
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
cv.addEventListener('mousemove', (e) => {
  const r = cv.getBoundingClientRect();
  mouseX = ((e.clientX - r.left) / r.width) * 2 - 1;
  mouseY = ((e.clientY - r.top) / r.height) * 2 - 1;
  mouseSeen = true;
});
cv.addEventListener('mousedown', () => {
  audioWake();
  if (game.mode === 'title') {
    // route cards are drawn at fixed spots; a click in the lower third picks by x
    if (mouseY > 0.25) startRoute(clamp(Math.floor((mouseX + 1) / 2 * 3), 0, 2));
    else startRoute(game.route);
  } else if (game.mode === 'done') game.mode = 'title';
});
function startRoute(i) { resetFlight(i); game.mode = 'fly'; audioWake(); }

// ---------- synthesized sound (no audio files) ----------
let AC = null, engOsc = null, engGain = null, windGain = null, windSrc = null;
function audioWake() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    engOsc = AC.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 55;
    const engFilter = AC.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 420;
    engGain = AC.createGain(); engGain.gain.value = 0;
    engOsc.connect(engFilter).connect(engGain).connect(AC.destination); engOsc.start();
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    windSrc = AC.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
    const wf = AC.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = 0.6;
    windGain = AC.createGain(); windGain.gain.value = 0;
    windSrc.connect(wf).connect(windGain).connect(AC.destination); windSrc.start();
  } catch (e) { AC = null; }
}
function chime(good) {
  if (!AC || game.muted) return;
  const notes = good ? [880, 1318] : [220, 165];
  notes.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.value = f;
    const t = AC.currentTime + i * 0.12;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + 0.6);
  });
}
function thud(strength) {
  if (!AC || game.muted) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(90, AC.currentTime);
  o.frequency.exponentialRampToValueAtTime(38, AC.currentTime + 0.25);
  g.gain.setValueAtTime(clamp(strength, 0.02, 0.4), AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.3);
  o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.32);
}
function audioTick() {
  if (!AC) return;
  const on = game.mode === 'fly' && !game.muted && !game.paused;
  const rpm = 50 + plane.throttle * 95 + plane.speed * 0.25;
  engOsc.frequency.setTargetAtTime(rpm, AC.currentTime, 0.08);
  engGain.gain.setTargetAtTime(on ? 0.015 + plane.throttle * 0.05 : 0, AC.currentTime, 0.1);
  windGain.gain.setTargetAtTime(on ? clamp(plane.speed / 900, 0, 0.09) : 0, AC.currentTime, 0.15);
}

// ---------- flight model ----------
function stepPhysics(dt) {
  const p = plane, route = ROUTES[game.route];
  // throttle
  if (keys.KeyW || keys.ShiftLeft) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (keys.KeyS || keys.ControlLeft) p.throttle = clamp(p.throttle - dt * 0.7, 0, 1);
  // steering inputs: arrows / A,D plus optional mouse
  let pitchIn = 0, rollIn = 0, yawIn = 0;
  if (keys.ArrowUp) pitchIn -= 1;
  if (keys.ArrowDown) pitchIn += 1;
  if (keys.ArrowLeft || keys.KeyA) rollIn -= 1;
  if (keys.ArrowRight || keys.KeyD) rollIn += 1;
  if (keys.KeyQ) yawIn -= 1;
  if (keys.KeyE) yawIn += 1;
  if (mouseSteer && mouseSeen && !p.onGround) {
    rollIn += clamp(mouseX * 1.5, -1, 1);
    pitchIn += clamp(-mouseY * 1.3, -1, 1);
  }
  const authority = clamp(p.speed / 34, 0, 1);
  if (p.onGround) {
    // steer with rudder on the ground, keep wings level
    p.yaw += (yawIn + rollIn * 0.6) * dt * clamp(p.speed / 18, 0, 1) * 0.55;
    p.roll = lerp(p.roll, 0, dt * 4);
    p.pitch = lerp(p.pitch, pitchIn > 0 && p.speed > 24 ? 0.16 : 0, dt * 2.4);
  } else {
    p.roll = clamp(p.roll + rollIn * dt * 1.9 * authority, -1.25, 1.25);
    if (!rollIn) p.roll = lerp(p.roll, 0, dt * 0.55);
    p.pitch = clamp(p.pitch + pitchIn * dt * 0.85 * authority, -0.62, 0.55);
    if (!pitchIn) p.pitch = lerp(p.pitch, clamp(p.pitch, -0.08, 0.1), dt * 0.4);
    // banked turn + rudder
    p.yaw += (Math.sin(p.roll) * 0.62 * authority + yawIn * 0.22) * dt;
  }
  // speed: thrust, drag, gravity along the flight path, flap drag
  const stallSpeed = p.flaps ? 19 : 24;
  const thrust = p.throttle * 17;
  const drag = 0.0042 * p.speed * p.speed + (p.flaps ? 2.6 : 0) + (keys.KeyB && p.onGround ? 9 : 0);
  p.speed += (thrust - drag - Math.sin(p.pitch) * 9.8) * dt;
  p.speed = clamp(p.speed, 0, 92);
  // vertical: pitch sets climb, lift fades below stall
  const lift = clamp(p.speed / stallSpeed, 0, 1.15);
  let vy = Math.sin(p.pitch) * p.speed * lift;
  if (!p.onGround && p.speed < stallSpeed) {
    vy -= (stallSpeed - p.speed) * 0.85;
    p.pitch = lerp(p.pitch, -0.34, dt * 1.4); // nose drops in the stall
    if (game.msgT <= 0) say('Stall — nose down, throttle up', 1.6);
  }
  p.vy = vy;
  // wind: steady westerly plus slow gusts, stronger on later routes
  game.gust = Math.sin(game.time * 0.23) * 0.5 + Math.sin(game.time * 0.071 + 2) * 0.5;
  const windSpd = route.wind * (1 + game.gust * 0.45);
  const wx = Math.sin(game.windDir) * windSpd, wz = Math.cos(game.windDir) * windSpd;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  if (!p.onGround || p.speed > 1) {
    p.x += (fx * p.speed * Math.cos(p.pitch) + (p.onGround ? 0 : wx)) * dt;
    p.z += (fz * p.speed * Math.cos(p.pitch) + (p.onGround ? 0 : wz)) * dt;
  }
  p.y += vy * dt;
  const ground = Math.max(terrainH(p.x, p.z), 0) + 2.2;
  if (p.y <= ground) {
    const sink = -vy, wasAir = !p.onGround;
    p.y = ground;
    if (wasAir) touchdown(sink);
    p.onGround = true;
    if (p.speed < 0.4 && p.throttle < 0.05 && game.started && game.nextRing >= game.rings.length) finishRun(true);
    else if (p.speed < 0.4 && p.throttle < 0.05 && game.started && game.time > 20 && Math.abs(p.x) < 60 && Math.abs(p.z) < 600) {
      // stopped on the strip without all rings: the post is incomplete, offer a verdict
      finishRun(false);
    }
  } else if (p.y > ground + 1.5) {
    if (p.onGround && p.speed > stallSpeed * 0.92) { say('Airborne — thread the ember rings', 3); }
    p.onGround = false;
    if (!game.started) { game.started = true; }
  }
  if (p.y > 1500) { p.y = 1500; p.pitch = Math.min(p.pitch, 0); }
  // ring check: crossing the next ring's plane inside its radius
  const ring = game.rings[game.nextRing];
  if (ring && !p.onGround) {
    const nx = Math.sin(ring.yaw), nz = Math.cos(ring.yaw);
    const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
    const along = dx * nx + dz * nz;
    const side = dx * nz - dz * nx;
    const radial = Math.hypot(side, dy);
    if (Math.abs(along) < 26 && radial < ring.r) {
      ring.passed = true; game.nextRing++;
      const centre = 1 - radial / ring.r;
      const pts = 400 + Math.round(centre * 300);
      game.score += pts;
      chime(true);
      if (game.nextRing >= game.rings.length) say('All rings threaded — bring her home to the strip', 5);
      else say('Ring ' + game.nextRing + ' of ' + game.rings.length + '  +' + pts, 2.6);
    }
  }
  game.time += dt;
  game.shake = Math.max(0, game.shake - dt * 2.2);
  if (game.msgT > 0) game.msgT -= dt;
}
function touchdown(sink) {
  const p = plane;
  const onStrip = Math.abs(p.x - STRIP.x) < STRIP.wid / 2 + 6 && Math.abs(p.z - STRIP.z) < STRIP.len / 2;
  thud(0.1 + sink * 0.05);
  game.shake = clamp(sink / 9, 0.15, 1);
  if (sink > 7.5 || Math.abs(p.roll) > 0.5) {
    say('Hard arrival — the undercart folds. Press R to fly again', 6);
    chime(false); p.speed = 0; p.throttle = 0;
    game.landed = { ok: false, sink, onStrip };
    setTimeout(() => { if (game.mode === 'fly') game.mode = 'done'; }, 1600);
    return;
  }
  if (onStrip && game.nextRing >= game.rings.length) {
    const gentle = clamp(1 - sink / 6, 0, 1), centred = clamp(1 - Math.abs(p.x) / 24, 0, 1);
    const pts = Math.round(600 * gentle + 400 * centred);
    game.score += pts;
    say('Down on the strip, +' + pts + ' — roll out and stop', 5);
    game.landed = { ok: true, sink, onStrip, pts };
  } else if (onStrip) {
    say('On the strip with rings still out — take off again or stop to end the run', 5);
  } else {
    say('Down off-strip at ' + Math.round(sink * 197) + ' ft/min sink', 4);
  }
}
function finishRun(complete) {
  const route = ROUTES[game.route];
  const timeBonus = complete ? Math.max(0, Math.round((route.par - game.time) * 6)) : 0;
  game.score += timeBonus;
  const prev = game.best[game.route] || 0;
  if (game.score > prev) {
    game.best[game.route] = game.score;
    try { localStorage.setItem('ondrelune-best', JSON.stringify(game.best)); } catch (e) {}
  }
  game.landed = Object.assign(game.landed || {}, { complete, timeBonus });
  game.mode = 'done';
  chime(complete);
}

// ---------- 3D projection (software renderer on canvas) ----------
const cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
function updateCamera(dt) {
  const p = plane;
  if (game.camera === 'cockpit') {
    cam.x = p.x + Math.sin(p.yaw) * 1.2; cam.z = p.z + Math.cos(p.yaw) * 1.2;
    cam.y = p.y + 1.1; cam.yaw = p.yaw; cam.pitch = p.pitch; cam.roll = p.roll;
  } else {
    const back = 34, up = 10.5;
    const tx = p.x - Math.sin(p.yaw) * back, tz = p.z - Math.cos(p.yaw) * back;
    const ty = p.y + up - Math.sin(p.pitch) * 12;
    const k = dt ? 1 - Math.pow(0.0018, dt) : 1;
    cam.x = lerp(cam.x, tx, k); cam.z = lerp(cam.z, tz, k); cam.y = lerp(cam.y, Math.max(ty, terrainH(tx, tz) + 6), k);
    cam.yaw = p.yaw + angNorm(p.yaw - cam.yaw) * 0; // chase keeps heading
    cam.yaw = p.yaw;
    cam.pitch = lerp(cam.pitch, p.pitch * 0.72 - 0.06, k);
    cam.roll = lerp(cam.roll, p.roll * 0.55, k);
  }
}
let basis = null;
function computeBasis() {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
  // forward, right, up in world space
  const f = [sy * cp, sp, cy * cp];
  let r = [cy, 0, -sy];
  let u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
  const r2 = [r[0] * cr + u[0] * sr, r[1] * cr + u[1] * sr, r[2] * cr + u[2] * sr];
  const u2 = [u[0] * cr - r[0] * sr, u[1] * cr - r[1] * sr, u[2] * cr - r[2] * sr];
  basis = { f, r: r2, u: u2 };
}
const FOCAL = 880;
function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * basis.f[0] + dy * basis.f[1] + dz * basis.f[2];
  if (cz < 2) return null;
  const cx = dx * basis.r[0] + dy * basis.r[1] + dz * basis.r[2];
  const cyy = dx * basis.u[0] + dy * basis.u[1] + dz * basis.u[2];
  return [W / 2 + (cx / cz) * FOCAL, H / 2 - (cyy / cz) * FOCAL, cz];
}
function poly(points, fill, stroke) {
  ctx.beginPath();
  let started = false;
  for (const pt of points) {
    if (!pt) return;
    if (!started) { ctx.moveTo(pt[0], pt[1]); started = true; } else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
}
const FOG = [0.98, 0.62, 0.42]; // dusk haze
function fogged(rgb, depth, light) {
  const t = clamp(1 - Math.exp(-depth / 5200), 0, 0.88);
  const r = Math.round(255 * lerp(rgb[0] * light, FOG[0], t));
  const g = Math.round(255 * lerp(rgb[1] * light, FOG[1], t));
  const b = Math.round(255 * lerp(rgb[2] * light, FOG[2], t));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

// ---------- scenery ----------
const clouds = [];
for (let i = 0; i < 46; i++) {
  clouds.push({ x: (hash2(i, 7) - 0.5) * 16000, z: (hash2(i, 13) - 0.5) * 16000,
    y: 620 + hash2(i, 3) * 420, s: 260 + hash2(i, 5) * 520 });
}
const trees = [];
for (let i = 0; i < 260; i++) {
  const x = (hash2(i, 41) - 0.5) * 9000, z = (hash2(i, 43) - 0.5) * 9000;
  const h = terrainH(x, z);
  if (h > 4 && h < 190 && riverDist(x, z) < 950 && Math.hypot(x, z) > 800)
    trees.push({ x, z, h, s: 7 + hash2(i, 47) * 8 });
}
function drawSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2c1b4e'); g.addColorStop(0.42, '#6e3560');
  g.addColorStop(0.66, '#c65b4e'); g.addColorStop(0.8, '#f2995c'); g.addColorStop(1, '#f7b267');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun low in the west, fixed world direction
  const sun = project(cam.x - 9000, cam.y + 1150, cam.z + 2600);
  if (sun) {
    const rad = 240;
    const sg = ctx.createRadialGradient(sun[0], sun[1], 8, sun[0], sun[1], rad);
    sg.addColorStop(0, 'rgba(255,236,190,0.95)'); sg.addColorStop(0.18, 'rgba(255,190,110,0.55)');
    sg.addColorStop(1, 'rgba(255,150,90,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sun[0], sun[1], rad, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe9bd'; ctx.beginPath(); ctx.arc(sun[0], sun[1], 34, 0, TAU); ctx.fill();
  }
  // early stars up high
  ctx.fillStyle = 'rgba(255,244,220,0.7)';
  for (let i = 0; i < 70; i++) {
    const sx = hash2(i, 91) * W, sy = hash2(i, 97) * H * 0.3;
    ctx.globalAlpha = 0.25 + 0.55 * hash2(i, 99) * clamp(1 - sy / (H * 0.32), 0, 1);
    ctx.fillRect(sx, sy, 1.8, 1.8);
  }
  ctx.globalAlpha = 1;
  // clouds as soft lit billboards
  for (const c of clouds) {
    const pt = project(c.x, c.y, c.z);
    if (!pt || pt[2] > 15000) continue;
    const s = c.s * FOCAL / pt[2];
    if (s < 6) continue;
    ctx.globalAlpha = clamp(1.15 - pt[2] / 12000, 0.15, 0.75);
    ctx.fillStyle = '#f6a97e';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(pt[0] + (k - 1.5) * s * 0.34, pt[1] + Math.sin(k * 2.1 + c.x) * s * 0.05,
        s * (0.42 - k * 0.05), s * 0.13, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,214,170,0.8)';
    ctx.beginPath(); ctx.ellipse(pt[0], pt[1] - s * 0.06, s * 0.5, s * 0.1, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawTerrain() {
  const step = 120, half = 34; // 68x68 cells, ~8 km across
  const cx = Math.round(cam.x / step) * step, cz = Math.round(cam.z / step) * step;
  const verts = [];
  for (let j = -half; j <= half; j++) {
    verts[j + half] = [];
    for (let i = -half; i <= half; i++) {
      const x = cx + i * step, z = cz + j * step;
      verts[j + half][i + half] = { x, z, h: terrainH(x, z) };
    }
  }
  const quads = [];
  for (let j = 0; j < half * 2; j++) for (let i = 0; i < half * 2; i++) {
    const a = verts[j][i], b = verts[j][i + 1], c = verts[j + 1][i + 1], d = verts[j + 1][i];
    const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, mh = (a.h + b.h + c.h + d.h) / 4;
    const depth = Math.hypot(mx - cam.x, mz - cam.z);
    if (depth > 8200) continue;
    quads.push({ a, b, c, d, mx, mz, mh, depth });
  }
  quads.sort((p, q) => q.depth - p.depth);
  for (const q of quads) {
    const pa = project(q.a.x, q.a.h, q.a.z), pb = project(q.b.x, q.b.h, q.b.z);
    const pc = project(q.c.x, q.c.h, q.c.z), pd = project(q.d.x, q.d.h, q.d.z);
    if (!pa || !pb || !pc || !pd) continue;
    if (Math.max(pa[0], pb[0], pc[0], pd[0]) < -80 || Math.min(pa[0], pb[0], pc[0], pd[0]) > W + 80) continue;
    if (Math.max(pa[1], pb[1], pc[1], pd[1]) < -80 || Math.min(pa[1], pb[1], pc[1], pd[1]) > H + 80) continue;
    const slope = Math.abs(q.c.h - q.a.h) / (step * 1.41);
    // sun from the west: west-facing slopes catch the light
    const light = clamp(0.82 + (q.a.h - q.b.h) / step * 0.55 + (q.d.h - q.c.h) / step * 0.2, 0.5, 1.18);
    poly([pa, pb, pc, pd], fogged(biome(q.mx, q.mz, q.mh, slope), q.depth, light));
  }
  // trees along the river
  for (const tr of trees) {
    const base = project(tr.x, tr.h, tr.z);
    if (!base || base[2] > 4200) continue;
    const top = project(tr.x, tr.h + tr.s, tr.z);
    if (!top) continue;
    const wpx = Math.max(1.5, tr.s * 0.55 * FOCAL / base[2]);
    ctx.fillStyle = fogged([0.16, 0.34, 0.2], base[2], 0.9);
    ctx.beginPath();
    ctx.moveTo(base[0] - wpx, base[1]); ctx.lineTo(base[0] + wpx, base[1]); ctx.lineTo(top[0], top[1]);
    ctx.closePath(); ctx.fill();
  }
}
function drawStrip(t) {
  const hw = STRIP.wid / 2, hl = STRIP.len / 2;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
    .map(([x, z]) => project(x, 0.4, z));
  poly(corners, fogged([0.32, 0.3, 0.33], Math.hypot(cam.x, cam.z), 1));
  // threshold bars and centreline dashes
  ctx.fillStyle = 'rgba(255,246,225,0.92)';
  for (let i = 0; i < 6; i++) {
    const x = -hw + 4 + i * (STRIP.wid - 8) / 5;
    poly([project(x - 1.6, 0.55, -hl + 8), project(x + 1.6, 0.55, -hl + 8),
          project(x + 1.6, 0.55, -hl + 44), project(x - 1.6, 0.55, -hl + 44)], ctx.fillStyle);
    poly([project(x - 1.6, 0.55, hl - 44), project(x + 1.6, 0.55, hl - 44),
          project(x + 1.6, 0.55, hl - 8), project(x - 1.6, 0.55, hl - 8)], ctx.fillStyle);
  }
  for (let z = -hl + 80; z < hl - 60; z += 90) {
    poly([project(-1.1, 0.55, z), project(1.1, 0.55, z),
          project(1.1, 0.55, z + 42), project(-1.1, 0.55, z + 42)], 'rgba(255,246,225,0.85)');
  }
  // edge lamps, lit for the dusk arrival
  for (let z = -hl; z <= hl; z += 90) {
    for (const sx of [-hw - 3, hw + 3]) {
      const pt = project(sx, 1.6, z);
      if (!pt) continue;
      const r = clamp(900 / pt[2], 1.2, 5);
      ctx.fillStyle = 'rgba(255,196,96,0.35)';
      ctx.beginPath(); ctx.arc(pt[0], pt[1], r * 2.6, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd98c';
      ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, TAU); ctx.fill();
    }
  }
  // hangars and the lamp tower beside the strip
  drawBox(95, 0, -260, 54, 15, 38, [0.55, 0.36, 0.3], [0.4, 0.26, 0.24]);
  drawBox(108, 0, -150, 40, 11, 30, [0.5, 0.4, 0.34], [0.36, 0.3, 0.28]);
  drawBox(-92, 0, 190, 16, 46, 16, [0.85, 0.78, 0.68], [0.6, 0.54, 0.46]);
  const lamp = project(-92, 50, 190);
  if (lamp) {
    const pulse = 0.65 + 0.35 * Math.sin(t * 2.4);
    const r = clamp(2600 / lamp[2], 3, 16) * pulse;
    const lg = ctx.createRadialGradient(lamp[0], lamp[1], 1, lamp[0], lamp[1], r * 3.4);
    lg.addColorStop(0, 'rgba(255,230,170,0.95)'); lg.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lamp[0], lamp[1], r * 3.4, 0, TAU); ctx.fill();
  }
}
function drawBox(x, y, z, w, h, d, side, top) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
  const P = (px, py, pz) => project(px, py, pz);
  const depth = Math.hypot(x - cam.x, z - cam.z);
  poly([P(x0, y, z1), P(x1, y, z1), P(x1, y1, z1), P(x0, y1, z1)], fogged(side, depth, 0.95));
  poly([P(x1, y, z0), P(x1, y, z1), P(x1, y1, z1), P(x1, y1, z0)], fogged(side, depth, 0.72));
  poly([P(x0, y, z0), P(x0, y, z1), P(x0, y1, z1), P(x0, y1, z0)], fogged(side, depth, 1.1));
  poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], fogged(top, depth, 1.05));
}
function drawRings(t) {
  game.rings.forEach((ring, idx) => {
    const isNext = idx === game.nextRing;
    const seg = 40, pts = [];
    const rx = Math.cos(ring.yaw), rz = -Math.sin(ring.yaw); // ring's right vector
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU;
      const px = ring.x + rx * Math.cos(a) * ring.r;
      const pz = ring.z + rz * Math.cos(a) * ring.r;
      const py = ring.y + Math.sin(a) * ring.r;
      pts.push(project(px, py, pz));
    }
    if (pts.some(p => !p)) return;
    const depth = pts[0][2];
    const width = clamp(5200 / depth, 1.6, 13);
    const glow = isNext ? 0.75 + 0.25 * Math.sin(t * 4 + ring.pulse) : 0.3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ring.passed ? 'rgba(140,230,170,0.5)'
      : isNext ? 'rgba(255,166,66,' + (0.35 * glow) + ')' : 'rgba(255,190,120,0.16)';
    ctx.lineWidth = width * 2.7;
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    ctx.strokeStyle = ring.passed ? '#8fe6aa' : isNext ? '#ffb84d' : 'rgba(255,205,150,0.75)';
    ctx.lineWidth = width;
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
    // ember beads riding the rim
    for (let i = 0; i < 10; i++) {
      const a = t * 0.7 + i / 10 * TAU;
      const px = ring.x + rx * Math.cos(a) * ring.r;
      const pz = ring.z + rz * Math.cos(a) * ring.r;
      const pt = project(px, ring.y + Math.sin(a) * ring.r, pz);
      if (!pt) continue;
      ctx.fillStyle = isNext ? '#ffe3a8' : 'rgba(255,220,170,0.8)';
      ctx.beginPath(); ctx.arc(pt[0], pt[1], clamp(width * 0.55, 1.2, 5), 0, TAU); ctx.fill();
    }
    // beacon pillar under the next ring so it reads from far off
    if (isNext) {
      const top = project(ring.x, ring.y - ring.r, ring.z);
      const bot = project(ring.x, Math.max(terrainH(ring.x, ring.z), 0), ring.z);
      if (top && bot) {
        const bg = ctx.createLinearGradient(0, top[1], 0, bot[1]);
        bg.addColorStop(0, 'rgba(255,176,84,0.4)'); bg.addColorStop(1, 'rgba(255,176,84,0)');
        ctx.fillStyle = bg;
        const wpx = clamp(15000 / depth, 3, 26);
        ctx.fillRect(top[0] - wpx / 2, top[1], wpx, bot[1] - top[1]);
      }
    }
  });
}

// ---------- the post plane, drawn as lit polygons ----------
function planePoint(lx, ly, lz) {
  // local: x right, y up, z forward; rotate by roll, pitch, yaw into the world
  const p = plane;
  const cr = Math.cos(p.roll), sr = Math.sin(p.roll);
  let x = lx * cr - ly * sr, y = lx * sr + ly * cr, z = lz;
  const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
  const y2 = y * cp + z * sp, z2 = -y * sp + z * cp;
  const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw);
  return [p.x + x * cy + z2 * sy, p.y + y2, p.z - x * sy + z2 * cy];
}
function pp(lx, ly, lz) { const w = planePoint(lx, ly, lz); return project(w[0], w[1], w[2]); }
function drawPlane(t) {
  if (game.camera === 'cockpit') return;
  const brass = '#c98a3d', brassDark = '#9a6527', canvasCol = '#e8dcc0', red = '#a63d2f';
  const shade = '#7c4f1e';
  // tail feathers first, then fuselage, wings, nose and the spinning prop disc
  poly([pp(-0.25, 0.5, -5.6), pp(0.25, 0.5, -5.6), pp(0.25, 2.5, -6.4), pp(-0.25, 2.5, -6.4)], red);
  poly([pp(-3.4, 0.55, -5.9), pp(3.4, 0.55, -5.9), pp(3.1, 0.75, -4.7), pp(-3.1, 0.75, -4.7)], canvasCol);
  // fuselage as a tapered prism
  const ringAt = (z, w, h, cy) => [[-w, cy - h, z], [w, cy - h, z], [w, cy + h, z], [-w, cy + h, z]];
  const sections = [ringAt(-5.8, 0.32, 0.4, 0.55), ringAt(-2.2, 0.78, 0.85, 0.6),
                    ringAt(1.4, 0.92, 0.95, 0.62), ringAt(3.6, 0.8, 0.85, 0.6)];
  for (let s = 0; s < sections.length - 1; s++) {
    for (let f = 0; f < 4; f++) {
      const a = sections[s][f], b = sections[s][(f + 1) % 4];
      const c = sections[s + 1][(f + 1) % 4], d = sections[s + 1][f];
      const cols = [shade, brassDark, brass, '#e0a44e'];
      poly([pp(a[0], a[1], a[2]), pp(b[0], b[1], b[2]), pp(c[0], c[1], c[2]), pp(d[0], d[1], d[2])], cols[f]);
    }
  }
  // mail sacks strapped behind the cockpit
  poly([pp(-0.7, 1.35, -1.9), pp(0.7, 1.35, -1.9), pp(0.62, 2.0, -1.2), pp(-0.62, 2.0, -1.2)], '#8a6b45');
  // main wing with red tips and struts
  poly([pp(-7.6, 1.62, 0.4), pp(7.6, 1.62, 0.4), pp(7.6, 1.78, 2.5), pp(-7.6, 1.78, 2.5)], canvasCol);
  poly([pp(-7.6, 1.63, 0.4), pp(-6.2, 1.63, 0.4), pp(-6.2, 1.79, 2.5), pp(-7.6, 1.79, 2.5)], red);
  poly([pp(6.2, 1.63, 0.4), pp(7.6, 1.63, 0.4), pp(7.6, 1.79, 2.5), pp(6.2, 1.79, 2.5)], red);
  ctx.strokeStyle = 'rgba(60,40,20,0.85)'; ctx.lineWidth = 2;
  for (const sx of [-2.6, 2.6]) {
    const a = pp(sx * 0.3, -0.2, 1.6), b = pp(sx, 1.66, 1.5);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  }
  // cockpit rim and the pilot's scarf
  poly([pp(-0.72, 1.5, -0.5), pp(0.72, 1.5, -0.5), pp(0.72, 1.72, 0.9), pp(-0.72, 1.72, 0.9)], '#5d3d1c');
  const head = pp(0, 2.05, 0.1);
  if (head) {
    ctx.fillStyle = '#d9a066'; ctx.beginPath(); ctx.arc(head[0], head[1], 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.arc(head[0], head[1] - 2.5, 7, Math.PI, TAU); ctx.fill();
    const scarf = pp(Math.sin(t * 9) * 0.5, 1.85, -1.7);
    if (scarf) {
      ctx.strokeStyle = '#c6452f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(head[0], head[1] + 5); ctx.lineTo(scarf[0], scarf[1]); ctx.stroke();
    }
  }
  // engine cowling, prop disc and spinner
  poly([pp(-0.8, -0.25, 3.6), pp(0.8, -0.25, 3.6), pp(0.8, 1.45, 3.6), pp(-0.8, 1.45, 3.6)], brassDark);
  const hub = pp(0, 0.6, 4.15);
  if (hub) {
    const pr = plane.throttle > 0.03 || plane.speed > 4 ? 30 : 12;
    ctx.fillStyle = 'rgba(240,220,190,0.16)';
    ctx.beginPath(); ctx.ellipse(hub[0], hub[1], pr * 0.92, pr, plane.roll, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.75)'; ctx.lineWidth = 4;
    const a = t * (6 + plane.throttle * 46);
    ctx.beginPath();
    ctx.moveTo(hub[0] + Math.cos(a) * pr, hub[1] + Math.sin(a) * pr);
    ctx.lineTo(hub[0] - Math.cos(a) * pr, hub[1] - Math.sin(a) * pr);
    ctx.stroke();
    ctx.fillStyle = red; ctx.beginPath(); ctx.arc(hub[0], hub[1], 6, 0, TAU); ctx.fill();
  }
  // fixed undercart with spatted wheels
  for (const sx of [-1.35, 1.35]) {
    const top = pp(sx * 0.45, -0.3, 1.7), axle = pp(sx, -2.0, 1.9);
    if (top && axle) {
      ctx.strokeStyle = '#4a3418'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(axle[0], axle[1]); ctx.stroke();
      ctx.fillStyle = '#2c2320'; ctx.beginPath(); ctx.arc(axle[0], axle[1], 10, 0, TAU); ctx.fill();
      ctx.fillStyle = brass; ctx.beginPath(); ctx.arc(axle[0], axle[1], 4, 0, TAU); ctx.fill();
    }
  }
  // wingtip lamps
  for (const [sx, col] of [[-7.6, '#ff5a4d'], [7.6, '#5aff8a']]) {
    const pt = pp(sx, 1.7, 1.4);
    if (pt) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.4, 0, TAU); ctx.fill(); }
  }
}
// ---------- cockpit ----------
function gauge(x, y, r, label, frac, text, redFrom) {
  ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c98a3d'; ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = redFrom !== undefined && i / 10 >= redFrom ? '#ff6a55' : '#e8dcc0';
    ctx.lineWidth = i % 5 === 0 ? 2.6 : 1.3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.stroke();
  ctx.fillStyle = '#f3e7cf'; ctx.textAlign = 'center';
  ctx.font = '600 13px Georgia, serif'; ctx.fillText(label, x, y + r * 0.52);
  ctx.font = '700 17px Georgia, serif'; ctx.fillText(text, x, y + r * 0.78);
}
function drawCockpit() {
  const p = plane;
  // nose and cowling ahead
  const noseG = ctx.createLinearGradient(0, H * 0.52, 0, H);
  noseG.addColorStop(0, '#a8742f'); noseG.addColorStop(1, '#6e4a1e');
  ctx.fillStyle = noseG;
  ctx.beginPath();
  ctx.moveTo(W * 0.36, H); ctx.quadraticCurveTo(W * 0.44, H * 0.6, W * 0.5, H * 0.585);
  ctx.quadraticCurveTo(W * 0.56, H * 0.6, W * 0.64, H); ctx.closePath(); ctx.fill();
  // instrument panel
  const panelG = ctx.createLinearGradient(0, H * 0.66, 0, H);
  panelG.addColorStop(0, '#4a3220'); panelG.addColorStop(1, '#2c1d12');
  ctx.fillStyle = panelG;
  ctx.beginPath();
  ctx.moveTo(0, H); ctx.lineTo(0, H * 0.8);
  ctx.quadraticCurveTo(W * 0.5, H * 0.62, W, H * 0.8);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c98a3d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, H * 0.8);
  ctx.quadraticCurveTo(W * 0.5, H * 0.62, W, H * 0.8); ctx.stroke();
  // windshield frame
  ctx.strokeStyle = 'rgba(46,32,18,0.95)'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(W * 0.06, H * 0.82); ctx.lineTo(W * 0.2, H * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.94, H * 0.82); ctx.lineTo(W * 0.8, H * 0.06); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.2, H * 0.06); ctx.lineTo(W * 0.8, H * 0.06); ctx.stroke();
  // gauges: airspeed, altimeter, heading, climb, throttle
  const kt = Math.round(p.speed * 1.944);
  const altFt = Math.round(Math.max(0, p.y - Math.max(terrainH(p.x, p.z), 0)) * 3.281);
  const hdg = ((p.yaw * 180 / Math.PI) % 360 + 360) % 360;
  gauge(W * 0.31, H * 0.845, 62, 'AIRSPEED kt', kt / 180, String(kt), 0.86);
  gauge(W * 0.5, H * 0.82, 70, 'ALTITUDE ft', (altFt % 1000) / 1000, String(altFt));
  gauge(W * 0.69, H * 0.845, 62, 'HEADING', hdg / 360, String(Math.round(hdg)).padStart(3, '0') + '°');
  gauge(W * 0.155, H * 0.875, 46, 'CLIMB', clamp(0.5 + p.vy / 26, 0, 1), String(Math.round(p.vy * 197)));
  gauge(W * 0.845, H * 0.875, 46, 'THROTTLE', p.throttle, Math.round(p.throttle * 100) + '%', 0.92);
  // brass plaque
  ctx.fillStyle = '#c98a3d'; ctx.textAlign = 'center';
  ctx.font = 'italic 600 17px Georgia, serif';
  ctx.fillText('Ondrelune Post — No. 7', W / 2, H * 0.975);
}
// ---------- HUD ----------
function hudText(text, x, y, size, align, col) {
  ctx.font = '700 ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left';
  ctx.fillStyle = 'rgba(30,16,8,0.55)';
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = col || '#fff3da';
  ctx.fillText(text, x, y);
}
function drawHUD(t) {
  const p = plane;
  const kt = Math.round(p.speed * 1.944);
  const agl = Math.max(0, p.y - Math.max(terrainH(p.x, p.z), 0));
  const altFt = Math.round(agl * 3.281);
  const hdg = ((p.yaw * 180 / Math.PI) % 360 + 360) % 360;
  // heading ribbon
  ctx.fillStyle = 'rgba(26,16,34,0.5)';
  ctx.fillRect(W / 2 - 230, 16, 460, 40);
  ctx.strokeStyle = 'rgba(255,205,150,0.6)'; ctx.lineWidth = 1.4;
  ctx.strokeRect(W / 2 - 230, 16, 460, 40);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const x = W / 2 + (d - (hdg - Math.round(hdg / 5) * 5)) * 3.6;
    if (x < W / 2 - 224 || x > W / 2 + 224) continue;
    ctx.strokeStyle = '#ffe9c4'; ctx.lineWidth = deg % 45 === 0 ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, deg % 45 === 0 ? 30 : 38); ctx.stroke();
    if (names[deg]) hudText(names[deg], x, 28, 15, 'center');
  }
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, 58); ctx.lineTo(W / 2 + 7, 58); ctx.lineTo(W / 2, 68); ctx.closePath(); ctx.fill();
  hudText(String(Math.round(hdg)).padStart(3, '0') + '°', W / 2, 92, 21, 'center');
  // speed and altitude tapes
  tape(46, kt, 0, 180, 20, 'kt', 'SPEED');
  tape(W - 46, altFt, 0, 3000, 500, 'ft', 'ALT AGL');
  // pitch ladder + flight path marker
  ctx.strokeStyle = 'rgba(255,240,210,0.75)'; ctx.lineWidth = 2;
  for (const deg of [-20, -10, 10, 20]) {
    const y = H / 2 - (p.pitch * 180 / Math.PI - deg) * 7;
    if (y < 90 || y > H - 130) continue;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 95, y); ctx.lineTo(W / 2 - 34, y);
    ctx.moveTo(W / 2 + 34, y); ctx.lineTo(W / 2 + 95, y);
    ctx.stroke();
    hudText(String(Math.abs(deg)), W / 2 - 108, y + 5, 14, 'right');
  }
  ctx.strokeStyle = '#ffd98c'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 13, 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 30, H / 2); ctx.lineTo(W / 2 - 13, H / 2);
  ctx.moveTo(W / 2 + 13, H / 2); ctx.lineTo(W / 2 + 30, H / 2);
  ctx.moveTo(W / 2, H / 2 - 24); ctx.lineTo(W / 2, H / 2 - 13);
  ctx.stroke();
  // next-ring guide arrow
  const ring = game.rings[game.nextRing];
  const target = ring || { x: 0, y: 60, z: 0 };
  const bearing = Math.atan2(target.x - p.x, target.z - p.z);
  const rel = angNorm(bearing - p.yaw);
  const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
  const ax = W / 2 + Math.sin(rel) * 300, ay = 128 + (1 - Math.cos(rel)) * 26;
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
  ctx.fillStyle = ring ? '#ffb84d' : '#8fe6aa';
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12);
  ctx.closePath(); ctx.fill(); ctx.restore();
  hudText(ring ? 'Ring ' + (game.nextRing + 1) + '/' + game.rings.length + ' · ' + dist + ' m'
               : 'Strip · ' + dist + ' m', W / 2, 168, 19, 'center', ring ? '#ffd98c' : '#b8f2c8');
  // score, time, wind, throttle bar
  const mm = Math.floor(game.time / 60), ss = Math.floor(game.time % 60);
  hudText('Score ' + game.score, 26, 40, 24, 'left');
  hudText(ROUTES[game.route].name + ' · ' + mm + ':' + String(ss).padStart(2, '0'), 26, 70, 17, 'left', '#ffe0b0');
  const windKt = Math.round(ROUTES[game.route].wind * (1 + game.gust * 0.45) * 1.944);
  hudText('Wind ' + windKt + ' kt W' + (p.flaps ? ' · FLAPS' : ''), W - 26, 40, 19, 'right');
  ctx.fillStyle = 'rgba(26,16,34,0.55)'; ctx.fillRect(26, H - 44, 190, 17);
  ctx.fillStyle = p.throttle > 0.9 ? '#ff8a5c' : '#ffb84d';
  ctx.fillRect(28, H - 42, 186 * p.throttle, 13);
  hudText('THR ' + Math.round(p.throttle * 100) + '%', 26, H - 52, 15, 'left');
  hudText('C camera · F flaps · B brake · P pause · R restart · M sound', W - 26, H - 24, 15, 'right', 'rgba(255,240,215,0.85)');
  // stall warning
  if (!p.onGround && p.speed < (p.flaps ? 19 : 24) + 2) {
    const blink = Math.sin(t * 9) > -0.2;
    if (blink) hudText('STALL', W / 2, H * 0.3, 40, 'center', '#ff7a5c');
  }
  if (game.msgT > 0 && game.msg) {
    ctx.globalAlpha = clamp(game.msgT, 0, 1);
    hudText(game.msg, W / 2, H - 86, 24, 'center', '#fff3da');
    ctx.globalAlpha = 1;
  }
  drawMinimap();
  if (game.paused) {
    ctx.fillStyle = 'rgba(18,10,26,0.55)'; ctx.fillRect(0, 0, W, H);
    hudText('Paused — P to resume', W / 2, H / 2, 42, 'center');
  }
}
function tape(x, value, lo, hi, step, unit, label) {
  const top = 150, bot = H - 170, mid = (top + bot) / 2;
  ctx.fillStyle = 'rgba(26,16,34,0.5)';
  ctx.fillRect(x - 34, top - 34, 68, bot - top + 68);
  ctx.strokeStyle = 'rgba(255,205,150,0.55)'; ctx.lineWidth = 1.3;
  ctx.strokeRect(x - 34, top - 34, 68, bot - top + 68);
  const span = (hi - lo) / 3.2;
  for (let v = Math.floor((value - span) / step) * step; v <= value + span; v += step) {
    if (v < lo || v > hi + step) continue;
    const y = mid - (v - value) / span * (bot - top) / 2;
    if (y < top - 18 || y > bot + 18) continue;
    ctx.strokeStyle = '#ffe9c4'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x - 12, y); ctx.stroke();
    if (Math.abs(y - mid) > 24) hudText(String(v), x + 30, y + 5, 14, 'right');
  }
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.moveTo(x - 40, mid); ctx.lineTo(x - 28, mid - 9); ctx.lineTo(x - 28, mid + 9);
  ctx.closePath(); ctx.fill();
  hudText(String(value), x + 4, mid + 8, 24, 'center', '#ffd98c');
  hudText(label + ' ' + unit, x, top - 44, 14, 'center', '#ffe0b0');
}
function drawMinimap() {
  const mx = W - 118, my = H - 196, mr = 82, scale = mr / 5200;
  ctx.fillStyle = 'rgba(24,26,40,0.62)';
  ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(mx, my, mr - 2, 0, TAU); ctx.clip();
  // river hint
  ctx.strokeStyle = 'rgba(110,190,215,0.8)'; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let z = -5200; z <= 5200; z += 260) {
    const rx = -1400 + Math.sin(z * 0.00045) * 900 + Math.sin(z * 0.0016) * 260;
    const px = mx + (rx - plane.x) * scale, py = my - (z - plane.z) * scale;
    if (z === -5200) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // strip
  ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(mx + (0 - plane.x) * scale, my - (-450 - plane.z) * scale);
  ctx.lineTo(mx + (0 - plane.x) * scale, my - (450 - plane.z) * scale);
  ctx.stroke();
  // rings
  game.rings.forEach((ring, i) => {
    const px = mx + (ring.x - plane.x) * scale, py = my - (ring.z - plane.z) * scale;
    ctx.fillStyle = ring.passed ? '#8fe6aa' : i === game.nextRing ? '#ffb84d' : 'rgba(255,220,180,0.75)';
    ctx.beginPath(); ctx.arc(px, py, i === game.nextRing ? 6 : 4, 0, TAU); ctx.fill();
  });
  ctx.restore();
  // plane arrow, north-up map
  ctx.save(); ctx.translate(mx, my); ctx.rotate(plane.yaw);
  ctx.fillStyle = '#fff3da';
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 9); ctx.lineTo(0, 4); ctx.lineTo(-7, 9);
  ctx.closePath(); ctx.fill(); ctx.restore();
  hudText('N', mx, my - mr - 8, 16, 'center', '#ffe0b0');
}

// ---------- title and results screens (live scene behind) ----------
function drawTitle(t) {
  ctx.fillStyle = 'rgba(22,12,34,0.42)'; ctx.fillRect(0, 0, W, H);
  hudText('ONDRELUNE', W / 2, 128, 84, 'center', '#ffe9c4');
  hudText('— The Ember Run —', W / 2, 176, 34, 'center', '#ffb84d');
  hudText('Thread the ember rings over the salt terraces, then land before dark.', W / 2, 220, 21, 'center');
  hudText('Mouse or arrows steer · W/S throttle · F flaps · C camera', W / 2, 252, 19, 'center', '#ffe0b0');
  ROUTES.forEach((route, i) => {
    const x = W / 2 - 470 + i * 320, y = 470, w = 300, h = 168;
    const sel = game.route === i;
    ctx.fillStyle = sel ? 'rgba(94,52,30,0.88)' : 'rgba(34,22,44,0.82)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = sel ? '#ffb84d' : 'rgba(255,205,150,0.5)';
    ctx.lineWidth = sel ? 3.4 : 1.6; ctx.stroke();
    hudText((i + 1) + ' · ' + route.name, x + w / 2, y + 42, 24, 'center', sel ? '#ffd98c' : '#fff3da');
    hudText(route.rings + ' rings · wind ' + Math.round(route.wind * 1.944) + ' kt', x + w / 2, y + 74, 17, 'center', '#ffe0b0');
    wrapText(route.blurb, x + w / 2, y + 104, w - 36, 19);
    const best = game.best[i];
    hudText(best ? 'Best ' + best : 'No delivery yet', x + w / 2, y + h - 18, 16, 'center',
      best ? '#b8f2c8' : 'rgba(255,240,215,0.7)');
  });
  const blink = 0.72 + 0.28 * Math.sin(t * 3.2);
  ctx.globalAlpha = blink;
  hudText('Press 1, 2 or 3 — or click a route card', W / 2, 694, 22, 'center');
  ctx.globalAlpha = 1;
}
function wrapText(text, cx, y, maxW, size) {
  ctx.font = '400 ' + size + 'px Georgia, serif'; ctx.textAlign = 'center';
  const words = text.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillStyle = '#f3e7cf'; ctx.fillText(line.trim(), cx, yy);
      line = ''; yy += size + 5;
    }
    line += word + ' ';
  }
  ctx.fillStyle = '#f3e7cf'; ctx.fillText(line.trim(), cx, yy);
}
function drawDone() {
  ctx.fillStyle = 'rgba(22,12,34,0.58)'; ctx.fillRect(0, 0, W, H);
  const landed = game.landed || {};
  const title = landed.complete ? 'The post is delivered'
    : game.nextRing >= game.rings.length ? 'Home, but the light beat you'
    : 'The run ends short';
  hudText(title, W / 2, 210, 56, 'center', '#ffe9c4');
  const mm = Math.floor(game.time / 60), ss = Math.floor(game.time % 60);
  const rows = [
    ['Route', ROUTES[game.route].name],
    ['Rings threaded', game.nextRing + ' of ' + game.rings.length],
    ['Time', mm + ':' + String(ss).padStart(2, '0') + ' (par ' + Math.floor(ROUTES[game.route].par / 60) + ':' + String(ROUTES[game.route].par % 60).padStart(2, '0') + ')'],
    ['Landing', landed.onStrip ? 'on the strip' : 'off-strip'],
    ['Time bonus', String(landed.timeBonus || 0)],
    ['Score', String(game.score)],
    ['Best on this route', String(game.best[game.route] || game.score)],
  ];
  rows.forEach(([k, v], i) => {
    hudText(k, W / 2 - 30, 300 + i * 46, 24, 'right', '#ffe0b0');
    hudText(v, W / 2 + 30, 300 + i * 46, 24, 'left');
  });
  hudText('Press Enter for the route board', W / 2, 660, 23, 'center', '#ffd98c');
}
// ---------- scene composition ----------
function render(t) {
  computeBasis();
  ctx.save();
  if (game.shake > 0.02) {
    ctx.translate((Math.random() - 0.5) * game.shake * 14, (Math.random() - 0.5) * game.shake * 11);
  }
  drawSky(t);
  drawTerrain();
  drawStrip(t);
  drawRings(t);
  drawPlane(t);
  ctx.restore();
  if (game.mode === 'fly' || game.mode === 'done') {
    if (game.camera === 'cockpit' && game.mode === 'fly') drawCockpit();
    if (game.mode === 'fly') drawHUD(t);
  }
  if (game.mode === 'title') drawTitle(t);
  if (game.mode === 'done') drawDone();
}
// ---------- screenshot staging: ?shot=cover|cockpit|approach|bank ----------
// Real renders of the game itself, posed mid-flight for the entry screenshots.
const shot = new URLSearchParams(location.search).get('shot');
function stageShot(name) {
  resetFlight(1);
  game.mode = 'fly'; game.started = true;
  const ring = game.rings[2];
  if (name === 'cover') {
    Object.assign(plane, { x: ring.x - Math.sin(ring.yaw) * 260, z: ring.z - Math.cos(ring.yaw) * 260,
      y: ring.y + 14, yaw: ring.yaw, pitch: 0.02, roll: -0.16, speed: 46, throttle: 0.72, onGround: false });
    game.nextRing = 2; game.score = 1540; game.time = 96; game.camera = 'chase';
    say('Ring 3 of 11 — the mesas catch the last light', 99);
  } else if (name === 'cockpit') {
    const r4 = game.rings[4];
    Object.assign(plane, { x: r4.x - Math.sin(r4.yaw) * 420, z: r4.z - Math.cos(r4.yaw) * 420,
      y: r4.y + 18, yaw: r4.yaw, pitch: 0.03, roll: 0.14,
      speed: 52, throttle: 0.8, onGround: false, vy: 4 });
    game.nextRing = 4; game.score = 2890; game.time = 151; game.camera = 'cockpit';
    say('Cockpit view — gauges lit, ring ahead', 99);
  } else if (name === 'approach') {
    Object.assign(plane, { x: 26, z: -1350, y: 128, yaw: -0.02, pitch: -0.07, roll: 0.04,
      speed: 31, throttle: 0.34, onGround: false, flaps: 1, vy: -3.4 });
    game.nextRing = game.rings.length; game.score = 6120; game.time = 274; game.camera = 'chase';
    game.rings.forEach(r => { r.passed = true; });
    say('Final approach — flaps down, lamps lit', 99);
  } else if (name === 'bank') {
    const r5 = game.rings[5];
    Object.assign(plane, { x: r5.x - Math.sin(r5.yaw) * 380, z: r5.z - Math.cos(r5.yaw) * 380,
      y: r5.y + 30, yaw: r5.yaw + 0.1, pitch: 0.04, roll: -0.55, speed: 55, throttle: 0.86, onGround: false });
    game.nextRing = 5; game.score = 3980; game.time = 203; game.camera = 'chase';
    say('Banking for the high ring over the river bend', 99);
  }
  cam.x = plane.x - Math.sin(plane.yaw) * 34;
  cam.z = plane.z - Math.cos(plane.yaw) * 34;
  cam.y = plane.y + 10.5; cam.yaw = plane.yaw; cam.pitch = plane.pitch * 0.72 - 0.06;
  cam.roll = plane.roll * 0.55;
}
if (shot) stageShot(shot); else resetFlight(0);
// title backdrop: a slow orbit over the strip at dusk
let last = performance.now(), titleAngle = 0.6;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  const t = now / 1000;
  if (game.mode === 'title') {
    titleAngle += dt * 0.045;
    cam.x = Math.sin(titleAngle) * 620; cam.z = Math.cos(titleAngle) * 620 - 120;
    cam.y = 150 + Math.sin(t * 0.24) * 22;
    cam.yaw = Math.atan2(-cam.x, -120 - cam.z);
    cam.pitch = -0.13; cam.roll = Math.sin(t * 0.3) * 0.03;
    plane.x = 0; plane.z = -240; plane.y = 2.2; plane.yaw = 0; plane.roll = 0; plane.pitch = 0;
    plane.throttle = 0; plane.speed = 0;
    if (game.rings.length === 0) game.rings = buildRings(0);
  } else if (game.mode === 'fly' && !game.paused && !shot) {
    stepPhysics(dt);
    updateCamera(dt);
  } else if (shot) {
    updateCamera(0);
  }
  render(t);
  audioTick();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
