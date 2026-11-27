// Everything the eye sees: the sunset sky, the sea, the islands, the rings, the
// runway, the aircraft itself, and the weather. The camera chases the plane from
// behind, so the world slides past and the horizon tilts with the bank.

import { FAR, FIELD, FOCAL, PALETTE } from './config.js';
import { nextTarget } from './missions.js';

const CX = FIELD.width / 2;
const CY = FIELD.height / 2;

/**
 * Project a world point (feet) to the screen. The chase camera rides 55 ft
 * above the plane, so the ground ahead reads as ground instead of a wall:
 * a camera at ground level sees the whole world edge-on. Points behind the
 * camera clamp to just ahead of it and are skipped by their callers.
 */
export function project(x, y, z, plane, horizonY) {
  const camAlt = plane.altitude + 55;
  const zc = Math.max(z, 120);
  const scale = FOCAL / zc;
  return {
    sx: CX + (x - plane.offset) * scale,
    sy: horizonY + (camAlt - y) * scale,
    scale,
  };
}

/** The horizon's screen height: it drops when the nose rises. */
export function horizonYOf(plane) {
  return 330 + plane.pitch * 5;
}

/** A vertical sunset gradient for the sky. */
function skyGradient(ctx, horizonY, storm) {
  const g = ctx.createLinearGradient(0, 0, 0, horizonY);
  if (storm) {
    g.addColorStop(0, '#0e1428');
    g.addColorStop(0.55, '#2c3550');
    g.addColorStop(1, '#7a5a4a');
  } else {
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.8, PALETTE.skyLow);
    g.addColorStop(1, PALETTE.skyHorizon);
  }
  return g;
}

