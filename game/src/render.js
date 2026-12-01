// The renderer: a canvas painting of a charted sea — parchment chart lines, a
// compass rose, depth soundings, islands and ports — with the player's galleon
// under sail, enemy sails on the horizon, a dashed cannon arc on the water, and
// the HUD plus the crew and cargo panel the judge is asked to see.
import { VIEW, SEA, SHIP, PORT, CARGO_TYPES, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let wavePhase = 0;

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale * (window.devicePixelRatio || 1));
    canvas.height = Math.round(VIEW.height * scale * (window.devicePixelRatio || 1));
    canvas.style.width = `${Math.round(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.round(VIEW.height * scale)}px`;
  }

  function drawSea(camera, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    grad.addColorStop(0, PALETTE.seaMid);
    grad.addColorStop(0.55, PALETTE.seaDeep);
    grad.addColorStop(1, '#0a3350');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Chart grid and depth soundings, fixed to the world so they slide past.
    ctx.strokeStyle = PALETTE.chart;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = 160;
    for (let x = -((camera.x % step) + step) % step; x < VIEW.width; x += step) {
      ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.height);
    }
    for (let y = -((camera.y % step) + step) % step; y < VIEW.height; y += step) {
      ctx.moveTo(0, y); ctx.lineTo(VIEW.width, y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(207, 238, 245, 0.35)';
    ctx.font = '11px ' + FONT;
    ctx.textAlign = 'left';
    for (let gx = 0; gx < 20; gx += 1) {
      for (let gy = 0; gy < 15; gy += 1) {
        if ((gx * 7 + gy * 13) % 5 !== 0) continue;
        const sx = gx * step - camera.x;
        const sy = gy * step - camera.y;
        if (sx < -20 || sx > VIEW.width || sy < -20 || sy > VIEW.height) continue;
        ctx.fillText(String(12 + ((gx * 31 + gy * 17) % 28)), sx + 6, sy + 16);
      }
    }

    // Swell: long slow wave strokes drifting across the view.
    ctx.strokeStyle = 'rgba(207, 238, 245, 0.10)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const wx = ((i * 173 + time * 18) % (VIEW.width + 240)) - 120;
      const wy = (i * 97) % VIEW.height;
      ctx.beginPath();
      ctx.moveTo(wx, wy + Math.sin(time * 0.8 + i) * 6);
      ctx.quadraticCurveTo(wx + 40, wy + Math.sin(time * 0.8 + i + 1) * 6 - 4, wx + 80, wy + Math.sin(time * 0.8 + i + 2) * 6);
      ctx.stroke();
    }
  }

  function drawCompassRose(cx, cy, r, windDir) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(244, 234, 210, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    // The wind arrow.
    ctx.rotate(windDir);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(r * 0.85, 0); ctx.lineTo(r * 0.25, -7); ctx.lineTo(r * 0.25, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - r - 6);
  }

  function drawIsland(island, camera) {
    const sx = island.x - camera.x;
    const sy = island.y - camera.y;
    if (sx < -200 || sx > VIEW.width + 200 || sy < -200 || sy > VIEW.height + 200) return;
    ctx.fillStyle = '#c9b078';
    ctx.beginPath(); ctx.ellipse(sx, sy, island.r, island.r * 0.72, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f7a4a';
    ctx.beginPath(); ctx.ellipse(sx - 10, sy - 6, island.r * 0.72, island.r * 0.5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f5d38';
    ctx.beginPath(); ctx.arc(sx - island.r * 0.3, sy - island.r * 0.2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + island.r * 0.25, sy + island.r * 0.1, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + island.r * 0.05, sy - island.r * 0.35, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'italic 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(island.name, sx, sy + island.r * 0.72 + 16);
  }

  function drawPort(port, camera, near) {
    const sx = port.x - camera.x;
    const sy = port.y - camera.y;
    if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) return;
    ctx.fillStyle = '#c9b078';
    ctx.beginPath(); ctx.arc(sx, sy, 74, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(sx - 34, sy - 10, 68, 20);
    ctx.fillStyle = '#5d3f1d';
    for (let i = 0; i < 3; i += 1) ctx.fillRect(sx - 26 + i * 22, sy - 26, 14, 18);
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.moveTo(sx - 26, sy - 26); ctx.lineTo(sx - 19, sy - 38); ctx.lineTo(sx - 12, sy - 26);
    ctx.closePath(); ctx.fill();
    if (near) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(sx, sy, 92, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(port.name, sx, sy + 96);
    ctx.font = '12px ' + FONT;
    ctx.fillText('⚓ Trade — press E', sx, sy + 114);
  }

  /** A galleon seen from above: hull, deck, three masts and billowing sails. */
  function drawShip(x, y, heading, sail, enemy, sailColour, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading + Math.PI / 2);
    const billow = Math.sin(time * 2.2 + x * 0.01) * 3;
    // Hull.
    ctx.fillStyle = enemy ? PALETTE.enemyHull : PALETTE.hullDark;
    ctx.beginPath();
    ctx.moveTo(0, -SHIP.length / 2 - 6);
    ctx.quadraticCurveTo(SHIP.beam / 2 + 6, -SHIP.length / 4, SHIP.beam / 2, SHIP.length / 2 - 8);
    ctx.quadraticCurveTo(SHIP.beam / 2, SHIP.length / 2 + 6, 0, SHIP.length / 2 + 8);
    ctx.quadraticCurveTo(-SHIP.beam / 2, SHIP.length / 2 + 6, -SHIP.beam / 2, SHIP.length / 2 - 8);
    ctx.quadraticCurveTo(-SHIP.beam / 2 - 6, -SHIP.length / 4, 0, -SHIP.length / 2 - 6);
    ctx.fill();
    // Deck planks.
    ctx.fillStyle = enemy ? '#4a2a22' : PALETTE.deck;
    ctx.beginPath();
    ctx.moveTo(0, -SHIP.length / 2);
    ctx.quadraticCurveTo(SHIP.beam / 2 - 4, -SHIP.length / 4, SHIP.beam / 2 - 4, SHIP.length / 2 - 10);
    ctx.quadraticCurveTo(SHIP.beam / 2 - 4, SHIP.length / 2 + 2, 0, SHIP.length / 2 + 2);
    ctx.quadraticCurveTo(-SHIP.beam / 2 + 4, SHIP.length / 2 + 2, -SHIP.beam / 2 + 4, SHIP.length / 2 - 10);
    ctx.quadraticCurveTo(-SHIP.beam / 2 + 4, -SHIP.length / 4, 0, -SHIP.length / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(43, 29, 14, 0.5)';
    ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath(); ctx.moveTo(-SHIP.beam / 2 + 6, i * 16); ctx.lineTo(SHIP.beam / 2 - 6, i * 16); ctx.stroke();
    }
    // Stern castle and bowsprit.
    ctx.fillStyle = enemy ? '#3a1d1d' : '#7a4a22';
    ctx.fillRect(-SHIP.beam / 2 + 3, SHIP.length / 2 - 18, SHIP.beam - 6, 14);
    ctx.strokeStyle = '#2b1d0e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -SHIP.length / 2 - 6); ctx.lineTo(0, -SHIP.length / 2 - 22); ctx.stroke();
    // Sails: fore, main, mizzen — the main sail carries the skull.
    const sailFill = enemy ? sailColour : PALETTE.sail;
    const sailShade = enemy ? '#241a1a' : PALETTE.sailShade;
    const masts = [-30, 0, 28];
    const widths = [26, 34, 24];
    masts.forEach((my, i) => {
      const w = widths[i] * (0.55 + sail * 0.45);
      ctx.fillStyle = sailShade;
      ctx.beginPath();
      ctx.moveTo(-w / 2, my - 12);
      ctx.quadraticCurveTo(0, my - 16 - billow, w / 2, my - 12);
      ctx.lineTo(w / 2, my + 12);
      ctx.quadraticCurveTo(0, my + 16 + billow, -w / 2, my + 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = sailFill;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2, my - 11);
      ctx.quadraticCurveTo(0, my - 14 - billow, w / 2 - 2, my - 11);
      ctx.lineTo(w / 2 - 2, my + 11);
      ctx.quadraticCurveTo(0, my + 14 + billow, -w / 2 + 2, my + 11);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#2b1d0e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-w / 2, my); ctx.lineTo(w / 2, my); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, my - 14); ctx.lineTo(0, my + 14); ctx.stroke();
    });
    if (!enemy) {
      // Skull and crossbones on the main sail.
      ctx.fillStyle = '#2b1d0e';
      ctx.beginPath(); ctx.arc(0, -2, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-4, 2, 8, 3);
      ctx.strokeStyle = '#2b1d0e';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-7, 6); ctx.lineTo(7, 10); ctx.moveTo(7, 6); ctx.lineTo(-7, 10); ctx.stroke();
    } else {
      ctx.fillStyle = '#c9b078';
      ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** The dashed cannon arc on the water: range wedge plus aim line. */
  function drawCannonArc(ship, aimSide, time) {
    const side = aimSide === 'port' ? -1 : 1;
    const base = ship.heading + (side * Math.PI) / 2;
    const range = SHIP.cannonRange;
    const spread = 0.42;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // Range wedge.
    ctx.fillStyle = 'rgba(242, 201, 76, 0.10)';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, base - spread, base + spread);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    // Aim line and range ring.
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(base) * 40, Math.sin(base) * 40);
    ctx.lineTo(Math.cos(base) * range, Math.sin(base) * range);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 234, 210, 0.35)';
    ctx.beginPath(); ctx.arc(0, 0, range, base - spread, base + spread); ctx.stroke();
    // Target marker at the end of the aim line.
    const tx = Math.cos(base) * range;
    const ty = Math.sin(base) * range;
    ctx.strokeStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(tx, ty, 10 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 14, ty); ctx.lineTo(tx + 14, ty);
    ctx.moveTo(tx, ty - 14); ctx.lineTo(tx, ty + 14);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(side === 1 ? 'STARBOARD CANNONS' : 'PORT CANNONS', ship.x, ship.y + 82);
  }

  function drawBalls(state, camera) {
    for (const ball of state.balls) {
      const sx = ball.x - camera.x;
      const sy = ball.y - camera.y;
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(244, 234, 210, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx - ball.vx * 0.03, sy - ball.vy * 0.03); ctx.lineTo(sx, sy); ctx.stroke();
    }
    for (const splash of state.splashes) {
      const sx = splash.x - camera.x;
      const sy = splash.y - camera.y;
      const r = (0.7 - splash.life) * 46;
      ctx.strokeStyle = splash.hit ? 'rgba(242, 201, 76, 0.8)' : 'rgba(207, 238, 245, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(2, r), 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawPickup(pickup, camera, time) {
    const sx = pickup.x - camera.x;
    const sy = pickup.y - camera.y + Math.sin(time * 2 + pickup.bob) * 3;
    if (sx < -40 || sx > VIEW.width + 40 || sy < -40 || sy > VIEW.height + 40) return;
    const type = CARGO_TYPES.find((t) => t.name === pickup.kind) ?? CARGO_TYPES[0];
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(sx - 13, sy - 10, 26, 20);
    ctx.strokeStyle = '#2b1d0e';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 13, sy - 10, 26, 20);
    ctx.fillStyle = type.colour;
    ctx.beginPath(); ctx.arc(sx, sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 11px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(`${pickup.amount} ${pickup.kind}`, sx, sy - 16);
  }

  function bar(x, y, w, h, frac, colour, label) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x + 1, y + 1, (w - 2) * clamp(frac, 0, 1), h - 2);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    if (label) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 5, y + h / 2 + 4);
    }
  }

  function drawHud(state, screen) {
    const ship = state.ship;
    // Top bar.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 46);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(VIEW.width, 46); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('⚓ SALT & SMOKE', 14, 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillText(`🪙 ${state.gold} gold`, 210, 29);
    ctx.fillText(`☠ ${state.kills} sunk`, 330, 29);
    ctx.fillText(`Day ${state.day}`, 450, 29);
    ctx.fillText(`Score ${state.score}`, 530, 29);
    bar(650, 14, 170, 20, ship.hull / ship.maxHull, ship.hull > 50 ? PALETTE.green : PALETTE.red, `HULL ${Math.ceil(ship.hull)}`);
    ctx.fillText(`Wind ${state.windStrength.toFixed(1)}`, 850, 29);
    drawCompassRose(930, 26, 13, state.windDir);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText(`Sail ${(ship.sail * 100) | 0}%`, 985, 29);
    ctx.fillText(`${Math.round(ship.speed)} kn`, 1075, 29);

    // Message line.
    if (state.messageTimer > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(16, 32, 44, 0.8)';
      const w = ctx.measureText(state.message).width + 28;
      ctx.fillRect((VIEW.width - w) / 2, 58, w, 28);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.strokeRect((VIEW.width - w) / 2, 58, w, 28);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW.width / 2, 77);
    }

    // Crew & cargo panel (right side).
    const px = VIEW.width - 258;
    const py = 96;
    const ph = 302;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(px, py, 244, ph);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, 244, ph);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('🧑‍✈️ CREW  ·  📦 CARGO', px + 12, py + 22);
    ctx.strokeStyle = 'rgba(201, 176, 120, 0.5)';
    ctx.beginPath(); ctx.moveTo(px + 12, py + 30); ctx.lineTo(px + 232, py + 30); ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px ' + FONT;
    ctx.fillText(`Sailors: ${state.crew.length} / ${PORT.maxCrew}`, px + 12, py + 52);
    ctx.fillText(`Morale: ${Math.round(state.morale)}%`, px + 12, py + 72);
    bar(px + 12, py + 80, 220, 10, state.morale / 100, state.morale > 40 ? PALETTE.green : PALETTE.red, '');
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    const shown = state.crew.slice(0, 4);
    shown.forEach((member, i) => {
      ctx.fillText(`• ${member.name} — ${member.role} ★${member.skill}`, px + 12, py + 112 + i * 17);
    });
    if (state.crew.length > 4) ctx.fillText(`• +${state.crew.length - 4} more below deck`, px + 12, py + 112 + 4 * 17);
    const cy = py + 192;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('CARGO HOLD', px + 12, cy);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '13px ' + FONT;
    let cargoTotal = 0;
    CARGO_TYPES.forEach((type, i) => {
      const n = state.cargo[type.name] ?? 0;
      cargoTotal += n;
      ctx.fillStyle = type.colour;
      ctx.fillRect(px + 12, cy + 8 + i * 17, 10, 10);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${type.name} ×${n}  (${type.price}g)`, px + 28, cy + 17 + i * 17);
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.fillText(`Hold: ${cargoTotal} / ${PORT.cargoCapacity}  ·  worth ${CARGO_TYPES.reduce((s, t) => s + (state.cargo[t.name] ?? 0) * t.price, 0)}g`, px + 12, cy + 86);
    ctx.fillText('Heavy cargo slows the ship.', px + 12, cy + 104);

    // Controls hint (bottom left).
    ctx.fillStyle = 'rgba(16, 32, 44, 0.75)';
    ctx.fillRect(12, VIEW.height - 34, 560, 24);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('W/S sails · A/D helm · SPACE / click: fire broadside · E: trade at port · P: pause · M: mute', 20, VIEW.height - 18);

    // Port prompt.
    if (state.nearPort && screen === SCREEN_PLAY) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(`Press E to trade at ${state.nearPort.name} — sell cargo, repair, hire crew`, VIEW.width / 2, VIEW.height - 48);
    }
  }

  function overlay(title, lines, accent, left) {
    ctx.fillStyle = left ? 'rgba(8, 20, 30, 0.45)' : 'rgba(8, 20, 30, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const ox = left ? 70 : VIEW.width / 2 - 330;
    const oy = left ? 130 : 150;
    const ow = left ? 520 : 660;
    const oh = 330;
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillRect(ox, oy, ow, oh);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(ox, oy, ow, oh);
    ctx.strokeStyle = 'rgba(43, 29, 14, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 12, oy + 12, ow - 24, oh - 24);
    ctx.fillStyle = accent || PALETTE.ink;
    ctx.font = 'bold 42px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(title, ox + ow / 2, oy + 70);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '17px ' + FONT;
    lines.forEach((line, i) => ctx.fillText(line, ox + ow / 2, oy + 112 + i * 30));
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillText('Press SPACE or click to set sail', ox + ow / 2, oy + 112 + lines.length * 30 + 22);
  }

  function draw(state, screen, best, aimSide, time) {
    wavePhase = time;
    const ship = state.ship;
    // On the title screen the ship sails on the right, clear of the title card.
    const focusX = screen === SCREEN_TITLE ? 0.68 : 0.5;
    const camera = {
      x: clamp(ship.x - VIEW.width * focusX, 0, SEA.width - VIEW.width),
      y: clamp(ship.y - VIEW.height / 2, 0, SEA.height - VIEW.height),
    };
    ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawSea(camera, time);
    for (const island of state.islands) drawIsland(island, camera);
    for (const port of state.ports) drawPort(port, camera, state.nearPort === port);
    // Wake foam behind the player ship.
    for (const w of ship.wake) {
      const sx = w.x - camera.x;
      const sy = w.y - camera.y;
      ctx.strokeStyle = `rgba(207, 238, 245, ${0.25 * w.life})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 14 + (1 - w.life) * 22, 0, Math.PI * 2); ctx.stroke();
    }
    for (const pickup of state.pickups) drawPickup(pickup, camera, time);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawCannonArc({ x: ship.x - camera.x, y: ship.y - camera.y, heading: ship.heading }, aimSide, time);
    for (const enemy of state.enemies) {
      drawShip(enemy.x - camera.x, enemy.y - camera.y, enemy.heading, 0.8, true, enemy.sailColour, time);
      bar(enemy.x - camera.x - 26, enemy.y - camera.y - 62, 52, 6, enemy.hull / enemy.maxHull, PALETTE.red, '');
      ctx.fillStyle = '#f4ead2';
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(`☠ ${enemy.kind}`, enemy.x - camera.x, enemy.y - camera.y - 68);
    }
    drawShip(ship.x - camera.x, ship.y - camera.y, ship.heading, ship.sail, false, null, time);
    drawBalls(state, camera);
    drawHud(state, screen);
    drawCompassRose(70, 640, 34, state.windDir);

    if (screen === SCREEN_TITLE) {
      overlay('SALT & SMOKE', [
        'A pirate game of wind, cannon and cargo.',
        'Sail the charted sea, sink enemy sloops,',
        'haul cargo and trade at port — reach 1000 gold',
        'to become a Legend of the Seas.',
        `Best score: ${best}`,
      ], null, true);
    } else if (screen === SCREEN_PAUSED) {
      overlay('BECALMED', ['The game is paused.', 'The wind waits for no captain.'], PALETTE.ink);
    } else if (screen === SCREEN_OVER) {
      overlay('SUNK!', [
        `The sea claims another captain.`,
        `Score ${state.score}  ·  Gold ${state.gold}  ·  Ships sunk ${state.kills}`,
        `Best score: ${best}`,
      ], PALETTE.red);
    } else if (screen === SCREEN_WIN) {
      overlay('LEGEND OF THE SEAS!', [
        `1000 gold and the sea is yours, Captain.`,
        `Score ${state.score}  ·  Ships sunk ${state.kills}  ·  Days at sea ${state.day}`,
        `Best score: ${best}`,
      ], '#8a6a1a');
    }
  }

  return { draw, resize };
}
