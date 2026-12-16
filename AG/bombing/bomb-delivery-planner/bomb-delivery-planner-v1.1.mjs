import { BOMB_DELIVERY_PLANNER_MODEL_V0_2, calculateBombDeliveryV0_2 } from "./bomb-delivery-planner-base-v1.1.mjs";
import { cachedCalculation } from "../../../common/calculation/calculation-cache-v1.1.mjs";
import { buildBombDeliveryVisualizationState } from "./visualization-state-v1.1.mjs";
import { truncateBeOutput } from "../../../common/ui/display-precision-v1.1.mjs";
import {
  ROLL_IN_LARGE_BANK_WARNING_DEG,
  ROLL_IN_ONSET_DEFAULTS,
  ROLL_IN_SPEED_MODELS,
  ROLL_IN_V0_2_MODEL,
  RollInSolveError,
  integrateRollInV0_2,
} from "./roll-in-v1.1.mjs";
import { FRAGMENT_MARGIN_MODES, SEM_FRAGMENT_MODEL_V0_1, calculateSemPathAndFragment, fragmentCylinder } from "./sem-fragment-v1.1.mjs";
import { NLT_AFTER_IMPACT_MODEL_V0_1, calculateNltAfterImpact } from "./nlt-after-impact-v1.1.mjs";
import { SEM_TURN_MODEL_V0_1 } from "./sem-turn-v1.1.mjs";

