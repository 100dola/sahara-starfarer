// game/src/shots.js — Deterministic screenshot scenes for Sahara Starfarer
// Attaches to window.SF (shared with config.js, world.js, random.js, input.js)

SF.SHOT_NAMES = ['cover', 'surface', 'dusk'];

SF.applyShot = function(state, name) {
  var cfg = SF.CONFIG;
  var give = function(planetId, idx) {
    var disc = cfg.DISCOVERIES[planetId][idx];
    var pts = SF.surfacePoints(state, planetId);
    var pt = pts[idx];
    if (pt) {
      pt.found = true;
      pt.revealed = true;
      state.credits += disc.credits || 0;
      state.ore += disc.ore || 0;
      if (disc.kind === 'fragment') state.revealedNur = true;
      state.log.unshift({ planetId: planetId, name: disc.name, kind: disc.kind, sol: state.sol });
      state.found[planetId + ':' + idx] = true;
    }
    // check surveyed
    var allFound = true;
    for (var k = 0; k < pts.length; k++) {
      if (!pts[k].found) { allFound = false; break; }
    }
    if (allFound) state.surveyed[planetId] = true;
  };

  // Reset to clean slate first
  Object.assign(state, SF.newGame());

  if (name === 'cover') {
    state.sol = 7;
    state.clock = 1500;
    state.fuel = 62;
    state.revealedNur = true;
    state.targetId = 'zafir';

    // Ship positioned at (770, 345) pointing toward zafir (1080, 290)
    var zafir = SF.planetById('zafir');
    var angle = Math.atan2(zafir.y - 345, zafir.x - 770);
    state.ship.x = 770;
    state.ship.y = 345;
    state.ship.angle = angle;
    state.ship.vx = Math.cos(angle) * 55;
    state.ship.vy = Math.sin(angle) * 55;
    state.ship.thrusting = true;
    state.ship.trail = [];
    // 26 trail points stepping back along -velocity direction spaced 7px with slight sine curve
    for (var t = 0; t < 26; t++) {
      var backX = state.ship.x - Math.cos(angle) * (t + 1) * 7;
      var backY = state.ship.y - Math.sin(angle) * (t + 1) * 7;
      var sine = Math.sin(t * 0.5) * 3;
      var perpX = -Math.sin(angle) * sine;
      var perpY = Math.cos(angle) * sine;
      state.ship.trail.push({ x: backX + perpX, y: backY + perpY });
    }
    // 10 seeded particles behind tail
    state.ship.particles = [];
    var prng = SF.rng(99);
    for (var p = 0; p < 10; p++) {
      var pa = angle + Math.PI + (prng() - 0.5) * 0.6;
      var spd = 40 + prng() * 60;
      state.ship.particles.unshift({
        x: state.ship.x + Math.cos(pa) * (p + 1) * 5,
        y: state.ship.y + Math.sin(pa) * (p + 1) * 5,
        vx: Math.cos(pa) * spd,
        vy: Math.sin(pa) * spd,
        life: 0.1 + prng() * 0.4
      });
    }
    // Camera: cam.x = clamp(ship.x - 640, 0, WORLD_W - VIEW_W) = 130, cam.y = 0
    state.cam.x = 130;
    state.cam.y = 0;

    // Apply discoveries: give(merah,1), give(merah,0), give(zafir,0)
    give('merah', 1); // Singing Crystal
    give('merah', 0); // Sun-Etched Obelisk
    give('zafir', 0); // Brinepearl Shell
    // Clean HUD values
    state.credits = 340;
    state.ore = 12;

  } else if (name === 'surface') {
    state.mode = 'surface';
    state.currentId = 'merah';
    state.sol = 7;
    state.clock = 1560;
    state.fuel = 58;
    state.credits = 285;
    state.ore = 3;

    // Log: give fossil first (idx 2) then obelisk (idx 0) so obelisk is on top
    give('merah', 2); // Fossil Dune Whale
    give('merah', 0); // Sun-Etched Obelisk

    // Override Singing Crystal (idx 1) position to (820, 430)
    var pts = state.points['merah'];
    if (pts && pts[1]) {
      pts[1].x = 820;
      pts[1].y = 430;
      pts[1].revealed = true;
    }
    state.rover = { x: 660, y: 470, angle: -0.4 };
    state.scanT = 0.55;
    state.banner = {
      title: 'DISCOVERY — Singing Crystal',
      sub: '+3 ore — It hums in D whenever the wind crosses the dunes.',
      t: 99
    };
  } else if (name === 'dusk') {
    state.dusk = true;
    state.sol = 11;
    state.clock = 2600;
    state.fuel = 47;
    state.credits = 520;
    state.ore = 9;
    state.revealedNur = true;
    state.targetId = 'amber';

    // Log: give in order that leaves sensible log (unshift means last given appears first)
    // We want log from top: fragment, aurora shard, coffer, crystal
    // So give in reverse: crystal, coffer, aurora shard, fragment
    give('merah', 1);   // Singing Crystal
    give('zafir', 1);   // Tide-Locked Coffer
    give('thalj', 0);   // Aurora Shard
    give('thalj', 1);   // Star-Chart Fragment

    // Ship at (1870, 470), angle toward thalj centre-ish, drifting vx=-30, vy=10
    var thalj = SF.planetById('thalj');
    var angle = Math.atan2(thalj.y - 470, thalj.x - 1870);
    state.ship.x = 1870;
    state.ship.y = 470;
    state.ship.angle = angle;
    state.ship.vx = -30;
    state.ship.vy = 10;
    state.ship.thrusting = false;
    state.ship.trail = [];
    // 26 trail points behind (to the right, since moving left: stepping +x)
    for (var t = 0; t < 26; t++) {
      var backX = state.ship.x + 30 * (t + 1) * 0.15; // stepping along -vx direction
      var backY = state.ship.y - 10 * (t + 1) * 0.15; // stepping along -vy direction
      var sine = Math.sin(t * 0.5) * 2;
      var perpX = -Math.sin(angle) * sine;
      var perpY = Math.cos(angle) * sine;
      state.ship.trail.push({ x: backX + perpX, y: backY + perpY });
    }
    state.ship.particles = [];
    // Camera: cam.x = clamp(1870 - 640, 0, 1320) = 1230, cam.y = clamp(470 - 358, 0, 984) = 112
    state.cam.x = 1230;
    state.cam.y = 112;
  }

  return state;
};

