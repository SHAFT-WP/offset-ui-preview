// Wheel Design v0.1 (owner 2026-11-30 / 2026-12-01): the Wheel page's Design tab BE.
//
// 1. Level Turn (owner 2026-11-30, "Design tab에 항공기의 속도를 입력했을 때 그래프를 그린다. x축 거리 (Radius) Y축 Bank
//    angle, 선회는 Level Turn. 속도에 대한 조건은 1,2,3 조건 이렇게 추가할 수 있고"): for up to five speed conditions,
//    the coordinated level-turn Bank against the turn Radius (Common turn-performance-v0.1), the 5.5 G and Mach 0.95
//    limits of the Wheel performance evaluator, the values at one reference radius (the table under the graph) and the
//    TGP masking boundary (owner 2026-11-30: TGP on the right chin, bank above `asin(h / S) - ε` masks; ε is measured
//    in BMS, an input).
// 2. Roll-in entry (owner 2026-11-30 / 2026-12-01 / 2026-12-03, #1 only). The decision is at the first abeam after the
//    CSEM (owner 2026-12-03: "CSEM 이후 첫번째로 TARGET이 내기준 L/R에 있을 때 … 그때의 거리를 보고 ROLL IN POINT로 어떻게
//    들어갈지를 결정"): the Wheel-BOX Return's Climb and Return Turn (wheel-return-v0.1 calculateWheelFirstAbeamV0_1)
//    give that point, its distance d, heading and speed; or, with no CSEM, an inbound flown parallel to and opposite the
//    Attack Heading with a typed d. The rule (owner 2026-12-03): "거리가 roll in perimeter보다 크면 더 줄여줘야 하고 (45도
//    오프셋) 멀면 더 안으로 치고 들어와야 한다", "45도로 꺽고 모자라면 G를 더 줘서 극복, 이때 RECOMMEND G를 유저한테",
//    "4G까지 허용": a 45° first turn at the entry G (2 G, "bms f16의 경우 서스테인드 턴 생각하면 진입 시 2g정도가 적당"),
//    toward the Target when d ≥ the Roll-in circle's radius R, away from it inside ("abeam에서 45도 방향으로 빠져서"); a
//    straight leg; one turn onto the Roll-in circle (radius = the Wheel Radius = the Roll-in Distance), tangent,
//    anywhere before the Roll-in Point ("roll in distance을 반경으로 하는 원궤도에 롤인전 아무 때나 들어가면 되"), at the
//    G that needs: the fastest path within 2 G, else the path of the least G up to 4 G, that G given as the
//    recommended G; above 4 G, no entry.
//
// Frames: the attack frame of the Wheel geometry (along = the Attack Heading, side = the turn side, the Target at the
// origin). Internally the RIGHT (canonical) frame: x = side, y = along, headings clockwise from the Attack Heading.
// Public points are in the display frame (x = turnSideSign × side: + right of the attack axis looking along the
// Attack Heading), so LEFT is RIGHT's mirror. No wind; the onset of the turns is not modelled (v0.1).
import { casToTas, machToTas, tasToCas, tasToMach } from "../../../common/airspeed/airspeed-v0.1.mjs";
import { WHEEL_RETURN_MODEL_V0_1, calculateWheelFirstAbeamV0_1 } from "../wheel-box/wheel-return-v0.1.mjs?v=0.1.2";
import {
  bankAngleDegFromLoadFactor,
  bankAngleDegFromTasAndRadius,
  loadFactorFromBankAngle,
  turnRadiusNmFromTasAndBank,
  turnRateDegSecFromTasAndBank,
} from "../../../common/maneuvers/turn-performance/turn-performance-v0.1.mjs";

// 0.1.3 (2026-12-03, owner): the entry decision at the first abeam after the CSEM, the 45° rule and the recommended G
// (up to 4 G); the AUTO / FIXED first-turn search and the direct limit are gone.
// 0.1.4 (2026-12-06): the path also by leg (`path.segments`, `path.firstTurnEnd`), the abeam's distance from the CSEM End
// and the CSEM End state, and each Level Turn curve point's turn rate / 360° time, for the Wheel Entry Top View and the
// Design charts' mouse readings; no value changes.
export const WHEEL_DESIGN_V0_1 = Object.freeze({ id: "wheel-design-v0.1", version: "0.1.4", status: "Work / Not Official" });

export const WHEEL_DESIGN_LIMITS = Object.freeze({
  // Level Turn: the Wheel / Orbit performance evaluator's evaluated limits (wheel-orbit-performance-validity-v0.1).
  levelTurnMaxG: 5.5,
  machLimit: 0.95,
  maxConditions: 5,
  curveSamples: 120,
  // Roll-in entry (owner 2026-11-30 / 2026-12-01 / 2026-12-03).
  entryMaxG: 2,
  firstTurnDeg: 45,
  joinMaxG: 4,
  returnTurnG: WHEEL_RETURN_MODEL_V0_1.defaultTurnG,
  joinTurnMaxDeg: 180,
  joinBeforeRollInMaxDeg: 180,
  legSteps: 400,
  boundaryToleranceNm: 0.005,
  // The BDP 3D / HUD path without an entry path: this much of the Wheel before the Roll-in Point (owner 2026-12-01).
  wheelApproachDeg: 180,
});

