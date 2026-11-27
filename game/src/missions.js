// The three sorties. Each one states its goal, its progress, and when it is won
// or lost, in words the HUD and the end screens show.

import { MISSIONS } from './config.js';
import { nextRing, nextRunway } from './world.js';

/** The mission definitions, in the order the title screen lists them. */
export const MISSION_LIST = MISSIONS;

export function missionById(id) {
  return MISSIONS.find((m) => m.id === id) ?? MISSIONS[0];
}

/** One line the HUD shows as the current objective. */
export function objectiveText(world, plane) {
  const mission = world.mission;
  if (mission.id === 'rings') {
    return `Thread the rings — ${world.ringsHit}/${mission.rings}`;
  }
  if (mission.id === 'hop') {
    const runway = nextRunway(world);
    if (!runway) return 'All runways visited — head home';
    return `Land on the next runway — ${world.landings + 1} of ${mission.landings}`;
  }
  const beacon = world.beacon;
  if (!beacon) return 'Beacon reached';
  const km = Math.max(0, beacon.z / 3280.8).toFixed(1);
  return `Reach the beacon island — ${km} km ahead`;
}

/** True when the mission's win condition is met. */
export function missionWon(world) {
  const mission = world.mission;
  if (mission.id === 'rings') return world.ringsHit >= mission.rings;
  if (mission.id === 'hop') return world.landings >= mission.landings;
  return world.beacon === null;
}

/** True when the mission can no longer be won (out of fuel, still short). */
export function missionLost(world, plane) {
  if (plane.fuel > 0) return false;
  if (plane.onGround) return false;
  return !missionWon(world);
}

/** The ring the HUD arrow points at, or the next runway for Island Hop. */
export function nextTarget(world) {
  if (world.mission.id === 'hop') {
    const runway = nextRunway(world);
    return runway ? { x: runway.x, y: 0, z: runway.z, kind: 'runway' } : null;
  }
  const ring = nextRing(world);
  return ring ? { x: ring.x, y: ring.y, z: ring.z, kind: 'ring' } : null;
}
