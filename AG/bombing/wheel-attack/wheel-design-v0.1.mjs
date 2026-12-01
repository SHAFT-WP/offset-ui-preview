// Wheel Design v0.1 (owner 2026-11-30 / 2026-12-01): the Wheel page's Design tab BE.
//
// 1. Level Turn (owner 2026-11-30, "Design tab에 항공기의 속도를 입력했을 때 그래프를 그린다. x축 거리 (Radius) Y축 Bank
//    angle, 선회는 Level Turn. 속도에 대한 조건은 1,2,3 조건 이렇게 추가할 수 있고"): for up to five speed conditions,
//    the coordinated level-turn Bank against the turn Radius (Common turn-performance-v0.1), the 5.5 G and Mach 0.95
//    limits of the Wheel performance evaluator, the values at one reference radius (the table under the graph) and the
//    TGP masking boundary (owner 2026-11-30: TGP on the right chin, bank above `asin(h / S) - ε` masks; ε is measured
//    in BMS, an input).
// 2. Roll-in entry (owner 2026-11-30 / 2026-12-01, #1 only): from a decision at abeam on an inbound flown parallel to
//    and opposite the Attack Heading, d NM on the Wheel side of the Target, can the aircraft reach the Roll-in Point
//    with turns of at most 2 G ("bms f16의 경우 서스테인드 턴 생각하면 진입 시 2g정도가 적당")? A first turn of at most
//    45° (out: the "abeam에서 45도 방향으로 빠져서" break; in: a cut toward the Wheel), a straight leg, then one turn
//    onto the Roll-in circle (radius = the Wheel Radius = the Roll-in Distance), tangent, anywhere before the Roll-in
//    Point ("roll in distance을 반경으로 하는 원궤도에 롤인전 아무 때나 들어가면 되"; arriving at the Roll-in Point on
//    the tangent is the minimum condition), then the circle to the Roll-in Point. The impossible region is every d with
//    no such path.
//
// Frames: the attack frame of the Wheel geometry (along = the Attack Heading, side = the turn side, the Target at the
// origin). Internally the RIGHT (canonical) frame: x = side, y = along, headings clockwise from the Attack Heading.
// Public points are in the display frame (x = turnSideSign × side: + right of the attack axis looking along the
// Attack Heading), so LEFT is RIGHT's mirror. No wind; the onset of the turns is not modelled (v0.1).
import { casToTas, machToTas, tasToCas, tasToMach } from "../../../common/airspeed/airspeed-v0.1.mjs";
import {
  bankAngleDegFromLoadFactor,
  bankAngleDegFromTasAndRadius,
  loadFactorFromBankAngle,
  turnRadiusNmFromTasAndBank,
  turnRateDegSecFromTasAndBank,
} from "../../../common/maneuvers/turn-performance/turn-performance-v0.1.mjs";

export const WHEEL_DESIGN_V0_1 = Object.freeze({ id: "wheel-design-v0.1", version: "0.1.2", status: "Work / Not Official" });

