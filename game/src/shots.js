// Seeded autopilot scenes for reproducible evaluation screenshots.
// Simulates actual flight dynamics forward for deterministic frame capture.

import { MISSION_TYPES, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

export function stageShot(name, world) {
  if (name === 'start') {
    world.reset(MISSION_TYPES.PARCELS);
    // Advance harmless background world simulation for 3 seconds
    const steps = Math.round(3.0 / STEP);
    for (let i = 0; i < steps; i++) {
      world.step(STEP, { turn: 0, pitch: 0, throttleDelta: 0, isBraking: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 4850 };
  }

  if (name === 'play') {
    // RUNWAY LANDING approach scene: plane on short final glide slope directly facing runway
    world.reset(MISSION_TYPES.LANDING);
    const runway = world.state.runway;
    const plane = world.state.plane;

    // Position aircraft on short final approach, elevated with full view of runway ahead
    plane.x = 0;
    plane.y = 125;
    plane.z = runway.zStart - 520;
    plane.speed = 88;
    plane.throttle = 0.48;
    plane.pitch = -0.06;
    plane.roll = 0;
    plane.heading = 0;

    // Advance 90 steps with autopilot keeping glide slope
    for (let i = 0; i < 90; i++) {
      const targetY = 85;
      const pitchCorrection = Math.max(-0.25, Math.min(0.25, (targetY - plane.y) * 0.01));
      const turnCorrection = Math.max(-0.2, Math.min(0.2, -plane.x * 0.03));
      world.step(STEP, {
        turn: turnCorrection,
        pitch: pitchCorrection,
        throttleDelta: 0,
        isBraking: false,
      }, false);
    }
    return { screen: SCREEN_PLAY, best: 3600 };
  }

  if (name === 'ring') {
    // Target ring directly in path with storm cell in frame
    world.reset(MISSION_TYPES.PARCELS);
    const plane = world.state.plane;

    // Position active ring directly in flight path
    world.state.rings[0].x = 0;
    world.state.rings[0].y = 205;
    world.state.rings[0].z = 480;
    world.state.rings[0].radius = 75;

    // Add a towering storm cell in view to meet criterion 1
    world.state.stormCells.push({
      x: 340,
      y: 260,
      z: 780,
      radius: 260,
      intensity: 1.2,
    });

    plane.x = 0;
    plane.y = 205;
    plane.z = 180;
    plane.speed = 92;
    plane.throttle = 0.62;

    const steps = 90;
    for (let i = 0; i < steps; i++) {
      const targetRing = world.state.rings[0];
      const dx = targetRing.x - plane.x;
      const dy = targetRing.y - plane.y;
      const turnCorrection = Math.max(-0.4, Math.min(0.4, dx * 0.01));
      const pitchCorrection = Math.max(-0.3, Math.min(0.3, dy * 0.015));
      world.step(STEP, {
        turn: turnCorrection,
        pitch: pitchCorrection,
        throttleDelta: 0,
        isBraking: false,
      }, false);
    }
    return { screen: SCREEN_PLAY, best: 4100 };
  }

  if (name === 'end') {
    // SORTIE ACCOMPLISHED / Mission completion outcome with touchdown reading
    world.reset(MISSION_TYPES.LANDING);
    const runway = world.state.runway;
    const plane = world.state.plane;

    // Position aircraft on runway tarmac at touchdown
    plane.x = 0;
    plane.y = runway.y + 2;
    plane.z = runway.zStart + 140;
    plane.speed = 68;
    plane.throttle = 0.2;
    plane.pitch = 0.01;
    plane.roll = 0;
    plane.verticalSpeed = -8;

    world.step(STEP, {
      turn: 0,
      pitch: 0,
      throttleDelta: -1,
      isBraking: true,
    }, false);

    return { screen: SCREEN_OVER, best: 5250 };
  }

  // Fallback default
  world.reset(MISSION_TYPES.PARCELS);
  return { screen: SCREEN_TITLE, best: 0 };
}
