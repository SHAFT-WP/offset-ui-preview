import { offsetTimeline } from "../../view/offset-time-path-v0.1.mjs?v=0.1.5";
import { tasToCas } from "../../../../../common/airspeed/airspeed-v0.1.mjs";

// SEM & Rejoin in the BDP flight-path frame (owner 2026-12-06, "3D VIEW를 SEM TAB에서 구한 것 까지 확장"): one
// aircraft's SEM & Rejoin maneuvers after its SEM (the rows of the S&R answer, flown in order up to the first that is
// not VALID) as the BDP flight path's `after` samples (bdp-flight-path-v0.1.7), so the BDP 3D Profile and HUD View
// carry the flight on past the SEM. Pure; display only: the samples are the S&R BE's, placed in the frame.
// Frame (bdp-flight-path): ft, origin on the ground under the Roll-in Point, y = the Initial heading (the Offset
// Heading), x = its right, z = height above the Target; t in s from the Roll-in Point (IP clock − its Roll-in start).
// Heading relative to the Initial heading (right +). Bank and G come from the turn rate (a coordinated turn at the
// sample's speed: tan φ = V ω / g), right wing down + for a right turn; the S&R samples carry no bank.
export const SEM_REJOIN_BDP_PATH_V0_1 = Object.freeze({ id: "sem-rejoin-bdp-path-v0.1", version: "0.1.0" });

const FT_PER_NM = 6076.11549;
const KT_TO_FPS = 1.687809857;
const G_FPS2 = 32.174;
const DEG = Math.PI / 180;
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const wrap = (deg) => deg - 360 * Math.round(deg / 360);

// The rows flown in order, up to the first that is not VALID (their samples in time order, no repeats).
export function semRejoinFlownSamples(srAircraft) {
  const out = [];
  for (const row of srAircraft?.rows ?? []) {
    if (row.status !== "VALID" || !Array.isArray(row.samples)) break;
    for (const s of row.samples) {
      if (![s?.t, s?.x, s?.y, s?.altitudeMslFt, s?.tasKt, s?.headingDeg].every(finite)) continue;
      if (!out.length || s.t > out.at(-1).t + 1e-9) out.push(s);
    }
  }
  return out;
}

// result: the aircraft's Offset Flight result (its geometry and BDP profile); srAircraft: output.aircraft[n] of the
// S&R answer for the same Offset answer. null when there is nothing flown after the SEM.
export function semRejoinAfterInBdpFrame(result, srAircraft) {
  const flown = semRejoinFlownSamples(srAircraft);
  if (flown.length < 2) return null;
  const geometry = result?.geometry;
  const start = geometry?.points?.rollStart;
  const elevation = result?.profile?.canonicalInputs?.targetElevationMslFt;
  const rollLeg = offsetTimeline(result).legs.find((leg) => leg.phase === "roll-in");
  if (!finite(start?.x) || !finite(start?.y) || !finite(geometry?.offsetHeadingDeg) || !finite(elevation) || !finite(rollLeg?.startSec)) return null;
  const h = geometry.offsetHeadingDeg * DEG;
  const fwd = { x: Math.sin(h), y: Math.cos(h) };
  const right = { x: Math.cos(h), y: -Math.sin(h) };
  return flown.map((s, i) => {
    const a = flown[Math.max(0, i - 1)];
    const b = flown[Math.min(flown.length - 1, i + 1)];
    const rateDegSec = b.t > a.t ? wrap(b.headingDeg - a.headingDeg) / (b.t - a.t) : 0;
    const bankRad = Math.atan((s.tasKt * KT_TO_FPS * rateDegSec * DEG) / G_FPS2);
    const rel = { x: s.x - start.x, y: s.y - start.y };
    return {
      t: s.t - rollLeg.startSec,
      x: (rel.x * right.x + rel.y * right.y) * FT_PER_NM,
      y: (rel.x * fwd.x + rel.y * fwd.y) * FT_PER_NM,
      z: s.altitudeMslFt - elevation,
      headingDeg: wrap(s.headingDeg - geometry.offsetHeadingDeg),
      fpaDeg: finite(s.fpaDeg) ? s.fpaDeg : 0,
      bankDeg: bankRad / DEG,
      loadFactor: 1 / Math.cos(bankRad),
      kcas: tasToCas(s.tasKt, s.altitudeMslFt),
    };
  });
}