// BDP v0.4 (owner 2026-10-15, SPEC §5.1): the v0.3 facade with the Roll-in v0.2 model — technique B with linear
// roll / G / roll-out rate onsets and a solved Roll-in Bank. Consumed by Offset only for now; the BDP page, BOX
// and Wheel stay on v0.3 until the owner extends it.
// 0.4.1 (2026-10-15, owner R3 / R5, SPEC §6.6): SEM path, SEM minimum altitude and the fragment cylinder check
// (display and check only; MINALT and NLT unchanged); input fragmentMarginAppliesTo (developer option).
export const BOMB_DELIVERY_PLANNER_MODEL_V0_4 = Object.freeze({
  id: "bomb-delivery-planner-v0.4-model-b-roll-in",
  // 0.4.2 (2026-10-18, owner handoff §6): inputs `semEnd` (LEVEL default | CLIMB) and `csemTargetFpaDeg` (default
  // +30°): the SEM path, SEM minimum and fragment check follow the selected SEM (sem-fragment 0.1.1); `public.sem`
  // records it. A CSEM that cannot be flown clears the SEM path, minimum and check (status INVALID, its errors);
  // MINALT, NLT and every LEVEL result are unchanged.
  // 0.4.3 (2026-10-19, owner, SPEC §6.8): the Level SEM turn from its level-off — `semTurnType` (LEVEL default |
  // SLICE), `semTurnDeg` (heading change, 0–360; absent 0 = no turn), `semTurnDirection` (LEFT | RIGHT of the
  // Attack Heading; absent RIGHT — a host resolves its own default), `semTurnG` (absent: Recovery G),
  // `semTurnSpeedKcas` (absent: the level-off speed), `semTurnBankDeg` (SLICE only; LEVEL is AUTO acos(1/G)); the
  // Roll-in onset rates. A turn that cannot be flown makes the SEM INVALID like a CSEM; MINALT / NLT unchanged.
  // 0.4.4 (2026-10-27, owner, POP-UP SPEC §13.6): no below-10° boundary. Roll-in v0.2.1 solves the slice turn at
  // every Dive (no level-turn branch); the SEM NLT is computed at every Dive (core option nltAllDives; NLT = MINALT
  // at 0°, and it clamps the Release as above 10°); the SEM path and fragment check run above 0° (none at 0°: no
  // recovery). Every consumer (Offset, BOX, Wheel, Wheel-BOX) changes below 10° Dive; 10° and above are unchanged.
  // 0.4.5 (2026-10-27, owner, POP-UP SPEC §13.2–13.3, step 2): the POP-UP Roll-in option, off by default (every
  // consumer's result unchanged): `rollInStartFpaDeg` (the Popup angle at Roll-in Start, 0 ≤ x < 90; absent 0) and
  // `rollInSpeedModel` ("HOLD" default | "MIL": TAS integrated with the adopted performance model at MIL, so the
  // Track Point speed is a result and the Track goes linearly to the Release Speed). With either, `public.rollInPopUp`
  // gives the Pull Down, the Apex (FPA 0) and, at MIL, the performance domain report. Roll-in v0.2.2.
  // 0.4.6 (2026-11-04, owner, SPEC §6.10): the CSEM turn, off by default (every result unchanged without it):
  // `csemLevelAltitudeAglFt` (the Level Altitude above the Target; absent: no CSEM turn), `csemTurnG` (absent 2),
  // `csemTurnBankDeg` (absent 90); the heading change and side are the SEM Turn's (`semTurnDeg`, `semTurnDirection`)
  // and its onsets the Roll-in's. A CSEM turn that cannot be flown makes the SEM INVALID; MINALT / NLT unchanged.
  // 0.4.7 (2026-11-10, owner, SPEC §6.11): the NLT Release counts only the SEM altitude from bomb impact on
  // (nlt-after-impact v0.1): LEVEL SEM unchanged (its bottom is its altitude after impact), CLIMB SEM lower when the
  // bomb lands after the CSEM bottom. `public.pullNltReleaseMslFt` keeps the §6.3 pull NLT.
  // 0.4.8 (2026-11-10, owner "b도 넣어", SPEC §6.11): nlt-after-impact 0.2.0 — after impact the SEM may be below MINALT
  // while outside the full fragment radius (120% Fragment Range); every SEM (LEVEL / CLIMB, with its turn) is solved.
  // 0.4.9 (2026-11-15, owner, BEM pop-up example): `releaseBelowNlt: "FLY"` flies the entered Release Altitude even
  // below the NLT Release (absent: clamped up to it, as before). The NLT stays in public.nltReleaseMslFt.
  // 0.4.10 (2026-11-19, owner, POP-UP: "다이브할 때 military power … 지정된 속도에 도달하면 그 속도를 유지 … 지정하지
  // 않았다면 계산된 속도"): `diveSpeedModel: "MIL"`, off by default (every consumer's result unchanged without it). The
  // dive is flown at MIL: the Roll-in (with rollInSpeedModel MIL) and the Track (dive-track-mil v0.1) accelerate at MIL;
  // `releaseSpeedKcas` is then a cap (null / absent: none) — once reached the speed is held there. The Release speed
  // flown is a result: `public.releaseSpeedKcas`, `public.diveTrack`, and `canonicalInputs.releaseSpeedKcas` (so every
  // reader — Bomb, NLT, SEM, views — has it) with the cap in `canonicalInputs.releaseSpeedCapKcas`. An input carrying
  // `releaseSpeedCapKcas` (a result's canonicalInputs fed back) takes the cap from it. With it (owner "release이후에는 mil
  // power로 level이던 csem을 한다") `semSpeedModel: "MIL"` flies the SEM recovery pull — the NLT, the SEM path / minimum,
  // the NLT after impact — at MIL (sem-fragment 0.1.4, SEM NLT 0.2.3); absent, energy-neutral as before.
  version: "1.1",
  calculationSource: "bomb-delivery-planner-v0.2-sem-nlt",
  rollInModel: ROLL_IN_V0_2_MODEL,
  semFragmentModel: SEM_FRAGMENT_MODEL_V0_1,
  semTurnModel: SEM_TURN_MODEL_V0_1,
  nltAfterImpactModel: NLT_AFTER_IMPACT_MODEL_V0_1,
  officialOracle: "Bomb Profile REV.1.9 · R_20260830 (legacy path only; the v0.4 Roll-in is a new model)",
});

