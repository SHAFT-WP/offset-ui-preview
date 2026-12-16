// Same cache token as the page controller (one module instance in the in-thread fallback).
import { WHEEL_BOX_FLIGHT_V0_1, createWheelBoxFlightSession } from "./wheel-box-flight-v1.1.mjs?v=1.1";
// The host itself is Flight Bombing Tactics': this module gives it the Wheel-BOX Flight session.
import { createFlightHost, serveFlightWorker } from "../../../flight/flight-bombing-tactics/flight-worker-host-v1.1.mjs";

// Wheel-BOX Flight calculation host: the BOX / Offset Flight Worker's contract with the Wheel-BOX Flight session. As a module
// Worker it answers every { type: "calculate", requestId, input } with { type: "result", requestId, output, error,
// stats }, one at a time in arrival order, then prepares the state it returned. The same module is the page's
// in-thread fallback when a module Worker cannot start. No DOM is used.
export const WHEEL_BOX_FLIGHT_WORKER_V0_1 = Object.freeze({ id: "wheel-box-flight-worker-v1.1", version: "1.1", flight: WHEEL_BOX_FLIGHT_V0_1.version });

export function createWheelBoxFlightHost() {
  return createFlightHost(createWheelBoxFlightSession());
}

// Worker entry: only inside a dedicated worker scope (never on the page itself).
serveFlightWorker(createWheelBoxFlightHost, WHEEL_BOX_FLIGHT_WORKER_V0_1);