const D = Math.PI / 180;
const FT_PER_NM = 6076.11549;
const G_TICKS = Object.freeze([1.5, 2, 3, 4, 5.5]);
const md = (deg) => ((deg % 360) + 360) % 360;
const finite = (value) => typeof value === "number" && Number.isFinite(value);
const requireFinite = (name, value) => {
  if (!finite(value)) throw new TypeError(`${name} must be a finite number`);
  return value;
};

// ---- 1. Level Turn ----------------------------------------------------------------------------------------------------

function speedState({ speedValue, speedMode = "CAS", altitudeMslFt }) {
  requireFinite("speedValue", speedValue);
  requireFinite("altitudeMslFt", altitudeMslFt);
  if (!(speedValue > 0)) throw new RangeError("speedValue must be > 0");
  if (speedMode === "MACH") {
    const tasKt = machToTas(speedValue, altitudeMslFt);
    return { tasKt, casKt: tasToCas(tasKt, altitudeMslFt), mach: speedValue };
  }
  if (speedMode !== "CAS") throw new RangeError("speedMode must be CAS or MACH");
  const tasKt = casToTas(speedValue, altitudeMslFt);
  return { tasKt, casKt: speedValue, mach: tasToMach(tasKt, altitudeMslFt) };
}

// The bank at which the TGP is masked over a level turn about the Target: the Target is `asin(h / S)` below the
// horizon (h above the Target, S slant range = hypot(R, h)), the pod sees ε below the wing line.
const maskBankDeg = (radiusNm, heightNm, epsilonDeg) => Math.atan2(heightNm, radiusNm) / D - epsilonDeg;

function levelTurnAt(tasKt, radiusNm) {
  const bankAngleDeg = bankAngleDegFromTasAndRadius(tasKt, radiusNm);
  const turnRateDegSec = turnRateDegSecFromTasAndBank(tasKt, bankAngleDeg);
  return { radiusNm, bankAngleDeg, loadFactorG: loadFactorFromBankAngle(bankAngleDeg), turnRateDegSec, turn360TimeSec: 360 / turnRateDegSec };
}

/**
 * Level-turn Radius–Bank curves for the Design tab.
 * @param {{ conditions: {speedValue:number, speedMode?:"CAS"|"MACH", altitudeMslFt:number}[],
 *           radiusRangeNm: [number, number], referenceRadiusNm: number,
 *           mask?: { heightAboveTargetFt:number, epsilonDeg:number } | null, samples?: number }} input
 */
export function calculateWheelLevelTurnDesign({ conditions, radiusRangeNm, referenceRadiusNm, mask = null, samples = WHEEL_DESIGN_LIMITS.curveSamples }) {
  if (!Array.isArray(conditions) || conditions.length < 1) throw new TypeError("conditions must be a non-empty array");
  if (conditions.length > WHEEL_DESIGN_LIMITS.maxConditions) throw new RangeError(`at most ${WHEEL_DESIGN_LIMITS.maxConditions} conditions`);
  const [r0, r1] = radiusRangeNm ?? [];
  requireFinite("radiusRangeNm[0]", r0);
  requireFinite("radiusRangeNm[1]", r1);
  if (!(r1 > r0 && r1 > 0)) throw new RangeError("radiusRangeNm must be increasing with a positive end");
  requireFinite("referenceRadiusNm", referenceRadiusNm);
  if (!(referenceRadiusNm > 0)) throw new RangeError("referenceRadiusNm must be > 0");
  const n = Math.max(8, Math.round(samples));
  const gLimitBankDeg = bankAngleDegFromLoadFactor(WHEEL_DESIGN_LIMITS.levelTurnMaxG);
  const heightNm = mask && finite(mask.heightAboveTargetFt) && mask.heightAboveTargetFt > 0 ? mask.heightAboveTargetFt / FT_PER_NM : null;
  const epsilonDeg = heightNm !== null && finite(mask.epsilonDeg) ? mask.epsilonDeg : null;
  const masking = heightNm !== null && epsilonDeg !== null;

  const rows = conditions.map((condition, index) => {
    const speed = speedState(condition);
    const minRadiusNm = turnRadiusNmFromTasAndBank(speed.tasKt, gLimitBankDeg);
    const reasons = [];
    if (speed.mach > WHEEL_DESIGN_LIMITS.machLimit) reasons.push("MAX_MACH_EXCEEDED");
    const start = Math.max(r0, minRadiusNm);
    const points = [];
    if (start < r1) {
      for (let i = 0; i <= n; i += 1) {
        const radiusNm = start + ((r1 - start) * i) / n;
        if (!(radiusNm > 0)) continue;
        const bankAngleDeg = bankAngleDegFromTasAndRadius(speed.tasKt, radiusNm);
        const turnRateDegSec = turnRateDegSecFromTasAndBank(speed.tasKt, bankAngleDeg);
        points.push({ radiusNm, bankAngleDeg, loadFactorG: loadFactorFromBankAngle(bankAngleDeg), turnRateDegSec, turn360TimeSec: 360 / turnRateDegSec });
      }
    }
    const at = levelTurnAt(speed.tasKt, referenceRadiusNm);
    const referenceReasons = [...reasons];
    if (referenceRadiusNm < minRadiusNm) referenceReasons.push("MAX_POSITIVE_LOAD_FACTOR_EXCEEDED");
    const maskLimitDeg = masking ? maskBankDeg(referenceRadiusNm, heightNm, epsilonDeg) : null;
    return {
      index: index + 1,
      speedValue: condition.speedValue,
      speedMode: condition.speedMode ?? "CAS",
      altitudeMslFt: condition.altitudeMslFt,
      ...speed,
      minRadiusNm,
      status: reasons.length ? "INVALID" : "VALID",
      reasons,
      points,
      reference: {
        ...at,
        status: referenceReasons.length ? "INVALID" : "VALID",
        reasons: referenceReasons,
        tgpMaskLimitBankDeg: maskLimitDeg,
        tgpMasked: maskLimitDeg === null ? null : at.bankAngleDeg > maskLimitDeg,
      },
    };
  });

  const maskCurve = masking
    ? Array.from({ length: n + 1 }, (_, i) => {
        const radiusNm = Math.max(1e-3, r0 + ((r1 - r0) * i) / n);
        return { radiusNm, bankAngleDeg: maskBankDeg(radiusNm, heightNm, epsilonDeg) };
      })
    : null;

  return {
    model: { ...WHEEL_DESIGN_V0_1 },
    limits: { loadFactorG: WHEEL_DESIGN_LIMITS.levelTurnMaxG, bankAngleDeg: gLimitBankDeg, mach: WHEEL_DESIGN_LIMITS.machLimit },
    radiusRangeNm: [r0, r1],
    referenceRadiusNm,
    gTicks: G_TICKS.map((g) => ({ loadFactorG: g, bankAngleDeg: bankAngleDegFromLoadFactor(g) })),
    mask: masking ? { heightAboveTargetFt: mask.heightAboveTargetFt, epsilonDeg, curve: maskCurve } : null,
    conditions: rows,
  };
}

