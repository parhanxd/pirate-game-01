// The world: one player galleon on a charted sea, wind that changes how she
// sails, enemy sloops that hunt, drifting cargo, island ports to trade at, and
// the crew and cargo that trade speed against guns.
import { SEA, SHIP, WIND, ENEMY, PORT, CARGO_TYPES, CREW_NAMES, CREW_ROLES, WIN_GOLD, START_GOLD, START_CREW } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_SUNK_ENEMY = 4;
export const EVENT_PICKUP = 8;
export const EVENT_TRADE = 16;
export const EVENT_WIN = 32;

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      time: 0,
      score: 0,
      gold: START_GOLD,
      plunder: 0,
      day: 1,
      windDir: random.angle(),
      windStrength: 1,
      windTimer: WIND.shiftEvery,
      ship: {
        x: SEA.width / 2, y: SEA.height / 2, heading: -Math.PI / 2,
        speed: 0, sail: 0.6, hull: SHIP.hull, maxHull: SHIP.hull,
        cooldown: 0, wake: [],
      },
      crew: makeCrew(START_CREW),
      morale: 82,
      cargo: { Rum: 4, Spice: 2, Silk: 0, Powder: 3 },
      enemies: [],
      balls: [],
      splashes: [],
      pickups: [],
      ports: makePorts(),
      islands: makeIslands(),
      spawnTimer: 8,
      pickupTimer: 3,
      message: 'Raise sail and find your fortune, Captain.',
      messageTimer: 5,
      over: false,
      won: false,
      kills: 0,
      trades: 0,
    };
  }

  function makeCrew(count) {
    const crew = [];
    const names = [...CREW_NAMES];
    for (let i = 0; i < count; i += 1) {
      const name = names.splice(Math.floor(random.next() * names.length), 1)[0] ?? `Sailor ${i + 1}`;
      crew.push({ name, role: CREW_ROLES[i % CREW_ROLES.length], skill: 1 + random.int(0, 2) });
    }
    return crew;
  }

  function makePorts() {
    return [
      { name: 'Port Rum', x: 420, y: 380, kind: 'port' },
      { name: 'Tortuga Bay', x: 2760, y: 560, kind: 'port' },
      { name: 'Skull Cove', x: 620, y: 2040, kind: 'port' },
      { name: 'Freeport', x: 2720, y: 1980, kind: 'port' },
    ];
  }

  function makeIslands() {
    return [
      { x: 1500, y: 500, r: 130, name: 'Gull Rock' },
      { x: 900, y: 1250, r: 110, name: 'Palm Cay' },
      { x: 2200, y: 1300, r: 150, name: 'Dead Man Isle' },
      { x: 1650, y: 1950, r: 100, name: 'Turtle Key' },
      { x: 2500, y: 900, r: 80, name: 'Widow Reef' },
    ];
  }

  function cargoCount() {
    return Object.values(state.cargo).reduce((sum, n) => sum + n, 0);
  }

  function cargoValue() {
    return CARGO_TYPES.reduce((sum, t) => sum + (state.cargo[t.name] ?? 0) * t.price, 0);
  }

  /** Wind factor: 1.25 running before it, 0.35 beating into it. */
  function windFactor(heading) {
    const along = Math.cos(angleDiff(heading, state.windDir));
    return 0.35 + 0.9 * Math.max(0, along) + 0.25 * Math.max(0, -along) * 0.4;
  }

  function spawnEnemy() {
    const angle = random.angle();
    const x = clamp(state.ship.x + Math.cos(angle) * ENEMY.spawnDistance, 120, SEA.width - 120);
    const y = clamp(state.ship.y + Math.sin(angle) * ENEMY.spawnDistance, 120, SEA.height - 120);
    state.enemies.push({
      x, y, heading: random.angle(), speed: 0, hull: ENEMY.hull, maxHull: ENEMY.hull,
      cooldown: random.range(1, 2.5), kind: random.pick(['Sloop', 'Brig', 'Cutter']),
      sailColour: random.pick(['#3a2b2b', '#2b2b3a', '#33241a']),
    });
  }

  function spawnPickup() {
    const angle = random.angle();
    const dist = random.range(260, 620);
    const type = random.pick(CARGO_TYPES);
    state.pickups.push({
      x: clamp(state.ship.x + Math.cos(angle) * dist, 80, SEA.width - 80),
      y: clamp(state.ship.y + Math.sin(angle) * dist, 80, SEA.height - 80),
      kind: type.name, amount: random.int(1, 3), bob: random.range(0, 6),
    });
  }

  function fireCannons(ship, side, owner) {
    const balls = owner === 'player' ? 3 : 2;
    const base = ship.heading + (side * Math.PI) / 2;
    for (let i = -1; i <= 1; i += 1) {
      if (owner === 'enemy' && i === 0) continue;
      const angle = base + i * 0.12;
      state.balls.push({
        x: ship.x + Math.cos(angle) * 30,
        y: ship.y + Math.sin(angle) * 30,
        vx: Math.cos(angle) * SHIP.ballSpeed + Math.cos(ship.heading) * ship.speed * 0.4,
        vy: Math.sin(angle) * SHIP.ballSpeed + Math.sin(ship.heading) * ship.speed * 0.4,
        life: SHIP.cannonRange / SHIP.ballSpeed + 0.15,
        owner,
        damage: owner === 'player' ? SHIP.ballDamage : ENEMY.ballDamage,
      });
    }
    return balls;
  }

  function nearestPort() {
    let best = null;
    let bestDist = Infinity;
    for (const port of state.ports) {
      const d = distance(state.ship, port);
      if (d < bestDist) { bestDist = d; best = port; }
    }
    return bestDist < 210 ? best : null;
  }

  /** Sell everything, repair the hull, hire up to two sailors. */
  function tradeAtPort(port) {
    const sold = cargoValue();
    let bought = 0;
    let repaired = 0;
    state.gold += sold;
    state.score += sold;
    for (const key of Object.keys(state.cargo)) state.cargo[key] = 0;
    const missing = state.ship.maxHull - state.ship.hull;
    if (missing > 0 && state.gold >= PORT.repairCost) {
      const steps = Math.min(Math.ceil(missing / 25), Math.floor(state.gold / PORT.repairCost));
      repaired = steps * 25;
      state.ship.hull = Math.min(state.ship.maxHull, state.ship.hull + repaired);
      state.gold -= steps * PORT.repairCost;
    }
    while (state.crew.length < PORT.maxCrew && state.gold >= PORT.hireCost && bought < 2) {
      const name = CREW_NAMES.find((n) => !state.crew.some((c) => c.name === n)) ?? `Sailor ${state.crew.length + 1}`;
      state.crew.push({ name, role: random.pick(CREW_ROLES), skill: 1 + random.int(0, 2) });
      state.gold -= PORT.hireCost;
      bought += 1;
    }
    state.trades += 1;
    state.morale = clamp(state.morale + 6, 0, 100);
    state.message = `Traded at ${port.name}: sold cargo for ${sold} gold${repaired ? `, repaired ${repaired} hull` : ''}${bought ? `, hired ${bought} sailor${bought > 1 ? 's' : ''}` : ''}.`;
    state.messageTimer = 6;
    return EVENT_TRADE;
  }

  function step(dt, helm, sailChange, aiming, fire, trade) {
    if (state.over || state.won) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    state.day = 1 + Math.floor(state.time / 75);

    // Wind shifts now and then; a gale fills the sails, a calm leaves you crawling.
    state.windTimer -= dt;
    if (state.windTimer <= 0) {
      state.windTimer = WIND.shiftEvery * random.range(0.7, 1.3);
      state.windDir += random.range(-WIND.maxShift, WIND.maxShift);
      state.windStrength = random.range(0.5, 1.5);
      state.message = state.windStrength > 1.25 ? 'A gale fills the sails!' : state.windStrength < 0.7 ? 'The wind drops to a whisper...' : 'The wind shifts.';
      state.messageTimer = 4;
    }

    // Helm and sails: a heavy hold and a thin crew make her sluggish.
    const load = cargoCount() / PORT.cargoCapacity;
    const crewFactor = 0.75 + 0.25 * (state.crew.length / PORT.maxCrew);
    const turn = SHIP.turnRate * crewFactor * clamp(0.35 + ship.speed / SHIP.maxSpeed, 0.35, 1);
    ship.heading += helm * turn * dt;
    ship.sail = clamp(ship.sail + sailChange * dt * 0.7, 0, 1);
    const targetSpeed = SHIP.maxSpeed * ship.sail * windFactor(ship.heading) * state.windStrength * (1 - load * 0.35);
    ship.speed += clamp(targetSpeed - ship.speed, -SHIP.accel * dt, SHIP.accel * dt);
    ship.x = clamp(ship.x + Math.cos(ship.heading) * ship.speed * dt, 40, SEA.width - 40);
    ship.y = clamp(ship.y + Math.sin(ship.heading) * ship.speed * dt, 40, SEA.height - 40);
    ship.cooldown = Math.max(0, ship.cooldown - dt);
    ship.wake.push({ x: ship.x, y: ship.y, life: 1 });
    if (ship.wake.length > 26) ship.wake.shift();
    for (const w of ship.wake) w.life -= dt * 0.5;

    // Fire the broadside the mouse is on (or the starboard side by default).
    if (fire && ship.cooldown <= 0) {
      const side = aiming === 'port' ? -1 : 1;
      fireCannons(ship, side, 'player');
      ship.cooldown = Math.max(0.45, SHIP.cannonCooldown - state.crew.length * 0.03);
      state.morale = clamp(state.morale - 0.5, 0, 100);
    }

    // Enemies hunt, close, and fire when the range is right.
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < ENEMY.maxAlive) {
      state.spawnTimer = ENEMY.spawnEvery * random.range(0.8, 1.2);
      spawnEnemy();
      state.message = 'Sail on the horizon — an enemy ship!';
      state.messageTimer = 4;
    }
    for (const enemy of state.enemies) {
      const d = distance(enemy, ship);
      const toShip = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
      const diff = angleDiff(toShip, enemy.heading);
      enemy.heading += clamp(diff, -1.1 * dt, 1.1 * dt);
      const want = d > ENEMY.cannonRange * 0.8 ? ENEMY.speed : ENEMY.speed * 0.45;
      enemy.speed += clamp(want - enemy.speed, -60 * dt, 60 * dt);
      enemy.x = clamp(enemy.x + Math.cos(enemy.heading) * enemy.speed * dt, 40, SEA.width - 40);
      enemy.y = clamp(enemy.y + Math.sin(enemy.heading) * enemy.speed * dt, 40, SEA.height - 40);
      enemy.cooldown -= dt;
      if (d < ENEMY.cannonRange && Math.abs(angleDiff(toShip, enemy.heading + Math.PI / 2)) < 0.5 && enemy.cooldown <= 0) {
        fireCannons(enemy, angleDiff(toShip, enemy.heading) > 0 ? 1 : -1, 'enemy');
        enemy.cooldown = ENEMY.cannonCooldown * random.range(0.9, 1.3);
      }
    }

    // Cannonballs fly, splash, and bite hulls.
    for (const ball of state.balls) {
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.life -= dt;
      if (ball.owner === 'player') {
        for (const enemy of state.enemies) {
          if (Math.hypot(ball.x - enemy.x, ball.y - enemy.y) < 46) {
            enemy.hull -= ball.damage;
            ball.life = 0;
            state.splashes.push({ x: ball.x, y: ball.y, life: 0.6, hit: true });
            break;
          }
        }
      } else if (Math.hypot(ball.x - ship.x, ball.y - ship.y) < 48) {
        ship.hull -= ball.damage;
        ball.life = 0;
        events |= EVENT_HIT;
        state.splashes.push({ x: ball.x, y: ball.y, life: 0.6, hit: true });
        state.morale = clamp(state.morale - 3, 0, 100);
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.over = true;
          events |= EVENT_OVER;
        }
      }
      if (ball.life <= 0 && ball.x > 0) state.splashes.push({ x: ball.x, y: ball.y, life: 0.5, hit: false });
    }
    state.balls = state.balls.filter((b) => b.life > 0);
    for (const s of state.splashes) s.life -= dt;
    state.splashes = state.splashes.filter((s) => s.life > 0);

    // Sunk enemies pay plunder and drop cargo.
    for (const enemy of state.enemies) {
      if (enemy.hull <= 0) {
        const prize = ENEMY.gold + random.int(0, 30);
        state.gold += prize;
        state.plunder += prize;
        state.score += prize;
        state.kills += 1;
        state.morale = clamp(state.morale + 8, 0, 100);
        state.message = `Sunk a ${enemy.kind}! Plundered ${prize} gold.`;
        state.messageTimer = 5;
        events |= EVENT_SUNK_ENEMY;
        const type = random.pick(CARGO_TYPES);
        state.pickups.push({ x: enemy.x, y: enemy.y, kind: type.name, amount: random.int(2, 4), bob: 0 });
      }
    }
    state.enemies = state.enemies.filter((e) => e.hull > 0);

    // Drifting cargo: sail over it to haul it aboard.
    state.pickupTimer -= dt;
    if (state.pickupTimer <= 0 && state.pickups.length < 6) {
      state.pickupTimer = random.range(6, 11);
      spawnPickup();
    }
    for (const pickup of state.pickups) {
      pickup.bob += dt;
      if (distance(pickup, ship) < 56 && cargoCount() + pickup.amount <= PORT.cargoCapacity) {
        state.cargo[pickup.kind] = (state.cargo[pickup.kind] ?? 0) + pickup.amount;
        state.score += pickup.amount * 2;
        state.message = `Hauled aboard ${pickup.amount} ${pickup.kind}.`;
        state.messageTimer = 4;
        events |= EVENT_PICKUP;
        pickup.taken = true;
      }
    }
    state.pickups = state.pickups.filter((p) => !p.taken);

    // Trading at a port: E when the anchor is down in range.
    const port = nearestPort();
    state.nearPort = port;
    if (trade && port) events |= tradeAtPort(port);

    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.gold >= WIN_GOLD && !state.won) {
      state.won = true;
      events |= EVENT_WIN;
    }
    return events;
  }

  return {
    state,
    reset() { Object.assign(state, freshState()); },
    step,
    cargoCount,
    cargoValue,
    windFactor,
    nearestPort,
  };
}
