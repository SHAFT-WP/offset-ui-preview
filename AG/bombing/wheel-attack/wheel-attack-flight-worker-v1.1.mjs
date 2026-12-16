// Same cache token as the page controller (one module instance in the in-thread fallback).
import { WHEEL_ATTACK_FLIGHT_V0_1, createWheelAttackFlightSession } from "./wheel-attack-flight-v1.1.mjs?v=1.1";
// The host itself is Flight Bombing Tactics': this module gives it the Wheel Attack Flight session.
import { createFlightHost, serveFlightWorker } from "../../../flight/flight-bombing-tactics/flight-worker-host-v1.1.mjs";

// Wheel Attack Flight calculation host: the BOX / Wheel-BOX Flight Worker's contract with the Wheel Attack Flight
// session. As a module Worker it answers every { type: "calculate", requestId, input } with { type: "result",
// requestId, output, error, stats }, one at a time in arrival order, then prepares the state it returned. The same
// module is the page's in-thread fallback when a module Worker cannot start. No DOM is used.
export const WHEEL_ATTACK_FLIGHT_WORKER_V0_1 = Object.freeze({ id: "wheel-attack-flight-worker-v1.1", version: "1.1", flight: WHEEL_ATTACK_FLIGHT_V0_1.version });

export function createWheelAttackFlightHost() {
  return createFlightHost(createWheelAttackFlightSession());
}

// Worker entry: only inside a dedicated worker scope (never on the page itself).
serveFlightWorker(createWheelAttackFlightHost, WHEEL_ATTACK_FLIGHT_WORKER_V0_1);
