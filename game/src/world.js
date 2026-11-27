// The world ahead of the plane: the island route, the target rings, the runways,
// the weather, and every collision and score event. Distances in feet, the plane
// at z = 0, everything else ahead of it at z > 0 and sliding closer as it flies.

import { FAR, RING, RUNWAY } from './config.js';
import { mulberry32, range, rangeInt, pick } from './random.js';

/** How far behind the plane an object is dropped and recycled. */
const RECYCLE_Z = -400;

/**
 * One island: a sand ring, green interior, a few palms and huts, and sometimes
 * a runway strip the plane can land on.
 */
function makeIsland(rng, z) {
  const radius = range(rng, 650, 1600);
  const hasRunway = rng() < 0.42;
  const island = {
    x: range(rng, -2600, 2600),
    z,
    radius,
    height: range(rng, 60, 340),
    seed: rangeInt(rng, 1, 1e9),
    hasRunway,
    runwayHeading: 0,
    town: rng() < 0.6,
    palms: rangeInt(rng, 3, 9),
  };
  if (hasRunway) {
    island.runway = {
      x: island.x,
      z: z - radius * 0.4,
      length: RUNWAY.length,
      width: RUNWAY.width,
      id: 0,
    };
  }
  return island;
}

/** One golden ring to thread: a position in the sky ahead. */
function makeRing(rng, z, prevX, prevY) {
  const x = Math.max(-2600, Math.min(2600, prevX + range(rng, -RING.wanderX, RING.wanderX)));
  const y = Math.max(RING.minY, Math.min(RING.maxY, prevY + range(rng, -RING.wanderY, RING.wanderY)));
  return { x, y, z, radius: RING.radius, passed: false, missed: false };
}

function makeCloud(rng, z) {
  return {
    x: range(rng, -4200, 4200),
    y: range(rng, 1900, 3100),
    z,
    size: range(rng, 260, 700),
    speed: range(rng, 4, 12),
  };
}

export function createWorld(seed, mission) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    mission,
    rng,
    time: 0,
    /** Feet the plane has flown along the route. */
    distance: 0,
    islands: [],
    rings: [],
    clouds: [],
    /** Runways the Island Hop mission needs, in order. */
    runways: [],
    /** Runway ids already landed on, so the mission never counts one twice. */
    landedRunwayIds: new Set(),
    /** Rings threaded so far. */
    ringsHit: 0,
    /** Landings completed so far. */
    landings: 0,
    score: 0,
    /** The storm mission's wind, in knots of sideways push. */
    wind: 0,
    /** The beacon island for the storm mission. */
    beacon: null,
    events: [],
  };
  // Islands spread along the whole visible route.
  let z = 900;
  while (z < FAR) {
    const island = makeIsland(rng, z);
    world.islands.push(island);
    if (island.runway) {
      island.runway.id = world.runways.length;
      world.runways.push(island.runway);
    }
    z += range(rng, 1500, 2600);
  }
  // The home runway: the plane starts parked on it, so the first thing the
  // player does is a takeoff roll, not a swim. Its runway id is -1, so the
  // Island Hop mission never counts it.
  const home = {
    x: 0,
    z: 0,
    radius: 950,
    height: 40,
    seed: rangeInt(rng, 1, 1e9),
    hasRunway: true,
    runwayHeading: 0,
    town: true,
    palms: 6,
    runway: { x: 0, z: 0, length: RUNWAY.length, width: RUNWAY.width, id: -1 },
  };
  world.islands.unshift(home);
  // Rings march ahead in a flowing line. The first one sits low and near the
  // route centre, so the plane can thread it straight after takeoff; later
  // rings wander further out and up.
  let ringZ = 2600;
  let prevX = 0;
  let prevY = 350;
  const ringCount = mission.id === 'rings' ? mission.rings + 4 : 14;
  for (let i = 0; i < ringCount; i += 1) {
    const ring = i === 0
      ? { x: range(rng, -300, 300), y: range(rng, 280, 420), z: ringZ, radius: RING.radius, passed: false, missed: false }
      : makeRing(rng, ringZ, prevX, prevY);
    prevX = ring.x;
    prevY = ring.y;
    world.rings.push(ring);
    ringZ += RING.spacing;
  }
  // Clouds drift high above the route.
  for (let i = 0; i < 14; i += 1) {
    world.clouds.push(makeCloud(rng, range(rng, 600, FAR)));
  }
  // The storm mission's beacon sits on the farthest runway island.
  if (mission.storm && world.runways.length > 0) {
    const last = world.runways[world.runways.length - 1];
    world.beacon = { x: last.x, z: last.z, y: 0 };
  }
  return world;
}

