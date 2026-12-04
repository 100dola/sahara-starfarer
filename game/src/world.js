// game/src/world.js — Sahara Starfarer world state & rules
// Attaches to window.SF (shared with config.js, random.js)

SF.planetById = function(id) {
  return SF.CONFIG.PLANETS.find(function(p) { return p.id === id; });
};

SF.newGame = function() {
  return {
    mode: 'space',
    sol: 1,
    clock: 0,
    fuel: 100,
    credits: 120,
    ore: 0,
    ship: {
      x: 430, y: 560,
      vx: 0, vy: 0,
      angle: -Math.PI / 2,
      thrusting: false,
      trail: [],
      particles: []
    },
    cam: { x: 0, y: 0 },
    targetId: 'zafir',
    currentId: null,
    rover: { x: 640, y: 480, angle: 0 },
    scanT: -1,
    scanCd: 0,
    points: {},
    log: [],
    found: {},
    revealedNur: false,
    surveyed: {},
    banner: null,
    toast: null,
    dusk: false,
    won: false,
    over: false
  };
};

SF.surfacePoints = function(state, planetId) {
  if (state.points[planetId]) return state.points[planetId];
  var discoveries = SF.CONFIG.DISCOVERIES[planetId] || [];
  var rng = SF.rng(SF.hashStr('surface-' + planetId));
  var points = [];
  for (var i = 0; i < discoveries.length; i++) {
    var tries = 0, x, y, ok;
    do {
      x = 120 + rng() * 1040;
      y = 250 + rng() * 400;
      ok = true;
      for (var j = 0; j < points.length; j++) {
        var dx = x - points[j].x, dy = y - points[j].y;
        if (dx * dx + dy * dy < 8100) { ok = false; break; }
      }
      tries++;
    } while (!ok && tries < 20);
    points.push({ i: i, x: x, y: y, disc: discoveries[i], found: false, revealed: false });
  }
  state.points[planetId] = points;
  return points;
};

SF.dist = function(x1, y1, x2, y2) {
  var dx = x2 - x1, dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
};