export const WHEEL_DESIGN_LIMITS = Object.freeze({
  // Level Turn: the Wheel / Orbit performance evaluator's evaluated limits (wheel-orbit-performance-validity-v0.1).
  levelTurnMaxG: 5.5,
  machLimit: 0.95,
  maxConditions: 5,
  curveSamples: 120,
  // Roll-in entry (owner 2026-11-30 / 2026-12-01).
  entryMaxG: 2,
  firstTurnMaxDeg: 45,
  firstTurnStepDeg: 1,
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
        points.push({ radiusNm, bankAngleDeg, loadFactorG: loadFactorFromBankAngle(bankAngleDeg) });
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

// The end of the first turn from heading 180 at abeam (d, 0): left (θ > 0, out) or right (θ < 0, in), radius r1.
function firstTurnEnd(d, thetaDeg, r1) {
  if (thetaDeg === 0) return { E: [d, 0], centre: null };
  const s = thetaDeg > 0 ? -1 : 1; // left turn: centre on the left (−right normal)
  const n0 = rightNormal(180);
  const centre = [d + s * r1 * n0[0], s * r1 * n0[1]];
  const n1 = rightNormal(180 - thetaDeg);
  return { E: [centre[0] - s * r1 * n1[0], centre[1] - s * r1 * n1[1]], centre };
}

// One candidate for first turn θ and straight leg t. The join turn (right, radius r2) starts at S = E + t·u and is
// tangent to the Roll-in circle: |S + r2·n| = |R − r2|, which is linear in r2: r2 = (R² − |S|²) / (2 (S·n + R)).
// r2 < R joins from inside, r2 > R from outside (the circle inside the turn). The join must need at most the entry G,
// turn at most 180° (no teardrop loop) and meet the circle at most 180° before the Roll-in Point.
function candidate(f, thetaDeg, E, t, r1) {
  const h0 = 180 - thetaDeg;
  const u = vec(h0);
  const n = rightNormal(h0);
  const S = [E[0] + t * u[0], E[1] + t * u[1]];
  const den = 2 * (S[0] * n[0] + S[1] * n[1] + f.R);
  if (!(Math.abs(den) > 1e-12)) return null;
  const r2 = (f.R * f.R - (S[0] * S[0] + S[1] * S[1])) / den;
  if (!(r2 >= r1 - 1e-9) || Math.abs(r2 - f.R) < 1e-9) return null;
  const C = [S[0] + r2 * n[0], S[1] + r2 * n[1]];
  const k = f.R / (f.R - r2);
  const J = [C[0] * k, C[1] * k];
  const bJ = bearingDeg(J);
  const joinTurnDeg = md(bJ + 90 - h0);
  const arcDeg = md(f.bP - bJ);
  if (joinTurnDeg > WHEEL_DESIGN_LIMITS.joinTurnMaxDeg || arcDeg > WHEEL_DESIGN_LIMITS.joinBeforeRollInMaxDeg) return null;
  const distanceNm = Math.abs(thetaDeg) * D * r1 + t + joinTurnDeg * D * r2 + arcDeg * D * f.R;
  return { thetaDeg, h0, E, S, t, r2, C, J, bJ, joinTurnDeg, arcDeg, timeSec: (distanceNm / f.tasKt) * 3600 };
}

function thetas(firstTurnMaxDeg, mode) {
  if (mode === "FIXED") return firstTurnMaxDeg > 0 ? [0, firstTurnMaxDeg, -firstTurnMaxDeg] : [0];
  const step = WHEEL_DESIGN_LIMITS.firstTurnStepDeg;
  const out = [0];
  for (let a = step; a <= firstTurnMaxDeg + 1e-9; a += step) out.push(a, -a);
  return out;
}

// Fastest path (or, with `any`, the first path found) for inbound offset d. The leg runs 0 .. legMax in
// `legSteps` steps (finer near 0, where the short legs are).
function search(f, d, r1, angles, legMaxNm, any = false) {
  const steps = WHEEL_DESIGN_LIMITS.legSteps;
  let best = null;
  for (const theta of angles) {
    const { E } = firstTurnEnd(d, theta, r1);
    for (let i = 0; i <= steps; i += 1) {
      const c = candidate(f, theta, E, legMaxNm * (i / steps) ** 2, r1);
      if (!c) continue;
      if (any) return c;
      if (!best || c.timeSec < best.timeSec) best = c;
    }
  }
  return best;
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

function pathOf(f, d, r1, c, approachNm) {
  const pts = [[d, approachNm], [d, 0]];
  const { centre } = firstTurnEnd(d, c.thetaDeg, r1);
  if (centre) pts.push(...arcPoints(centre, r1, 180, c.h0, c.thetaDeg < 0, Math.max(4, Math.round(Math.abs(c.thetaDeg) / 3))));
  pts.push(c.S);
  pts.push(...arcPoints(c.C, c.r2, c.h0, md(c.bJ + 90), true, Math.max(6, Math.round(c.joinTurnDeg / 3))));
  if (c.arcDeg > 1e-6) pts.push(...arcPoints([0, 0], f.R, md(c.bJ + 90), f.hP, true, Math.max(4, Math.round(c.arcDeg / 2))));
  return { points: pts, turnStart: c.S };
}

// ---- 3. The flown path before the Roll-in Point, for the BDP 3D Profile / HUD (owner 2026-12-01) -----------------------
// "hud나 3d에 비행기 경로가 나타났으면 좋겠는데": the entry path (or, without one, the Wheel itself) as the BDP flight
// path's `approach` (bdp-flight-path-v0.1.1): every 0.1 s up to the Roll-in Point, t in s (≤ 0, from the Roll-in
// Point), x / y in ft (origin on the ground under the Roll-in Point, y = the Roll-in Start heading, x = its right),
// heading relative to it (right +), bank right wing down +, G; level at the Roll-in altitude and at the Wheel TAS.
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

function entryApproach(f, d, r1, c, approachNm) {
  const segments = [{ kind: "line", from: [d, approachNm], headingDeg: 180, lengthNm: approachNm, key: "inbound", phase: "pattern" }];
  const { centre } = firstTurnEnd(d, c.thetaDeg, r1);
  if (centre) segments.push(turnArc(f, centre, r1, 180, c.h0, c.thetaDeg < 0, "abeam"));
  if (c.t > 1e-9) segments.push({ kind: "line", from: c.E, headingDeg: c.h0, lengthNm: c.t, key: centre ? "leg" : "abeam", phase: "pattern" });
  segments.push(turnArc(f, c.C, c.r2, c.h0, md(c.bJ + 90), true, centre || c.t > 1e-9 ? "join-turn" : "abeam"));
  if (c.arcDeg > 1e-6) segments.push(turnArc(f, [0, 0], f.R, md(c.bJ + 90), f.hP, true, "wheel"));
  return approachOf(f, segments, { abeam: "Abeam", "join-turn": "합류 선회", wheel: "Wheel 합류" });
}

/**
 * Roll-in entry design for #1.
 * @param {{ wheel: { radiusNm:number, rollInStart:{alongNm:number, sideNm:number}, tasKt:number, turnSideSign:1|-1 },
 *           inboundAbeamNm:number, entryMaxG?:number, firstTurnMaxDeg?:number,
 *           scanNm?: [number, number], approachNm?: number }} input
 */
export function calculateWheelEntryDesign({ wheel, inboundAbeamNm, entryMaxG = WHEEL_DESIGN_LIMITS.entryMaxG, firstTurnMaxDeg = WHEEL_DESIGN_LIMITS.firstTurnMaxDeg, firstTurnMode = "AUTO", scanNm = null, approachNm = 2, region = true, wheelApproachDeg = WHEEL_DESIGN_LIMITS.wheelApproachDeg }) {
  const f = entryFrame(wheel);
  requireFinite("inboundAbeamNm", inboundAbeamNm);
  requireFinite("entryMaxG", entryMaxG);
  requireFinite("firstTurnMaxDeg", firstTurnMaxDeg);
  if (!(entryMaxG > 1)) throw new RangeError("entryMaxG must be > 1");
  if (!(firstTurnMaxDeg >= 0 && firstTurnMaxDeg <= 90)) throw new RangeError("firstTurnMaxDeg must be 0..90");
  if (firstTurnMode !== "AUTO" && firstTurnMode !== "FIXED") throw new RangeError("firstTurnMode must be AUTO or FIXED");
  const r1 = turnRadiusNmFromTasAndBank(f.tasKt, bankAngleDegFromLoadFactor(entryMaxG));
  const angles = thetas(firstTurnMaxDeg, firstTurnMode);
  const legMaxNm = 3 * f.R + 12;
  const feasible = (d) => search(f, d, r1, angles, legMaxNm, true) !== null;

  // The direct limit: no first turn, one entry-G turn ending on the Roll-in Point on the tangent.
  const directLimitNm = f.p[0] + r1 * (1 - Math.cos((f.hP - 180) * D));

  // Feasible intervals of d: a coarse scan, each edge refined by bisection.
  const [s0, s1] = scanNm ?? [-Math.max(4, f.R), 2 * f.R + 4];
  const step = Math.max(0.05, (s1 - s0) / 160);
  const intervals = [];
  let prevD = s0;
  let prevOk = region ? feasible(s0) : false;
  let open = prevOk ? s0 : null;
  const edge = (a, b, okAtA) => {
    let lo = a;
    let hi = b;
    while (hi - lo > WHEEL_DESIGN_LIMITS.boundaryToleranceNm) {
      const mid = (lo + hi) / 2;
      if (feasible(mid) === okAtA) lo = mid;
      else hi = mid;
    }
    return okAtA ? lo : hi;
  };
  for (let d = s0 + step; region && d <= s1 + 1e-9; d += step) {
    const ok = feasible(d);
    if (ok !== prevOk) {
      const at = edge(prevD, d, prevOk);
      if (ok) open = at;
      else {
        intervals.push({ fromNm: open, toNm: at, openStart: open === s0, openEnd: false });
        open = null;
      }
    }
    prevD = d;
    prevOk = ok;
  }
  if (open !== null) intervals.push({ fromNm: open, toNm: s1, openStart: open === s0, openEnd: true });

  const best = search(f, inboundAbeamNm, r1, angles, legMaxNm);
  const mirror = ([x, y]) => ({ xNm: f.sign * x, yNm: y });
  let path = null;
  if (best) {
    const { points, turnStart } = pathOf(f, inboundAbeamNm, r1, best, approachNm);
    path = {
      feasible: true,
      firstTurn: best.thetaDeg === 0 ? "NONE" : best.thetaDeg > 0 ? "OUT" : "IN",
      firstTurnDeg: Math.abs(best.thetaDeg),
      firstTurnG: best.thetaDeg === 0 ? null : entryMaxG,
      legNm: best.t,
      joinTurnRadiusNm: best.r2,
      joinTurnG: loadFactorFromBankAngle(bankAngleDegFromTasAndRadius(f.tasKt, best.r2)),
      joinTurnDeg: best.joinTurnDeg,
      joinBeforeRollInDeg: best.arcDeg,
      joinBearingDeg: md(f.sign * best.bJ),
      timeSec: best.timeSec,
      turnStart: mirror(turnStart),
      join: mirror(best.J),
      points: points.map(mirror),
    };
  }
  const wheelPoints = Array.from({ length: 145 }, (_, i) => mirror([f.R * Math.sin(i * 2.5 * D), f.R * Math.cos(i * 2.5 * D)]));

  return {
    model: { ...WHEEL_DESIGN_V0_1 },
    turnSideSign: f.sign,
    wheelRadiusNm: f.R,
    tasKt: f.tasKt,
    entryMaxG,
    firstTurnMaxDeg,
    firstTurnMode,
    entryTurnRadiusNm: r1,
    rollInPoint: { ...mirror(f.p), headingDeg: md(f.sign * f.hP), bearingDeg: md(f.sign * f.bP), headingVector: mirror(vec(f.hP)) },
    directLimitNm,
    scanNm: [s0, s1],
    feasibleIntervals: region ? intervals : null,
    impossibleBelowNm: region && intervals.length && !intervals[0].openStart ? intervals[0].fromNm : null,
    inboundAbeamNm,
    inboundFeasible: path !== null,
    path,
    wheelPoints,
    // The BDP 3D Profile / HUD `approach` (§3 above): the entry path when there is one, else the Wheel.
    approach: { kind: best ? "ENTRY" : "WHEEL", ...(best ? entryApproach(f, inboundAbeamNm, r1, best, approachNm) : wheelApproach(f, wheelApproachDeg)) },
  };
}
