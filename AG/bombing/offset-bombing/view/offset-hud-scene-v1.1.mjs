import { offsetTimeline, offsetApproachInBdpFrame } from './offset-time-path-v1.1.mjs?v=1.1';
import { buildBdpFlightPath, flightStateAt } from '../../bomb-delivery-planner/view/bdp-flight-path-v1.1.mjs?v=1.1';
import { tasToCas } from '../../../../common/airspeed/airspeed-v1.1.mjs';
import { offsetMilClimb } from './offset-mil-climb-v1.1.mjs?v=1.1';

// Display adapter only: all aircraft share the existing IP clock and one target-elevation datum.
// 0.1.3: the time path 0.1.3 (POP-UP approach: Hold-Down, then the climb).
// 0.1.4 (owner 2026-11-11, plan S2): the path starts where the time path does — the IP at 0 s, or the VRP beyond the IP
// at its negative time (own IP rule); the clock label stays IP.
// 0.1.5 (owner 2026-12-03, "사진 보면 이제는 #1이 롤인 포인트 부터 시작한다. 원래는 IP에서 시작이었다", "roll in 고도가 다를 때 … 상승하는
// 로직이 구현되어 있다"): `assumeTransition` — an aircraft whose Offset Altitude differs from its Roll-in Altitude flies the Design's
// constant climb / descent (offset-follower-time followerPitch, owner 2026-11-24: from the Approach start to 3 s before the Roll-in
// Start, at the Offset TAS), so it is drawn and flown from its IP; `transition` reports it and the warning says it is assumed. Without
// it (POP-UP: its own Pop-up climb is the transition) the path before the Roll-in stays unavailable, as in 0.1.4.
// 0.1.6 (owner 2026-12-06, "밀파워 성능 모델로 계산하기로 했다. 경고 띄워라"): a climb is flown at MIL power on the adopted performance
// model (offset-mil-climb: constant TAS, (T − D)/m from the PW-229 research model) from the Approach start until the Roll-in
// Altitude is reached, level after; when it cannot be reached by Roll-in −3 s (or the model has no value) the Design's constant rate
// is drawn instead and the warning says so. A descent keeps the Design's constant rate, with a warning beyond its −4,000 fpm limit.
// 0.1.7 (owner 2026-12-06): `after` on buildOffsetHudAircraft (below).
// 0.1.8 (owner 2026-12-18): `semEndSec` on buildOffsetHudAircraft and `extendOffsetHudFlight` — every aircraft of the
// Flight flies straight on past its SEM end until 2 s after the Flight's last aircraft ends its SEM (or the latest
// path end when SEM & Rejoin extends past it), so earlier aircraft stay in view instead of disappearing.
export const OFFSET_HUD_AFTER_LAST_SEM_SEC = 2;
export const OFFSET_HUD_SCENE_V0_1 = Object.freeze({ version: '1.1', afterLastSemSec: OFFSET_HUD_AFTER_LAST_SEM_SEC });
const TRANSITION_LEAD_SEC = 3; // = OFFSET_FOLLOWER_TIME_V0_1.pitchLeadSec
const KT_TO_FPS = 1.687809857;
const DEG = Math.PI / 180;
const DESIGN_DESCENT_LIMIT_FPM = 4000; // = OFFSET_FINE_TUNE_V0_1.defaultLimits.descentFpm
const fpmText = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v)).toLocaleString('en-US')} fpm`;
const FT = 6076.11549;
export function offsetHudWorldPoint(p, origin, headingDeg, elevationDelta = 0, timeOffset = 0) {
  if (!p) return null;
  const h = headingDeg * Math.PI / 180;
  return { ...p, x: origin.x * FT + p.x * Math.cos(h) + p.y * Math.sin(h),
    y: origin.y * FT - p.x * Math.sin(h) + p.y * Math.cos(h), z: p.z + elevationDelta,
    ...(Number.isFinite(p.t) ? { t: p.t + timeOffset } : {}),
    ...(Number.isFinite(p.headingDeg) ? { headingDeg: ((p.headingDeg + headingDeg) % 360 + 360) % 360 } : {}) };
}
// 0.1.7 (owner 2026-12-06): `after` — the aircraft's flight after the SEM in its BDP frame (SEM & Rejoin,
// sem-rejoin-bdp-path-v1.1), carried on its path (bdp-flight-path 0.1.7).
export function buildOffsetHudAircraft(result, { number = 1, groundElevationMslFt, approachOverride = null, assumeTransition = false, after = null } = {}) {
  if (!result?.profile) throw Error('No BDP flight data');
  const timeline = offsetTimeline(result);
  const rollSec = timeline.legs.find(l => l.phase === 'roll-in').startSec;
  const elevation = result.profile.canonicalInputs.targetElevationMslFt;
  const datum = groundElevationMslFt ?? elevation;
  const altitude = result.resolved.offsetAltitudeMslFt;
  const tas = result.resolved.offsetTasKt;
  if (![rollSec, elevation, datum, altitude, tas].every(Number.isFinite)) throw Error('Missing Offset altitude/speed');
  const startSec = Number.isFinite(timeline.startSec) ? timeline.startSec : 0;
  // The Offset → Roll-in altitude change (0.1.5): constant, from the Approach start to 3 s before the Roll-in Start.
  const rollInFt = result.profile?.public?.resolvedInitialAltitudeMslFt;
  const differs = !approachOverride && Number.isFinite(rollInFt) && Math.abs(altitude - rollInFt) > 1;
  const approachSec = result.timing?.approachSec;
  const changeSec = Number.isFinite(approachSec) ? approachSec - TRANSITION_LEAD_SEC : null;
  const transition = differs && assumeTransition && changeSec > 0 ? offsetAltitudeChange({ number, fromFt: altitude, toFt: rollInFt, tasKt: tas, approachSec, changeSec }) : null;
  let approach = (offsetApproachInBdpFrame(result, rollSec - startSec) ?? []).map(s => {
    const flown = transition ? transitionAt(transition, s.t) : null;
    const msl = flown ? flown.altitudeMslFt : altitude;
    return { ...s, z: msl - elevation, fpaDeg: flown ? flown.fpaDeg : 0, kcas: tasToCas(tas, msl) };
  });
  if (approachOverride?.approach?.length) {
    const first = approachOverride.approach[0].t;
    approach = [...approach.filter(s => s.t < first), ...approachOverride.approach];
  }
  const local = buildBdpFlightPath(result.profile, { rollDirection: result.geometry.direction.rollDirection, approach, startSec: startSec - rollSec, after });
  // No vertical transition exists in the ordinary Offset BE for independent unequal altitudes.
  const preRollUnavailable = differs && !transition;
  const convert = p => offsetHudWorldPoint(p, result.geometry.points.rollStart, result.geometry.offsetHeadingDeg, elevation - datum, rollSec);
  const semEndSec = Number.isFinite(local.semEndT) ? local.semEndT + rollSec : local.endT + rollSec;
  const path = { ...local, samples: local.samples.map(convert), approach: preRollUnavailable ? [convert(local.samples[0])] : local.approach.map(convert), bomb: local.bomb.map(convert),
    target: convert(local.target), aim: convert(local.aim), trackPoint: convert(local.trackPoint), release: convert(local.release),
    startT: preRollUnavailable ? rollSec : startSec, endT: local.endT + rollSec, semEndT: semEndSec, releaseT: local.releaseT + rollSec, trackPointT: local.trackPointT + rollSec,
    timeOriginLabel: 'IP',
    fragment: local.fragment ? { ...local.fragment, impact: convert(local.fragment.impact), impactT: local.fragment.impactT + rollSec } : null };
  return { number, path, rollSec, startSec: path.startT, endSec: path.endT, semEndSec,
    transition,
    warning: [result.state === 'INVALID' ? `#${number} INVALID: ${(result.errors ?? []).join('; ') || 'Check flight results'}` : '',
      ...(transition ? [...transition.warnings, ...transition.notes] : [])].filter(Boolean).join(' · '),
    at(t) {
      if (!Number.isFinite(t) || t < path.startT || t > path.endT) return null;
      if (preRollUnavailable && t < rollSec) return null;
      return flightStateAt(path, t);
    },
    unavailableReason: preRollUnavailable ? 'Offset / Roll-in altitude transition unavailable' : 'Outside flight window' };
}
// 0.1.8 (owner 2026-12-18): carry every aircraft straight on past its SEM end until `afterLastSemSec` (2 s) after the
// Flight's last aircraft ends its SEM (never cutting an existing longer path such as SEM & Rejoin). Display only.
export function extendOffsetHudFlight(aircraft, { afterLastSemSec = OFFSET_HUD_AFTER_LAST_SEM_SEC } = {}) {
  if (!Array.isArray(aircraft) || !aircraft.length) return [];
  let lastSemEndSec = -Infinity;
  let targetEndSec = -Infinity;
  for (const entry of aircraft) {
    if (Number.isFinite(entry?.semEndSec) && entry.semEndSec > lastSemEndSec) lastSemEndSec = entry.semEndSec;
    if (Number.isFinite(entry?.endSec) && entry.endSec > targetEndSec) targetEndSec = entry.endSec;
  }
  if (Number.isFinite(lastSemEndSec) && Number.isFinite(afterLastSemSec)) {
    targetEndSec = Math.max(targetEndSec, lastSemEndSec + afterLastSemSec);
  }
  if (!Number.isFinite(targetEndSec)) return aircraft;
  return aircraft.map(entry => extendOffsetHudAircraft(entry, targetEndSec));
}
function extendOffsetHudAircraft(entry, targetEndSec) {
  const src = entry?.path?.samples;
  if (!Array.isArray(src) || !src.length || !(targetEndSec > entry.endSec + 1e-9)) return entry;
  const end = src[src.length - 1];
  const before = src[src.length - 2] ?? end;
  const dt = end.t - before.t;
  const span = targetEndSec - end.t;
  const fpaRad = (end.fpaDeg ?? 0) * DEG;
  const levelFpa = Math.abs(end.fpaDeg ?? 0) <= 1e-6;
  const banked = Math.abs(end.bankDeg ?? 0) > 1e-6;
  let vx = 0, vy = 0, vz = 0;
  if (!banked && dt > 0) {
    vx = (end.x - before.x) / dt;
    vy = (end.y - before.y) / dt;
    vz = levelFpa ? 0 : (end.z - before.z) / dt;
  } else {
    const speed = dt > 0
      ? Math.hypot(end.x - before.x, end.y - before.y, end.z - before.z) / dt
      : (entry.path.initialTasKt ?? 350) * KT_TO_FPS;
    const hRad = (end.headingDeg ?? 0) * DEG;
    vx = speed * Math.sin(hRad) * Math.cos(fpaRad);
    vy = speed * Math.cos(hRad) * Math.cos(fpaRad);
    vz = levelFpa ? 0 : speed * Math.sin(fpaRad);
  }
  const straightLoad = Math.cos(fpaRad);
  const samples = [...src];
  if (banked) samples.push({ ...end, t: end.t + 1e-6, bankDeg: 0, loadFactor: straightLoad });
  samples.push({
    ...end,
    t: targetEndSec,
    x: end.x + vx * span,
    y: end.y + vy * span,
    z: end.z + vz * span,
    bankDeg: 0,
    loadFactor: straightLoad,
  });
  const path = { ...entry.path, samples, endT: targetEndSec };
  return {
    ...entry,
    path,
    endSec: targetEndSec,
    at(t) {
      if (!Number.isFinite(t) || t < path.startT || t > path.endT) return null;
      return flightStateAt(path, t);
    },
  };
}
// The Offset → Roll-in altitude change of one aircraft (0.1.6): its model, duration, rate and what to say about it.
function offsetAltitudeChange({ number, fromFt, toFt, tasKt, approachSec, changeSec }) {
  const startT = -approachSec;
  const requiredFpm = ((toFt - fromFt) / changeSec) * 60;
  const deltaFt = Math.round(Math.abs(toFt - fromFt)).toLocaleString('en-US');
  const notes = [];
  const warnings = [];
  const constant = (reason) => ({ model: 'constant', fromFt, toFt, sec: changeSec, verticalFpm: requiredFpm, requiredFpm, startT, endT: -TRANSITION_LEAD_SEC, tasKt, mil: null, notes, warnings, reason });
  if (toFt > fromFt) {
    const mil = offsetMilClimb({ fromFt, toFt, tasKt });
    if (mil.reaches && mil.timeSec <= changeSec) {
      notes.push(`#${number} Offset → Roll-in climb at MIL power (PW-229 research model): +${deltaFt} ft in ${mil.timeSec.toFixed(0)} s, ${fpmText(mil.avgFpm)} on average, from the Approach start`);
      if (mil.outsideDomain) warnings.push(`#${number} WARNING: the MIL climb is outside the performance model's research domain (${mil.domainIssues.join(', ')})`);
      return { model: 'MIL', fromFt, toFt, sec: mil.timeSec, verticalFpm: mil.avgFpm, requiredFpm, startT, endT: startT + mil.timeSec, tasKt, mil, notes, warnings, reason: null };
    }
    const reached = mil.samples.length ? Math.min(toFt, mil.altitudeAt(changeSec)) : fromFt;
    warnings.push(mil.error
      ? `#${number} WARNING: the MIL climb is not available (${mil.error}); drawn at the ${fpmText(requiredFpm)} the Approach needs`
      : `#${number} WARNING: MIL power cannot climb +${deltaFt} ft by Roll-in −3 s: it needs ${fpmText(requiredFpm)} over ${changeSec.toFixed(0)} s, MIL reaches ${Math.round(reached).toLocaleString('en-US')} ft${mil.ceilingFt !== null ? ` (ceiling ${Math.round(mil.ceilingFt).toLocaleString('en-US')} ft at this speed)` : ''}; drawn at the needed rate`);
    if (mil.outsideDomain && !mil.error) warnings.push(`#${number} WARNING: the MIL climb is outside the performance model's research domain (${mil.domainIssues.join(', ')})`);
    return constant('MIL cannot');
  }
  notes.push(`#${number} Offset → Roll-in descent assumed: ${fpmText(requiredFpm)} (Approach start → Roll-in −3 s)`);
  if (-requiredFpm > DESIGN_DESCENT_LIMIT_FPM) warnings.push(`#${number} WARNING: the descent ${fpmText(requiredFpm)} is beyond the Design's −${DESIGN_DESCENT_LIMIT_FPM.toLocaleString('en-US')} fpm limit`);
  return constant(null);
}
// Altitude (ft MSL) and flight path angle (°) of that change at a time t (s from the Roll-in Point).
function transitionAt(transition, t) {
  const tau = t - transition.startT;
  if (!(tau > 0)) return { altitudeMslFt: transition.fromFt, fpaDeg: 0 };
  if (!(tau < transition.sec)) return { altitudeMslFt: transition.toFt, fpaDeg: 0 };
  if (transition.model === 'MIL') return { altitudeMslFt: transition.mil.altitudeAt(tau), fpaDeg: transition.mil.gammaDegAt(tau) };
  return { altitudeMslFt: transition.fromFt + (transition.toFt - transition.fromFt) * (tau / transition.sec),
    fpaDeg: (Math.atan2(transition.verticalFpm / 60, transition.tasKt * KT_TO_FPS) * 180) / Math.PI };
}
// 0.1.2 (Play speed): each path's ground extent is kept per path object; the clock asks for the step every frame.
const pathExtents = new WeakMap();
function pathExtent(path) {
  let e = pathExtents.get(path);
  if (!e) {
    e = [Infinity, -Infinity, Infinity, -Infinity];
    for (const p of [...path.approach, ...path.samples]) { e[0] = Math.min(e[0], p.x); e[1] = Math.max(e[1], p.x); e[2] = Math.min(e[2], p.y); e[3] = Math.max(e[3], p.y); }
    pathExtents.set(path, e);
  }
  return e;
}
export function offsetHudGridStep(aircraft) {
  const extents = aircraft.map(a => pathExtent(a.path)).filter(e => Number.isFinite(e[0]));
  if (!extents.length) return FT;
  const span = Math.max(Math.max(...extents.map(e => e[1])) - Math.min(...extents.map(e => e[0])), Math.max(...extents.map(e => e[3])) - Math.min(...extents.map(e => e[2]))) / FT;
  return ([.25, .5, 1, 2, 5, 10].find(n => span / n <= 10) ?? 10) * FT;
}