const REQUIRED_CANONICAL_FIELDS = Object.freeze([
  "targetElevationMslFt",
  "releaseSpeedKcas",
  "diveAngleDeg",
  "initialSpeedValue",
  "initialSpeedMode",
  "initialAltitudeMslFt",
  "releaseAltitudeMslFt",
  "angleOffDeg",
  "rollInG",
]);

const ONSET_KEYS = Object.freeze(["rollInRollRateDegSec", "rollOutRollRateDegSec", "gOnsetRateGSec"]);

function requireCanonicalInput(rawInput) {
  if (!rawInput || typeof rawInput !== "object") throw new TypeError("rawInput must be an object");
  const milDive = rawInput.diveSpeedModel === "MIL";
  for (const field of REQUIRED_CANONICAL_FIELDS) {
    if (milDive && field === "releaseSpeedKcas") continue;
    if (rawInput[field] === undefined || rawInput[field] === null) {
      throw new TypeError(`${field} is required by the BDP v0.4 canonical input contract`);
    }
  }
  if (rawInput.rollInBankAngleDeg !== undefined && rawInput.rollInBankAngleDeg !== null) {
    throw new TypeError("rollInBankAngleDeg is solved by BDP v0.4 (technique B); it is not an input");
  }
  const solveMode = rawInput.solveMode ?? "height";
  if (solveMode === "time" && rawInput.trackingTimeSec === undefined) {
    throw new TypeError("trackingTimeSec is required when solveMode is time");
  }
}

function onsetInput(rawInput) {
  const onset = {};
  for (const key of ONSET_KEYS) {
    const value = rawInput[key] ?? ROLL_IN_ONSET_DEFAULTS[key];
    if (typeof value !== "number" || !Number.isFinite(value) || !(value > 0)) throw new RangeError(`${key} must be finite and > 0`);
    onset[key] = value;
  }
  return onset;
}

// Developer option (owner Q8, 2026-10-15): the Fragment Height Margin applies to the fragment radius too
// (default) or to the height only.
function fragmentMarginMode(value) {
  const mode = value ?? "HEIGHT_AND_RADIUS";
  if (!FRAGMENT_MARGIN_MODES.includes(mode)) throw new RangeError(`fragmentMarginAppliesTo must be one of ${FRAGMENT_MARGIN_MODES.join(", ")}`);
  return mode;
}

function semEndInput(value) {
  const end = value ?? "LEVEL";
  if (!SEM_FRAGMENT_MODEL_V0_1.semEnds.includes(end)) throw new RangeError(`semEnd must be one of ${SEM_FRAGMENT_MODEL_V0_1.semEnds.join(", ")}`);
  return end;
}

function choice(name, value, options, fallback) {
  const chosen = value ?? fallback;
  if (!options.includes(chosen)) throw new RangeError(`${name} must be one of ${options.join(", ")}`);
  return chosen;
}

// Optional number: absent (undefined / null) stays null; anything else must be finite.
function optionalNumber(name, value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  return value;
}