function drawSky(ctx, world, plane, horizonY) {
  ctx.fillStyle = skyGradient(ctx, horizonY, world.mission.storm);
  ctx.fillRect(0, 0, FIELD.width, Math.max(horizonY + 2, 0));
  // The low sun, hanging over the sea ahead.
  const sunX = CX + 180;
  const sunY = horizonY - 70;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 243, 214, 0.95)');
  glow.addColorStop(0.25, 'rgba(255, 217, 160, 0.55)');
  glow.addColorStop(1, 'rgba(255, 217, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();
  // Early stars fading in at the top of the sky.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 24; i += 1) {
    const sx = ((i * 397) % 1280);
    const sy = ((i * 173) % 130) + 8;
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 28;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Clouds drift high above the route, far ones first.
  const clouds = [...world.clouds].sort((a, b) => b.z - a.z);
  for (const cloud of clouds) {
    if (cloud.z < 20) continue;
    const p = project(cloud.x, cloud.y, cloud.z, plane, horizonY);
    if (p.sy > horizonY - 10 || p.scale < 0.03) continue;
    const w = cloud.size * p.scale;
    ctx.fillStyle = world.mission.storm ? 'rgba(60, 64, 84, 0.85)' : 'rgba(255, 240, 220, 0.75)';
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, w, w * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(p.sx - w * 0.5, p.sy + w * 0.08, w * 0.6, w * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSea(ctx, horizonY, world, plane) {
  const g = ctx.createLinearGradient(0, horizonY, 0, FIELD.height);
  if (world.mission.storm) {
    g.addColorStop(0, '#26374e');
    g.addColorStop(1, '#101c2c');
  } else {
    g.addColorStop(0, PALETTE.seaShallow);
    g.addColorStop(0.35, PALETTE.seaDeep);
    g.addColorStop(1, '#16283e');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY, FIELD.width, FIELD.height - horizonY);
  // Sun glitter: a shimmering path on the water under the sun.
  const sunX = CX + 180;
  ctx.save();
  ctx.globalAlpha = world.mission.storm ? 0.12 : 0.5;
  for (let i = 0; i < 26; i += 1) {
    const t = i / 26;
    const y = horizonY + 8 + t * (FIELD.height - horizonY - 12);
    const w = 26 + t * 150;
    const x = sunX + Math.sin(world.time * 1.3 + i * 2.7) * (6 + t * 26);
    ctx.fillStyle = PALETTE.seaGlitter;
    ctx.fillRect(x - w / 2, y, w, 2);
  }
  ctx.restore();
}

function drawIsland(ctx, island, plane, horizonY) {
  if (island.z < 20) return;
  const p = project(island.x, 0, island.z, plane, horizonY);
  if (p.scale < 0.02 || p.sy < horizonY - 260) return;
  const rx = island.radius * p.scale;
  const ry = rx * 0.3;
  const groundLift = island.height * p.scale;
  // Sand ring.
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  // Green interior, lifted by the island's height.
  ctx.fillStyle = PALETTE.grass;
  ctx.beginPath();
  ctx.ellipse(p.sx, p.sy - groundLift * 0.45, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  // A forested hill in the middle.
  ctx.fillStyle = PALETTE.forest;
  ctx.beginPath();
  ctx.ellipse(p.sx - rx * 0.1, p.sy - groundLift * 0.8, rx * 0.42, ry * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.grassLight;
  ctx.beginPath();
  ctx.ellipse(p.sx - rx * 0.18, p.sy - groundLift * 0.95, rx * 0.24, ry * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Palms and huts, seeded per island so they never jump around.
  const seed = island.seed;
  if (island.town) {
    ctx.fillStyle = PALETTE.town;
    for (let i = 0; i < 5; i += 1) {
      const ox = (((seed + i * 131) % 100) / 100 - 0.5) * rx * 1.1;
      const oy = (((seed + i * 57) % 100) / 100 - 0.5) * ry * 0.9;
      ctx.fillRect(p.sx + ox, p.sy - groundLift * 0.5 + oy, Math.max(2, rx * 0.05), Math.max(2, ry * 0.3));
    }
  }
  ctx.fillStyle = '#2f6b46';
  for (let i = 0; i < island.palms; i += 1) {
    const ox = (((seed + i * 211) % 100) / 100 - 0.5) * rx * 1.5;
    const oy = (((seed + i * 97) % 100) / 100 - 0.5) * ry * 1.2;
    ctx.beginPath();
    ctx.arc(p.sx + ox, p.sy - groundLift * 0.55 + oy, Math.max(1.5, rx * 0.03), 0, Math.PI * 2);
    ctx.fill();
  }
  // The runway: a perspective strip along the route.
  if (island.runway) drawRunway(ctx, island.runway, plane, horizonY);
}

function drawRunway(ctx, runway, plane, horizonY) {
  // The strip's near end may sit behind the camera; clip it to just ahead.
  const nearZ = Math.max(runway.z - runway.length / 2, 30);
  const farZ = runway.z + runway.length / 2;
  const near = project(runway.x, 0, nearZ, plane, horizonY);
  const far = project(runway.x, 0, farZ, plane, horizonY);
  if (near.scale < 0.015) return;
  const nearHalf = (runway.width / 2) * near.scale;
  const farHalf = (runway.width / 2) * far.scale;
  ctx.fillStyle = PALETTE.runway;
  ctx.beginPath();
  ctx.moveTo(near.sx - nearHalf, near.sy);
  ctx.lineTo(near.sx + nearHalf, near.sy);
  ctx.lineTo(far.sx + farHalf, far.sy);
  ctx.lineTo(far.sx - farHalf, far.sy);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes, sampled along the strip.
  ctx.strokeStyle = PALETTE.runwayLine;
  ctx.lineWidth = Math.max(1, near.scale * 4);
  ctx.setLineDash([14, 18]);
  ctx.beginPath();
  ctx.moveTo(near.sx, near.sy);
  ctx.lineTo(far.sx, far.sy);
  ctx.stroke();
  ctx.setLineDash([]);
  // Threshold bars at the near end.
  ctx.fillStyle = PALETTE.runwayLine;
  const barW = nearHalf * 0.7;
  ctx.fillRect(near.sx - barW, near.sy - 3, barW * 2, 3);
}

function drawRings(ctx, world, plane, horizonY) {
  const rings = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of rings) {
    if (ring.z < 30 || ring.z > FAR) continue;
    const p = project(ring.x, ring.y, ring.z, plane, horizonY);
    const r = ring.radius * p.scale;
    if (r < 3) continue;
    const isNext = ring === nextTargetRing(world);
    ctx.save();
    ctx.lineWidth = Math.max(2, r * 0.1);
    if (ring.passed) {
      ctx.strokeStyle = PALETTE.ringPass;
      ctx.globalAlpha = 0.75;
    } else if (isNext) {
      ctx.strokeStyle = PALETTE.ring;
      ctx.shadowColor = '#ff9d00';
      ctx.shadowBlur = 18 + Math.sin(world.time * 5) * 6;
    } else {
      ctx.strokeStyle = '#e8a83a';
      ctx.globalAlpha = 0.85;
    }
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, r, r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // The next ring gets a small chevron so the eye finds it fast.
    if (isNext) {
      ctx.fillStyle = PALETTE.ring;
      ctx.beginPath();
      ctx.moveTo(p.sx, p.sy - r - 26);
      ctx.lineTo(p.sx - 10, p.sy - r - 8);
      ctx.lineTo(p.sx + 10, p.sy - r - 8);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function nextTargetRing(world) {
  for (const ring of world.rings) {
    if (!ring.passed && !ring.missed && ring.z > 0) return ring;
  }
  return null;
}

function drawBeacon(ctx, world, plane, horizonY) {
  if (!world.beacon || world.beacon.z < 20) return;
  const p = project(world.beacon.x, 120, world.beacon.z, plane, horizonY);
  if (p.scale < 0.02) return;
  const pulse = 0.6 + Math.sin(world.time * 6) * 0.4;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, Math.max(4, 26 * p.scale), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ff5a4e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.sx, p.sy, Math.max(8, 46 * p.scale), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The aircraft, seen from behind and slightly above, banking with the turn. */
function drawPlane(ctx, plane, horizonY) {
  const px = CX;
  const py = 560 - plane.pitch * 1.5;
  const bankRad = (plane.bank * Math.PI) / 180;
  const s = 1 + plane.speed / 900;
  // Soft shadow on the ground a short way ahead, shrinking and fading as the
  // plane climbs; it drops off the bottom of the frame once the plane is high.
  const shadowScale = FOCAL / 300;
  const shadowY = horizonY + (plane.altitude + 55) * shadowScale;
  const shadowAlpha = 0.3 * Math.max(0.08, 1 - plane.altitude / 1200);
  if (shadowY < 705) {
    ctx.save();
    ctx.globalAlpha = shadowAlpha;
    ctx.fillStyle = '#0a1420';
    ctx.beginPath();
    ctx.ellipse(px, shadowY, 90 * Math.max(0.12, 1 - plane.altitude / 2600), 12 * Math.max(0.12, 1 - plane.altitude / 2600), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(bankRad);
  ctx.scale(s, s);
  // Main wings, high and wide, with navigation lights at the tips.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-118, 6);
  ctx.lineTo(-112, 16);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(118, 6);
  ctx.lineTo(112, 16);
  ctx.lineTo(10, 10);
  ctx.closePath();
  ctx.fill();
  // Red wingtip bands.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.fillRect(-118, 5, 14, 10);
  ctx.fillRect(104, 5, 14, 10);
  // Fuselage: a tapered tail cone seen from behind.
  const body = ctx.createLinearGradient(-16, 0, 16, 0);
  body.addColorStop(0, '#d8cdb2');
  body.addColorStop(0.5, PALETTE.planeCream);
  body.addColorStop(1, '#d8cdb2');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, -26);
  ctx.quadraticCurveTo(-20, 26, -11, 44);
  ctx.lineTo(11, 44);
  ctx.quadraticCurveTo(20, 26, 17, -26);
  ctx.quadraticCurveTo(0, -34, -17, -26);
  ctx.closePath();
  ctx.fill();
  // Red cheatline along the fuselage.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.fillRect(-17, 8, 34, 5);
  // Tail fin with the registration.
  ctx.fillStyle = PALETTE.planeRed;
  ctx.beginPath();
  ctx.moveTo(-9, -24);
  ctx.lineTo(0, -72);
  ctx.lineTo(9, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MS-27', 0, -30);
  // Horizontal stabiliser.
  ctx.fillStyle = PALETTE.planeCream;
  ctx.beginPath();
  ctx.moveTo(-12, -18);
  ctx.lineTo(-52, -6);
  ctx.lineTo(-48, 2);
  ctx.lineTo(-10, -8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -18);
  ctx.lineTo(52, -6);
  ctx.lineTo(48, 2);
  ctx.lineTo(10, -8);
  ctx.closePath();
  ctx.fill();
  // Navigation lights: red left, green right, white strobe blinking.
  const blink = Math.sin(plane.speed * 0.9 + 2) > 0;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(-118, 10, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#35e07a';
  ctx.beginPath();
  ctx.arc(118, 10, 4, 0, Math.PI * 2);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -70, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Landing gear, hanging when it is down.
  if (plane.gearDown) {
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, 40);
    ctx.lineTo(-20, 62);
    ctx.moveTo(12, 40);
    ctx.lineTo(20, 62);
    ctx.stroke();
    ctx.fillStyle = '#22262e';
    ctx.beginPath();
    ctx.arc(-20, 64, 7, 0, Math.PI * 2);
    ctx.arc(20, 64, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain(ctx, world) {
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 215, 235, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 173 + world.time * 900) % 1400) - 60;
    const y = ((i * 311 + world.time * 1400) % 820) - 50;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 14, y + 34);
    ctx.stroke();
  }
  ctx.restore();
}

/** The whole world frame, without HUD or screens. */
export function drawWorld(ctx, world, plane) {
  const horizonY = horizonYOf(plane);
  const bankRad = (plane.bank * Math.PI) / 180;
  ctx.save();
  // The world tilts against the bank; the plane sprite banks with it.
  ctx.translate(CX, 380);
  ctx.rotate(-bankRad * 0.55);
  ctx.translate(-CX, -380);
  drawSky(ctx, world, plane, horizonY);
  drawSea(ctx, horizonY, world, plane);
  const islands = [...world.islands].sort((a, b) => b.z - a.z);
  for (const island of islands) drawIsland(ctx, island, plane, horizonY);
  drawBeacon(ctx, world, plane, horizonY);
  drawRings(ctx, world, plane, horizonY);
  ctx.restore();
  drawPlane(ctx, plane, horizonY);
  if (world.mission.storm) {
    ctx.fillStyle = 'rgba(10, 16, 30, 0.18)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawRain(ctx, world);
  }
  // A soft vignette, so the frame reads as flown rather than drawn.
  const vg = ctx.createRadialGradient(CX, CY, 320, CX, CY, 760);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}