/** Find the runway under the plane, if it is over one (home runway included). */
export function runwayUnder(world, plane) {
  for (const island of world.islands) {
    const runway = island.runway;
    if (!runway) continue;
    const dz = runway.z;
    const half = runway.length / 2;
    if (dz > -half && dz < half && Math.abs(plane.offset - runway.x) < runway.width / 2 + 60) {
      return runway;
    }
  }
  return null;
}

/** Find the island under the plane, if it is over land. */
export function islandUnder(world, plane) {
  for (const island of world.islands) {
    const dz = island.z;
    const lateral = Math.abs(plane.offset - island.x);
    if (dz > -island.radius && dz < island.radius && lateral < island.radius * 0.85) {
      return island;
    }
  }
  return null;
}

/**
 * Advance the world one fixed step: slide everything closer by the plane's
 * speed, recycle what passed behind, and resolve rings, landings and crashes.
 * Returns an array of event objects {type, ...} for the main loop to announce.
 */
export function stepWorld(world, plane, dt) {
  const events = [];
  world.time += dt;
  const advance = plane.speed * 1.6878 * dt;
  world.distance += advance;

  // Storm gusts push the plane sideways and rock the wings.
  if (world.mission.storm) {
    world.wind = Math.sin(world.time * 0.7) * 14 + Math.sin(world.time * 1.9) * 7;
    plane.offset += world.wind * dt * 2.2;
  }

  for (const island of world.islands) {
    island.z -= advance;
    // The runway rides on its island: its z follows the island's.
    if (island.runway) island.runway.z = island.z - island.radius * 0.4;
  }
  for (const ring of world.rings) ring.z -= advance;
  for (const cloud of world.clouds) {
    cloud.z -= advance * 0.25 + cloud.speed * dt;
  }
  if (world.beacon) world.beacon.z -= advance;

  // Recycle islands that slid behind the camera.
  const rng = world.rng;
  for (let i = 0; i < world.islands.length; i += 1) {
    if (world.islands[i].z < RECYCLE_Z - world.islands[i].radius) {
      const fresh = makeIsland(rng, FAR + range(rng, 0, 1200));
      if (fresh.runway) {
        fresh.runway.id = world.runways.length;
        world.runways.push(fresh.runway);
      }
      world.islands[i] = fresh;
    }
  }
  // Rings keep coming: one more appears far ahead whenever the line runs low.
  const lastRing = world.rings[world.rings.length - 1];
  if (lastRing && lastRing.z < FAR - RING.spacing) {
    const ring = makeRing(rng, lastRing.z + RING.spacing, lastRing.x, lastRing.y);
    world.rings.push(ring);
  }
  for (let i = 0; i < world.clouds.length; i += 1) {
    if (world.clouds[i].z < RECYCLE_Z) world.clouds[i] = makeCloud(rng, FAR + range(rng, 0, 800));
  }

  // Rings: threading one scores; sailing past one marks it missed.
  for (const ring of world.rings) {
    if (ring.passed || ring.missed) continue;
    if (ring.z <= 0 && ring.z > -advance - 1) {
      const dx = Math.abs(plane.offset - ring.x);
      const dy = Math.abs(plane.altitude - ring.y);
      if (dx < ring.radius * 0.85 && dy < ring.radius * 0.85) {
        ring.passed = true;
        world.ringsHit += 1;
        world.score += RING.points;
        events.push({ type: 'ring', points: RING.points, total: world.ringsHit });
      } else {
        ring.missed = true;
        if (world.mission.id === 'rings') events.push({ type: 'ringMiss' });
      }
    } else if (ring.z < -advance - 1) {
      ring.missed = true;
    }
  }

  // Ground contact: runway, land, or water.
  if (plane.altitude <= 0 && !plane.onGround) {
    const runway = runwayUnder(world, plane);
    const island = islandUnder(world, plane);
    if (runway && plane.gearDown && plane.touchdownCooldown <= 0) {
      const hard = plane.verticalSpeed < -620 || plane.speed > RUNWAY.maxTouchdownKnots;
      plane.onGround = true;
      plane.altitude = 0;
      plane.verticalSpeed = 0;
      plane.pitch = 0;
      plane.bank *= 0.3;
      plane.touchdownCooldown = 2;
      if (hard) {
        plane.damage += 40;
        events.push({ type: 'hardLanding', damage: plane.damage });
        if (plane.damage >= 100) events.push({ type: 'crash', cause: 'hard landing' });
      } else if (runway.id === -1) {
        // Home runway: a safe return, worth a little, never a mission stop.
        world.score += 250;
        events.push({ type: 'landing', runway: 'home', total: world.landings, points: 250 });
      } else if (world.mission.id === 'hop' && !world.landedRunwayIds.has(runway.id)) {
        world.landedRunwayIds.add(runway.id);
        world.landings += 1;
        world.score += 500;
        events.push({ type: 'landing', runway: runway.id, total: world.landings, points: 500 });
      } else {
        world.landings += 1;
        world.score += 500;
        events.push({ type: 'landing', runway: runway.id, total: world.landings, points: 500 });
      }
    } else if (island) {
      events.push({ type: 'crash', cause: 'terrain' });
    } else {
      events.push({ type: 'crash', cause: 'water' });
    }
  }

  // Rolling on a runway bleeds speed gently; the engine easily out-pulls it.
  if (plane.onGround) {
    plane.speed = Math.max(0, plane.speed - 8 * dt);
    const runway = runwayUnder(world, plane);
    if (!runway && plane.speed < 40) {
      const island = islandUnder(world, plane);
      if (!island) events.push({ type: 'crash', cause: 'water' });
    }
  }

  // Takeoff: enough speed and a touch of pitch lifts the wheels. The
  // touchdown cooldown stops a fresh landing from bouncing straight back up.
  if (plane.onGround && plane.touchdownCooldown <= 0 && plane.speed > 62 && plane.pitch > 2) {
    plane.onGround = false;
    plane.altitude = 2;
    events.push({ type: 'takeoff' });
  }

  // Storm mission: reaching the beacon island ends the sortie in a rescue.
  if (world.beacon && Math.abs(world.beacon.z) < 300 && Math.abs(plane.offset - world.beacon.x) < 500) {
    events.push({ type: 'rescue', points: 1000 });
    world.score += 1000;
    world.beacon = null;
  }

  return events;
}

/** The next ring the pilot should aim for, for the HUD arrow and autopilot. */
export function nextRing(world) {
  for (const ring of world.rings) {
    if (!ring.passed && !ring.missed && ring.z > 0) return ring;
  }
  return null;
}

/** The next runway the Island Hop mission needs: the nearest one ahead that the plane has not landed on yet. */
export function nextRunway(world) {
  if (world.mission.id !== 'hop') return null;
  for (const runway of world.runways) {
    if (!world.landedRunwayIds.has(runway.id) && runway.z > -RUNWAY.length / 2) return runway;
  }
  return null;
}