// ---- 2. Roll-in entry -------------------------------------------------------------------------------------------------

const vec = (h) => [Math.sin(h * D), Math.cos(h * D)];
const rightNormal = (h) => [Math.cos(h * D), -Math.sin(h * D)];
const bearingDeg = (p) => md(Math.atan2(p[0], p[1]) / D);
const loadFactorAt = (tasKt, radiusNm) => loadFactorFromBankAngle(bankAngleDegFromTasAndRadius(tasKt, radiusNm));

function entryFrame({ radiusNm, rollInStart, tasKt, turnSideSign }) {
  requireFinite("wheel.radiusNm", radiusNm);
  requireFinite("wheel.tasKt", tasKt);
  requireFinite("wheel.rollInStart.alongNm", rollInStart?.alongNm);
  requireFinite("wheel.rollInStart.sideNm", rollInStart?.sideNm);
  if (!(radiusNm > 0 && tasKt > 0)) throw new RangeError("wheel radius and TAS must be > 0");
  const p = [Math.abs(rollInStart.sideNm), rollInStart.alongNm];
  const bP = bearingDeg(p);
  return { R: radiusNm, tasKt, sign: turnSideSign === -1 ? -1 : 1, p, bP, hP: md(bP + 90) };
}

// The entry start: the decision point P with heading h (canonical frame) and the speed flown from it. The rule:
// d = |P| against R; the first turn toward the Target (IN) when d ≥ R, away from it (OUT) inside. θ > 0 is a left turn,
// θ < 0 a right turn (the Target's side decides which is IN).
function entryStart(f, P, headingDeg, tasKt, firstTurnDeg) {
  const n = rightNormal(headingDeg);
  const targetSide = -(P[0] * n[0] + P[1] * n[1]) >= 0 ? 1 : -1; // +1: the Target on the right
  const d = Math.hypot(P[0], P[1]);
  const inward = d >= f.R;
  const towardTarget = targetSide > 0 ? -1 : 1;
  const thetaDeg = firstTurnDeg === 0 ? 0 : (inward ? towardTarget : -towardTarget) * firstTurnDeg;
  return { P, h: headingDeg, tasKt, d, inward, targetSide, thetaDeg };
}

// The end of the first turn (radius r1) from P on heading h: θ > 0 left, θ < 0 right.
function firstTurnEnd(start, r1) {
  const { P, h, thetaDeg } = start;
  if (thetaDeg === 0) return { E: P, centre: null, h0: h };
  const n0 = rightNormal(h);
  const right = thetaDeg < 0;
  const s = right ? 1 : -1;
  const centre = [P[0] + s * r1 * n0[0], P[1] + s * r1 * n0[1]];
  const h0 = md(right ? h + Math.abs(thetaDeg) : h - Math.abs(thetaDeg));
  const n1 = rightNormal(h0);
  return { E: [centre[0] - s * r1 * n1[0], centre[1] - s * r1 * n1[1]], centre, h0 };
}

