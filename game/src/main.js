// MERIDIAN SKIES — the entry point: the loop, the screens, the save, and the
// wiring between the world, the plane, the renderer and the sound.

import { FIELD, STEP, BEST_KEY } from './config.js';
import { Input } from './input.js';
import { createPlane, stepPlane } from './plane.js';
import { createWorld, stepWorld } from './world.js';
import { MISSION_LIST, missionById, missionWon, missionLost, objectiveText } from './missions.js';
import { drawWorld } from './render.js';
import { drawHUD, drawTitle, drawPause, drawCrash, drawComplete } from './hud.js';
import { AudioSys } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

/** Read the seed from the URL (?seed=7), or fall back to 1. */
function seedFromUrl() {
  const seed = Number(new URLSearchParams(window.location.search).get('seed'));
  return Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : 1;
}

/** Read the shot scene from the URL (?shot=play), or null for normal play. */
function shotFromUrl() {
  const shot = new URLSearchParams(window.location.search).get('shot');
  return shot === 'start' || shot === 'play' || shot === 'landing' || shot === 'storm' ? shot : null;
}

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : { 1: 0, 2: 0, 3: 0 };
  } catch {
    return { 1: 0, 2: 0, 3: 0 };
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Private mode or no storage: the best score just does not persist.
  }
}

function missionKey(mission) {
  return String(MISSION_LIST.indexOf(mission) + 1);
}

class Game {
  constructor() {
    this.input = new Input(canvas);
    this.audio = new AudioSys();
    this.best = loadBest();
    this.screen = 'title';
    this.mission = MISSION_LIST[0];
    this.world = createWorld(seedFromUrl(), this.mission);
    this.plane = createPlane(this.mission);
    this.toasts = [];
    this.crashCause = '';
    this.message = '';
    this.accumulator = 0;
    this.lastTime = 0;
    this.shiftHeld = false;
    this.onKeyDownShift = (event) => {
      if (event.key === 'Shift') this.shiftHeld = true;
    };
    this.onKeyUpShift = (event) => {
      if (event.key === 'Shift') this.shiftHeld = false;
    };
    window.addEventListener('keydown', this.onKeyDownShift);
    window.addEventListener('keyup', this.onKeyUpShift);
    // First gesture wakes the audio.
    const wake = () => this.audio.ensure();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
  }

  /** Start a mission from the title screen. */
  startMission(index) {
    this.mission = MISSION_LIST[index] ?? MISSION_LIST[0];
    this.world = createWorld(seedFromUrl() + index * 101, this.mission);
    this.plane = createPlane(this.mission);
    this.toasts = [];
    this.screen = 'play';
    this.message = `${this.mission.name} — ${this.mission.blurb}`;
    this.toast(this.mission.name, '#ffb347');
    this.audio.ensure();
  }