function canonicalInput(rawInput) {
  requireCanonicalInput(rawInput);
  if (rawInput.windSpeedMps !== undefined || rawInput.windSpeed !== undefined) {
    throw new TypeError("BDP v0.4 wind input uses windSpeedKt only; m/s wind aliases are not supported");
  }
  return {
    weaponId: rawInput.weaponId ?? "M82",
    fragmentHeightMarginPercent: rawInput.fragmentHeightMarginPercent ?? 10,
    fragmentMarginAppliesTo: fragmentMarginMode(rawInput.fragmentMarginAppliesTo),
    semEnd: semEndInput(rawInput.semEnd),
    csemTargetFpaDeg: rawInput.csemTargetFpaDeg ?? 30,
    semTurnType: choice("semTurnType", rawInput.semTurnType, SEM_TURN_MODEL_V0_1.types, "LEVEL"),
    semTurnDeg: optionalNumber("semTurnDeg", rawInput.semTurnDeg) ?? 0,
    semTurnDirection: choice("semTurnDirection", rawInput.semTurnDirection, SEM_TURN_MODEL_V0_1.directions, "RIGHT"),
    semTurnG: optionalNumber("semTurnG", rawInput.semTurnG),
    semTurnSpeedKcas: optionalNumber("semTurnSpeedKcas", rawInput.semTurnSpeedKcas),
    semTurnBankDeg: optionalNumber("semTurnBankDeg", rawInput.semTurnBankDeg),
    csemLevelAltitudeAglFt: optionalNumber("csemLevelAltitudeAglFt", rawInput.csemLevelAltitudeAglFt),
    csemTurnG: optionalNumber("csemTurnG", rawInput.csemTurnG),
    csemTurnBankDeg: optionalNumber("csemTurnBankDeg", rawInput.csemTurnBankDeg),
    targetElevationMslFt: rawInput.targetElevationMslFt,
    releaseSpeedKcas: releaseSpeedInput(rawInput),
    speedOvershootKcas: rawInput.speedOvershootKcas ?? 50,
    maneuverInitiationDelaySec: rawInput.maneuverInitiationDelaySec ?? 0,
    recoveryG: rawInput.recoveryG ?? 5,
    gOnsetTimeSec: rawInput.gOnsetTimeSec ?? 2,
    diveAngleDeg: rawInput.diveAngleDeg,
    releaseFpaDeg: rawInput.releaseFpaDeg ?? -rawInput.diveAngleDeg,
    windDirectionDeg: rawInput.windDirectionDeg ?? 0,
    windSpeedKt: rawInput.windSpeedKt ?? 0,
    initialSpeedValue: rawInput.initialSpeedValue,
    initialSpeedMode: rawInput.initialSpeedMode,
    initialAltitudeMslFt: rawInput.initialAltitudeMslFt,
    solveMode: rawInput.solveMode ?? "height",
    allowNegativeTrackingTime: rawInput.allowNegativeTrackingTime === true,
    trackingTimeSec: rawInput.trackingTimeSec ?? 0,
    ...(rawInput.trackingTimeStepSec === undefined || rawInput.trackingTimeStepSec === 1 ? {} : { trackingTimeStepSec: rawInput.trackingTimeStepSec }),
    releaseAltitudeMslFt: rawInput.releaseAltitudeMslFt,
    angleOffDeg: rawInput.angleOffDeg,
    rollInG: rawInput.rollInG,
    ...onsetInput(rawInput),
    ...popUpRollInInput(rawInput),
    ...(rawInput.diveSpeedModel === "MIL" ? { diveSpeedModel: "MIL" } : {}),
    ...semSpeedModelInput(rawInput.semSpeedModel),
    ballisticModelId: rawInput.ballisticModelId,
    // 0.4.9: absent by default, so other consumers' inputs (and cache keys) are unchanged.
    ...(rawInput.releaseBelowNlt === "FLY" ? { releaseBelowNlt: "FLY" } : {}),
  };
}

