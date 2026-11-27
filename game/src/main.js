// Bootstrapping, simulation loop, state orchestration, and screenshot readiness.

import { BEST_SCORE_KEY, MISSION_TYPES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM,
  ACTION_MISSION_1,
  ACTION_MISSION_2,
  ACTION_MISSION_3,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import { createWorld, EVENT_CRASH, EVENT_DAMAGE, EVENT_RING, EVENT_TOUCHDOWN } from './world.js';
import {
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME_DELTA = 0.25;

const urlParams = new URLSearchParams(window.location.search);
const shotMode = urlParams.get('shot');
const seedParam = Number.parseInt(urlParams.get('seed') || '', 10);
const initialSeed = Number.isInteger(seedParam) ? seedParam : 42;

const canvas = document.getElementById('game');
const statusAnnounce = document.getElementById('status');

const random = createRandom(initialSeed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const audio = createAudio();

function loadBestScore() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_SCORE_KEY) || '0', 10) || 0;
  } catch {
    return 0;
  }
}

function persistBestScore(score) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch {}
}

function runShotCapture(shotName) {
  const scene = stageShot(shotName, world);
  window.__game = { screen: scene.screen, state: world.state };

  let frameCount = 0;
  function capturePaint() {
    renderer.draw(world.state, scene.screen, scene.best);
    frameCount += 1;
    if (frameCount < 2) {
      requestAnimationFrame(capturePaint);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(capturePaint);
}

function runLiveGame() {
  const input = createInput(canvas);
  let activeScreen = SCREEN_TITLE;
  let recordScore = loadBestScore();
  let timeAccumulator = 0;
  let lastTimestamp = performance.now();

  window.__game = {
    get screen() { return activeScreen; },
    get state() { return world.state; },
  };

  function announce(msg) {
    if (statusAnnounce) statusAnnounce.textContent = msg;
  }

  function startMission(type) {
    audio.ensureContext();
    audio.startEngine();
    world.reset(type);
    timeAccumulator = 0;
    activeScreen = SCREEN_PLAY;
    announce(`Flight engaged. Altitude ${Math.round(world.state.plane.y)} feet.`);
  }

  function finishFlight() {
    activeScreen = SCREEN_OVER;
    audio.stopEngine();
    if (world.state.plane.score > recordScore) {
      recordScore = world.state.plane.score;
      persistBestScore(recordScore);
    }
    announce(`Sortie ended. Final score: ${world.state.plane.score}. Best: ${recordScore}`);
  }

  function checkMenuPointerClicks(click) {
    if (!click || activeScreen !== SCREEN_TITLE) return;
    const cardW = 340;
    const cardH = 240;
    const startX = (1280 - (cardW * 3 + 40)) * 0.5;
    for (let i = 0; i < 3; i++) {
      const cx = startX + i * (cardW + 20);
      const cy = 230;
      if (click.x >= cx && click.x <= cx + cardW && click.y >= cy && click.y <= cy + cardH) {
        startMission(i);
        return;
      }
    }
  }

  function processUserInput() {
    const actions = input.takeActions();
    const click = input.takeLastClick();

    if (activeScreen === SCREEN_TITLE) {
      checkMenuPointerClicks(click);
      if (actions & ACTION_MISSION_1) startMission(MISSION_TYPES.PARCELS);
      else if (actions & ACTION_MISSION_2) startMission(MISSION_TYPES.LANDING);
      else if (actions & ACTION_MISSION_3) startMission(MISSION_TYPES.STORM);
      else if (actions & ACTION_CONFIRM) startMission(MISSION_TYPES.PARCELS);
    } else if (activeScreen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        activeScreen = SCREEN_PAUSED;
        audio.stopEngine();
        announce('Simulation paused.');
      }
    } else if (activeScreen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        activeScreen = SCREEN_PLAY;
        audio.startEngine();
        announce('Resuming flight.');
      }
    } else if (activeScreen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_RESTART) || click) {
        activeScreen = SCREEN_TITLE;
        announce('Main hangar menu.');
      }
    }
  }

  function stepWorldPhysics() {
    if (activeScreen === SCREEN_TITLE) {
      world.step(STEP, { turn: 0, pitch: 0, throttleDelta: 0, isBraking: false }, true);
      return;
    }

    if (activeScreen !== SCREEN_PLAY) return;

    const controls = {
      turn: input.getTurn(),
      pitch: input.getPitch(),
      throttleDelta: input.getThrottleDelta(),
      isBraking: input.isBraking(),
    };

    const events = world.step(STEP, controls, false);

    // Audio cues
    audio.updateEngine(world.state.plane.throttle, world.state.plane.speed / 100);
    if (events & EVENT_RING) audio.playRingChime();
    if (events & EVENT_TOUCHDOWN) audio.playTouchdown();
    if (events & EVENT_DAMAGE) audio.playDamageHit();
    if (events & EVENT_CRASH) audio.playCrashThud();

    if (world.state.status !== 'flying') {
      finishFlight();
    }
  }

  function mainLoop(now) {
    requestAnimationFrame(mainLoop);

    const deltaSeconds = Math.min((now - lastTimestamp) / 1000, MAX_FRAME_DELTA);
    lastTimestamp = now;

    processUserInput();

    if (activeScreen === SCREEN_TITLE || activeScreen === SCREEN_PLAY) {
      timeAccumulator += deltaSeconds;
      while (timeAccumulator >= STEP) {
        stepWorldPhysics();
        timeAccumulator -= STEP;
      }
    } else {
      timeAccumulator = 0;
    }

    renderer.draw(world.state, activeScreen, recordScore);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && activeScreen === SCREEN_PLAY) {
      activeScreen = SCREEN_PAUSED;
      audio.stopEngine();
      announce('Paused.');
    }
  });

  announce('Langit Kurir ready. Select mission 1, 2, or 3 to takeoff.');
  requestAnimationFrame(mainLoop);
}

if (shotMode) {
  runShotCapture(shotMode);
} else {
  runLiveGame();
}
