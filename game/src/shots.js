// The screenshot scenes behind ?shot=start|play|landing|storm. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (aim at the next ring or runway, hold the throttle, flare for
// the runway), so the frame is what a short game really looks like and the same
// seed always gives the same frame.

import { STEP } from './config.js';
import { nextTarget } from './missions.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 37;
const LANDING_SECONDS = 90;
const STORM_SECONDS = 22;
const SAMPLE = STEP;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Steer the plane toward the next ring: aim the heading at it, bank to hold
 * that heading, pitch to match its height. The heading loop damps the
 * side-to-side sway a bare bank-to-offset loop would grow. */
function autopilotRing(plane, target) {
  if (!target) return;
  const dx = target.x - plane.offset;
  const dy = target.y - plane.altitude;
  const wantHeading = clamp(dx / 900, -1, 1) * 25;
  const wantBank = clamp((wantHeading - plane.heading) * 2.2, -45, 45);
  plane.bank += clamp(wantBank - plane.bank, -70 * SAMPLE, 70 * SAMPLE);
  const wantPitch = clamp(dy / 500, -1, 1) * 12;
  plane.pitch += clamp(wantPitch - plane.pitch, -26 * SAMPLE, 26 * SAMPLE);
  plane.throttle = 82;
}

/**
 * Steer toward the runway on a 3-degree glide slope to its threshold, gear
 * down, flaring in the last stretch. The slope keeps the touchdown on the
 * strip instead of in the sea short of it.
 */
function autopilotLanding(plane, target) {
  if (!target) return;
  const dx = target.x - plane.offset;
  const wantHeading = clamp(dx / 700, -1, 1) * 20;
  const wantBank = clamp((wantHeading - plane.heading) * 2.2, -40, 40);
  plane.bank += clamp(wantBank - plane.bank, -70 * SAMPLE, 70 * SAMPLE);
  plane.gearDown = true;
  if (target.z > 6000) {
    // Cruise to the runway at 250 ft.
    plane.throttle = 60;
    const wantPitch = clamp((250 - plane.altitude) / 60, -6, 6);
    plane.pitch += clamp(wantPitch - plane.pitch, -26 * SAMPLE, 26 * SAMPLE);
    return;
  }
  // Final: hold the glide slope, flare over the threshold. The slope itself
  // drops at 3 degrees, so above it the base pitch is -3 with a correction on
  // top; below it the plane climbs back to the slope instead of levelling
  // off into the hillside. Proportional control alone descends slower than
  // the slope arrives.
  plane.throttle = target.z < 600 ? 30 : 45;
  const wantAlt = Math.max(0, (target.z - 750) * 0.052);
  const wantPitch = target.z < 600
    ? 1.5
    : plane.altitude >= wantAlt
      ? -3 + clamp((wantAlt - plane.altitude) / 40, -6, 0)
      : clamp((wantAlt - plane.altitude) / 40, 0, 8);
  plane.pitch += clamp(wantPitch - plane.pitch, -26 * SAMPLE, 26 * SAMPLE);
}

/**
 * Set `game` to the named scene (start, play, landing or storm) and return the
 * screen to draw over it. The game object carries {world, plane, toasts} and a
 * stepGame(dt, autopilot) that advances the rules one step.
 */
export function stageShot(name, game) {
  const { world, plane } = game;
  if (name === 'play' || name === 'storm') {
    const limit = name === 'storm' ? STORM_SECONDS : PLAY_SECONDS;
    for (let i = 0; i < limit / STEP; i += 1) {
      const target = nextTarget(world);
      autopilotRing(plane, target);
      game.stepGame(STEP, true);
      if (game.screen !== 'play') break;
    }
    return { screen: 'play' };
  }
  if (name === 'landing') {
    // Take off, climb out, then fly to one runway island far ahead and land
    // on it: the target is picked once, far away, so there is time to line
    // up on it, and the route always has another runway in front of the plane.
    let targetRunway = null;
    for (let i = 0; i < LANDING_SECONDS / STEP; i += 1) {
      if (plane.onGround) {
        plane.throttle = 100;
        if (plane.speed > 66) plane.pitch = 8;
      } else {
        // Commit to one runway until it has fully passed behind the plane;
        // switching targets mid-final is how approaches get missed.
        if (!targetRunway || targetRunway.z < -750) {
          targetRunway = world.runways.find((r) => r.z > 4000) ?? null;
        }
        if (targetRunway) {
          autopilotLanding(plane, targetRunway);
        } else {
          plane.throttle = 60;
          plane.pitch = 0;
        }
      }
      game.stepGame(STEP, true);
      if (game.screen !== 'play') break;
      if (plane.onGround && world.time > 12) break;
    }
    return { screen: 'play' };
  }
  // start: the title scene, the world idling on the home runway at sunset.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    game.stepGame(STEP, true);
  }
  return { screen: 'title' };
}
