// The heads-up display and the lit instrument panel: altitude, speed and heading
// on the top bar, and the six-pack of glowing dials along the bottom, plus the
// target arrow, the toasts, and the warnings.

import { FIELD, PALETTE, FONT } from './config.js';
import { nextTarget, objectiveText } from './missions.js';

/** Format a heading as three digits. */
function headingText(heading) {
  const h = ((Math.round(heading) % 360) + 360) % 360;
  return String(h).padStart(3, '0');
}

function drawTopBar(ctx, world, plane) {
  ctx.fillStyle = 'rgba(10, 14, 22, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, 52);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, 52, FIELD.width, 2);
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('ALT', 20, 20);
  ctx.fillText('SPD', 170, 20);
  ctx.fillText('HDG', 320, 20);
  ctx.fillText('FUEL', 470, 20);
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${Math.round(plane.altitude)} ft`, 20, 44);
  ctx.fillText(`${Math.round(plane.speed)} kt`, 170, 44);
  ctx.fillText(`${headingText(plane.heading)}°`, 320, 44);
  // Fuel bar.
  const fuelW = 130;
  ctx.fillStyle = '#2c3442';
  ctx.fillRect(470, 30, fuelW, 12);
  ctx.fillStyle = plane.fuel < 20 ? PALETTE.red : plane.fuel < 40 ? PALETTE.amber : PALETTE.green;
  ctx.fillRect(470, 30, fuelW * Math.max(0, plane.fuel / 100), 12);
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${Math.round(plane.fuel)}%`, 610, 43);
  // Score and objective, right side.
  ctx.textAlign = 'right';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(`${world.score} pts`, FIELD.width - 20, 32);
  ctx.font = `500 13px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(objectiveText(world, plane), FIELD.width - 20, 48 - 2);
  ctx.textAlign = 'left';
  // Damage bar, under the fuel.
  if (plane.damage > 0) {
    ctx.fillStyle = '#2c3442';
    ctx.fillRect(760, 30, 110, 12);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(760, 30, 110 * (plane.damage / 100), 12);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('DMG', 760, 20);
  }
}

/** A round dial with a needle and a label. */
function dial(ctx, cx, cy, r, value, min, max, label, unit) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 10; i += 1) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const x1 = cx + Math.cos(a) * (r - 4);
    const y1 = cy + Math.sin(a) * (r - 4);
    const x2 = cx + Math.cos(a) * (r - 10);
    const y2 = cy + Math.sin(a) * (r - 10);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * (r - 13), cy + Math.sin(angle) * (r - 13));
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), cx, cy + r * 0.45);
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, cx, cy - r - 8);
  ctx.fillText(unit, cx, cy + r + 14);
  ctx.restore();
}

/** The artificial horizon: a ball split sky/ground, rolled by the bank. */
function artificialHorizon(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-plane.bank * Math.PI) / 180);
  const pitchPx = plane.pitch * 1.6;
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(-r, -r - pitchPx, r * 2, r + pitchPx);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-r, -pitchPx, r * 2, r + pitchPx);
  ctx.strokeStyle = PALETTE.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, -pitchPx);
  ctx.lineTo(r, -pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // Fixed wings marker in the middle.
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(cx - 16, cy - 1, 10, 2);
  ctx.fillRect(cx + 6, cy - 1, 10, 2);
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** A heading tape: the compass strip across the panel. */
function headingTape(ctx, cx, cy, w, plane) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
  ctx.fillRect(cx - w / 2, cy - 16, w, 32);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(cx - w / 2, cy - 16, w, 32);
  ctx.beginPath();
  ctx.rect(cx - w / 2, cy - 16, w, 32);
  ctx.clip();
  const pxPerDeg = 3;
  for (let deg = -60; deg <= 60; deg += 5) {
    const h = ((Math.round(plane.heading) + deg) % 360 + 360) % 360;
    const x = cx + deg * pxPerDeg;
    const major = h % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.text : PALETTE.muted;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, cy + (major ? 4 : 8));
    ctx.lineTo(x, cy + 14);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      const label = h === 0 ? 'N' : h === 90 ? 'E' : h === 180 ? 'S' : h === 270 ? 'W' : String(h).padStart(3, '0');
      ctx.fillText(label, x, cy - 2);
    }
  }
  ctx.restore();
  // Centre caret.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 16);
  ctx.lineTo(cx - 6, cy - 24);
  ctx.lineTo(cx + 6, cy - 24);
  ctx.closePath();
  ctx.fill();
}

function drawPanel(ctx, world, plane) {
  const panelY = FIELD.height - 108;
  ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
  ctx.fillRect(0, panelY, FIELD.width, 108);
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(0, panelY, FIELD.width, 2);
  artificialHorizon(ctx, 90, panelY + 54, 40, plane);
  dial(ctx, 210, panelY + 54, 38, plane.speed, 0, 240, 'AIRSPEED', 'kt');
  dial(ctx, 330, panelY + 54, 38, plane.altitude, 0, 3200, 'ALTITUDE', 'ft');
  headingTape(ctx, 640, panelY + 54, 340, plane);
  // Throttle bar.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('THR', 880, panelY + 20);
  ctx.fillStyle = '#2c3442';
  ctx.fillRect(880, panelY + 28, 150, 12);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(880, panelY + 28, 150 * (plane.throttle / 100), 12);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`${Math.round(plane.throttle)}%`, 1040, panelY + 40);
  // Vertical speed.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText('V/S', 880, panelY + 62);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 13px ${FONT}`;
  const vs = plane.verticalSpeed;
  ctx.fillText(`${vs >= 0 ? '+' : ''}${Math.round(vs)} fpm`, 880, panelY + 80);
  // Gear.
  ctx.fillStyle = plane.gearDown ? PALETTE.green : PALETTE.muted;
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', 1080, panelY + 40);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText('G toggles gear', 1080, panelY + 58);
  ctx.fillText('M mute · P pause', 1080, panelY + 76);
  // Storm wind readout.
  if (world.mission.storm) {
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(`WIND ${world.wind >= 0 ? '→' : '←'} ${Math.abs(Math.round(world.wind))} kt`, 880, panelY + 100 - 6);
  }
}