// One candidate for straight leg t after the first turn. The join turn (right, radius r2) starts at S = E + t·u and is
// tangent to the Roll-in circle: |S + r2·n| = |R − r2|, which is linear in r2: r2 = (R² − |S|²) / (2 (S·n + R)).
// r2 < R joins from inside, r2 > R from outside (the circle inside the turn). The join turns at most 180° (no
// teardrop loop) and meets the circle at most 180° before the Roll-in Point. G = the join turn's level-turn G at the
// entry speed.
function candidate(f, start, first, t, r1) {
  const { E, h0 } = first;
  const u = vec(h0);
  const n = rightNormal(h0);
  const S = [E[0] + t * u[0], E[1] + t * u[1]];
  const den = 2 * (S[0] * n[0] + S[1] * n[1] + f.R);
  if (!(Math.abs(den) > 1e-12)) return null;
  const r2 = (f.R * f.R - (S[0] * S[0] + S[1] * S[1])) / den;
  if (!(r2 > 1e-6) || Math.abs(r2 - f.R) < 1e-9) return null;
  const C = [S[0] + r2 * n[0], S[1] + r2 * n[1]];
  const k = f.R / (f.R - r2);
  const J = [C[0] * k, C[1] * k];
  const bJ = bearingDeg(J);
  const joinTurnDeg = md(bJ + 90 - h0);
  const arcDeg = md(f.bP - bJ);
  if (joinTurnDeg > WHEEL_DESIGN_LIMITS.joinTurnMaxDeg || arcDeg > WHEEL_DESIGN_LIMITS.joinBeforeRollInMaxDeg) return null;
  const distanceNm = Math.abs(start.thetaDeg) * D * r1 + t + joinTurnDeg * D * r2 + arcDeg * D * f.R;
  return { thetaDeg: start.thetaDeg, h0, E, S, t, r2, C, J, bJ, joinTurnDeg, arcDeg, joinG: loadFactorAt(start.tasKt, r2), timeSec: (distanceNm / start.tasKt) * 3600 };
}

// The path for a start: the fastest within the entry G, else the one of the least join G up to joinMaxG (the
// recommended G); `minJoinG` is the least join G of any path (Infinity when there is none). The leg runs 0 .. legMax in
// `legSteps` steps (finer near 0, where the short legs are).
function choosePath(f, start, r1, entryMaxG, joinMaxG, legMaxNm) {
  const first = firstTurnEnd(start, r1);
  const steps = WHEEL_DESIGN_LIMITS.legSteps;
  let comfort = null;
  let least = null;
  for (let i = 0; i <= steps; i += 1) {
    const c = candidate(f, start, first, legMaxNm * (i / steps) ** 2, r1);
    if (!c) continue;
    if (c.joinG <= entryMaxG + 1e-9 && (!comfort || c.timeSec < comfort.timeSec)) comfort = c;
    if (!least || c.joinG < least.joinG) least = c;
  }
  const minJoinG = least ? least.joinG : Infinity;
  if (comfort) return { path: comfort, withinEntryG: true, minJoinG };
  if (least && least.joinG <= joinMaxG + 1e-9) return { path: least, withinEntryG: false, minJoinG };
  return { path: null, withinEntryG: false, minJoinG };
}

function arcPoints(center, radius, fromDeg, toDeg, right, count) {
  // Points on a turn: right turns run the heading up from `fromDeg` to `toDeg`, left turns down.
  const span = right ? md(toDeg - fromDeg) : md(fromDeg - toDeg);
  const out = [];
  for (let i = 1; i <= count; i += 1) {
    const h = right ? fromDeg + (span * i) / count : fromDeg - (span * i) / count;
    const nn = rightNormal(h);
    out.push(right ? [center[0] - radius * nn[0], center[1] - radius * nn[1]] : [center[0] + radius * nn[0], center[1] + radius * nn[1]]);
  }
  return out;
}

// The path as one polyline and by leg (0.1.4, for the Entry Top View): the first turn (P → E), the leg (E → S), the join
// turn (S → J) and the Roll-in circle (J → the Roll-in Point); a leg of no length is a single point.
function pathOf(f, start, r1, c) {
  const first = firstTurnEnd(start, r1);
  const firstTurn = [start.P, ...(first.centre ? arcPoints(first.centre, r1, start.h, c.h0, c.thetaDeg < 0, Math.max(4, Math.round(Math.abs(c.thetaDeg) / 3))) : [])];
  const leg = [first.E, c.S];
  const joinTurn = [c.S, ...arcPoints(c.C, c.r2, c.h0, md(c.bJ + 90), true, Math.max(6, Math.round(c.joinTurnDeg / 3)))];
  const wheel = [c.J, ...(c.arcDeg > 1e-6 ? arcPoints([0, 0], f.R, md(c.bJ + 90), f.hP, true, Math.max(4, Math.round(c.arcDeg / 2))) : [])];
  return { points: [...firstTurn, c.S, ...joinTurn.slice(1), ...wheel.slice(1)], turnStart: c.S, firstTurnEnd: first.E, segments: { firstTurn, leg, joinTurn, wheel } };
}