// 0.4.10: with the MIL dive the Release Speed is a cap (null: none); a fed-back result's cap wins.
export const DIVE_SPEED_MODELS = Object.freeze(["ENTERED", "MIL"]);
function releaseSpeedInput(rawInput) {
  const model = rawInput.diveSpeedModel ?? "ENTERED";
  if (!DIVE_SPEED_MODELS.includes(model)) throw new RangeError(`diveSpeedModel must be one of ${DIVE_SPEED_MODELS.join(", ")}`);
  if (model !== "MIL") return rawInput.releaseSpeedKcas;
  const cap = Object.prototype.hasOwnProperty.call(rawInput, "releaseSpeedCapKcas") ? rawInput.releaseSpeedCapKcas : rawInput.releaseSpeedKcas;
  if (cap === undefined || cap === null) return null;
  if (typeof cap !== "number" || !Number.isFinite(cap) || !(cap > 0)) throw new RangeError("releaseSpeedKcas (the MIL dive cap) must be finite and > 0");
  return cap;
}
// 0.4.10: the SEM at MIL (absent / "ENERGY_NEUTRAL": as before, kept out of the input).
function semSpeedModelInput(value) {
  const model = value ?? "ENERGY_NEUTRAL";
  if (!["ENERGY_NEUTRAL", "MIL"].includes(model)) throw new RangeError("semSpeedModel must be one of ENERGY_NEUTRAL, MIL");
  return model === "MIL" ? { semSpeedModel: "MIL" } : {};
}
// The Release speed the MIL dive starts its solve from when no cap is entered (the result does not depend on it).
const MIL_DIVE_SPEED_GUESS_KCAS = 450;

// POP-UP Roll-in option (0.4.5): kept out of the canonical input at its defaults, so other consumers' inputs (and
// their cache keys) are unchanged.
function popUpRollInInput(rawInput) {
  const out = {};
  const fpa = rawInput.rollInStartFpaDeg;
  if (fpa !== undefined && fpa !== null && fpa !== 0) {
    if (typeof fpa !== "number" || !Number.isFinite(fpa) || !(fpa > 0 && fpa < 90)) throw new RangeError("rollInStartFpaDeg must be finite, >= 0 and < 90");
    out.rollInStartFpaDeg = fpa;
  }
  const speedModel = rawInput.rollInSpeedModel ?? "HOLD";
  if (!ROLL_IN_SPEED_MODELS.includes(speedModel)) throw new RangeError(`rollInSpeedModel must be one of ${ROLL_IN_SPEED_MODELS.join(", ")}`);
  if (speedModel !== "HOLD") out.rollInSpeedModel = speedModel;
  return out;
}

function popUpRollInParams(input) {
  return {
    ...(input.rollInStartFpaDeg === undefined ? {} : { startFpaDeg: input.rollInStartFpaDeg }),
    ...(input.rollInSpeedModel === undefined ? {} : { speedModel: input.rollInSpeedModel }),
    // 0.4.10: the MIL dive's cap holds the Roll-in speed too.
    ...(input.diveSpeedModel === "MIL" && input.releaseSpeedKcas !== null ? { speedCapKcas: input.releaseSpeedKcas } : {}),
  };
}

// One BDP call may fly the Roll-in several times (time mode: the Initial Altitude fixed point). Each flight
// starts its bank search at the previous one's bank; the sequence is fixed by the input, so the result is too.
function rollInV0_2ForOneCall(popUp = {}) {
  let bankHintDeg = null;
  return {
    solvesBank: true,
    integrate(params, initialAltitudeMslFt) {
      const roll = integrateRollInV0_2({ ...params, ...popUp, bankHintDeg }, initialAltitudeMslFt);
      bankHintDeg = roll.rollInBankAngleDeg;
      return roll;
    },
  };
}

// Full-precision result for BE-to-BE composition; calculateBombDeliveryV0_4 truncates for FEs (docs/FE-BE-RULES.md).
export function calculateBombDeliveryV0_4Full(rawInput) {
  const input = canonicalInput(rawInput);
  return cachedCalculation("bdp-v0.4", { model: BOMB_DELIVERY_PLANNER_MODEL_V0_4, core: BOMB_DELIVERY_PLANNER_MODEL_V0_2, input }, () => solveCanonical(input));
}