  toast(text, color) {
    this.toasts.push({ text, color: color ?? '#f5f1e6', age: 0 });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  /** One fixed simulation step. `autopilot` skips the human input. */
  stepGame(dt, autopilot) {
    const plane = this.plane;
    const world = this.world;
    if (this.screen !== 'play' && !autopilot) return;
    if (!autopilot) {
      if (this.input.tapped('gear')) {
        plane.gearDown = !plane.gearDown;
        this.toast(plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', '#7fe3f0');
      }
      if (this.input.tapped('mute')) {
        const muted = this.audio.toggleMute();
        this.toast(muted ? 'SOUND OFF' : 'SOUND ON', '#7fe3f0');
      }
    }
    const event = stepPlane(plane, this.input, this.shiftHeld, dt, autopilot);
    if (event === 'stall') this.toast('STALL — ADD THROTTLE', '#ff5a4e');
    if (event === 'flameout') this.toast('FLAME OUT — GLIDE TO A RUNWAY', '#ff5a4e');
    const events = stepWorld(world, plane, dt);
    for (const e of events) this.handleEvent(e);
    this.audio.update(plane);
    for (const toast of this.toasts) toast.age += dt;
    this.toasts = this.toasts.filter((t) => t.age < 3);
  }

  handleEvent(event) {
    const plane = this.plane;
    const world = this.world;
    if (event.type === 'ring') {
      this.toast(`RING +${event.points}  (${event.total}/${world.mission.rings ?? '—'})`, '#ffc53d');
      this.audio.chime();
    } else if (event.type === 'ringMiss') {
      this.toast('RING MISSED', '#aab3c5');
    } else if (event.type === 'takeoff') {
      this.toast('AIRBORNE', '#7be382');
    } else if (event.type === 'landing') {
      this.toast(`TOUCHDOWN +${event.points}`, '#7be382');
      this.audio.thud();
    } else if (event.type === 'hardLanding') {
      this.toast(`HARD LANDING — DAMAGE ${event.damage}%`, '#ff5a4e');
      this.audio.thud();
    } else if (event.type === 'rescue') {
      this.toast(`BEACON REACHED +${event.points}`, '#7be382');
      this.audio.chime();
    } else if (event.type === 'crash') {
      this.crashCause = event.cause;
      this.screen = 'over';
      this.audio.crash();
      this.finishRun(false);
    }
    // Mission complete: checked after every event, so the banner lands at once.
    if (this.screen === 'play' && missionWon(world)) {
      this.screen = 'complete';
      this.audio.chime();
      this.finishRun(true);
    }
    // Out of fuel with the goal unmet: the sortie is over once the plane
    // comes down, so the loss waits for the crash or the landing.
    if (this.screen === 'play' && missionLost(world, plane) && plane.altitude <= 0 && plane.onGround) {
      this.screen = 'over';
      this.crashCause = 'fuel';
      this.finishRun(false);
    }
  }

  finishRun(won) {
    const key = missionKey(this.mission);
    if (won && this.world.score > (this.best[key] ?? 0)) {
      this.best[key] = this.world.score;
      saveBest(this.best);
    }
  }

  /** Keyboard and menu input for the screens that are not the game itself. */
  stepScreens() {
    const input = this.input;
    if (this.screen === 'title') {
      if (input.tapped('mission1')) this.startMission(0);
      else if (input.tapped('mission2')) this.startMission(1);
      else if (input.tapped('mission3')) this.startMission(2);
      else if (input.tapped('confirm')) this.startMission(0);
    } else if (this.screen === 'play') {
      if (input.tapped('pause')) this.screen = 'paused';
    } else if (this.screen === 'paused') {
      if (input.tapped('pause')) this.screen = 'play';
      else if (input.tapped('restart')) this.startMission(MISSION_LIST.indexOf(this.mission));
    } else if (this.screen === 'over' || this.screen === 'complete') {
      if (input.tapped('restart')) this.startMission(MISSION_LIST.indexOf(this.mission));
      else if (input.tapped('mission1')) this.startMission(0);
      else if (input.tapped('mission2')) this.startMission(1);
      else if (input.tapped('mission3')) this.startMission(2);
    }
    if (input.tapped('restart') && this.screen === 'play') {
      this.startMission(MISSION_LIST.indexOf(this.mission));
    }
  }

  draw() {
    const plane = this.plane;
    const world = this.world;
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawWorld(ctx, world, plane);
    if (this.screen === 'play' || this.screen === 'paused') {
      drawHUD(ctx, world, plane, this.toasts);
      if (this.screen === 'paused') drawPause(ctx);
    } else if (this.screen === 'title') {
      drawTitle(ctx, world, this.best);
    } else if (this.screen === 'over') {
      drawHUD(ctx, world, plane, this.toasts);
      drawCrash(ctx, this.crashCause, world.score);
    } else if (this.screen === 'complete') {
      drawHUD(ctx, world, plane, this.toasts);
      drawComplete(ctx, this.mission.name, world.score, this.best[missionKey(this.mission)] ?? 0);
    }
    // Screen-reader status line.
    if (statusEl) {
      statusEl.textContent = this.screen === 'play'
        ? `Flying ${this.mission.name}. ${objectiveText(world, plane)}. Altitude ${Math.round(plane.altitude)} feet, speed ${Math.round(plane.speed)} knots, score ${world.score}.`
        : this.screen === 'title'
          ? 'Meridian Skies. Choose a mission: 1 Ring Run, 2 Island Hop, 3 Storm Rescue.'
          : this.screen;
    }
  }

  frame = (time) => {
    const dt = Math.min(0.1, (time - this.lastTime) / 1000 || 0);
    this.lastTime = time;
    this.accumulator += dt;
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      if (this.screen === 'play') this.stepGame(STEP, false);
      else if (this.screen === 'title') {
        // The title scene idles: the world drifts, the plane sits parked.
        this.world.time += STEP;
      }
      this.stepScreens();
      // One-step taps clear here, after both steppers have read them.
      this.input.endStep();
    }
    this.draw();
    requestAnimationFrame(this.frame);
  };

  start() {
    const shot = shotFromUrl();
    if (shot) {
      // A screenshot scene: stage it deterministically, draw once, and stop.
      // The mission matches the scene: storm for the storm shot, rings else.
      const mission = shot === 'storm' ? missionById('storm') : missionById('rings');
      this.mission = mission;
      this.world = createWorld(seedFromUrl(), mission);
      this.plane = createPlane(mission);
      this.screen = 'play';
      const staged = stageShot(shot, this);
      this.screen = staged.screen;
      this.draw();
      document.title = `MERIDIAN SKIES — shot ${shot}`;
      return;
    }
    requestAnimationFrame(this.frame);
  }
}

const game = new Game();
game.start();

// Test hooks: the screenshot and play-test scripts drive the game through these.
window.__game = {
  game,
  get screen() {
    return game.screen;
  },
  get score() {
    return game.world.score;
  },
  get ringsHit() {
    return game.world.ringsHit;
  },
  get landings() {
    return game.world.landings;
  },
  get plane() {
    return game.plane;
  },
  get world() {
    return game.world;
  },
  startMission(index) {
    game.startMission(index);
  },
  resetGame() {
    game.startMission(MISSION_LIST.indexOf(game.mission));
  },
};