// ---- 3. The flown path before the Roll-in Point, for the BDP 3D Profile / HUD (owner 2026-12-01) -----------------------
// "hud나 3d에 비행기 경로가 나타났으면 좋겠는데": the entry path (or, without one, the Wheel itself) as the BDP flight
// path's `approach` (bdp-flight-path-v0.1.1): every 0.1 s up to the Roll-in Point, t in s (≤ 0, from the Roll-in
// Point), x / y in ft (origin on the ground under the Roll-in Point, y = the Roll-in Start heading, x = its right),
// heading relative to it (right +), bank right wing down +, G; level at the Roll-in altitude and at the entry speed.
// The turns start and end at full bank (no onset, as in §2).
// Phases (owner 2026-12-01, "패턴에서 roll in 원으로 진입 후 롤인 하는 것이 어프로치"): `pattern` before the aircraft is on
// the Roll-in circle (inbound, first turn, leg, join turn), `approach` on the circle to the Roll-in Point.

const APPROACH_SAMPLE_SEC = 0.1;
const KT_TO_NM_PER_SEC = 1 / 3600;

// Segments in the canonical frame: { kind: "line", from, headingDeg, lengthNm } or
// { kind: "arc", centre, radiusNm, fromDeg, toDeg, right, loadFactorG, bankDeg }; `key` names the start of a leg.
function segmentState(seg, sNm) {
  if (seg.kind === "line") {
    const u = vec(seg.headingDeg);
    return { p: [seg.from[0] + u[0] * sNm, seg.from[1] + u[1] * sNm], headingDeg: seg.headingDeg, bankDeg: 0, loadFactor: 1 };
  }
  const turned = (sNm / seg.radiusNm) / D;
  const h = seg.right ? seg.fromDeg + turned : seg.fromDeg - turned;
  const n = rightNormal(h);
  const p = seg.right ? [seg.centre[0] - seg.radiusNm * n[0], seg.centre[1] - seg.radiusNm * n[1]] : [seg.centre[0] + seg.radiusNm * n[0], seg.centre[1] + seg.radiusNm * n[1]];
  return { p, headingDeg: h, bankDeg: seg.right ? seg.bankDeg : -seg.bankDeg, loadFactor: seg.loadFactorG };
}
const segmentLength = (seg) => (seg.kind === "line" ? seg.lengthNm : seg.radiusNm * (seg.right ? md(seg.toDeg - seg.fromDeg) : md(seg.fromDeg - seg.toDeg)) * D);

function turnArc(f, centre, radiusNm, fromDeg, toDeg, right, key) {
  const bankDeg = bankAngleDegFromTasAndRadius(f.tasKt, radiusNm);
  return { kind: "arc", centre, radiusNm, fromDeg, toDeg, right, bankDeg, loadFactorG: loadFactorFromBankAngle(bankDeg), key, phase: key === "wheel" ? "approach" : "pattern" };
}

function approachOf(f, segments, keyLabels) {
  const lengths = segments.map(segmentLength);
  const totalNm = lengths.reduce((a, b) => a + b, 0);
  const nmPerSec = f.tasKt * KT_TO_NM_PER_SEC;
  const totalSec = totalNm / nmPerSec;
  const fwd = vec(f.hP);
  const right = rightNormal(f.hP);
  const toBdp = (state, t) => {
    const dx = state.p[0] - f.p[0];
    const dy = state.p[1] - f.p[1];
    let headingDeg = state.headingDeg - f.hP;
    headingDeg -= 360 * Math.round(headingDeg / 360);
    return {
      t,
      x: f.sign * (dx * right[0] + dy * right[1]) * FT_PER_NM,
      y: (dx * fwd[0] + dy * fwd[1]) * FT_PER_NM,
      headingDeg: f.sign * headingDeg,
      bankDeg: f.sign * state.bankDeg,
      loadFactor: state.loadFactor,
      phase: state.phase,
    };
  };
  const at = (sNm) => {
    let rest = sNm;
    for (let i = 0; i < segments.length; i += 1) {
      if (rest <= lengths[i] || i === segments.length - 1) return { ...segmentState(segments[i], Math.min(rest, lengths[i])), phase: segments[i].phase };
      rest -= lengths[i];
    }
    return null;
  };
  const samples = [];
  const count = Math.floor(totalSec / APPROACH_SAMPLE_SEC + 1e-9);
  for (let k = count; k >= 1; k -= 1) {
    const t = -k * APPROACH_SAMPLE_SEC;
    samples.push(toBdp(at(totalNm + t * nmPerSec), t));
  }
  if (!(samples.length && samples[0].t <= -totalSec + 1e-9)) samples.unshift(toBdp(at(0), -totalSec));
  // Key points under the 3D / HUD play bars: where each named leg starts (s from the Roll-in Point).
  const keyPoints = [];
  let s = 0;
  segments.forEach((seg, i) => {
    // A leg that starts within 1 s of the Roll-in Point gets no mark (it would sit on the Roll-in's).
    if (seg.key && keyLabels[seg.key] && totalNm - s > nmPerSec) keyPoints.push({ key: seg.key, label: keyLabels[seg.key], t: (s - totalNm) / nmPerSec });
    s += lengths[i];
  });
  return { startSec: -totalSec, samples, keyPoints };
}

