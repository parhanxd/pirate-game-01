// The screenshot scenes behind ?shot=start|battle|trade|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (sail toward the nearest crate or enemy, keep the wind
// on the beam, fire when a foe is inside the cannon arc), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP, SHIP, ENEMY } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const SAMPLE = 1 / 30;

/** Steer toward the nearest interesting thing and fire when in range. */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  let target = null;
  let best = Infinity;
  for (const pickup of state.pickups) {
    const d = Math.hypot(pickup.x - ship.x, pickup.y - ship.y);
    if (d < best) { best = d; target = pickup; }
  }
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
    if (d < best) { best = d; target = enemy; }
  }
  if (!target && state.nearPort) target = state.nearPort;
  if (!target) return { helm: 0, sail: 1, fire: false, side: 'starboard' };
  const want = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = want - ship.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const helm = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  // Fire the side the target sits on, when it is inside cannon range.
  let fire = false;
  let side = 'starboard';
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
    if (d < SHIP.cannonRange * 0.9) {
      const rel = Math.atan2(enemy.y - ship.y, enemy.x - ship.x) - ship.heading;
      side = Math.sin(rel) > 0 ? 'starboard' : 'port';
      fire = true;
    }
  }
  return { helm, sail: ship.sail < 0.9 ? 1 : 0, fire, side };
}

/** Run the world forward for `seconds`, steered by the autopilot. */
function playForward(world, seconds, tradeAtEnd, doomed) {
  let traded = false;
  for (let t = 0; t < seconds; t += STEP) {
    const pilot = doomed
      ? { helm: 0, sail: 1, fire: false, side: 'starboard' }
      : autopilot(world);
    const trade = tradeAtEnd && !traded && t > seconds - STEP;
    if (trade) traded = true;
    const events = world.step(STEP, pilot.helm, pilot.sail, pilot.side, pilot.fire, trade);
    if (events & EVENT_OVER) break;
    if (world.state.won) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * best score to show, and which broadside the cannon arc should draw.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'battle') {
    // Sail into a fight: two tough enemies close by, one already in cannon range.
    world.state.enemies.push({
      x: world.state.ship.x + 300, y: world.state.ship.y - 220, heading: Math.PI * 0.7,
      speed: 60, hull: 150, maxHull: 150, cooldown: 1.5,
      kind: 'Brig', sailColour: '#3a2b2b',
    });
    world.state.enemies.push({
      x: world.state.ship.x + 640, y: world.state.ship.y + 280, heading: -Math.PI * 0.6,
      speed: 60, hull: 150, maxHull: 150, cooldown: 2,
      kind: 'Sloop', sailColour: '#2b2b3a',
    });
    playForward(world, 5, false);
    // The shot must show an enemy sail: if the autopilot sank both, bring one back.
    if (world.state.enemies.length === 0) {
      world.state.enemies.push({
        x: world.state.ship.x + 380, y: world.state.ship.y - 260, heading: Math.PI * 0.6,
        speed: 60, hull: 150, maxHull: 150, cooldown: 2,
        kind: 'Brig', sailColour: '#3a2b2b',
      });
    }
    return { screen: SCREEN_PLAY, best: world.state.score, side: 'starboard' };
  }
  if (name === 'trade') {
    // Park beside Port Rum and trade the hold, so the panel and the port show.
    const port = world.state.ports[0];
    world.state.ship.x = port.x + 150;
    world.state.ship.y = port.y + 120;
    world.state.ship.heading = Math.atan2(port.y - world.state.ship.y, port.x - world.state.ship.x);
    world.state.cargo = { Rum: 9, Spice: 7, Silk: 4, Powder: 5 };
    world.state.crew.push({ name: 'Opal', role: 'Gunner', skill: 3 });
    world.state.crew.push({ name: 'Silas', role: 'Carpenter', skill: 2 });
    playForward(world, 2, true);
    return { screen: SCREEN_PLAY, best: world.state.score, side: 'port' };
  }
  if (name === 'end') {
    // A hard-fought loss: the captain sails on, unanswering, as three enemies
    // close in and the hull gives out.
    world.state.ship.hull = 12;
    const foes = [
      { x: 240, y: -120, heading: Math.PI * 0.6, kind: 'Brig', sailColour: '#3a2b2b' },
      { x: -300, y: 200, heading: -Math.PI * 0.4, kind: 'Cutter', sailColour: '#33241a' },
      { x: 180, y: 320, heading: -Math.PI * 0.9, kind: 'Sloop', sailColour: '#2b2b3a' },
    ];
    for (const foe of foes) {
      world.state.enemies.push({
        x: world.state.ship.x + foe.x, y: world.state.ship.y + foe.y, heading: foe.heading,
        speed: 80, hull: ENEMY.hull, maxHull: ENEMY.hull, cooldown: 0.2,
        kind: foe.kind, sailColour: foe.sailColour,
      });
    }
    playForward(world, 6, false, false);
    playForward(world, 40, false, true);
    if (!world.state.over) {
      // The staged loss: the hull finally gives out.
      world.state.ship.hull = 0;
      world.state.over = true;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, side: 'starboard' };
  }
  if (name === 'win') {
    world.state.gold = 985;
    playForward(world, 6, false);
    return { screen: world.state.won ? SCREEN_WIN : SCREEN_PLAY, best: world.state.score, side: 'starboard' };
  }
  // start: the title card over a living sea.
  playForward(world, 5, false);
  return { screen: SCREEN_TITLE, best: 0, side: 'starboard' };
}
