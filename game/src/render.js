// render.js — space view (part 1 of 2)
// Canvas: 1280x716. All drawing is pure function of state (no Date.now/Math.random).
// Uses SF.rng(seed) and SF.hashStr(str) for deterministic rendering.

window.SF = window.SF || {};

SF.stars = null;
SF.nebula = null;

function buildStars() {
  if (SF.stars) return SF.stars;
  const rng = SF.rng(777);
  const worldStars = [];
  const farStars = [];
  // worldStars: 260 points over world * 0.4 area (parallax 0.4)
  const wAreaW = SF.CONFIG.WORLD_W * 0.4;
  const wAreaH = SF.CONFIG.WORLD_H * 0.4;
  for (let i = 0; i < 260; i++) {
    worldStars.push({
      x: rng() * wAreaW,
      y: rng() * wAreaH,
      r: 0.5 + rng() * 1.1,
      tw: rng() * Math.PI * 2
    });
  }
  // farStars: 180 screen-space points fixed to view
  for (let i = 0; i < 180; i++) {
    farStars.push({
      x: rng() * SF.CONFIG.VIEW_W,
      y: rng() * SF.CONFIG.VIEW_H,
      r: 0.5 + rng() * 1.1,
      tw: rng() * Math.PI * 2
    });
  }
  SF.stars = { worldStars, farStars };
  return SF.stars;
}

function buildNebula() {
  if (SF.nebula) return SF.nebula;
  const rng = SF.rng(4242);
  const colors = [
    'rgba(47,212,196,',   // teal
    'rgba(232,201,122,',  // amber
    'rgba(140,90,220,',   // purple
    'rgba(40,90,180,'     // blue
  ];
  const blobs = [];
  for (let i = 0; i < 7; i++) {
    blobs.push({
      x: rng() * SF.CONFIG.WORLD_W,
      y: rng() * SF.CONFIG.WORLD_H,
      r: 220 + rng() * 300,
      color: colors[i % colors.length]
    });
  }
  SF.nebula = blobs;
  return SF.nebula;
}

SF.shade = function(hex, f) {
  // Parse #rrggbb, multiply channels by f, clamp, return rgb() string
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  if (!m) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(m[1], 16) * f)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(m[2], 16) * f)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(m[3], 16) * f)));
  return `rgb(${r},${g},${b})`;
};

