// Offset Design tab step 5, #2 Top View (owner 2026-11-25: "2번기 angle off와 attack heading 구하는 탑뷰에서 1번기의 영역도
// 구해줘", option "5단계에 #2 Top View 새로"): the possible region of a follower. With the whole Flight as the page sends it,
// the follower's Angle Off is swept (its Angle Off LOCK, everything else of #n as set, #1 unchanged); each point is one
// Flight solve, read as the #1 region points are (offset-design-region-v1.1 regionPoint): Roll-in Point, Attack Heading,
// Offset Angle, Approach, level (VALID / WARNING / not drawn), plus the release time from the predecessor's impact.
// followerMapPoint (2026-12-16): the same read at one #2 Action Range and one Angle Off, for the step-5 Action Range × Angle Off map.
// Pure calculation: no DOM, no storage.
import { calculateOffsetFlightUnfittedFull } from "./offset-flight-v1.1.mjs?v=1.1";
import { releaseFromPredecessorImpactSec, withFollowerKnob } from "./offset-follower-time-v1.1.mjs?v=1.1";

export const OFFSET_FOLLOWER_REGION_V0_1 = Object.freeze({ id: "offset-follower-region-v1.1", version: "1.1", minTrackingSec: 2 });

const finite = (v) => Number.isFinite(v);

// The region point of #number at one Angle Off. input = the whole Flight (followerTimeBaseline).
export function followerRegionPoint(input, number, angleOffDeg, calculate = calculateOffsetFlightUnfittedFull) {
  let output;
  try {
    output = calculate(withFollowerKnob(input, number, "angleOff", angleOffDeg));
  } catch (error) {
    return { angleOffDeg, status: "FAILED", level: "bad", messages: [error.message] };
  }
  return readFollowerPoint(output, number, angleOffDeg);
}

// Owner 2026-12-16 ("디자인 탭에서 #2에 오프셋 앵글오프 테이블이 없네"): the map point of #number at one Action Range
// and one Angle Off — the #1 step-3 VRP × Angle Off map's counterpart. #2's Action Range (Target → its Action Point) and
// Angle Off are both LOCKed (withFollowerKnob "actionRange": Angle #1 / Time #1 off, the Offset Angle, Attack Heading and
// Approach solved by the BE), the rest of the Flight as the page sends it. Read as the region point is, plus the Action
// Range asked.
export function followerMapPoint(input, number, actionRangeNm, angleOffDeg, calculate = calculateOffsetFlightUnfittedFull) {
  let output;
  try {
    output = calculate(withFollowerKnob(input, number, "actionRange", actionRangeNm, angleOffDeg));
  } catch (error) {
    return { actionRangeNm, angleOffDeg, status: "FAILED", level: "bad", messages: [error.message] };
  }
  return { actionRangeNm, ...readFollowerPoint(output, number, angleOffDeg) };
}

// One solved Flight read as #number's point: Roll-in Point, Attack Heading, Offset Angle, Approach, level (VALID / WARNING /
// not drawn) and the release time from the predecessor's impact.
function readFollowerPoint(output, number, angleOffDeg) {
  const ar = output?.aircraftResults?.[number];
  const g = ar?.result?.geometry;
  const messages = [...(ar?.errors ?? []), ...(ar?.warnings ?? [])].slice(0, 2);
  if (!g?.points?.rollStart) return { angleOffDeg, status: ar?.status ?? "FAILED", level: "bad", messages };
  const approachRangeNm = finite(g.approachRangeNm) ? g.approachRangeNm : null;
  const pub = ar.result?.profile?.public ?? {};
  const trackingTimeSec = finite(pub.trackingTimeSec) ? pub.trackingTimeSec : null;
  const shortTrack = trackingTimeSec !== null && trackingTimeSec < OFFSET_FOLLOWER_REGION_V0_1.minTrackingSec - 0.05;
  if (shortTrack) messages.unshift(`Tracking Time ${trackingTimeSec.toFixed(1)} s < ${OFFSET_FOLLOWER_REGION_V0_1.minTrackingSec} s`);
  const level = approachRangeNm === null || approachRangeNm < 0 || shortTrack ? "bad" : ar.status === "VALID" ? "ok" : ar.status === "WARNING" ? "warn" : "bad";
  return {
    angleOffDeg,
    status: ar.status,
    level,
    rollDirection: g.direction?.rollDirection ?? null,
    messages: messages.slice(0, 2),
    trackingTimeSec,
    attackHeadingDeg: g.attackHeadingDeg,
    offsetAngleDeg: g.offsetAngleDeg,
    approachRangeNm,
    approachSec: finite(ar.result?.timing?.approachSec) ? ar.result.timing.approachSec : null,
    rollIn: { x: g.points.rollStart.x, y: g.points.rollStart.y },
    rollInRangeNm: g.rollInRangeNm,
    mapNm: g.groundRangeNm,
    releaseFromLeadImpactSec: releaseFromPredecessorImpactSec(output, number),
  };
}
