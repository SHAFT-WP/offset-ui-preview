// POP-UP Design tab step 5, #2 설정 (owner 2026-11-29, "추천대로 진행": the Offset Design #2 step on the POP-UP page).
// The Offset page's #2 release-time matcher (offset-follower-time-v0.1) and #2 region point (offset-follower-region-v0.1)
// flown by the POP-UP Flight instead of the Offset Flight. No new formula: the same knobs, scans and tolerance; the
// measure is the POP-UP Flight's own drop-order timing (flightTiming on the POP-UP clock).
//   POP-UP differences:
//   - a region point is also graded by its Approach-Pop (Hold-Down) time as the #1 region is (popup-offset-region-v0.1):
//     < 0 s or none = not drawn, 0–2 s = WARNING (light), ≥ 2 s = VALID.
//   - the "#2 Roll-in Altitude" knob carries no constant-speed pitch: on this page the Roll-in Altitude is reached by the
//     pop-up climb, not by a level-speed climb on the Approach (offset-follower-time followerPitch does not apply).
// Pure calculation: no DOM, no storage.
import { calculatePopupFlightFull } from "./popup-flight-v0.1.mjs?v=0.1.25";
import { solveFollowerReleaseTime } from "../offset-bombing/offset-follower-time-v0.1.mjs?v=0.1.5";
import { followerRegionPoint } from "../offset-bombing/offset-follower-region-v0.1.mjs?v=0.1.1";
import { POPUP_OFFSET_REGION_V0_1 } from "./popup-offset-region-v0.1.mjs?v=0.1.3";

export const POPUP_FOLLOWER_V0_1 = Object.freeze({ id: "popup-follower-v0.1", version: "0.1.0" });

const finite = (v) => Number.isFinite(v);

// The release-time solve of follower `number` (offset-follower-time-v0.1 solveFollowerReleaseTime) on the POP-UP Flight.
export function solvePopupFollowerReleaseTime(input, number, request, calculate = calculatePopupFlightFull) {
  const r = solveFollowerReleaseTime(input, number, request, calculate);
  return r && r.pitch !== undefined ? { ...r, pitch: null } : r;
}

// One #n region point (offset-follower-region-v0.1 followerRegionPoint) on the POP-UP Flight, with its Approach-Pop.
export function popupFollowerRegionPoint(input, number, angleOffDeg, calculate = calculatePopupFlightFull) {
  let output = null;
  const point = followerRegionPoint(input, number, angleOffDeg, (record) => { output = calculate(record); return output; });
  const p = output?.aircraftResults?.[number]?.popup;
  const holdDownSec = finite(p?.holdDownSec) ? p.holdDownSec : null;
  const next = { ...point, holdDownSec, holdDownNm: finite(p?.holdDownNm) ? p.holdDownNm : null };
  if (point.level === "bad") return next;
  if (holdDownSec === null || holdDownSec < 0) return { ...next, level: "bad" };
  if (holdDownSec < POPUP_OFFSET_REGION_V0_1.recommendedSec) return { ...next, level: "warn" };
  return next;
}