/** A chevron at the screen edge pointing at the next target. */
function drawTargetArrow(ctx, world, plane) {
  const target = nextTarget(world);
  if (!target || target.z <= 0) return;
  const dx = target.x - plane.offset;
  const dy = target.y - plane.altitude;
  const angle = Math.atan2(dy, dx);
  const arrowX = 640 + Math.cos(angle) * 300;
  const arrowY = 300 + Math.sin(angle) * 150;
  const distKm = (target.z / 3280.8).toFixed(1);
  ctx.save();
  ctx.translate(Math.max(40, Math.min(1240, arrowX)), Math.max(70, Math.min(560, arrowY)));
  ctx.rotate(angle);
  ctx.fillStyle = target.kind === 'runway' ? PALETTE.cyan : PALETTE.ring;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = target.kind === 'runway' ? PALETTE.cyan : PALETTE.ring;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${target.kind === 'runway' ? 'RUNWAY' : 'RING'} ${distKm} km`, Math.max(60, Math.min(1220, arrowX)), Math.max(84, Math.min(574, arrowY)) + 22);
}

/** Toasts: short announcements that fade over a few seconds. */
export function drawToasts(ctx, toasts) {
  ctx.textAlign = 'center';
  toasts.forEach((toast, i) => {
    const age = toast.age;
    const alpha = age < 0.4 ? age / 0.4 : age > 2.2 ? Math.max(0, 1 - (age - 2.2) / 0.6) : 1;
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = toast.color;
    ctx.shadowColor = toast.color;
    ctx.shadowBlur = 12;
    ctx.fillText(toast.text, 640, 110 + i * 36);
    ctx.restore();
  });
  ctx.textAlign = 'left';
}

/** Warnings that flash while they apply. */
export function drawWarnings(ctx, world, plane) {
  const warnings = [];
  if (plane.speed < 60 && !plane.onGround) warnings.push('STALL — ADD THROTTLE');
  if (plane.fuel < 20 && plane.fuel > 0) warnings.push('FUEL LOW');
  if (plane.fuel <= 0) warnings.push('FLAME OUT — GLIDE TO A RUNWAY');
  if (plane.damage >= 60) warnings.push('HEAVY DAMAGE');
  if (warnings.length === 0) return;
  const blink = Math.sin(world.time * 6) > 0;
  if (!blink) return;
  ctx.save();
  ctx.font = `700 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.red;
  warnings.forEach((w, i) => ctx.fillText(w, 640, 150 + i * 28));
  ctx.restore();
  ctx.textAlign = 'left';
}