// The Wheel itself before the Roll-in Point: `arcDeg` of the Roll-in circle (the default and the fallback).
function wheelApproach(f, arcDeg) {
  const fromDeg = md(f.hP - arcDeg);
  return approachOf(f, [turnArc(f, [0, 0], f.R, fromDeg, f.hP, true, "wheel")], { wheel: "Wheel" });
}

// The inbound before the decision point: a straight line on the typed inbound, or the end of the Return Turn (an arc
// toward the turn side at the Return Turn G; a line when the abeam came in the Climb).
function entryApproach(f, start, r1, c, approachNm, inbound) {
  const segments = [];
  if (inbound.kind === "arc") {
    const n = rightNormal(start.h);
    const centre = [start.P[0] + inbound.radiusNm * n[0], start.P[1] + inbound.radiusNm * n[1]];
    const span = Math.min(170, (approachNm / inbound.radiusNm) / D);
    segments.push({ ...turnArc(f, centre, inbound.radiusNm, md(start.h - span), start.h, true, "inbound"), phase: "pattern" });
  } else {
    const u = vec(start.h);
    segments.push({ kind: "line", from: [start.P[0] - u[0] * approachNm, start.P[1] - u[1] * approachNm], headingDeg: start.h, lengthNm: approachNm, key: "inbound", phase: "pattern" });
  }
  const first = firstTurnEnd(start, r1);
  if (first.centre) segments.push(turnArc(f, first.centre, r1, start.h, c.h0, c.thetaDeg < 0, "abeam"));
  if (c.t > 1e-9) segments.push({ kind: "line", from: c.E, headingDeg: c.h0, lengthNm: c.t, key: first.centre ? "leg" : "abeam", phase: "pattern" });
  segments.push(turnArc(f, c.C, c.r2, c.h0, md(c.bJ + 90), true, first.centre || c.t > 1e-9 ? "join-turn" : "abeam"));
  if (c.arcDeg > 1e-6) segments.push(turnArc(f, [0, 0], f.R, md(c.bJ + 90), f.hP, true, "wheel"));
  return approachOf(f, segments, { abeam: "Abeam", "join-turn": "합류 선회", wheel: "Wheel 합류" });
}

// The first abeam after the CSEM (owner 2026-12-03), from #1's SEM: `sem` = { status, end, endSample: the last SEM path
// sample (downRangeNm, crossRangeNm, altitudeMslFt, tasKt, fpaDeg), release: the Release station (attack frame) },
// with the Roll-in Altitude and the Return Turn G. NOT_CALCULATED (with the reason) without a flown CSEM.
function firstAbeamAfterCsem(f, sem, rollInAltitudeMslFt, returnTurnG) {
  if (!sem || sem.status !== "VALID" || sem.end !== "CLIMB" || !sem.endSample || !sem.release) {
    const reason = !sem ? "no SEM (the BDP gives none)" : sem.end !== "CLIMB" ? "the SEM End is LEVEL; the first abeam is calculated after a CSEM" : "the CSEM cannot be flown";
    return { status: "NOT_CALCULATED", reason };
  }
  const end = sem.endSample;
  requireFinite("rollInAltitudeMslFt", rollInAltitudeMslFt);
  const out = calculateWheelFirstAbeamV0_1({
    start: {
      alongNm: sem.release.alongNm + end.downRangeNm,
      sideNm: sem.release.sideNm + f.sign * end.crossRangeNm,
      altitudeMslFt: end.altitudeMslFt,
      casKt: tasToCas(end.tasKt, end.altitudeMslFt),
      fpaDeg: end.fpaDeg,
    },
    rollInAltitudeMslFt,
    turnG: returnTurnG,
  });
  if (out.status !== "VALID") return { status: "INVALID", reason: out.errors.join(" / ") };
  return { status: "VALID", out };
}

/**
 * Roll-in entry design for #1 (owner 2026-12-03 rule).
 * @param {{ wheel: { radiusNm:number, rollInStart:{alongNm:number, sideNm:number}, tasKt:number, turnSideSign:1|-1 },
 *           abeamSource?: "SEM_RETURN" | "MANUAL", inboundAbeamNm?: number,
 *           sem?: { status:string, end:string, endSample:object, release:{alongNm:number, sideNm:number} } | null,
 *           rollInAltitudeMslFt?: number, returnTurnG?: number, firstTurnDeg?: number, entryMaxG?: number,
 *           joinMaxG?: number, scanNm?: [number, number], approachNm?: number, region?: boolean }} input
 * SEM_RETURN: the decision at the first abeam after the CSEM; without a CSEM it falls back to the typed inbound
 * (`abeam.fallback`). MANUAL: an inbound flown parallel to and opposite the Attack Heading, d NM on the Wheel side
 * (negative = across the attack axis), at the Wheel TAS; only this one has the region over d.
 */
