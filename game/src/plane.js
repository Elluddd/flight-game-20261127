// The aircraft's flight model. All distances are feet, speeds knots, angles degrees.
// The plane flies forward along the route; `offset` is its sideways distance from
// the route centre, `heading` the direction it points relative to the route.
// Controls: W/S (or Up/Down) throttle, A/D (or Left/Right) bank and turn, mouse
// (button held) steers pitch and bank, Shift+W/S trims the pitch.

import { KNOT_TO_FPS, PLANE } from './config.js';

export function createPlane(mission) {
  return {
    /** Knots of airspeed. */
    speed: 0,
    /** Throttle, 0..100. */
    throttle: 0,
    /** Nose up positive, degrees. */
    pitch: 0,
    /** Right wing down positive, degrees. */
    bank: 0,
    /** Degrees from the route direction. */
    heading: 0,
    /** Sideways feet from the route centre. */
    offset: 0,
    /** Feet above the sea. */
    altitude: 0,
    /** Feet per minute, for the instruments and the landing check. */
    verticalSpeed: 0,
    /** Fuel units left. */
    fuel: mission.fuel,
    /** Damage, 0..100. At 100 the flight is over. */
    damage: 0,
    /** Landing gear down. */
    gearDown: true,
    /** True once the wheels have touched a runway. */
    onGround: true,
    /** True while the engine is out of fuel. */
    flameOut: false,
    /** Seconds since the last touchdown, to debounce the landing check. */
    touchdownCooldown: 0,
    stallWarned: false,
  };
}

/** Clamp a number into [min, max]. */
function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * Advance the plane one fixed step. Returns an event string when something
 * worth announcing happens ('stall', 'flameout'), else null. When `autopilot`
 * is true the caller steers bank, pitch and throttle directly and this step
 * leaves them alone: otherwise the input's bank-levelling would fight it.
 */
export function stepPlane(plane, input, shiftHeld, dt, autopilot) {
  let event = null;
  plane.touchdownCooldown = Math.max(0, plane.touchdownCooldown - dt);

  if (!autopilot) {
    // Throttle: W/Up spools up, S/Down spools down.
    if (input.held('throttleUp')) plane.throttle = clamp(plane.throttle + PLANE.throttleRate * dt, 0, 100);
    if (input.held('throttleDown')) plane.throttle = clamp(plane.throttle - PLANE.throttleRate * dt, 0, 100);

    // Bank: A/Left and D/Right roll the wings; with no input the wings level.
    // Mouse steering (button held) aims the nose at the cursor instead.
    if (input.mouseDown && input.mouseSeen) {
      const wantBank = clamp((input.mouseX - 640) / 640, -1, 1) * PLANE.maxBank;
      const wantPitch = clamp((360 - input.mouseY) / 360, -1, 1) * PLANE.maxPitchUp;
      const clampedPitch = Math.max(PLANE.maxPitchDown, Math.min(PLANE.maxPitchUp, wantPitch));
      plane.bank += clamp(wantBank - plane.bank, -PLANE.bankRate * dt, PLANE.bankRate * dt);
      plane.pitch += clamp(clampedPitch - plane.pitch, -PLANE.pitchRate * dt, PLANE.pitchRate * dt);
    } else {
      const bankTarget = input.held('bankLeft') ? -PLANE.maxBank : input.held('bankRight') ? PLANE.maxBank : 0;
      const bankStep = PLANE.bankRate * dt;
      plane.bank += clamp(bankTarget - plane.bank, -bankStep, bankStep);
      // Shift+W/S trims the pitch without touching the throttle.
      if (shiftHeld) {
        if (input.held('throttleUp')) plane.pitch = clamp(plane.pitch + PLANE.pitchRate * dt, PLANE.maxPitchDown, PLANE.maxPitchUp);
        if (input.held('throttleDown')) plane.pitch = clamp(plane.pitch - PLANE.pitchRate * dt, PLANE.maxPitchDown, PLANE.maxPitchUp);
      }
    }
  }

  // Heading follows the bank; the route slides sideways under the plane.
  plane.heading += plane.bank * PLANE.turnPerBank * dt;
  plane.heading = clamp(plane.heading, -60, 60);
  plane.offset += Math.sin((plane.heading * Math.PI) / 180) * plane.speed * KNOT_TO_FPS * dt;

  // Speed chases the throttle. Drag grows with speed, so the plane settles;
  // the gear hanging down costs a few knots.
  const drag = plane.gearDown ? 12 : 0;
  const targetSpeed = (plane.throttle / 100) * (PLANE.maxSpeed - drag);
  const accel = plane.throttle > 0 ? 26 : 34;
  plane.speed += clamp(targetSpeed - plane.speed, -accel * dt, accel * dt);
  if (plane.speed < 0) plane.speed = 0;

  // Lift: below stall speed the wing gives up and the nose drops.
  const stalled = plane.speed < PLANE.stallSpeed && !plane.onGround;
  if (stalled) {
    plane.pitch = Math.max(PLANE.maxPitchDown, plane.pitch - 30 * dt);
    if (!plane.stallWarned) {
      plane.stallWarned = true;
      event = 'stall';
    }
  } else {
    plane.stallWarned = false;
  }

  // Climb and sink from pitch and speed, plus a gentle sink when slow.
  const climbFps = Math.sin((plane.pitch * Math.PI) / 180) * plane.speed * KNOT_TO_FPS;
  const sinkFps = plane.speed < PLANE.stallSpeed ? (PLANE.stallSpeed - plane.speed) * 0.35 : 0;
  const prevAltitude = plane.altitude;
  const newAltitude = plane.onGround ? 0 : plane.altitude + (climbFps - sinkFps) * dt;
  plane.verticalSpeed = ((newAltitude - prevAltitude) / Math.max(dt, 0.0001)) * 60;
  plane.altitude = Math.max(0, Math.min(3200, newAltitude));

  // Fuel: the engine drinks with the throttle; empty tanks flame out.
  if (plane.throttle > 0 && !plane.onGround) {
    plane.fuel -= (PLANE.fuelBurnIdle + (plane.throttle / 100) * PLANE.fuelBurnFull) * dt;
  }
  if (plane.fuel <= 0) {
    plane.fuel = 0;
    if (!plane.flameOut) {
      plane.flameOut = true;
      plane.throttle = 0;
      event = 'flameout';
    }
  }
  return event;
}
