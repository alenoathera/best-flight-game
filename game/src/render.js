// Langit Kurir 3D Chase View Renderer, Aviation Cockpit HUD, and Menu Screens.
// Implements pseudo-3D perspective projection, dynamic dusk archipelago, and built aircraft model.

import { FONTS, MISSION_NAMES, MISSION_TYPES, PALETTE, VIEWPORT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const FOCAL_LENGTH = 540;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * dpr);
    const height = Math.round(window.innerHeight * dpr);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEWPORT.width, height / VIEWPORT.height);
    view.x = (width - VIEWPORT.width * view.scale) / 2;
    view.y = (height - VIEWPORT.height * view.scale) / 2;
  }

  window.addEventListener('resize', resize);
  resize();

  // 3D perspective projection relative to camera
  function project(x, y, z, cam) {
    const rx = x - cam.x;
    const ry = y - cam.y;
    const rz = z - cam.z;
    if (rz <= 20) return null;

    const factor = FOCAL_LENGTH / rz;
    return {
      x: VIEWPORT.width * 0.5 + rx * factor,
      y: VIEWPORT.height * 0.5 - ry * factor,
      scale: factor,
      depth: rz,
    };
  }

  function drawDuskSky(plane) {
    const horizonOffset = Math.sin(plane.pitch) * 180;
    const horizonY = VIEWPORT.height * 0.5 + horizonOffset;

    ctx.save();
    ctx.translate(VIEWPORT.width * 0.5, horizonY);
    ctx.rotate(-plane.roll * 0.65);
    ctx.translate(-VIEWPORT.width * 0.5, -horizonY);

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, horizonY - 480, 0, horizonY);
    skyGrad.addColorStop(0, PALETTE.skyDuskZenith);
    skyGrad.addColorStop(0.65, '#3b2554');
    skyGrad.addColorStop(1, PALETTE.skyDuskHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-VIEWPORT.width, horizonY - 900, VIEWPORT.width * 3, 900);

    // Distant sunset glow
    const sunGrad = ctx.createRadialGradient(
      VIEWPORT.width * 0.5, horizonY, 10,
      VIEWPORT.width * 0.5, horizonY, 320
    );
    sunGrad.addColorStop(0, PALETTE.hazeSun);
    sunGrad.addColorStop(1, 'rgba(214, 104, 53, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(-VIEWPORT.width, horizonY - 320, VIEWPORT.width * 3, 320);

    // Ocean gradient below horizon
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 600);
    seaGrad.addColorStop(0, PALETTE.seaShallow);
    seaGrad.addColorStop(0.35, PALETTE.seaWave);
    seaGrad.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(-VIEWPORT.width, horizonY, VIEWPORT.width * 3, 900);

    // Dynamic sea sparkles
    ctx.fillStyle = PALETTE.seaSparkle;
    const time = plane.z * 0.05;
    for (let i = 0; i < 40; i++) {
      const sx = ((Math.sin(i * 12.3 + time * 0.02) * 0.5 + 0.5) * VIEWPORT.width * 2) - VIEWPORT.width * 0.5;
      const sy = horizonY + 30 + (i * 14) + Math.cos(i * 5 + time * 0.1) * 8;
      const sw = 6 + (sy - horizonY) * 0.12;
      ctx.fillRect(sx, sy, sw, 2);
    }

    ctx.restore();
  }

  function drawIslands(state, cam) {
    // Sort islands back to front for proper painter's algorithm depth
    const sorted = [...state.islands].sort((a, b) => (b.z - cam.z) - (a.z - cam.z));

    for (let i = 0; i < sorted.length; i++) {
      const isl = sorted[i];
      if (isl.z - cam.z > 9000 || isl.z - cam.z < 40) continue;

      const pCenter = project(isl.x, 0, isl.z, cam);
      if (!pCenter) continue;

      const screenRadius = isl.radius * pCenter.scale;
      if (screenRadius < 2) continue;

      ctx.save();
      // Sandy beach rim
      ctx.fillStyle = PALETTE.islandSand;
      ctx.beginPath();
      ctx.ellipse(pCenter.x, pCenter.y, screenRadius * 1.15, screenRadius * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lush foliage mound
      const islandGrad = ctx.createLinearGradient(pCenter.x, pCenter.y - isl.peakElevation * pCenter.scale, pCenter.x, pCenter.y);
      islandGrad.addColorStop(0, PALETTE.islandSilhouetteNear);
      islandGrad.addColorStop(1, PALETTE.islandSilhouetteMid);
      ctx.fillStyle = islandGrad;
      ctx.beginPath();
      ctx.ellipse(pCenter.x, pCenter.y - isl.peakElevation * pCenter.scale * 0.4, screenRadius, screenRadius * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRunway(runway, cam) {
    if (!runway) return;
    const p1 = project(runway.x - runway.width * 0.5, runway.y, runway.zStart, cam);
    const p2 = project(runway.x + runway.width * 0.5, runway.y, runway.zStart, cam);
    const p3 = project(runway.x + runway.width * 0.5, runway.y, runway.zEnd, cam);
    const p4 = project(runway.x - runway.width * 0.5, runway.y, runway.zEnd, cam);

    if (!p1 || !p2 || !p3 || !p4) return;

    ctx.save();
    // Dark asphalt tarmac surface
    ctx.fillStyle = PALETTE.runwayBase;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.lineTo(p4.x, p4.y);
    ctx.closePath();
    ctx.fill();

    // Edge runway border lines
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(2, 6 * p1.scale);
    ctx.stroke();

    // Centerline dashed markings
    ctx.strokeStyle = PALETTE.runwayMarkings;
    ctx.lineWidth = Math.max(3, 10 * p1.scale);
    ctx.setLineDash([Math.max(16, 56 * p1.scale), Math.max(12, 42 * p1.scale)]);
    ctx.beginPath();
    const pcStart = project(runway.x, runway.y + 0.5, runway.zStart + 60, cam);
    const pcEnd = project(runway.x, runway.y + 0.5, runway.zEnd - 60, cam);
    if (pcStart && pcEnd) {
      ctx.moveTo(pcStart.x, pcStart.y);
      ctx.lineTo(pcEnd.x, pcEnd.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Runway "27" designation number painted on threshold
    const pNum = project(runway.x, runway.y + 1, runway.zStart + 160, cam);
    if (pNum && pNum.scale > 0.1) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(44 * pNum.scale)}px ${FONTS.mono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('27', pNum.x, pNum.y);
    }

    // Threshold green approach lights
    ctx.fillStyle = PALETTE.runwayLightsGreen;
    ctx.shadowColor = PALETTE.runwayLightsGreen;
    ctx.shadowBlur = 10;
    for (let step = -7; step <= 7; step++) {
      const pl = project(runway.x + step * (runway.width / 16), runway.y + 1, runway.zStart, cam);
      if (pl) {
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, Math.max(3, 8 * pl.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;

    // Runway edge marker lights (amber and white) along both sides
    const edgeSegments = 12;
    for (let s = 1; s <= edgeSegments; s++) {
      const edgeZ = runway.zStart + (s / edgeSegments) * (runway.zEnd - runway.zStart);
      const plLeft = project(runway.x - runway.width * 0.5, runway.y + 1, edgeZ, cam);
      const plRight = project(runway.x + runway.width * 0.5, runway.y + 1, edgeZ, cam);
      ctx.fillStyle = s % 2 === 0 ? '#facc15' : '#f8fafc';
      if (plLeft) {
        ctx.beginPath();
        ctx.arc(plLeft.x, plLeft.y, Math.max(2, 5 * plLeft.scale), 0, Math.PI * 2);
        ctx.fill();
      }
      if (plRight) {
        ctx.beginPath();
        ctx.arc(plRight.x, plRight.y, Math.max(2, 5 * plRight.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawRings(state, cam) {
    const rings = state.rings;
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      if (ring.z - cam.z < 20 || ring.z - cam.z > 6000) continue;

      const p = project(ring.x, ring.y, ring.z, cam);
      if (!p) continue;

      const r = ring.radius * p.scale;
      if (r < 3) continue;

      ctx.save();
      const isActive = i === state.nextRingIndex;
      const isPassed = ring.passed;

      ctx.lineWidth = Math.max(2.5, 9 * p.scale);
      if (isPassed) {
        ctx.strokeStyle = PALETTE.ringPassed;
        ctx.shadowColor = PALETTE.ringPassed;
        ctx.shadowBlur = 10;
      } else if (isActive) {
        ctx.strokeStyle = PALETTE.ringGlow;
        ctx.shadowColor = PALETTE.ringGlow;
        ctx.shadowBlur = 18;
      } else {
        ctx.strokeStyle = '#0284c7';
        ctx.shadowBlur = 6;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Inner ring target crosshair indicator for active ring
      if (isActive) {
        ctx.strokeStyle = PALETTE.ringCore;
        ctx.lineWidth = Math.max(1.5, 3 * p.scale);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawStormCells(state, cam) {
    const stormCells = state.stormCells;
    for (let i = 0; i < stormCells.length; i++) {
      const cell = stormCells[i];
      if (cell.z - cam.z < 40 || cell.z - cam.z > 6000) continue;

      const p = project(cell.x, cell.y, cell.z, cam);
      if (!p) continue;

      const r = cell.radius * p.scale;
      if (r < 8) continue;

      ctx.save();
      // Multiple layered puffs for realistic billowing thunderstorm anvil
      const stormGrad = ctx.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
      stormGrad.addColorStop(0, 'rgba(46, 22, 62, 0.95)');
      stormGrad.addColorStop(0.5, 'rgba(32, 16, 46, 0.85)');
      stormGrad.addColorStop(0.85, 'rgba(22, 10, 32, 0.6)');
      stormGrad.addColorStop(1, 'rgba(10, 5, 20, 0)');

      ctx.fillStyle = stormGrad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.arc(p.x - r * 0.35, p.y - r * 0.2, r * 0.7, 0, Math.PI * 2);
      ctx.arc(p.x + r * 0.35, p.y - r * 0.2, r * 0.75, 0, Math.PI * 2);
      ctx.fill();

      // Sharp jagged purple/white lightning fork
      ctx.strokeStyle = '#f0abfc';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 18;
      ctx.lineWidth = Math.max(2.5, 5 * p.scale);
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.1, p.y - r * 0.6);
      ctx.lineTo(p.x + 18, p.y - r * 0.1);
      ctx.lineTo(p.x - 12, p.y + r * 0.2);
      ctx.lineTo(p.x + 22, p.y + r * 0.7);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Draw the aircraft prominently in chase perspective
  function drawAirplane(plane) {
    const cx = VIEWPORT.width * 0.5;
    const cy = VIEWPORT.height * 0.58;

    ctx.save();
    ctx.translate(cx, cy);

    // Bank and pitch rotation
    ctx.rotate(-plane.roll);
    const pitchOffset = Math.sin(plane.pitch) * 30;
    ctx.translate(0, -pitchOffset);

    // Shadow cast on ground/sea when low
    if (plane.y < 80) {
      const shadowAlpha = Math.max(0.12, 0.6 * (1 - plane.y / 80));
      const shadowScale = 1 - (plane.y / 110);
      ctx.save();
      ctx.fillStyle = `rgba(5, 15, 25, ${shadowAlpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 85 + plane.y * 1.3, 110 * shadowScale, 26 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // High-wing courier monoplane structure (enlarged for prominence)
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(-175, -7);
    ctx.lineTo(175, -7);
    ctx.lineTo(150, 22);
    ctx.lineTo(-150, 22);
    ctx.closePath();
    ctx.fill();

    // Aircraft registration on left wing
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.fillText('PK-LGT', -95, 12);

    // Wing struts
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-110, 8);
    ctx.lineTo(-28, 30);
    ctx.moveTo(110, 8);
    ctx.lineTo(28, 30);
    ctx.stroke();

    // Wingtip navigation lights
    ctx.fillStyle = '#ef4444'; // Red on port (left)
    ctx.beginPath();
    ctx.arc(-173, -3, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22c55e'; // Green on starboard (right)
    ctx.beginPath();
    ctx.arc(173, -3, 6, 0, Math.PI * 2);
    ctx.fill();

    // Main fuselage
    ctx.fillStyle = PALETTE.planeFuselage;
    ctx.beginPath();
    ctx.ellipse(0, 16, 36, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glass cockpit canopy reflecting dusk light
    const glassGrad = ctx.createLinearGradient(0, -24, 0, 12);
    glassGrad.addColorStop(0, '#bae6fd');
    glassGrad.addColorStop(0.5, '#38bdf8');
    glassGrad.addColorStop(1, '#0284c7');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.ellipse(0, -10, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Courier white speed streak
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-28, 14, 56, 9);

    // Tail fin and rudder
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(13, 0);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();

    // Horizontal tailplane stabilizers
    ctx.fillStyle = PALETTE.planeFuselage;
    ctx.beginPath();
    ctx.moveTo(-60, -3);
    ctx.lineTo(60, -3);
    ctx.lineTo(48, 11);
    ctx.lineTo(-48, 11);
    ctx.closePath();
    ctx.fill();

    // Engine Cowling
    ctx.fillStyle = PALETTE.planeEngineCowling;
    ctx.beginPath();
    ctx.arc(0, 52, 22, 0, Math.PI * 2);
    ctx.fill();

    // Spinning propeller blur disc
    ctx.fillStyle = PALETTE.planePropeller;
    ctx.beginPath();
    ctx.ellipse(0, 54, 56, 8, Math.sin(plane.z * 0.45), 0, Math.PI * 2);
    ctx.fill();

    // Propeller center spinner hub
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(0, 54, 7, 0, Math.PI * 2);
    ctx.fill();

    // Landing gear wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-34, 58, 10, 20);
    ctx.fillRect(24, 58, 10, 20);

    ctx.restore();
  }

  // Big, readable aviation HUD compliant with criteria
  function drawAviationHUD(state) {
    const plane = state.plane;

    ctx.save();

    // 1. TOP CENTER: Compass Heading Tape
    const compassWidth = 320;
    const compassHeight = 46;
    const compassX = (VIEWPORT.width - compassWidth) * 0.5;
    const compassY = 16;

    ctx.fillStyle = PALETTE.hudPanel;
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 2;
    ctx.fillRect(compassX, compassY, compassWidth, compassHeight);
    ctx.strokeRect(compassX, compassY, compassWidth, compassHeight);

    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 16px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const headingDeg = Math.round(plane.heading);
    let headingCard = 'N';
    if (headingDeg >= 338 || headingDeg < 23) headingCard = 'N';
    else if (headingDeg >= 23 && headingDeg < 68) headingCard = 'NE';
    else if (headingDeg >= 68 && headingDeg < 113) headingCard = 'E';
    else if (headingDeg >= 113 && headingDeg < 158) headingCard = 'SE';
    else if (headingDeg >= 158 && headingDeg < 203) headingCard = 'S';
    else if (headingDeg >= 203 && headingDeg < 248) headingCard = 'SW';
    else if (headingDeg >= 248 && headingDeg < 293) headingCard = 'W';
    else headingCard = 'NW';

    ctx.fillText(`HDG: ${String(headingDeg).padStart(3, '0')}°  [ ${headingCard} ]`, compassX + compassWidth * 0.5, compassY + 23);

    // 2. LEFT SIDE: Airspeed Indicator Tape (KTS)
    const speedX = 28;
    const speedY = 180;
    const tapeWidth = 140;
    const tapeHeight = 220;

    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(speedX, speedY, tapeWidth, tapeHeight);
    ctx.strokeRect(speedX, speedY, tapeWidth, tapeHeight);

    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.font = `bold 14px ${FONTS.main}`;
    ctx.textAlign = 'center';
    ctx.fillText('AIRSPEED', speedX + tapeWidth * 0.5, speedY + 22);

    ctx.fillStyle = plane.isStalling ? PALETTE.hudDanger : PALETTE.hudText;
    ctx.font = `bold 32px ${FONTS.mono}`;
    ctx.fillText(`${Math.round(plane.speed)}`, speedX + tapeWidth * 0.5, speedY + 68);

    ctx.font = `14px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.fillText('KNOTS', speedX + tapeWidth * 0.5, speedY + 95);

    // Throttle bar
    ctx.fillStyle = '#334155';
    ctx.fillRect(speedX + 18, speedY + 120, tapeWidth - 36, 16);
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.fillRect(speedX + 18, speedY + 120, (tapeWidth - 36) * plane.throttle, 16);

    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `12px ${FONTS.mono}`;
    ctx.fillText(`THR: ${Math.round(plane.throttle * 100)}%`, speedX + tapeWidth * 0.5, speedY + 155);

    if (plane.isStalling) {
      ctx.fillStyle = PALETTE.hudDanger;
      ctx.font = `bold 16px ${FONTS.main}`;
      ctx.fillText('! STALL !', speedX + tapeWidth * 0.5, speedY + 190);
    }

    // 3. RIGHT SIDE: Altitude Indicator Tape (FT)
    const altX = VIEWPORT.width - 28 - tapeWidth;
    const altY = 180;

    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(altX, altY, tapeWidth, tapeHeight);
    ctx.strokeRect(altX, altY, tapeWidth, tapeHeight);

    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.font = `bold 14px ${FONTS.main}`;
    ctx.fillText('ALTITUDE', altX + tapeWidth * 0.5, altY + 22);

    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 32px ${FONTS.mono}`;
    ctx.fillText(`${Math.round(plane.y)}`, altX + tapeWidth * 0.5, altY + 68);

    ctx.font = `14px ${FONTS.mono}`;
    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.fillText('FEET', altX + tapeWidth * 0.5, altY + 95);

    // Vertical speed readout
    const vsRate = Math.round(plane.verticalSpeed * 10);
    ctx.fillStyle = vsRate >= 0 ? PALETTE.hudGreen : PALETTE.hudWarning;
    ctx.font = `bold 15px ${FONTS.mono}`;
    ctx.fillText(`V/S: ${vsRate > 0 ? '+' : ''}${vsRate}`, altX + tapeWidth * 0.5, altY + 135);

    // 4. CENTER: Lit Artificial Horizon Dial (Attitude Indicator)
    const ahX = VIEWPORT.width * 0.5;
    const ahY = VIEWPORT.height - 145;
    const ahRadius = 42;

    ctx.save();
    // Circular bezel
    ctx.beginPath();
    ctx.arc(ahX, ahY, ahRadius + 4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Clipped horizon sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(ahX, ahY, ahRadius, 0, Math.PI * 2);
    ctx.clip();

    ctx.translate(ahX, ahY);
    ctx.rotate(-plane.roll);
    const ahPitchOffset = Math.sin(plane.pitch) * 55;

    // Sky half
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-ahRadius * 2, -ahRadius * 2 - ahPitchOffset, ahRadius * 4, ahRadius * 2);
    // Ground half
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(-ahRadius * 2, -ahPitchOffset, ahRadius * 4, ahRadius * 2);

    // White horizon bar
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-ahRadius, -ahPitchOffset);
    ctx.lineTo(ahRadius, -ahPitchOffset);
    ctx.stroke();

    // Pitch ladder ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-16, -ahPitchOffset - 18);
    ctx.lineTo(16, -ahPitchOffset - 18);
    ctx.moveTo(-16, -ahPitchOffset + 18);
    ctx.lineTo(16, -ahPitchOffset + 18);
    ctx.stroke();

    ctx.restore();

    // Fixed yellow aircraft symbol in center
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ahX - 18, ahY);
    ctx.lineTo(ahX - 6, ahY);
    ctx.lineTo(ahX, ahY + 4);
    ctx.lineTo(ahX + 6, ahY);
    ctx.lineTo(ahX + 18, ahY);
    ctx.stroke();

    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.font = `bold 10px ${FONTS.mono}`;
    ctx.textAlign = 'center';
    ctx.fillText('HORIZON', ahX, ahY + ahRadius + 14);
    ctx.restore();

    // 5. BOTTOM BAR: Mission, Fuel, Hull, and Score
    const barX = 28;
    const barY = VIEWPORT.height - 84;
    const barWidth = VIEWPORT.width - 56;
    const barHeight = 64;

    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(barX, barY, barWidth, barHeight);
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    // Mission status
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.font = `bold 15px ${FONTS.main}`;
    ctx.fillText(`MISSION: ${MISSION_NAMES[state.missionType]}`, barX + 24, barY + 26);

    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `13px ${FONTS.mono}`;
    let objectiveText = '';
    if (state.missionType === MISSION_TYPES.PARCELS) {
      objectiveText = `DELIVERY RINGS: ${state.nextRingIndex} / ${state.rings.length}`;
    } else if (state.missionType === MISSION_TYPES.LANDING) {
      const distToRunway = Math.max(0, Math.round((state.runway?.zStart || 0) - plane.z));
      objectiveText = distToRunway > 0 ? `RUNWAY 27 DISTANCE: ${distToRunway} M` : 'ON SHORT FINAL — FLARE';
    } else {
      objectiveText = `STRAIT CROSSING — AVOID STORM TURBULENCE`;
    }
    ctx.fillText(objectiveText, barX + 24, barY + 48);

    // Fuel meter
    const gaugeW = 140;
    const fuelX = barX + 460;
    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.fillText('FUEL', fuelX, barY + 24);
    ctx.fillStyle = '#334155';
    ctx.fillRect(fuelX, barY + 34, gaugeW, 14);
    ctx.fillStyle = plane.fuel > 25 ? '#38bdf8' : PALETTE.hudDanger;
    ctx.fillRect(fuelX, barY + 34, gaugeW * (plane.fuel / 100), 14);

    // Hull integrity
    const hullX = barX + 650;
    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.fillText('HULL INTEGRITY', hullX, barY + 24);
    ctx.fillStyle = '#334155';
    ctx.fillRect(hullX, barY + 34, gaugeW, 14);
    ctx.fillStyle = plane.hull > 35 ? PALETTE.hudGreen : PALETTE.hudDanger;
    ctx.fillRect(hullX, barY + 34, gaugeW * (plane.hull / 100), 14);

    // Score readout
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudSubtext;
    ctx.fillText('SCORE', barX + barWidth - 24, barY + 24);
    ctx.fillStyle = '#facc15';
    ctx.font = `bold 22px ${FONTS.mono}`;
    ctx.fillText(`${plane.score}`, barX + barWidth - 24, barY + 50);

    ctx.restore();
  }

  function drawTitleScreen(bestScore) {
    ctx.save();

    // Dark backdrop overlay
    ctx.fillStyle = 'rgba(8, 15, 28, 0.75)';
    ctx.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);

    // Main Title Banner
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f97316';
    ctx.font = `bold 54px ${FONTS.main}`;
    ctx.shadowColor = '#ea580c';
    ctx.shadowBlur = 24;
    ctx.fillText('LANGIT KURIR', VIEWPORT.width * 0.5, 130);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#94a3b8';
    ctx.font = `19px ${FONTS.main}`;
    ctx.fillText('ARCHIPELAGO AIR MAIL COURIER SIMULATOR', VIEWPORT.width * 0.5, 172);

    // 3 Mission Selection Cards
    const cardWidth = 340;
    const cardHeight = 240;
    const startX = (VIEWPORT.width - (cardWidth * 3 + 40)) * 0.5;

    for (let i = 0; i < 3; i++) {
      const cx = startX + i * (cardWidth + 20);
      const cy = 230;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = i === 0 ? '#38bdf8' : '#334155';
      ctx.lineWidth = i === 0 ? 3 : 1;
      ctx.fillRect(cx, cy, cardWidth, cardHeight);
      ctx.strokeRect(cx, cy, cardWidth, cardHeight);

      ctx.fillStyle = '#38bdf8';
      ctx.font = `bold 15px ${FONTS.mono}`;
      ctx.fillText(`[ MISSION ${i + 1} ]`, cx + cardWidth * 0.5, cy + 38);

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 22px ${FONTS.main}`;
      ctx.fillText(MISSION_NAMES[i], cx + cardWidth * 0.5, cy + 78);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = `14px ${FONTS.main}`;
      const descLines = [
        ['Fly through all', 'waypoint rings on schedule.'],
        ['Glide path descent and', 'runway flare touchdown.'],
        ['Cross the strait dodging', 'severe storm turbulence.'],
      ][i];

      ctx.fillText(descLines[0], cx + cardWidth * 0.5, cy + 130);
      ctx.fillText(descLines[1], cx + cardWidth * 0.5, cy + 155);

      ctx.fillStyle = '#facc15';
      ctx.font = `bold 14px ${FONTS.mono}`;
      ctx.fillText(`PRESS [${i + 1}] OR CLICK`, cx + cardWidth * 0.5, cy + 205);
    }

    // Controls explanation footer
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(VIEWPORT.width * 0.5 - 460, 510, 920, 110);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(VIEWPORT.width * 0.5 - 460, 510, 920, 110);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 16px ${FONTS.main}`;
    ctx.fillText('FLIGHT CONTROLS', VIEWPORT.width * 0.5, 540);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `14px ${FONTS.mono}`;
    ctx.fillText('W / S or DOWN / UP: PITCH (CLIMB / DIVE)   |   A / D or LEFT / RIGHT: ROLL & TURN', VIEWPORT.width * 0.5, 572);
    ctx.fillText('SPACE: AIRBRAKE   |   P / ESC: PAUSE   |   MOUSE DRAG: STEER', VIEWPORT.width * 0.5, 598);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `bold 16px ${FONTS.main}`;
    ctx.fillText(`BEST COURIER SCORE: ${bestScore}`, VIEWPORT.width * 0.5, 642);

    ctx.restore();
  }

  function drawEndScreen(state, bestScore) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 22, 0.82)';
    ctx.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);

    const isSuccess = state.status === 'completed' || state.status === 'landed';

    ctx.textAlign = 'center';
    ctx.fillStyle = isSuccess ? '#22c55e' : '#ef4444';
    ctx.font = `bold 48px ${FONTS.main}`;
    ctx.fillText(isSuccess ? 'SORTIE ACCOMPLISHED' : 'AIRFRAME LOST', VIEWPORT.width * 0.5, 180);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `20px ${FONTS.main}`;
    ctx.fillText(state.completionReason || (isSuccess ? 'Mail courier contract fulfilled.' : 'Aircraft crashed.'), VIEWPORT.width * 0.5, 235);

    // Score Board
    const boardX = VIEWPORT.width * 0.5 - 240;
    const boardY = 280;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(boardX, boardY, 480, 200);
    ctx.strokeRect(boardX, boardY, 480, 200);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `16px ${FONTS.mono}`;
    ctx.fillText(`MISSION: ${MISSION_NAMES[state.missionType]}`, VIEWPORT.width * 0.5, boardY + 45);

    ctx.fillStyle = '#facc15';
    ctx.font = `bold 36px ${FONTS.mono}`;
    ctx.fillText(`SCORE: ${state.plane.score}`, VIEWPORT.width * 0.5, boardY + 105);

    ctx.fillStyle = '#38bdf8';
    ctx.font = `16px ${FONTS.mono}`;
    ctx.fillText(`RECORD BEST: ${bestScore}`, VIEWPORT.width * 0.5, boardY + 155);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${FONTS.main}`;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', VIEWPORT.width * 0.5, 540);

    ctx.restore();
  }

  function drawPauseScreen() {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 11, 20, 0.7)';
    ctx.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = `bold 46px ${FONTS.main}`;
    ctx.fillText('SIMULATION PAUSED', VIEWPORT.width * 0.5, VIEWPORT.height * 0.45);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `18px ${FONTS.mono}`;
    ctx.fillText('PRESS P OR ESC TO RESUME FLIGHT', VIEWPORT.width * 0.5, VIEWPORT.height * 0.54);
    ctx.restore();
  }

  function render(state, screen, bestScore = 0) {
    ctx.save();

    // Scale and center the fixed 1280x720 scene
    ctx.fillStyle = '#050a12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);

    const plane = state.plane;
    // Camera chase position: follows plane with elevation and distance
    const cam = {
      x: plane.x,
      y: plane.y + 45,
      z: plane.z - 180,
    };

    // 1. Sky & Sea Horizon
    drawDuskSky(plane);

    // 2. World Archipelago Islands
    drawIslands(state, cam);

    // 3. Runway Strip
    if (state.runway) {
      drawRunway(state.runway, cam);
    }

    // 4. Rings & Storm Cells
    drawRings(state, cam);
    drawStormCells(state, cam);

    // 5. Plane in frame
    drawAirplane(plane);

    // 6. Instrument HUD
    drawAviationHUD(state);

    // 7. Screen Overlays
    if (screen === SCREEN_TITLE) {
      drawTitleScreen(bestScore);
    } else if (screen === SCREEN_OVER) {
      drawEndScreen(state, bestScore);
    } else if (screen === SCREEN_PAUSED) {
      drawPauseScreen();
    }

    ctx.restore();
  }

  return {
    draw: render,
    resize,
  };
}