SF.drawSpace = function(ctx, state) {
  const { VIEW_W, VIEW_H, PLANETS, KIND_COLORS } = SF.CONFIG;
  const cam = state.cam;
  const ship = state.ship;
  const clock = state.clock || 0;

  // 1. Background fill
  ctx.fillStyle = state.dusk ? '#070512' : '#04060d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // 2. Nebula blobs (parallax 0.6)
  const nebula = buildNebula();
  for (const b of nebula) {
    const bx = b.x - cam.x * 0.6;
    const by = b.y - cam.y * 0.6;
    // Skip if fully offscreen
    if (bx + b.r < 0 || bx - b.r > VIEW_W || by + b.r < 0 || by - b.r > VIEW_H) continue;
    const grad = ctx.createRadialGradient(bx, by, 0, bx, by, b.r);
    const baseAlpha = state.dusk ? 0.34 : 0.30;
    const colorBase = state.dusk && (b.color.includes('232,201') || b.color.includes('140,90'))
      ? b.color.replace(/rgba?\([^)]+\)/, 'rgba(232,201,122,').replace(/rgba?\([^)]+\)/, 'rgba(140,90,220,')
      : b.color;
    grad.addColorStop(0, colorBase + baseAlpha + ')');
    grad.addColorStop(1, colorBase + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Far stars (fixed screen-space)
  const stars = buildStars();
  for (const s of stars.farStars) {
    const alpha = 0.35 + 0.65 * Math.abs(Math.sin(s.tw + clock * 0.7));
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3b. World stars (parallax 0.5)
  for (const s of stars.worldStars) {
    const sx = s.x - cam.x * 0.5;
    const sy = s.y - cam.y * 0.5;
    if (sx + s.r < 0 || sx - s.r > VIEW_W || sy + s.r < 0 || sy - s.r > VIEW_H) continue;
    const alpha = 0.45 + 0.55 * Math.abs(Math.sin(s.tw + clock * 0.5));
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Route line to target planet
  if (state.targetId) {
    const target = PLANETS.find(p => p.id === state.targetId);
    if (target && (target.id !== 'nur' || state.revealedNur)) {
      const tx = target.x - cam.x;
      const ty = target.y - cam.y;
      const sx = ship.x - cam.x;
      const sy = ship.y - cam.y;
      const dx = tx - sx;
      const dy = ty - sy;
      const dist = Math.hypot(dx, dy);
      // Draw dashed line from ship to planet edge
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = 'rgba(232,201,122,0.55)';
      ctx.lineWidth = 2;
      ctx.lineDashOffset = -clock * 20;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      // Stop at planet edge
      const ux = dx / dist;
      const uy = dy / dist;
      const ex = tx - ux * target.r;
      const ey = ty - uy * target.r;
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.restore();

      // Label at midpoint
      const mx = (sx + ex) * 0.5;
      const my = (sy + ey) * 0.5;
      const fuelCost = Math.round(dist * 0.012);
      const label = `${Math.round(dist)} km · fuel ≈ ${fuelCost}`;
      ctx.font = '11px monospace';
      ctx.fillStyle = '#e8c97a';
      const metrics = ctx.measureText(label);
      const pad = 4;
      ctx.fillStyle = 'rgba(4,6,13,0.85)';
      ctx.fillRect(mx - metrics.width/2 - pad, my - 14, metrics.width + pad*2, 18);
      ctx.fillStyle = '#e8c97a';
      ctx.fillText(label, mx - metrics.width/2, my + 2);
    }
  }

  // 5. Planets (in CONFIG order, which is visible order)
  for (const p of PLANETS) {
    if (p.id === 'nur' && !state.revealedNur) continue;
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    const r = p.r;
    // Skip if fully offscreen with margin
    if (px + r + 90 < 0 || px - r - 90 > VIEW_W || py + r + 90 < 0 || py - r - 90 > VIEW_H) continue;

    ctx.save();
    ctx.translate(px, py);

    // Rings for 'amber' kind (drawn before body: back half, after body: front half)
    const hasRings = p.kind === 'amber';

    // Outer glow
    const glowGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.9);
    glowGrad.addColorStop(0, p.glow + '35'); // alpha ~0.21
    glowGrad.addColorStop(1, p.glow + '00');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Ring back half (if amber)
    if (hasRings) {
      ctx.save();
      ctx.scale(1.7, 0.42);
      ctx.strokeStyle = 'rgba(232,190,110,0.5)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, r, Math.PI, 0, true); // back half (PI to 0, counter-clockwise = lower half visually)
      ctx.stroke();
      ctx.restore();
    }

    // Planet body
    const bodyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, -r * 0.3, -r * 0.3, r);
    bodyGrad.addColorStop(0, SF.shade(p.ground, 1.25));
    bodyGrad.addColorStop(0.55, p.ground);
    bodyGrad.addColorStop(1, p.groundDark);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Terminator (lower-right shadow)
    ctx.save();
    ctx.globalAlpha = 0.38;
    const termGrad = ctx.createRadialGradient(r * 0.6, r * 0.6, 0, r * 0.6, r * 0.6, r * 1.2);
    termGrad.addColorStop(0, 'rgba(0,0,0,0.6)');
    termGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = termGrad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Surface features by kind (deterministic via seeded rng)
    const featRng = SF.rng(SF.hashStr('feat-' + p.id));
    const drawFeatures = () => {
      switch (p.kind) {
        case 'desert': {
          // 6 darker arcs/blotches + 3 canyon lines
          for (let i = 0; i < 6; i++) {
            const ang = featRng() * Math.PI * 2;
            const rad = featRng() * r * 0.7;
            const sz = 8 + featRng() * (r * 0.25);
            ctx.fillStyle = SF.shade(p.groundDark, 0.7 + featRng() * 0.2);
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, sz, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = SF.shade(p.groundDark, 0.5);
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) {
            const ang = featRng() * Math.PI * 2;
            const len = r * (0.3 + featRng() * 0.5);
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r * 0.2, Math.sin(ang) * r * 0.2);
            ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
            ctx.stroke();
          }
          break;
        }
        case 'ocean': {
          // 5 white swirl arcs alpha .35 + 2 lighter patches
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2;
          for (let i = 0; i < 5; i++) {
            const ang = featRng() * Math.PI * 2;
            const rad = featRng() * r * 0.6;
            const sweep = 0.5 + featRng() * 1.5;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, r * 0.15, ang, ang + sweep);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          for (let i = 0; i < 2; i++) {
            const ang = featRng() * Math.PI * 2;
            const rad = featRng() * r * 0.5;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, r * 0.12, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'ice': {
          // 6 white patches + 4 crack lines #8fb4d6
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          for (let i = 0; i < 6; i++) {
            const ang = featRng() * Math.PI * 2;
            const rad = featRng() * r * 0.65;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 6 + featRng() * r * 0.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.strokeStyle = '#8fb4d6';
          ctx.lineWidth = 1.2;
          for (let i = 0; i < 4; i++) {
            const ang = featRng() * Math.PI * 2;
            const len = r * (0.4 + featRng() * 0.5);
            const branches = 1 + Math.floor(featRng() * 3);
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r * 0.15, Math.sin(ang) * r * 0.15);
            for (let b = 0; b < branches; b++) {
              const ba = ang + (featRng() - 0.5) * 0.8;
              ctx.lineTo(Math.cos(ba) * len, Math.sin(ba) * len);
              ctx.moveTo(Math.cos(ang) * r * 0.15, Math.sin(ang) * r * 0.15);
            }
            ctx.stroke();
          }
          break;
        }
        case 'giant': {
          // 6 horizontal bands of alternating shade + big oval spot
          for (let i = 0; i < 6; i++) {
            const y = -r + (i + 0.5) * (r * 2 / 6);
            const bandH = r * 2 / 6 * 0.8;
            ctx.fillStyle = i % 2 === 0
              ? SF.shade(p.ground, 1.1)
              : SF.shade(p.groundDark, 1.15);
            ctx.beginPath();
            // Clip to circle
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.clip();
            ctx.fillRect(-r, y - bandH/2, r * 2, bandH);
          }
          // Great spot
          ctx.fillStyle = SF.shade(p.groundDark, 0.6);
          ctx.beginPath();
          ctx.ellipse(r * 0.3, r * 0.1, r * 0.35, r * 0.2, 0.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'crystal': {
          // 7 polygon shards lighter + glow dots
          for (let i = 0; i < 7; i++) {
            const ang = featRng() * Math.PI * 2;
            const rad = featRng() * r * 0.6;
            const pts = 3 + Math.floor(featRng() * 4);
            const size = 6 + featRng() * r * 0.15;
            ctx.fillStyle = SF.shade(p.ground, 1.3 + featRng() * 0.2);
            ctx.beginPath();
            for (let j = 0; j < pts; j++) {
              const a = ang + j * Math.PI * 2 / pts;
              const rr = size * (0.7 + featRng() * 0.6);
              const x = Math.cos(a) * rr + Math.cos(ang) * rad;
              const y = Math.sin(a) * rr + Math.sin(ang) * rad;
              if (j === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fill();
          }
          // Glow dots
          ctx.fillStyle = 'rgba(232,201,122,0.6)';
          for (let i = 0; i < 5; i++) {
            const ang = featRng() * Math.PI * 2;
            const rad = featRng() * r * 0.7;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * rad, Math.sin(ang) * rad, 2 + featRng() * 3, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case 'station': {
          // Station: grey ring (stroke circle lineWidth 7), 4 spokes, central hub, blinking light
          ctx.strokeStyle = '#8fa3c4';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          // 4 spokes
          ctx.lineWidth = 3;
          for (let i = 0; i < 4; i++) {
            const a = i * Math.PI / 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3);
            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            ctx.stroke();
          }
          // Central hub
          ctx.fillStyle = '#6b8ab8';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
          ctx.fill();
          // Blinking light
          const blinkAlpha = Math.sin(clock * 3) > 0 ? 0.9 : 0.25;
          ctx.fillStyle = `rgba(255,80,80,${blinkAlpha})`;
          ctx.beginPath();
          ctx.arc(r * 0.7, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
    };
    // Clip features to planet circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    drawFeatures();
    ctx.restore();

    // Ring front half (if amber)
    if (hasRings) {
      ctx.save();
      ctx.scale(1.7, 0.42);
      ctx.strokeStyle = 'rgba(232,190,110,0.5)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI, false); // front half (0 to PI)
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // planet translate

    // 6. Planet labels
    const labelY = py + r + 20;
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#eef4ff';
    ctx.textAlign = 'center';
    ctx.fillText(p.name, px, labelY);
    ctx.font = '10.5px monospace';
    ctx.fillStyle = '#8fa3c4';
    ctx.fillText(p.sub, px, labelY + 16);

    // Target indicators
    const isTarget = state.targetId === p.id;
    if (isTarget) {
      // Pulsing ring
      const pulseR = r + 12 + 4 * Math.sin(clock * 2.4);
      ctx.strokeStyle = '#e8c97a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      // Tag
      let tag = 'SURVEY SITE';
      if (p.id === 'caravan') tag = 'REFUEL';
      else if (state.surveyed && state.surveyed[p.id]) tag = 'SURVEYED';
      const tagColor = (tag === 'SURVEYED') ? '#2fd4c4' : '#e8c97a';
      ctx.font = '10px monospace';
      ctx.fillStyle = tagColor;
      const tagY = py - r - 18;
      const metrics = ctx.measureText(tag);
      ctx.fillStyle = 'rgba(4,6,13,0.85)';
      ctx.fillRect(px - metrics.width/2 - 4, tagY - 12, metrics.width + 8, 16);
      ctx.fillStyle = tagColor;
      ctx.fillText(tag, px, tagY + 2);
    } else if (!state.surveyed || !state.surveyed[p.id]) {
      // Unsurveyed diamond marker
      ctx.fillStyle = '#e8c97a';
      ctx.beginPath();
      const mx = px + r + 10;
      const my = py - r - 10;
      ctx.moveTo(mx, my - 5);
      ctx.lineTo(mx + 5, my);
      ctx.lineTo(mx, my + 5);
      ctx.lineTo(mx - 5, my);
      ctx.closePath();
      ctx.fill();
    }
  }

    // 7. Ship trail
  if (ship.trail && ship.trail.length > 1) {
    for (let i = 1; i < ship.trail.length; i++) {
      const p0 = ship.trail[i - 1];
      const p1 = ship.trail[i];
      const sx0 = p0.x - cam.x;
      const sy0 = p0.y - cam.y;
      const sx1 = p1.x - cam.x;
      const sy1 = p1.y - cam.y;
      // Skip if both points offscreen
      if ((sx0 < 0 && sx1 < 0) || (sx0 > VIEW_W && sx1 > VIEW_W) ||
          (sy0 < 0 && sy1 < 0) || (sy0 > VIEW_H && sy1 > VIEW_H)) continue;
      const t = i / ship.trail.length;
      const alpha = 0.15 + 0.35 * t;
      ctx.strokeStyle = `rgba(47,212,196,${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.5 + t * 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();
    }
  }

  // 8. Particles
  if (ship.particles && ship.particles.length) {
    for (const pt of ship.particles) {
      const px = pt.x - cam.x;
      const py = pt.y - cam.y;
      if (px < -4 || px > VIEW_W + 4 || py < -4 || py > VIEW_H + 4) continue;
      const alpha = Math.max(0, Math.min(1, pt.life));
      ctx.fillStyle = `rgba(255,170,60,${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 9. Ship
  const shipX = ship.x - cam.x;
  const shipY = ship.y - cam.y;
  // Only draw if on screen (with margin)
  if (shipX > -50 && shipX < VIEW_W + 50 && shipY > -50 && shipY < VIEW_H + 50) {
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(ship.angle);

    // Engine flame if thrusting
    if (ship.thrusting) {
      const flameLen = 14 + 6 * Math.sin(clock * 40);
      const grad = ctx.createLinearGradient(-18, 0, -18 - flameLen, 0);
      grad.addColorStop(0, 'rgba(255,180,40,0.9)');
      grad.addColorStop(0.5, 'rgba(255,120,20,0.7)');
      grad.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-18, -4);
      ctx.lineTo(-18 - flameLen, 0);
      ctx.lineTo(-18, 4);
      ctx.closePath();
      ctx.fill();
    }

    // Hull: sleek arrow/teardrop ~30px long
    ctx.fillStyle = '#d9a45b';
    ctx.beginPath();
    ctx.moveTo(15, 0);           // nose
    ctx.lineTo(-10, -10);        // left wing base
    ctx.lineTo(-18, -6);         // left wing tip
    ctx.lineTo(-14, 0);          // rear center
    ctx.lineTo(-18, 6);          // right wing tip
    ctx.lineTo(-10, 10);         // right wing base
    ctx.closePath();
    ctx.fill();

    // Trim stripe
    ctx.fillStyle = '#2fd4c4';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -5);
    ctx.lineTo(-12, -3);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-12, 3);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#bfefff';
    ctx.beginPath();
    ctx.arc(8, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    // Wing fin accents
    ctx.fillStyle = '#c4944a';
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-8, -10);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, 10);
    ctx.lineTo(-14, 14);
    ctx.lineTo(-8, 10);
    ctx.fill();

    ctx.restore();
  }

  // 10. Offscreen target arrow
  if (state.targetId) {
    const target = PLANETS.find(p => p.id === state.targetId);
    if (target && (target.id !== 'nur' || state.revealedNur)) {
      const tx = target.x - cam.x;
      const ty = target.y - cam.y;
      // Check if offscreen
      const margin = 40;
      if (tx < -margin || tx > VIEW_W + margin || ty < -margin || ty > VIEW_H + margin) {
        // Clamp to view edge
        const cx = VIEW_W / 2;
        const cy = VIEW_H / 2;
        const dx = tx - cx;
        const dy = ty - cy;
        const ang = Math.atan2(dy, dx);
        // Intersect with view bounds
        let ex, ey;
        const hw = VIEW_W / 2 - 30;
        const hh = VIEW_H / 2 - 30;
        const tx1 = hw / Math.abs(Math.cos(ang));
        const ty1 = hh / Math.abs(Math.sin(ang));
        const tEdge = Math.min(tx1, ty1);
        ex = cx + Math.cos(ang) * tEdge;
        ey = cy + Math.sin(ang) * tEdge;
        // Draw arrow
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(ang);
        ctx.fillStyle = '#e8c97a';
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(-6, 6);
        ctx.lineTo(6, 6);
        ctx.closePath();
        ctx.fill();
        // Name label
        ctx.font = '11px monospace';
        ctx.fillStyle = '#e8c97a';
        ctx.textAlign = 'center';
        ctx.fillText(target.name, 0, 20);
        ctx.restore();
      }
    }
  }

  // 11. Vignette
  const vig = ctx.createRadialGradient(VIEW_W/2, VIEW_H/2, 0, VIEW_W/2, VIEW_H/2, Math.max(VIEW_W, VIEW_H)/1.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
};

// Main draw dispatch
SF.draw = function(ctx, state) {
  if (state.mode === 'surface') {
    SF.drawSurface(ctx, state); // defined in part 2
  } else {
    SF.drawSpace(ctx, state);
  }
};

SF.drawSurface = function(ctx, state) {
  const { VIEW_W, VIEW_H, PLANETS, DISCOVERIES, KIND_COLORS } = SF.CONFIG;
  const p = SF.planetById(state.currentId);
  const clock = state.clock || 0;

  // 1. Sky gradient (y 0..170)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 170);
  skyGrad.addColorStop(0, p.sky);
  skyGrad.addColorStop(1, SF.shade(p.ground, 0.8));
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, VIEW_W, 170);

  // 2. Stars (90 seeded dots, varying alpha)
  const starRng = SF.rng(SF.hashStr('sky-' + p.id));
  for (let i = 0; i < 90; i++) {
    const x = starRng() * VIEW_W;
    const y = starRng() * 170;
    const r = 0.5 + starRng() * 1.2;
    const alpha = 0.25 + starRng() * 0.6;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Planet-kind backdrop
  if (p.kind === 'giant') {
    // Gas giant huge in sky: circle at (980,120) r=150 with bands + ring ellipse
    ctx.save();
    ctx.translate(980, 120);
    // Bands
    for (let b = 0; b < 8; b++) {
      const y = -150 + (b + 0.5) * (300 / 8);
      const bandH = 300 / 8 * 0.85;
      ctx.fillStyle = b % 2 === 0
        ? SF.shade(p.ground, 1.15)
        : SF.shade(p.groundDark, 1.2);
      ctx.beginPath();
      ctx.arc(0, 0, 150, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillRect(-150, y - bandH/2, 300, bandH);
    }
    // Planet body clipped
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, Math.PI * 2);
    ctx.clip();
    const bodyGrad = ctx.createRadialGradient(-45, -45, 0, -45, -45, 150);
    bodyGrad.addColorStop(0, SF.shade(p.ground, 1.25));
    bodyGrad.addColorStop(0.55, p.ground);
    bodyGrad.addColorStop(1, p.groundDark);
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(-150, -150, 300, 300);
    // Ring ellipse
    ctx.save();
    ctx.scale(2.2, 0.35);
    ctx.strokeStyle = 'rgba(200,180,140,0.45)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  } else if (p.kind === 'ocean') {
    // Two moons - pale circles
    const moonRng = SF.rng(SF.hashStr('moon-' + p.id));
    for (let m = 0; m < 2; m++) {
      const mx = 200 + moonRng() * 800;
      const my = 40 + moonRng() * 90;
      const mr = 18 + moonRng() * 22;
      const grad = ctx.createRadialGradient(mx - mr*0.3, my - mr*0.3, 0, mx, my, mr);
      grad.addColorStop(0, 'rgba(255,255,240,0.9)');
      grad.addColorStop(0.6, 'rgba(220,230,255,0.6)');
      grad.addColorStop(1, 'rgba(180,200,240,0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (p.kind === 'ice') {
    // Aurora: 3 translucent wavy vertical bands (sin curves, teal/green alpha .12)
    const auroraRng = SF.rng(SF.hashStr('aurora-' + p.id));
    for (let a = 0; a < 3; a++) {
      const baseX = 150 + auroraRng() * 900;
      const width = 80 + auroraRng() * 120;
      const hueShift = auroraRng() * 60;
      ctx.fillStyle = `rgba(${100 + Math.floor(hueShift*0.5)},${180 + Math.floor(hueShift*0.3)},${200 + Math.floor(hueShift*0.2)},0.12)`;
      ctx.beginPath();
      for (let y = 0; y <= 170; y += 4) {
        const wave = Math.sin(y * 0.05 + clock * 0.8 + a * 2.1) * 18;
        const x = baseX + wave;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineTo(baseX + width, 170);
      ctx.lineTo(baseX + width, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (p.kind === 'desert') {
    // Big low sun: radial gradient at (200,130)
    const sunGrad = ctx.createRadialGradient(200, 130, 0, 200, 130, 140);
    sunGrad.addColorStop(0, 'rgba(255,220,120,0.95)');
    sunGrad.addColorStop(0.3, 'rgba(255,180,60,0.6)');
    sunGrad.addColorStop(1, 'rgba(255,140,30,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(200, 130, 140, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'crystal') {
    // Giant crystal silhouettes on horizon (dark polygons)
    const crystalRng = SF.rng(SF.hashStr('horizon-crystal-' + p.id));
    ctx.fillStyle = SF.shade(p.groundDark, 0.5);
    for (let c = 0; c < 5; c++) {
      const cx = 100 + crystalRng() * 1000;
      const baseY = 170;
      const height = 60 + crystalRng() * 100;
      const pts = 3 + Math.floor(crystalRng() * 3);
      ctx.beginPath();
      for (let j = 0; j < pts; j++) {
        const ang = (j / pts) * Math.PI * 2 - Math.PI / 2;
        const r = (j % 2 === 0) ? height * 0.5 : height;
        const x = cx + Math.cos(ang) * r * 0.4;
        const y = baseY - r;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  // station never lands - no backdrop

  // 4. Horizon: distant ridge silhouette (seeded bumps along y=170)
  const horizonRng = SF.rng(SF.hashStr('horizon-' + p.id));
  ctx.fillStyle = SF.shade(p.groundDark, 0.8);
  ctx.beginPath();
  ctx.moveTo(0, 170);
  let hx = 0;
  while (hx < VIEW_W) {
    const segW = 30 + horizonRng() * 50;
    const bumpH = (horizonRng() - 0.5) * 18;
    hx += segW;
    ctx.lineTo(Math.min(hx, VIEW_W), 170 + bumpH);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();

  // 5. Ground: fill rect y 170..716 with vertical gradient ground -> groundDark
  const groundGrad = ctx.createLinearGradient(0, 170, 0, VIEW_H);
  groundGrad.addColorStop(0, p.ground);
  groundGrad.addColorStop(1, p.groundDark);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, 170, VIEW_W, VIEW_H - 170);

  // 6. Ground texture: 260 seeded speckles/dots in ground shades
  const texRng = SF.rng(SF.hashStr('tex-' + p.id));
  for (let t = 0; t < 260; t++) {
    const tx = texRng() * VIEW_W;
    const ty = 170 + texRng() * (VIEW_H - 170);
    const tr = 0.5 + texRng() * 2.5;
    const shadeChoice = texRng();
    let fillColor;
    if (shadeChoice < 0.33) fillColor = SF.shade(p.ground, 0.85 + texRng() * 0.15);
    else if (shadeChoice < 0.66) fillColor = SF.shade(p.groundDark, 0.9 + texRng() * 0.15);
    else fillColor = SF.shade(p.ground, 1.1 + texRng() * 0.15);
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Kind-specific ground details
  if (p.kind === 'desert') {
    // 8 dune arcs
    const duneRng = SF.rng(SF.hashStr('dune-' + p.id));
    ctx.strokeStyle = SF.shade(p.groundDark, 0.7);
    ctx.lineWidth = 1.5;
    for (let d = 0; d < 8; d++) {
      const cx = duneRng() * VIEW_W;
      const cy = 200 + duneRng() * (VIEW_H - 200);
      const rx = 40 + duneRng() * 120;
      const ry = 15 + duneRng() * 35;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }
  } else if (p.kind === 'ocean') {
    // Shoreline at top of ground + lighter foam arcs + wet sheen gradient
    const oceanRng = SF.rng(SF.hashStr('ocean-' + p.id));
    // Wet sheen gradient (top portion of ground)
    const sheenGrad = ctx.createLinearGradient(0, 170, 0, 280);
    sheenGrad.addColorStop(0, 'rgba(80,140,200,0.18)');
    sheenGrad.addColorStop(1, 'rgba(80,140,200,0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 170, VIEW_W, 110);
    // Foam arcs
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let f = 0; f < 12; f++) {
      const cx = oceanRng() * VIEW_W;
      const cy = 175 + oceanRng() * 80;
      const rx = 30 + oceanRng() * 100;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, 8 + oceanRng() * 12, 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (p.kind === 'ice') {
    // 10 white patches + crack lines
    const iceRng = SF.rng(SF.hashStr('iceground-' + p.id));
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let w = 0; w < 10; w++) {
      const wx = iceRng() * VIEW_W;
      const wy = 180 + iceRng() * (VIEW_H - 180);
      const wr = 8 + iceRng() * 30;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(143,180,214,0.6)';
    ctx.lineWidth = 1;
    for (let c = 0; c < 15; c++) {
      const cx = iceRng() * VIEW_W;
      const cy = 180 + iceRng() * (VIEW_H - 180);
      const len = 30 + iceRng() * 80;
      const ang = iceRng() * Math.PI * 2;
      const branches = 1 + Math.floor(iceRng() * 3);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let b = 0; b < branches; b++) {
        const ba = ang + (iceRng() - 0.5) * 1.0;
        ctx.lineTo(cx + Math.cos(ba) * len, cy + Math.sin(ba) * len);
        ctx.moveTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (p.kind === 'crystal') {
    // 12 small crystal shards (triangles, glow color, alpha .8)
    const shardRng = SF.rng(SF.hashStr('shard-' + p.id));
    const glowCol = KIND_COLORS[p.kind] || '#e8c97a';
    for (let s = 0; s < 12; s++) {
      const sx = shardRng() * VIEW_W;
      const sy = 180 + shardRng() * (VIEW_H - 180);
      const size = 6 + shardRng() * 18;
      const pts = 3 + Math.floor(shardRng() * 3);
      ctx.fillStyle = glowCol + 'CC'; // alpha ~0.8
      ctx.beginPath();
      for (let j = 0; j < pts; j++) {
        const ang = (j / pts) * Math.PI * 2 - Math.PI / 2;
        const r = (j % 2 === 0) ? size * 0.5 : size;
        const x = sx + Math.cos(ang) * r;
        const y = sy + Math.sin(ang) * r;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (p.kind === 'giant') {
    // Craters (8 darker ellipses with light rim) - moon surface
    const craterRng = SF.rng(SF.hashStr('crater-' + p.id));
    for (let c = 0; c < 8; c++) {
      const cx = craterRng() * VIEW_W;
      const cy = 180 + craterRng() * (VIEW_H - 180);
      const rx = 20 + craterRng() * 60;
      const ry = 12 + craterRng() * 35;
      // Dark ellipse
      ctx.fillStyle = SF.shade(p.groundDark, 0.5);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // Light rim
      ctx.strokeStyle = SF.shade(p.ground, 1.3);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 8. Landing pad + lander at (250, 430)
  const padX = 250, padY = 430;
  // Pad: dark ellipse + rim lights
  ctx.fillStyle = '#1a1d26';
  ctx.beginPath();
  ctx.ellipse(padX, padY, 60, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rim lights
  ctx.strokeStyle = '#2fd4c4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(padX, padY, 62, 20, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Inner glow line
  ctx.strokeStyle = 'rgba(47,212,196,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(padX, padY, 56, 15, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Lander: body trapezoid '#c8cfdd', legs, sand-and-teal stripe, dish
  const landerX = padX, landerY = padY - 55;
  ctx.save();
  ctx.translate(landerX, landerY);
  // Shadow under lander
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 55, 35, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs (4)
  ctx.strokeStyle = '#7a8496';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  const legPositions = [-28, -10, 10, 28];
  for (const lx of legPositions) {
    ctx.beginPath();
    ctx.moveTo(lx, 20);
    ctx.lineTo(lx + (lx < 0 ? -6 : 6), 52);
    ctx.stroke();
    // Foot pad
    ctx.fillStyle = '#4a5263';
    ctx.beginPath();
    ctx.ellipse(lx + (lx < 0 ? -6 : 6), 53, 8, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Body trapezoid
  ctx.fillStyle = '#c8cfdd';
  ctx.beginPath();
  ctx.moveTo(-22, -10);
  ctx.lineTo(22, -10);
  ctx.lineTo(30, 20);
  ctx.lineTo(-30, 20);
  ctx.closePath();
  ctx.fill();
  // Sand-and-teal stripe
  ctx.fillStyle = '#2fd4c4';
  ctx.beginPath();
  ctx.moveTo(-18, -6);
  ctx.lineTo(18, -6);
  ctx.lineTo(24, 16);
  ctx.lineTo(-24, 16);
  ctx.closePath();
  ctx.fill();
  // Dish on top
  ctx.strokeStyle = '#8fa3c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -18, 10, Math.PI, 0, true);
  ctx.stroke();
  // Dish support
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(0, -18);
  ctx.stroke();
  // Label 'SS DUNEHOPPER' 9px under lander
  ctx.font = '9px monospace';
  ctx.fillStyle = '#9fb6dd';
  ctx.textAlign = 'center';
  ctx.fillText('SS DUNEHOPPER', 0, 65);
  ctx.restore();

  // 9. Discovery points
  const points = SF.surfacePoints(state, p.id);
  for (const pt of points) {
    const disc = pt.disc;
    if (!disc) continue;
    const kindColor = KIND_COLORS[disc.kind] || '#e8c97a';
    const pulse = 10 + 3 * Math.sin(clock * 3 + pt.i);
    if (pt.found) {
      // Collected marker: dim dot + check
      ctx.fillStyle = 'rgba(47,212,196,0.5)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2fd4c4';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pt.x - 3, pt.y);
      ctx.lineTo(pt.x - 1, pt.y + 2);
      ctx.lineTo(pt.x + 3, pt.y - 2);
      ctx.stroke();
    } else if (pt.revealed) {
      // Glowing icon: diamond in kind color with pulsing ring
      // Vertical light beam
      const beamGrad = ctx.createLinearGradient(pt.x, pt.y - pulse - 60, pt.x, pt.y + pulse);
      beamGrad.addColorStop(0, kindColor + '00');
      beamGrad.addColorStop(0.3, kindColor + '40');
      beamGrad.addColorStop(1, kindColor + '00');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(pt.x - 2, pt.y - 60);
      ctx.lineTo(pt.x + 2, pt.y - 60);
      ctx.lineTo(pt.x + pulse * 0.6, pt.y + pulse);
      ctx.lineTo(pt.x - pulse * 0.6, pt.y + pulse);
      ctx.closePath();
      ctx.fill();
      // Pulsing ring
      ctx.strokeStyle = kindColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      // Diamond icon
      ctx.fillStyle = kindColor;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 7);
      ctx.lineTo(pt.x + 7, pt.y);
      ctx.lineTo(pt.x, pt.y + 7);
      ctx.lineTo(pt.x - 7, pt.y);
      ctx.closePath();
      ctx.fill();
      // Inner highlight
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - 4);
      ctx.lineTo(pt.x + 4, pt.y);
      ctx.lineTo(pt.x, pt.y + 4);
      ctx.lineTo(pt.x - 4, pt.y);
      ctx.closePath();
      ctx.fill();
      // Discovery name above
      ctx.font = '11px monospace';
      ctx.fillStyle = '#eef4ff';
      ctx.textAlign = 'center';
      const nameMetrics = ctx.measureText(disc.name);
      ctx.fillStyle = 'rgba(4,6,13,0.85)';
      ctx.fillRect(pt.x - nameMetrics.width/2 - 4, pt.y - pulse - 30, nameMetrics.width + 8, 16);
      ctx.fillStyle = '#eef4ff';
      ctx.fillText(disc.name, pt.x, pt.y - pulse - 18);
    }
    // If !revealed: nothing drawn
  }

  // 10. Scan pulse
  if (state.scanT >= 0) {
    const rover = state.rover;
    const radius = state.scanT * 260;
    const alpha = Math.max(0, 1 - state.scanT / 1.4);
    ctx.strokeStyle = `rgba(47,212,196,${alpha.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rover.x, rover.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rover.x, rover.y, radius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 11. Rover at (rover.x, rover.y) rotated to rover.angle
  const rover = state.rover;
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);
  // Soft shadow ellipse beneath
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: rounded rect 34x22 '#d9a45b' with teal trim
  const rw = 34, rh = 22, rr = 5;
  ctx.fillStyle = '#d9a45b';
  ctx.beginPath();
  ctx.roundRect(-rw/2, -rh/2, rw, rh, rr);
  ctx.fill();
  // Teal trim
  ctx.strokeStyle = '#2fd4c4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-rw/2, -rh/2, rw, rh, rr);
  ctx.stroke();
  // 6 wheels (dark circles) along sides
  ctx.fillStyle = '#2a2e3a';
  const wheelY = [-rh/2 - 2, 0, rh/2 - 2];
  for (const wy of wheelY) {
    ctx.beginPath();
    ctx.arc(-rw/2 - 4, wy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(rw/2 + 4, wy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mast + dish (small arc) at front
  ctx.strokeStyle = '#7a8496';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rw/2, -4);
  ctx.lineTo(rw/2 + 12, -14);
  ctx.stroke();
  // Dish arc
  ctx.strokeStyle = '#2fd4c4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(rw/2 + 12, -14, 6, Math.PI * 0.2, Math.PI * 0.8, false);
  ctx.stroke();
  // Headlight glow dot
  ctx.fillStyle = 'rgba(255,240,200,0.9)';
  ctx.beginPath();
  ctx.arc(rw/2 + 2, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 12. Planet name plate: top-left inside canvas at (16, 190)
  ctx.save();
  const plateX = 16, plateY = 190;
  const nameFont = 'bold 20px monospace';
  const subFont = '12px monospace';
  ctx.font = nameFont;
  const nameMetrics = ctx.measureText(p.name);
  ctx.font = subFont;
  const subMetrics = ctx.measureText(p.sub);
  const plateW = Math.max(nameMetrics.width, subMetrics.width) + 24;
  const plateH = 44;
  // Translucent dark backing
  ctx.fillStyle = 'rgba(4,6,13,0.85)';
  ctx.roundRect(plateX, plateY, plateW, plateH, 6);
  ctx.fill();
  ctx.fillStyle = '#eef4ff';
  ctx.font = nameFont;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(p.name, plateX + 12, plateY + 4);
  ctx.fillStyle = '#9fb6dd';
  ctx.font = subFont;
  ctx.fillText(p.sub, plateX + 12, plateY + 24);
  ctx.restore();

  // 13. Vignette like space view
  const vig = ctx.createRadialGradient(VIEW_W/2, VIEW_H/2, 0, VIEW_W/2, VIEW_H/2, Math.max(VIEW_W, VIEW_H)/1.8);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // 14. Bottom-centre hint inside canvas
  const anyRevealed = points.some(pt => pt.revealed);
  if (!anyRevealed) {
    const hint = 'Press SPACE to scan';
    ctx.font = '13px monospace';
    const metrics = ctx.measureText(hint);
    const hx = VIEW_W/2, hy = 690;
    const pad = 10;
    ctx.fillStyle = 'rgba(4,6,13,0.85)';
    ctx.roundRect(hx - metrics.width/2 - pad, hy - 18, metrics.width + pad*2, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#cfe0ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, hx, hy - 4);
  }
};

// SF.drawSurfaceLabel helper (simple text with dark pill backing)
SF.drawSurfaceLabel = function(ctx, text, x, y, font, color, backingColor) {
  ctx.font = font || '11px monospace';
  ctx.fillStyle = color || '#eef4ff';
  const metrics = ctx.measureText(text);
  const pad = 6;
  ctx.fillStyle = backingColor || 'rgba(4,6,13,0.85)';
  ctx.fillRect(x - metrics.width/2 - pad, y - 14, metrics.width + pad*2, 20);
  ctx.fillStyle = color || '#eef4ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 4);
};
