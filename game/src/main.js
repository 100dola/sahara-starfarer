// game/src/main.js — Sahara Starfarer entry point, HUD & main loop
// Attaches to window.SF (shared with config.js, world.js, input.js, render.js, shots.js, random.js)

var canvas = document.getElementById('game');
var ctx = canvas.getContext('2d');
var state = SF.newGame();

var q = new URLSearchParams(location.search);
var shot = q.get('shot');
if (shot) { SF.applyShot(state, shot); }

SF.bindInput(canvas, state);

function refreshHUD() {
  var fuel = state.fuel;
  var fill = document.getElementById('fuel-fill');
  var pct = Math.max(0, Math.min(100, fuel)) + '%';
  fill.style.width = pct;
  if (fuel < 25) fill.style.background = '#e0522e';

  document.getElementById('fuel-num').textContent = Math.ceil(fuel);
  document.getElementById('credits').textContent = state.credits;
  document.getElementById('ore').textContent = state.ore;
  document.getElementById('sol').textContent = state.sol;

  var modeLabel = document.getElementById('mode-label');
  if (state.mode === 'space') {
    var target = state.targetId ? SF.planetById(state.targetId) : null;
    if (target) {
      modeLabel.textContent = 'COURSE: ' + target.name.toUpperCase();
    } else {
      modeLabel.textContent = 'DEEP SPACE';
    }
    // Landing hint: show when can land
    var landable = SF.canLand(state);
    if (landable) {
      modeLabel.textContent = 'IN ORBIT — PRESS L TO LAND';
    }
  } else {
    var p = SF.planetById(state.currentId);
    modeLabel.textContent = 'SURFACE — ' + (p ? p.name.toUpperCase() : 'UNKNOWN');
  }

  var surveyedCount = Object.keys(state.surveyed || {}).length;
  document.getElementById('surveyed').textContent = surveyedCount + ' / 5';

  var logRows = document.getElementById('log-rows');
  if (state.log && state.log.length > 0) {
    var html = '';
    var maxRows = Math.min(7, state.log.length);
    for (var i = 0; i < maxRows; i++) {
      var entry = state.log[i];
      var planet = SF.planetById(entry.planetId);
      var planetName = planet ? planet.name : entry.planetId;
      var color = SF.CONFIG.KIND_COLORS[entry.kind] || '#e8c97a';
      html += '<div class="log-row">'
        + '<span class="dot" style="background:' + color + '"></span>'
        + entry.name
        + ' <span class="log-where">' + planetName + ' · Sol ' + entry.sol + '</span>'
        + '</div>';
    }
    logRows.innerHTML = html;
  } else {
    logRows.innerHTML = '<div class="log-row">Nothing yet. The sector waits.</div>';
  }

  // Banner
  var banner = document.getElementById('banner');
  if (state.banner) {
    document.getElementById('banner-title').textContent = state.banner.title;
    document.getElementById('banner-sub').textContent = state.banner.sub;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  // Toast
  var toast = document.getElementById('toast');
  if (state.toast) {
    var text = typeof state.toast === 'string' ? state.toast : state.toast.text;
    toast.textContent = text;
    toast.classList.remove('hidden');
  } else {
    toast.classList.add('hidden');
  }
}

var last = performance.now();
function loop(now) {
  var dt = (now - last) / 1000;
  if (dt > 0.05) dt = 0.05;
  last = now;

  // Normalize toast if it's a plain string (world.js sets string in some places)
  if (typeof state.toast === 'string') {
    state.toast = { text: state.toast, t: 2.6 };
  }

  if (state.mode === 'space') {
    SF.stepSpace(state, dt, SF.keys);
  } else {
    SF.steerRover(state, dt);
    SF.stepSurface(state, dt, SF.keys);
  }

  // Stranded check
  if (state.fuel <= 0) {
    var speed = Math.sqrt(state.ship.vx * state.ship.vx + state.ship.vy * state.ship.vy);
    var caravan = SF.planetById('caravan');
    var nearCaravan = caravan && SF.dist(state.ship.x, state.ship.y, caravan.x, caravan.y) < caravan.r + 90;
    if (state.mode === 'space' && speed < 5 && !nearCaravan) {
      state.over = true;
      state.banner = { title: 'OUT OF FUEL', sub: 'Press R to restart the survey.', t: 999 };
    }
  }

  SF.draw(ctx, state);
  refreshHUD();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