export function calculateWheelEntryDesign({
  wheel, abeamSource = "MANUAL", inboundAbeamNm = null, sem = null, rollInAltitudeMslFt = null,
  returnTurnG = WHEEL_DESIGN_LIMITS.returnTurnG, firstTurnDeg = WHEEL_DESIGN_LIMITS.firstTurnDeg,
  entryMaxG = WHEEL_DESIGN_LIMITS.entryMaxG, joinMaxG = WHEEL_DESIGN_LIMITS.joinMaxG,
  scanNm = null, approachNm = 2, region = true, wheelApproachDeg = WHEEL_DESIGN_LIMITS.wheelApproachDeg,
}) {
  const f = entryFrame(wheel);
  requireFinite("firstTurnDeg", firstTurnDeg);
  requireFinite("entryMaxG", entryMaxG);
  requireFinite("joinMaxG", joinMaxG);
  requireFinite("returnTurnG", returnTurnG);
  if (abeamSource !== "SEM_RETURN" && abeamSource !== "MANUAL") throw new RangeError("abeamSource must be SEM_RETURN or MANUAL");
  if (!(firstTurnDeg >= 0 && firstTurnDeg <= 90)) throw new RangeError("firstTurnDeg must be 0..90");
  if (!(entryMaxG > 1)) throw new RangeError("entryMaxG must be > 1");
  if (!(joinMaxG >= entryMaxG)) throw new RangeError("joinMaxG must be >= entryMaxG");
  if (!(returnTurnG > 1 && returnTurnG <= WHEEL_RETURN_MODEL_V0_1.maxTurnG)) throw new RangeError(`returnTurnG must be > 1 and <= ${WHEEL_RETURN_MODEL_V0_1.maxTurnG}`);
  const mirror = ([x, y]) => ({ xNm: f.sign * x, yNm: y });
  const legMaxNm = 3 * f.R + 12;

  // The decision point.
  let abeam;
  let start;
  let inbound;
  const manualStart = () => {
    requireFinite("inboundAbeamNm", inboundAbeamNm);
    return entryStart(f, [inboundAbeamNm, 0], 180, f.tasKt, firstTurnDeg);
  };
  if (abeamSource === "SEM_RETURN") {
    const found = firstAbeamAfterCsem(f, sem, rollInAltitudeMslFt, returnTurnG);
    if (found.status === "VALID") {
      const a = found.out.abeam;
      const P = [a.sideNm, a.alongNm];
      start = entryStart(f, P, md(a.headingChangeDeg), a.tasKt, firstTurnDeg);
      inbound = a.phase === "Climb" ? { kind: "line" } : { kind: "arc", radiusNm: turnRadiusNmFromTasAndBank(a.tasKt, bankAngleDegFromLoadFactor(returnTurnG)) };
      abeam = {
        source: "SEM_RETURN", status: "VALID", fallback: false, reason: null,
        rangeNm: a.rangeNm, point: mirror(P), headingDeg: md(f.sign * a.headingChangeDeg), headingChangeDeg: a.headingChangeDeg,
        targetSide: f.sign * start.targetSide > 0 ? "RIGHT" : "LEFT", phase: a.phase,
        altitudeMslFt: a.altitudeMslFt, casKt: a.casKt, tasKt: a.tasKt, timeFromCsemEndSec: a.timeSec, distanceFromCsemEndNm: a.distanceNm, returnTurnG,
        minimumSpeedHeldSec: found.out.minimumSpeedHeldSec,
        returnPath: found.out.samples.map((q) => mirror([q.sideNm, q.alongNm])),
        csemEnd: mirror([found.out.start.sideNm, found.out.start.alongNm]),
        csemEndState: { altitudeMslFt: found.out.start.altitudeMslFt, casKt: found.out.start.casKt, fpaDeg: found.out.start.fpaDeg },
        performance: found.out.performance,
      };
    } else {
      abeam = { source: "SEM_RETURN", status: found.status, fallback: true, reason: found.reason };
    }
  }
  if (!start) {
    start = manualStart();
    inbound = { kind: "line" };
    abeam = { ...(abeam ?? { source: "MANUAL", status: "VALID", fallback: false, reason: null }), rangeNm: start.d, point: mirror(start.P), headingDeg: md(f.sign * 180), headingChangeDeg: 180, targetSide: f.sign * start.targetSide > 0 ? "RIGHT" : "LEFT", tasKt: f.tasKt };
  }
  abeam.headingVector = mirror(vec(start.h));
  const r1 = turnRadiusNmFromTasAndBank(start.tasKt, bankAngleDegFromLoadFactor(entryMaxG));
  const chosen = choosePath(f, start, r1, entryMaxG, joinMaxG, legMaxNm);

  // The region over d for the typed inbound (MANUAL, or the fallback): where the rule joins within the entry G, and
  // within joinMaxG. A coarse scan of the least join G, each edge refined by bisection.
  const isManual = abeam.source === "MANUAL" || abeam.fallback;
  let comfortIntervals = null;
  let feasibleIntervals = null;
  const [s0, s1] = scanNm ?? [-Math.max(4, f.R), 2 * f.R + 4];
  if (region && isManual) {
    const cache = new Map();
    const minG = (d) => {
      if (!cache.has(d)) cache.set(d, choosePath(f, entryStart(f, [d, 0], 180, f.tasKt, firstTurnDeg), turnRadiusNmFromTasAndBank(f.tasKt, bankAngleDegFromLoadFactor(entryMaxG)), entryMaxG, joinMaxG, legMaxNm).minJoinG);
      return cache.get(d);
    };
    const intervalsFor = (cap) => {
      const ok = (d) => minG(d) <= cap + 1e-9;
      const step = Math.max(0.05, (s1 - s0) / 160);
      const out = [];
      let prevD = s0;
      let prevOk = ok(s0);
      let open = prevOk ? s0 : null;
      const edge = (a, b, okAtA) => {
        let lo = a;
        let hi = b;
        while (hi - lo > WHEEL_DESIGN_LIMITS.boundaryToleranceNm) {
          const mid = (lo + hi) / 2;
          if (ok(mid) === okAtA) lo = mid;
          else hi = mid;
        }
        return okAtA ? lo : hi;
      };
      for (let d = s0 + step; d <= s1 + 1e-9; d += step) {
        const now = ok(d);
        if (now !== prevOk) {
          const at = edge(prevD, d, prevOk);
          if (now) open = at;
          else {
            out.push({ fromNm: open, toNm: at, openStart: open === s0, openEnd: false });
            open = null;
          }
        }
        prevD = d;
        prevOk = now;
      }
      if (open !== null) out.push({ fromNm: open, toNm: s1, openStart: open === s0, openEnd: true });
      return out;
    };
    comfortIntervals = intervalsFor(entryMaxG);
    feasibleIntervals = intervalsFor(joinMaxG);
  }

  const best = chosen.path;
  let path = null;
  if (best) {
    const { points, turnStart, firstTurnEnd: firstEnd, segments } = pathOf(f, start, r1, best);
    path = {
      feasible: true,
      firstTurn: best.thetaDeg === 0 ? "NONE" : start.inward ? "IN" : "OUT",
      firstTurnDeg: Math.abs(best.thetaDeg),
      firstTurnG: best.thetaDeg === 0 ? null : entryMaxG,
      legNm: best.t,
      joinTurnRadiusNm: best.r2,
      joinTurnG: best.joinG,
      // The G to fly the join with (owner 2026-12-03, "RECOMMEND G"): the join's G rounded up to 0.1 G.
      recommendedG: Math.ceil(best.joinG * 10 - 1e-9) / 10,
      withinEntryG: chosen.withinEntryG,
      joinTurnDeg: best.joinTurnDeg,
      joinBeforeRollInDeg: best.arcDeg,
      joinBearingDeg: md(f.sign * best.bJ),
      timeSec: best.timeSec,
      turnStart: mirror(turnStart),
      firstTurnEnd: mirror(firstEnd),
      join: mirror(best.J),
      points: points.map(mirror),
      segments: Object.fromEntries(Object.entries(segments).map(([key, list]) => [key, list.map(mirror)])),
    };
  }
  const wheelPoints = Array.from({ length: 145 }, (_, i) => mirror([f.R * Math.sin(i * 2.5 * D), f.R * Math.cos(i * 2.5 * D)]));
  const fa = { ...f, tasKt: start.tasKt };

  return {
    model: { ...WHEEL_DESIGN_V0_1 },
    turnSideSign: f.sign,
    wheelRadiusNm: f.R,
    // The entry speed: the abeam's after the CSEM, else the Wheel TAS.
    tasKt: start.tasKt,
    wheelTasKt: f.tasKt,
    entryMaxG,
    joinMaxG,
    firstTurnDeg,
    entryTurnRadiusNm: r1,
    rollInPoint: { ...mirror(f.p), headingDeg: md(f.sign * f.hP), bearingDeg: md(f.sign * f.bP), headingVector: mirror(vec(f.hP)) },
    abeamSource,
    abeam,
    rule: { rangeNm: start.d, wheelRadiusNm: f.R, inward: start.inward, firstTurn: firstTurnDeg === 0 ? "NONE" : start.inward ? "IN" : "OUT", firstTurnDeg, firstTurnG: entryMaxG },
    scanNm: [s0, s1],
    comfortIntervals,
    feasibleIntervals,
    inboundAbeamNm: start.d,
    inboundFeasible: path !== null,
    minJoinGNeeded: Number.isFinite(chosen.minJoinG) ? chosen.minJoinG : null,
    path,
    wheelPoints,
    // The BDP 3D Profile / HUD `approach` (§3 above): the entry path when there is one, else the Wheel.
    approach: { kind: best ? "ENTRY" : "WHEEL", ...(best ? entryApproach(fa, start, r1, best, approachNm, inbound) : wheelApproach(f, wheelApproachDeg)) },
  };
}