// SEM path, SEM minimum altitude and fragment check (§6.6) from the effective Release. At Dive 0° there is no recovery
// (no SEM): the cylinder values are given, the path and the check are not (0.4.4; before, everything below 10°).
function semFragment(input, calculation) {
  const KT_TO_FPS = 1.687809857;
  const windRad = (input.windDirectionDeg * Math.PI) / 180;
  const windFps = input.windSpeedKt * KT_TO_FPS;
  if (!calculation.diagnostics.nltSupported || !(input.diveAngleDeg > 0)) {
    return { applicable: false, ...fragmentCylinder({ weapon: calculation.weapon, targetElevationMslFt: input.targetElevationMslFt, fragmentHeightMarginPercent: input.fragmentHeightMarginPercent, fragmentMarginAppliesTo: input.fragmentMarginAppliesTo }) };
  }
  const cylinderOnly = () => fragmentCylinder({ weapon: calculation.weapon, targetElevationMslFt: input.targetElevationMslFt, fragmentHeightMarginPercent: input.fragmentHeightMarginPercent, fragmentMarginAppliesTo: input.fragmentMarginAppliesTo });
  try {
    return { applicable: true, ...semPath(input, calculation, windFps, windRad) };
  } catch (error) {
    if (!error?.semErrors) throw error;
    // The selected CSEM, or the Level SEM turn, cannot be flown: no SEM path, minimum or check (handoff §6.4); MINALT / NLT stand.
    return { applicable: false, invalid: true, errors: error.semErrors, ...cylinderOnly() };
  }
}

function semPath(input, calculation, windFps, windRad) {
  return {
    ...calculateSemPathAndFragment({
      weapon: calculation.weapon,
      targetElevationMslFt: input.targetElevationMslFt,
      fragmentHeightMarginPercent: input.fragmentHeightMarginPercent,
      fragmentMarginAppliesTo: input.fragmentMarginAppliesTo,
      releaseAltitudeMslFt: calculation.public.effectiveReleaseAltitudeMslFt,
      releaseSpeedKcas: input.releaseSpeedKcas,
      speedOvershootKcas: input.speedOvershootKcas,
      diveAngleDeg: input.diveAngleDeg,
      recoveryG: input.recoveryG,
      gOnsetTimeSec: input.gOnsetTimeSec,
      bombTofSec: calculation.public.bombTofSec,
      bombRangeFt: calculation.public.bombRangeNm * 6076.11549,
      // The ballistics' wind components (attack axis, FROM direction; 0 = headwind).
      windAlongFps: -windFps * Math.cos(windRad),
      windCrossFps: -windFps * Math.sin(windRad),
      semEnd: input.semEnd,
      csemTargetFpaDeg: input.csemTargetFpaDeg,
      // §6.8: the Level SEM turn (none at 0°), with the Roll-in onset rates.
      semTurn: input.semEnd === "LEVEL" ? semTurnInput(input) : null,
      // §6.9: the CSEM turn, only with a Level Altitude.
      csemTurn: csemTurnInput(input),
      ...(input.semSpeedModel === "MIL" ? { semSpeedModel: "MIL" } : {}),
    }),
  };
}

function csemTurnInput(input) {
  if (input.semEnd !== "CLIMB" || input.csemLevelAltitudeAglFt === null) return null;
  return {
    levelAltitudeAglFt: input.csemLevelAltitudeAglFt,
    headingChangeDeg: input.semTurnDeg,
    direction: input.semTurnDirection,
    loadFactorG: input.csemTurnG,
    bankDeg: input.csemTurnBankDeg,
    ...Object.fromEntries(ONSET_KEYS.map((key) => [key, input[key]])),
  };
}

function semTurnInput(input) {
  return {
    type: input.semTurnType,
    headingChangeDeg: input.semTurnDeg,
    direction: input.semTurnDirection,
    loadFactorG: input.semTurnG,
    speedKcas: input.semTurnSpeedKcas,
    bankDeg: input.semTurnType === "SLICE" ? input.semTurnBankDeg : null,
    ...Object.fromEntries(ONSET_KEYS.map((key) => [key, input[key]])),
  };
}

