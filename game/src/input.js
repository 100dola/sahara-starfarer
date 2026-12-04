// game/src/input.js — Input handling & rover steering for Sahara Starfarer
// Attaches to window.SF (shared with config.js, world.js, random.js)

SF.keys = { up: false, down: false, left: false, right: false, scan: false };

SF.bindInput = function(canvas, state) {
  function setKey(code, down) {
    switch (code) {
      case 'ArrowUp': case 'KeyW': SF.keys.up = down; break;
      case 'ArrowDown': case 'KeyS': SF.keys.down = down; break;
      case 'ArrowLeft': case 'KeyA': SF.keys.left = down; break;
      case 'ArrowRight': case 'KeyD': SF.keys.right = down; break;
      case 'Space': SF.keys.scan = down; break;
    }
  }

  window.addEventListener('keydown', function(e) {
    if (e.repeat) return;
    var code = e.code;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS' ||
        code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD' ||
        code === 'Space') {
      e.preventDefault();
    }
    setKey(code, true);

    // KeyL — land / takeoff
    if (code === 'KeyL') {
      if (state.mode === 'space') {
        if (!SF.land(state)) {
          var p = SF.canLand(state);
          state.toast = { text: 'Come closer and slow down to land', t: 2.2 };
        }
      } else {
        SF.takeoff(state);
      }
    }
    // KeyF — refuel
    if (code === 'KeyF') {
      SF.refuel(state);
    }
    // KeyR — restart survey
    if (code === 'KeyR') {
      Object.assign(state, SF.newGame());
    }
  });

  window.addEventListener('keyup', function(e) {
    setKey(e.code, false);
  });

  // Canvas click handling
  canvas.addEventListener('click', function(e) {
    var rect = canvas.getBoundingClientRect();
    var scaleX = 1280 / rect.width;
    var scaleY = 716 / rect.height;
    var cx = (e.clientX - rect.left) * scaleX;
    var cy = (e.clientY - rect.top) * scaleY;

    if (state.mode === 'space') {
      var wx = cx + state.cam.x;
      var wy = cy + state.cam.y;
      var planets = SF.visiblePlanets(state);
      for (var i = 0; i < planets.length; i++) {
        var p = planets[i];
        var dx = wx - p.x, dy = wy - p.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= p.r + 26) {
          state.targetId = p.id;
          state.toast = { text: 'Course set: ' + p.name, t: 2.2 };
          break;
        }
      }
    } else if (state.mode === 'surface') {
      state.roverTarget = { x: cx, y: cy };
    }
  });
};

SF.steerRover = function(state, dt) {
  if (state.mode !== 'surface' || !state.roverTarget) return;
  var r = state.rover;
  var tx = state.roverTarget.x, ty = state.roverTarget.y;
  var dx = tx - r.x, dy = ty - r.y;
  var dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 8) {
    state.roverTarget = null;
    return;
  }
  var targetAngle = Math.atan2(dy, dx);
  var diff = targetAngle - r.angle;
  while (diff <= -Math.PI) diff += 2 * Math.PI;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  var turnRate = 3.0 * dt;
  if (diff > turnRate) diff = turnRate;
  else if (diff < -turnRate) diff = -turnRate;
  r.angle += diff;
  r.x += Math.cos(r.angle) * 150 * dt;
  r.y += Math.sin(r.angle) * 150 * dt;
  r.x = Math.max(40, Math.min(1240, r.x));
  r.y = Math.max(190, Math.min(690, r.y));

  // collection check after moving
  var pts = state.points[state.currentId] || [];
  for (var i = 0; i < pts.length; i++) {
    var pt = pts[i];
    if (!pt.found && pt.revealed) {
      var dx2 = pt.x - r.x, dy2 = pt.y - r.y;
      if (dx2 * dx2 + dy2 * dy2 < 1156) SF.collect(state, pt);
    }
  }
};