/** The full HUD over the world frame. */
export function drawHUD(ctx, world, plane, toasts) {
  drawTopBar(ctx, world, plane);
  drawPanel(ctx, world, plane);
  drawTargetArrow(ctx, world, plane);
  drawToasts(ctx, toasts);
  drawWarnings(ctx, world, plane);
}

/** The title screen, drawn over the parked plane at the home runway. */
export function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(8, 12, 22, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 64px ${FONT}`;
  ctx.shadowColor = '#ff9d00';
  ctx.shadowBlur = 24;
  ctx.fillText('MERIDIAN SKIES', 640, 170);
  ctx.shadowBlur = 0;
  ctx.font = `500 20px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('A golden-hour bush flight over the Meridian Archipelago', 640, 205);
  // Mission cards.
  const cards = [
    { key: '1', name: 'RING RUN', desc: 'Thread 10 golden rings' },
    { key: '2', name: 'ISLAND HOP', desc: 'Land on 3 island runways' },
    { key: '3', name: 'STORM RESCUE', desc: 'Reach the beacon in the squall' },
  ];
  cards.forEach((card, i) => {
    const x = 640 + (i - 1) * 300;
    const y = 300;
    ctx.fillStyle = 'rgba(16, 20, 28, 0.8)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - 130, y - 52, 260, 104, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(`PRESS ${card.key}`, x, y - 26);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(card.name, x, y + 4);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 14px ${FONT}`;
    ctx.fillText(card.desc, x, y + 30);
    const score = best[card.key];
    if (score > 0) {
      ctx.fillStyle = PALETTE.green;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText(`BEST ${score}`, x, y + 48 - 6);
    }
  });
  ctx.fillStyle = PALETTE.text;
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText('W/S throttle · A/D bank · mouse steers · Shift+W/S pitch trim · G gear · P pause · M mute', 640, 460);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 14px ${FONT}`;
  ctx.fillText('Fly the rings, mind the fuel, and bring her home in one piece.', 640, 490);
  ctx.textAlign = 'left';
}

/** Pause, crash and mission-complete overlays. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 12, 22, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = `500 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to keep flying · R to restart', 640, 370);
  ctx.textAlign = 'left';
}

export function drawCrash(ctx, cause, score) {
  ctx.fillStyle = 'rgba(20, 6, 8, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.red;
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText('CRASHED', 640, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `500 20px ${FONT}`;
  const line = cause === 'water' ? 'She went down in the sea.'
    : cause === 'terrain' ? 'She met the hillside.'
    : cause === 'hard landing' ? 'That landing broke her back.' : 'The flight ended badly.';
  ctx.fillText(line, 640, 340);
  ctx.font = `700 24px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(`Score ${score}`, 640, 390);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press R to fly again', 640, 430);
  ctx.textAlign = 'left';
}

export function drawComplete(ctx, missionName, score, best) {
  ctx.fillStyle = 'rgba(8, 20, 14, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.green;
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('MISSION COMPLETE', 640, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `500 20px ${FONT}`;
  ctx.fillText(`${missionName} — flown and finished.`, 640, 340);
  ctx.font = `700 24px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText(`Score ${score}   ·   Best ${Math.max(best, score)}`, 640, 390);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press R to fly again · 1/2/3 for another mission', 640, 430);
  ctx.textAlign = 'left';
}