SF.nearestPlanet = function(state) {
  var best = null, bestD = Infinity;
  var ship = state.ship;
  for (var i = 0; i < SF.CONFIG.PLANETS.length; i++) {
    var p = SF.CONFIG.PLANETS[i];
    var d = SF.dist(ship.x, ship.y, p.x, p.y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return { planet: best, d: bestD };
};

SF.stepSpace = function(state, dt, keys) {
  var s = state.ship, cfg = SF.CONFIG;
  // rotation
  if (keys.left)  s.angle -= 2.6 * dt;
  if (keys.right) s.angle += 2.6 * dt;
  // thrust
  if (keys.up && state.fuel > 0) {
    var ax = Math.cos(s.angle) * 150;
    var ay = Math.sin(s.angle) * 150;
    s.vx += ax * dt; s.vy += ay * dt;
    state.fuel = Math.max(0, state.fuel - 2.0 * dt);
    s.thrusting = true;
    // particles at tail
    for (var k = 0; k < 2; k++) {
      var spread = (Math.random() - 0.5) * 0.6;
      var pa = s.angle + Math.PI + spread;
      var spd = 40 + Math.random() * 60;
      s.particles.unshift({
        x: s.x, y: s.y,
        vx: Math.cos(pa) * spd,
        vy: Math.sin(pa) * spd,
        life: 0.5
      });
    }
  } else {
    s.thrusting = false;
  }
  // brake
  if (keys.down) {
    var factor = 1 - 1.8 * dt;
    if (factor < 0) factor = 0;
    s.vx *= factor; s.vy *= factor;
  }
  // velocity damping (0.995 per frame at 60fps)
  var damp = Math.pow(0.995, dt * 60);
  s.vx *= damp; s.vy *= damp;
  // integrate
  s.x += s.vx * dt; s.y += s.vy * dt;
  // world bounds
  var minX = 30, maxX = cfg.WORLD_W - 30, minY = 30, maxY = cfg.WORLD_H - 30;
  if (s.x < minX) { s.x = minX; s.vx = 0; }
  else if (s.x > maxX) { s.x = maxX; s.vx = 0; }
  if (s.y < minY) { s.y = minY; s.vy = 0; }
  else if (s.y > maxY) { s.y = maxY; s.vy = 0; }
  // trail
  s.trail.unshift({ x: s.x, y: s.y });
  if (s.trail.length > 26) s.trail.length = 26;
  // particles age
  for (var pi = s.particles.length - 1; pi >= 0; pi--) {
    var pt = s.particles[pi];
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    if (pt.life <= 0) s.particles.splice(pi, 1);
  }
  // clock & sol
  state.clock += dt;
  state.sol = 1 + Math.floor(state.clock / 240);
  // camera
  state.cam.x = Math.max(0, Math.min(cfg.WORLD_W - cfg.VIEW_W, s.x - cfg.VIEW_W / 2));
  state.cam.y = Math.max(0, Math.min(cfg.WORLD_H - cfg.VIEW_H, s.y - cfg.VIEW_H / 2));
  // banner/toast timers
  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  if (state.toast) {
    state.toast.t -= dt;
    if (state.toast.t <= 0) state.toast = null;
  }
};

SF.canLand = function(state) {
  var np = SF.nearestPlanet(state);
  if (!np.planet) return null;
  if (np.planet.kind === 'station') return null;
  if (np.d < 85) {
    var spd = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
    if (spd < 70) return np.planet;
  }
  return null;
};

SF.land = function(state) {
  var p = SF.canLand(state);
  if (!p) return false;
  state.mode = 'surface';
  state.currentId = p.id;
  state.rover = { x: 640, y: 480, angle: 0 };
  state.scanT = -1;
  SF.surfacePoints(state, p.id);
  state.toast = { text: 'Landed on ' + p.name, t: 2.5 };
  return true;
};

SF.takeoff = function(state) {
  if (state.mode !== 'surface') return false;
  if (state.fuel < 3) {
    state.toast = { text: 'Not enough fuel to lift off', t: 2.5 };
    return false;
  }
  var p = SF.planetById(state.currentId);
  state.fuel -= 3;
  state.mode = 'space';
  state.ship.x = p.x;
  state.ship.y = p.y + p.r + 46;
  state.ship.vx = 0;
  state.ship.vy = 40;
  state.ship.angle = Math.PI / 2;
  state.ship.thrusting = false;
  state.currentId = null;
  return true;
};

SF.stepSurface = function(state, dt, keys) {
  var r = state.rover;
  // rotation
  if (keys.left)  r.angle -= 3.0 * dt;
  if (keys.right) r.angle += 3.0 * dt;
  // movement
  var speed = 150;
  if (keys.up) {
    r.x += Math.cos(r.angle) * speed * dt;
    r.y += Math.sin(r.angle) * speed * dt;
  }
  if (keys.down) {
    r.x -= Math.cos(r.angle) * speed * 0.6 * dt;
    r.y -= Math.sin(r.angle) * speed * 0.6 * dt;
  }
  // clamp
  r.x = Math.max(40, Math.min(1240, r.x));
  r.y = Math.max(190, Math.min(690, r.y));
  // scan cooldown
  state.scanCd = Math.max(0, state.scanCd - dt);
  // start scan
  if (keys.scan && state.scanCd <= 0 && state.scanT < 0) {
    state.scanT = 0;
    state.scanCd = 2.2;
  }
  // scan pulse
  if (state.scanT >= 0) {
    state.scanT += dt;
    var radius = state.scanT * 260;
    var pts = state.points[state.currentId] || [];
    for (var i = 0; i < pts.length; i++) {
      var pt = pts[i];
      if (!pt.found && !pt.revealed) {
        var dx = pt.x - r.x, dy = pt.y - r.y;
        if (dx * dx + dy * dy <= radius * radius) pt.revealed = true;
      }
    }
    if (state.scanT > 1.4) state.scanT = -1;
  }
  // collection
  for (var j = 0; j < pts.length; j++) {
    var p2 = pts[j];
    if (!p2.found && p2.revealed) {
      var dx2 = p2.x - r.x, dy2 = p2.y - r.y;
      if (dx2 * dx2 + dy2 * dy2 < 1156) SF.collect(state, p2);
    }
  }
};

SF.collect = function(state, point) {
  point.found = true;
  var d = point.disc;
  state.credits += d.credits || 0;
  state.ore += d.ore || 0;
  if (d.fuel) state.fuel = Math.min(100, state.fuel + d.fuel);
  if (d.kind === 'fragment') state.revealedNur = true;
  state.log.unshift({ planetId: state.currentId, name: d.name, kind: d.kind, sol: state.sol });
  state.found[state.currentId + ':' + point.i] = true;
  // reward summary
  var parts = [];
  if (d.credits) parts.push('+' + d.credits + ' credits');
  if (d.ore) parts.push('+' + d.ore + ' ore');
  if (d.fuel) parts.push('+' + d.fuel + ' fuel');
  if (d.kind === 'fragment') parts.push('Nur revealed on the star map');
  var rewardStr = parts.join(', ');
  state.banner = {
    title: 'DISCOVERY — ' + d.name,
    sub: rewardStr + ' — ' + d.text,
    t: 4.5
  };
  // check if all points of current planet found
  var allFound = true;
  var cpts = state.points[state.currentId] || [];
  for (var k = 0; k < cpts.length; k++) {
    if (!cpts[k].found) { allFound = false; break; }
  }
  if (allFound) {
    state.surveyed[state.currentId] = true;
    // win check: 5 planets surveyed
    var surveyedCount = Object.keys(state.surveyed).length;
    if (surveyedCount >= 5) {
      state.won = true;
      state.banner = {
        title: 'SECTOR SURVEYED',
        sub: 'Every world charted. The Sahara Starfarer comes home.',
        t: 8
      };
    }
  }
};

SF.refuel = function(state) {
  if (state.mode !== 'space') return;
  var caravan = SF.planetById('caravan');
  if (!caravan) return;
  var d = SF.dist(state.ship.x, state.ship.y, caravan.x, caravan.y);
  if (d >= caravan.r + 90) return;
  var price = SF.CONFIG.FUEL_PRICE;
  var maxUnits = 100 - state.fuel;
  var affordable = Math.floor(state.credits / price);
  var units = Math.min(maxUnits, affordable);
  if (units <= 0) {
    state.toast = { text: units === 0 ? 'Tanks full' : 'Not enough credits', t: 2 };
    return;
  }
  state.credits -= units * price;
  state.fuel += units;
  state.toast = { text: 'Refuelled +' + units + ' at The Caravan', t: 2.5 };
};

SF.visiblePlanets = function(state) {
  return SF.CONFIG.PLANETS.filter(function(p) {
    return p.id !== 'nur' || state.revealedNur;
  });
};