// §6.11: the NLT after impact replaces the pull NLT inside the core (so the Release clamp uses it). No SEM at 0°.
function nltAfterImpactHook(input) {
  return ({ safety, weapon, releaseSpeedKcas = input.releaseSpeedKcas }) => {
    if (!(input.diveAngleDeg > 0)) return null;
    return calculateNltAfterImpact({
      weapon,
      targetElevationMslFt: input.targetElevationMslFt,
      fragmentHeightMarginPercent: input.fragmentHeightMarginPercent,
      fragmentMarginAppliesTo: input.fragmentMarginAppliesTo,
      releaseSpeedKcas,
      speedOvershootKcas: input.speedOvershootKcas,
      diveAngleDeg: input.diveAngleDeg,
      recoveryG: input.recoveryG,
      gOnsetTimeSec: input.gOnsetTimeSec,
      semEnd: input.semEnd,
      csemTargetFpaDeg: input.csemTargetFpaDeg,
      windDirectionDeg: input.windDirectionDeg,
      windSpeedKt: input.windSpeedKt,
      ballisticModelId: input.ballisticModelId,
      semTurn: input.semEnd === "LEVEL" ? semTurnInput(input) : null,
      csemTurn: csemTurnInput(input),
      ...(input.semSpeedModel === "MIL" ? { semSpeedModel: "MIL" } : {}),
    }, { pullNltReleaseMslFt: safety.nltReleaseMslFt });
  };
}

