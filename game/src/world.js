// Simulation logic, flight dynamics, island generation, missions, and collision checks.
// Pure deterministic JavaScript with no browser APIs or rendering dependencies.

import { FLIGHT_PHYSICS, MISSION_TYPES, STEP } from './config.js';

export const EVENT_RING = 1 << 0;
export const EVENT_TOUCHDOWN = 1 << 1;
export const EVENT_DAMAGE = 1 << 2;
export const EVENT_CRASH = 1 << 3;
export const EVENT_COMPLETE = 1 << 4;

export function createWorld(random) {
  const plane = {
    x: 0,
    y: 220,
    z: 0,
    speed: 95,
    throttle: 0.65,
    pitch: 0,
    roll: 0,
    heading: 0,
    verticalSpeed: 0,
    fuel: 100,
    hull: 100,
    score: 0,
    isStalling: false,
    gearDown: true,
    smokeParticles: [],
  };

  let missionType = MISSION_TYPES.PARCELS;
  let status = 'flying'; // 'flying', 'landed', 'crashed', 'completed'
  let completionReason = '';
  let elapsed = 0;
  let nextRingIndex = 0;

  // World elements
  const islands = [];
  const rings = [];
  const stormCells = [];
  const clouds = [];
  let runway = null;

  function buildArchipelago() {
    islands.length = 0;
    rings.length = 0;
    stormCells.length = 0;
    clouds.length = 0;

    // Generate islands across the corridor
    const islandCount = 14;
    for (let i = 0; i < islandCount; i++) {
      const z = 800 + i * 900 + (random() - 0.5) * 200;
      const x = (random() - 0.5) * 1200;
      const radius = 240 + random() * 260;
      const peakElevation = 70 + random() * 140;
      islands.push({ x, z, radius, peakElevation });
    }

    // Distant decorative clouds
    for (let i = 0; i < 28; i++) {
      clouds.push({
        x: (random() - 0.5) * 4000,
        y: 400 + random() * 350,
        z: random() * 16000,
        scale: 0.8 + random() * 1.4,
      });
    }

    if (missionType === MISSION_TYPES.PARCELS) {
      // 8 sequential glowing courier delivery rings
      let curX = 0;
      let curY = 220;
      let curZ = 600;
      for (let i = 0; i < 8; i++) {
        curX += (random() - 0.5) * 450;
        curY = 160 + (random() - 0.5) * 140;
        curZ += 800 + random() * 300;
        rings.push({
          id: i,
          x: curX,
          y: Math.max(90, Math.min(380, curY)),
          z: curZ,
          radius: 54,
          passed: false,
        });
      }
    } else if (missionType === MISSION_TYPES.LANDING) {
      // Approach glide path gates leading down to the coastal airstrip
      const runwayZ = 6200;
      runway = {
        x: 0,
        zStart: runwayZ,
        zEnd: runwayZ + 2400,
        width: 240,
        y: 8,
      };

      // 5 descent rings aligned to glide slope
      for (let i = 0; i < 5; i++) {
        const t = (i + 1) / 6;
        const gateZ = runwayZ - 4200 * (1 - t);
        const gateY = 18 + (340 - 18) * (1 - t);
        rings.push({
          id: i,
          x: 0,
          y: gateY,
          z: gateZ,
          radius: 58,
          passed: false,
        });
      }

      // Base island hosting the runway
      islands.push({
        x: 0,
        z: runwayZ + 900,
        radius: 1200,
        peakElevation: 30,
        hasRunway: true,
      });
    } else if (missionType === MISSION_TYPES.STORM) {
      // Storm squall cells across the strait
      for (let i = 0; i < 12; i++) {
        stormCells.push({
          x: (random() - 0.5) * 1000,
          y: 200 + (random() - 0.5) * 120,
          z: 1200 + i * 750 + (random() - 0.5) * 200,
          radius: 200 + random() * 120,
          intensity: 0.8 + random() * 0.6,
        });
      }
      // Target finish line ring at the end of the strait
      rings.push({
        id: 0,
        x: 0,
        y: 200,
        z: 11000,
        radius: 80,
        passed: false,
        isGoal: true,
      });
    }
  }

  function reset(selectedMission = MISSION_TYPES.PARCELS) {
    missionType = selectedMission;
    status = 'flying';
    completionReason = '';
    elapsed = 0;
    nextRingIndex = 0;

    plane.x = 0;
    plane.y = missionType === MISSION_TYPES.LANDING ? 360 : 220;
    plane.z = 0;
    plane.speed = 100;
    plane.throttle = 0.68;
    plane.pitch = 0;
    plane.roll = 0;
    plane.heading = 0;
    plane.verticalSpeed = 0;
    plane.fuel = 100;
    plane.hull = 100;
    plane.score = 0;
    plane.isStalling = false;
    plane.gearDown = true;
    plane.smokeParticles = [];

    buildArchipelago();
  }

  function getTerrainElevation(x, z) {
    let maxElev = 0;
    for (let i = 0; i < islands.length; i++) {
      const isl = islands[i];
      const dx = x - isl.x;
      const dz = z - isl.z;
      const distSq = dx * dx + dz * dz;
      const radSq = isl.radius * isl.radius;
      if (distSq < radSq) {
        const factor = 1 - Math.sqrt(distSq) / isl.radius;
        const elev = Math.sin(factor * Math.PI * 0.5) * isl.peakElevation;
        if (elev > maxElev) maxElev = elev;
      }
    }
    return maxElev;
  }

  function step(dt, controls, harmless = false) {
    let events = 0;
    if (status !== 'flying') return events;

    elapsed += dt;

    // Throttle adjustments
    const throttleDelta = controls.throttleDelta || 0;
    plane.throttle = Math.max(
      FLIGHT_PHYSICS.minThrottle,
      Math.min(FLIGHT_PHYSICS.maxThrottle, plane.throttle + throttleDelta * dt * 0.45)
    );

    // Fuel depletion
    if (!harmless) {
      const fuelUse = (FLIGHT_PHYSICS.fuelBurnBase + plane.throttle * FLIGHT_PHYSICS.fuelBurnThrottleFactor) * dt;
      plane.fuel = Math.max(0, plane.fuel - fuelUse);
      if (plane.fuel <= 0) {
        plane.throttle = 0; // engine cut out
      }
    }

    // Target airspeed based on throttle and dive/climb attitude
    let targetSpeed = FLIGHT_PHYSICS.baseCruiseSpeed + plane.throttle * (FLIGHT_PHYSICS.maxSpeed - FLIGHT_PHYSICS.baseCruiseSpeed);
    targetSpeed += -Math.sin(plane.pitch) * 45; // Diving increases airspeed, climbing decreases it

    if (controls.isBraking) {
      targetSpeed *= 0.65;
    }

    // Accelerate toward target airspeed with aerodynamic drag/momentum
    plane.speed += (targetSpeed - plane.speed) * 1.8 * dt;

    // Turn responsiveness scales with speed: sluggish at low speed, sharp at high speed
    const speedRatio = Math.max(0.2, Math.min(1.4, plane.speed / FLIGHT_PHYSICS.baseCruiseSpeed));
    const effectiveTurnRate = FLIGHT_PHYSICS.turnRateSluggish + (FLIGHT_PHYSICS.turnRateTwitchy - FLIGHT_PHYSICS.turnRateSluggish) * (speedRatio - 0.2);

    // Roll & Yaw control
    const turnInput = controls.turn || 0;
    plane.roll += (turnInput * 0.85 - plane.roll) * 4.2 * dt;
    plane.heading = (plane.heading + turnInput * effectiveTurnRate * 25 * dt + 360) % 360;
    plane.x += (turnInput * effectiveTurnRate * 120 + Math.sin(plane.roll) * 140) * dt;

    // Pitch control (dive/climb)
    const pitchInput = controls.pitch || 0;
    plane.pitch += (pitchInput * 0.7 - plane.pitch) * 3.8 * dt;

    // Stall check
    if (plane.speed < FLIGHT_PHYSICS.stallSpeed && plane.y > 10) {
      plane.isStalling = true;
      plane.pitch -= 0.6 * dt; // Nose drops automatically in stall
      plane.verticalSpeed -= FLIGHT_PHYSICS.stallLiftDeficit * dt;
    } else {
      plane.isStalling = false;
    }

    // Vertical climb/descent
    const lift = (plane.speed / FLIGHT_PHYSICS.baseCruiseSpeed) * Math.sin(plane.pitch) * FLIGHT_PHYSICS.climbRate;
    plane.verticalSpeed = lift - (plane.isStalling ? 18 : 0);
    plane.y += plane.verticalSpeed * dt;

    // Forward motion
    plane.z += plane.speed * dt;

    if (harmless) return events;

    // Check Waypoint Rings
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      if (ring.passed) continue;

      const dz = plane.z - ring.z;
      // When crossing the plane of the ring
      if (Math.abs(dz) < 35) {
        const dx = plane.x - ring.x;
        const dy = plane.y - ring.y;
        const distSq = dx * dx + dy * dy;
        if (distSq <= ring.radius * ring.radius) {
          ring.passed = true;
          events |= EVENT_RING;
          plane.score += 250;
          plane.fuel = Math.min(100, plane.fuel + 12);
          nextRingIndex = i + 1;

          if (ring.isGoal || (missionType === MISSION_TYPES.PARCELS && nextRingIndex >= rings.length)) {
            status = 'completed';
            completionReason = 'All courier mail delivered on time!';
            events |= EVENT_COMPLETE;
            return events;
          }
        }
      }
    }

    // Check Storm Turbulence & Lightning
    if (missionType === MISSION_TYPES.STORM) {
      for (let i = 0; i < stormCells.length; i++) {
        const cell = stormCells[i];
        const dx = plane.x - cell.x;
        const dz = plane.z - cell.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < cell.radius) {
          // Turbulence jolt
          plane.roll += (random() - 0.5) * 1.5 * dt;
          plane.pitch += (random() - 0.5) * 0.8 * dt;

          const dmg = (1 - dist / cell.radius) * 22 * dt;
          plane.hull = Math.max(0, plane.hull - dmg);
          events |= EVENT_DAMAGE;

          if (plane.hull <= 0) {
            status = 'crashed';
            completionReason = 'Wrecked by severe storm squall turbulence!';
            events |= EVENT_CRASH;
            return events;
          }
        }
      }
    }

    // Check Runway Landing
    if (runway && plane.z >= runway.zStart && plane.z <= runway.zEnd) {
      const onRunwayStrip = Math.abs(plane.x - runway.x) <= runway.width * 0.5;
      if (onRunwayStrip && plane.y <= runway.y + 4) {
        // Plane has touched the tarmac
        if (plane.verticalSpeed > -32 && plane.speed < 115 && Math.abs(plane.roll) < 0.25) {
          // Safe landing!
          status = 'landed';
          events |= EVENT_TOUCHDOWN;
          const softnessBonus = Math.max(0, Math.round(500 + plane.verticalSpeed * 10));
          plane.score += 1000 + softnessBonus;
          completionReason = `Successful touchdown! Approach softness bonus: +${softnessBonus}`;
          events |= EVENT_COMPLETE;
          return events;
        } else {
          // Hard landing crash
          status = 'crashed';
          completionReason = 'Hard landing impact exceeded airframe limits!';
          events |= EVENT_CRASH;
          return events;
        }
      }
    }

    // Ground / Water Collision
    const terrainHeight = getTerrainElevation(plane.x, plane.z);
    if (plane.y <= terrainHeight || plane.y <= 0) {
      status = 'crashed';
      completionReason = terrainHeight > 0 ? 'Terrain impact on island ridge!' : 'Water ditching at high speed!';
      events |= EVENT_CRASH;
      return events;
    }

    return events;
  }

  // Initial reset
  reset(MISSION_TYPES.PARCELS);

  return {
    state: {
      get plane() { return plane; },
      get missionType() { return missionType; },
      get status() { return status; },
      get completionReason() { return completionReason; },
      get elapsed() { return elapsed; },
      get islands() { return islands; },
      get rings() { return rings; },
      get stormCells() { return stormCells; },
      get clouds() { return clouds; },
      get runway() { return runway; },
      get nextRingIndex() { return nextRingIndex; },
    },
    reset,
    step,
  };
}
