// Wheel Design v0.1 Worker: runs the Design tab's two calculations off the page's thread (the Roll-in entry region
// takes about half a second). Message { id, kind: "levelTurn" | "entry", input } → { id, ok, result } or
// { id, ok: false, error }. The page runs the same functions in-thread when a Worker cannot start.
import { calculateWheelEntryDesign, calculateWheelLevelTurnDesign } from "./wheel-design-v0.1.mjs?v=0.1.1";

export function runWheelDesign(kind, input) {
  if (kind === "levelTurn") return calculateWheelLevelTurnDesign(input);
  if (kind === "entry") return calculateWheelEntryDesign(input);
  throw new RangeError(`unknown Wheel Design request ${kind}`);
}

if (typeof self !== "undefined" && typeof self.postMessage === "function" && typeof window === "undefined") {
  self.onmessage = ({ data }) => {
    const { id, kind, input } = data ?? {};
    try {
      self.postMessage({ id, ok: true, result: runWheelDesign(kind, input) });
    } catch (error) {
      self.postMessage({ id, ok: false, error: error?.message ?? String(error) });
    }
  };
}