function solveCanonical(canonical) {
  const rollInOnset = Object.fromEntries(ONSET_KEYS.map((key) => [key, canonical[key]]));
  const milDive = canonical.diveSpeedModel === "MIL";
  const capKcas = milDive ? canonical.releaseSpeedKcas : null;
  const calculation = calculateBombDeliveryV0_2(
    { ...canonical, rollInOnset, ...(milDive ? { releaseSpeedKcas: capKcas ?? MIL_DIVE_SPEED_GUESS_KCAS } : {}) },
    {
      rollIn: rollInV0_2ForOneCall(popUpRollInParams(canonical)),
      nltAllDives: true,
      adjustNlt: nltAfterImpactHook(canonical),
      flyBelowNlt: canonical.releaseBelowNlt === "FLY",
      ...(milDive ? { diveTrack: { model: "MIL", capKcas } } : {}),
      ...(canonical.semSpeedModel === "MIL" ? { semSpeedModel: "MIL" } : {}),
    },
  );
  // 0.4.10: from here on the Release speed is the one flown (the entered one without the MIL dive).
  const input = milDive ? { ...canonical, releaseSpeedKcas: calculation.inputs.releaseSpeedKcas, releaseSpeedCapKcas: capKcas } : canonical;
  const state = buildBombDeliveryVisualizationState(calculation);
  const roll = calculation.rollIn;
  const sem = semFragment(input, calculation);
  const fragment = sem.applicable ? sem.fragment : (({ applicable, invalid, errors, ...cylinder }) => cylinder)(sem);
  return {
    model: { ...BOMB_DELIVERY_PLANNER_MODEL_V0_4 },
    canonicalInputs: input,
    public: {
      ...calculation.public,
      rollInBankAngleDeg: roll.rollInBankAngleDeg,
      rollInPhaseTimesSec: { ...roll.phaseTimesSec },
      rollInBankAtRollOutStartDeg: roll.bankAtRollOutStartDeg,
      rollInMaxDiveDeg: roll.maxDiveDeg,
      rollInLargeBankWarning: roll.largeBankWarning,
      // POP-UP Roll-in (0.4.5; only with the option): Pull Down, Apex, speed model and its domain report.
      ...(roll.pullDown ? {
        rollInPopUp: {
          startFpaDeg: roll.startFpaDeg,
          speedModel: roll.speedModel,
          ...(roll.speedCapKcas === undefined ? {} : { speedCapKcas: roll.speedCapKcas }),
          pullDown: roll.pullDown,
          apex: roll.apex,
          apexBeforePullDown: roll.apexBeforePullDown,
          ...(roll.milPremises ? { milPremises: roll.milPremises, performanceDomain: roll.performanceDomain } : {}),
        },
      } : {}),
      // §6.11: the §6.3 pull NLT (the NLT is never above it).
      pullNltReleaseMslFt: calculation.safety.pullNltReleaseMslFt ?? calculation.public.nltReleaseMslFt,
      // §6.6: display and check only.
      semMinimumAltitudeMslFt: sem.applicable ? sem.semMinimumAltitudeMslFt : null,
      semMinimumAltitudeAglFt: sem.applicable ? sem.semMinimumAltitudeAglFt : null,
      semLevelOffTimeSec: sem.applicable ? sem.semLevelOffTimeSec : null,
      fragment,
      fragmentCheck: sem.applicable ? { applicable: true, ...sem.fragmentCheck } : { applicable: false },
      // The SEM flown and its conditions (sem-fragment 0.1.1); null at Dive 0° (no recovery).
      sem: sem.applicable ? { status: "VALID", ...sem.sem } : sem.invalid ? { status: "INVALID", end: input.semEnd, targetFpaDeg: input.semEnd === "CLIMB" ? input.csemTargetFpaDeg : null, recoveryG: input.recoveryG, gOnsetTimeSec: input.gOnsetTimeSec, recoverySpeedKcas: input.releaseSpeedKcas + input.speedOvershootKcas, turn: input.semEnd === "CLIMB" && input.csemLevelAltitudeAglFt !== null ? { type: "CSEM", headingChangeDeg: input.semTurnDeg, direction: input.semTurnDirection, levelAltitudeAglFt: input.csemLevelAltitudeAglFt } : input.semEnd === "LEVEL" && input.semTurnDeg !== 0 ? { type: input.semTurnType, headingChangeDeg: input.semTurnDeg, direction: input.semTurnDirection, loadFactorG: input.semTurnG ?? input.recoveryG, speedKcas: input.semTurnSpeedKcas, bankDeg: input.semTurnType === "SLICE" ? input.semTurnBankDeg : null } : null, errors: sem.errors } : null,
    },
    local: calculation.local,
    safety: calculation.safety,
    states: state.stations,
    visualization: {
      ...calculation.visualization,
      rollInTrajectorySamples: roll.samples.map((sample, i) => ({
        ...calculation.visualization.rollInTrajectorySamples[i],
        timeSec: sample.t,
        bankDeg: sample.bankDeg,
        fpaDeg: sample.fpaDeg,
        loadFactor: sample.loadFactor,
        tasKt: sample.tasKt,
        phase: sample.phase,
      })),
      semanticState: state,
      // Time from Release; ground distance along the attack axis from the Release point.
      semPathSamples: sem.applicable ? sem.samples : [],
      fragmentEnvelope: sem.applicable ? sem.fragmentEnvelope : [],
    },
    diagnostics: {
      ...calculation.diagnostics,
      calculationModel: calculation.model,
      rollInModel: roll.model,
      rollInMode: roll.mode,
      rollInOnset: { ...roll.onset },
      semFragmentModel: { ...SEM_FRAGMENT_MODEL_V0_1 },
      semTurnModel: { ...SEM_TURN_MODEL_V0_1 },
      semLevelOffDownRangeNm: sem.applicable ? sem.semLevelOffDownRangeNm : null,
      semRecoverySpeedKcas: sem.applicable ? sem.semRecoverySpeedKcas : null,
    },
  };
}

export function calculateBombDeliveryV0_4(rawInput) {
  return truncateBeOutput(calculateBombDeliveryV0_4Full(rawInput));
}

export {
  FRAGMENT_MARGIN_MODES,
  ROLL_IN_LARGE_BANK_WARNING_DEG,
  ROLL_IN_ONSET_DEFAULTS,
  ROLL_IN_SPEED_MODELS,
  RollInSolveError,
};
