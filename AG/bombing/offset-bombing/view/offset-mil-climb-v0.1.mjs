import { tasToCas } from "../../../../common/airspeed/airspeed-v0.1.mjs";
import { ADOPTED_PERFORMANCE_MODEL, evaluateAdoptedPerformance } from "../../../../flight/aircraft-performance/adopted-performance-model-v0.1.mjs";
import { adoptedAccelerationGrid } from "../../../../flight/aircraft-performance/adopted-acceleration-grid-v0.1.mjs";

// Offset → Roll-in climb at MIL power (owner 2026-12-06, "밀파워 성능 모델로 계산하기로 했다"): the climb an Offset-page aircraft flies
// from its Offset Altitude to its Roll-in Altitude when they differ. Display only: the Offset BE has no vertical transition.
//   Straight climb at constant TAS (the Offset speed): dV/dt = 0, so sin(gamma) = ((T − D)/m) / g with n = cos(gamma),
//   (T − D)/m from the adopted performance model at MIL (the premises of POP-UP climb v0.2: fuel the middle of the model's
//   range, nominal AoA 5°, point mass, standard atmosphere, research extrapolation allowed and reported).
// Pure calculation: no DOM, no storage. The result carries what the caller needs to draw the climb and to warn.
export const OFFSET_MIL_CLIMB_V0_1 = Object.freeze({
  id: "offset-mil-climb-v0.1",
  version: "0.1.0",
  status: "Work / display only / constant-TAS MIL climb on the PW-229 research model (unofficial adoption) / Not Official",
  performanceModel: ADOPTED_PERFORMANCE_MODEL.modelId,
  powerSetting: ADOPTED_PERFORMANCE_MODEL.powerSetting,
  fuelKg: (ADOPTED_PERFORMANCE_MODEL.domain.ranges.fuelKg[0] + ADOPTED_PERFORMANCE_MODEL.domain.ranges.fuelKg[1]) / 2,
  nominalAoaDeg: 5,
  stepSec: 0.25,
  maxClimbSec: 900,
});

const G = 32.174;
const KT_TO_FPS = 1.687809857;
const DEG = Math.PI / 180;

// The steady climb angle (rad) at an altitude and TAS: the fixed point of sin(gamma) = a(h, V, cos gamma) / g.
export function milClimbAngleRad(accel, altitudeMslFt, tasFps) {
  let gamma = 0;
  for (let i = 0; i < 8; i += 1) {
    const sine = Math.max(-0.95, Math.min(0.95, accel(altitudeMslFt, tasFps, Math.cos(gamma)) / G));
    const next = Math.asin(sine);
    if (Math.abs(next - gamma) < 1e-9) return next;
    gamma = next;
  }
  return gamma;
}

// { reaches, timeSec, samples, altitudeAt(τ), gammaDegAt(τ), maxFpm, avgFpm, ceilingFt, error, outsideDomain, domainIssues }
//   τ: seconds from the start of the climb. reaches: the Roll-in Altitude is reached (else the climb stops at the model's
//   ceiling at that speed, or the model has no value there: `error`).
export function offsetMilClimb({ fromFt, toFt, tasKt }) {
  const premises = OFFSET_MIL_CLIMB_V0_1;
  const result = { fromFt, toFt, tasKt, reaches: false, timeSec: null, samples: [], maxFpm: 0, avgFpm: 0, ceilingFt: null, error: null, outsideDomain: false, domainIssues: [] };
  const tasFps = tasKt * KT_TO_FPS;
  if (![fromFt, toFt, tasKt].every(Number.isFinite) || !(tasKt > 0) || !(toFt > fromFt)) { result.error = "Climb needs a higher Roll-in Altitude and a speed"; return finish(result); }
  let accel;
  try { accel = adoptedAccelerationGrid({ fuelKg: premises.fuelKg, aoaDeg: premises.nominalAoaDeg }); } catch (error) { result.error = error.message; return finish(result); }
  let altitude = fromFt;
  let t = 0;
  try {
    for (;;) {
      const gamma = milClimbAngleRad(accel, altitude, tasFps);
      const rateFps = tasFps * Math.sin(gamma);
      result.samples.push({ t, altitudeMslFt: altitude, gammaRad: gamma, fpm: rateFps * 60 });
      if (!(gamma > 1e-6)) { result.ceilingFt = altitude; break; }
      const rise = rateFps * premises.stepSec;
      if (altitude + rise >= toFt) {
        t += (premises.stepSec * (toFt - altitude)) / rise;
        altitude = toFt;
        result.samples.push({ t, altitudeMslFt: altitude, gammaRad: gamma, fpm: rateFps * 60 });
        result.reaches = true;
        result.timeSec = t;
        break;
      }
      altitude += rise;
      t += premises.stepSec;
      if (t > premises.maxClimbSec) { result.ceilingFt = altitude; break; }
    }
  } catch (error) {
    result.error = error.message;
    result.ceilingFt = altitude;
  }
  return finish(result);
}

function finish(result) {
  const s = result.samples;
  result.maxFpm = s.reduce((max, x) => Math.max(max, x.fpm), 0);
  result.avgFpm = result.reaches && result.timeSec > 0 ? ((result.toFt - result.fromFt) / result.timeSec) * 60 : 0;
  const at = (tau, key) => {
    if (!s.length) return key === "altitudeMslFt" ? result.fromFt : 0;
    if (!(tau > 0)) return s[0][key];
    if (tau >= s[s.length - 1].t) return key === "gammaRad" && result.reaches ? 0 : s[s.length - 1][key];
    let i = 1;
    while (s[i].t < tau) i += 1;
    const k = (tau - s[i - 1].t) / (s[i].t - s[i - 1].t || 1);
    return s[i - 1][key] + (s[i][key] - s[i - 1][key]) * k;
  };
  result.altitudeAt = (tau) => at(tau, "altitudeMslFt");
  result.gammaDegAt = (tau) => (at(tau, "gammaRad") / DEG);
  // The research-envelope report of the flown states, with the exact model (start, middle and end).
  if (s.length && !result.error) {
    const issues = new Set();
    for (const x of [s[0], s[Math.floor(s.length / 2)], s[s.length - 1]]) {
      try {
        const perf = evaluateAdoptedPerformance({
          altitudeMslFt: x.altitudeMslFt, casKt: tasToCas(result.tasKt, x.altitudeMslFt), fuelKg: OFFSET_MIL_CLIMB_V0_1.fuelKg, loadFactorG: Math.cos(x.gammaRad),
          aoaDeg: OFFSET_MIL_CLIMB_V0_1.nominalAoaDeg, verticalSpeedMps: ((x.fpm / 60) * 0.3048),
        }, { allowResearchExtrapolation: true });
        if (perf.outsideDomain) { result.outsideDomain = true; perf.domainIssues.forEach((issue) => issues.add(issue)); }
      } catch (_) { /* no value: reported by the climb itself */ }
    }
    result.domainIssues = [...issues].sort();
  }
  return result;
}
