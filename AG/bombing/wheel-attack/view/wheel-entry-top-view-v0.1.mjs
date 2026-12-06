import {
  appendAlignedDimension,
  appendDirectedLine,
  applyTextHalo,
  clamp,
  createOpenArrowMarker,
  scopeSvgMarkerIds,
  SVG_DIAGRAM_COLORS_V0_1,
  SVG_DIAGRAM_STYLE_V0_1,
  svgNode,
} from "../../../../common/diagram/svg-primitives-v0.1.mjs?v=0.1.6";
import { createSmartLabelLayout } from "../../../../common/diagram/svg-smart-label-v0.1.mjs?v=0.1.5";
import { createSvgAutoCanvas } from "../../../../common/diagram/svg-viewport-v0.1.mjs?v=0.1.5";
import { appendAttackFrameOverlay } from "../../pattern-view/attack-frame-overlay-v0.1.mjs?v=0.1.0";
import { formatDeg, formatFt, formatG, formatKt, formatNm, formatSec } from "../../../../common/ui/display-precision-v0.1.mjs";
import { bdpViewTitle } from "../../bomb-delivery-planner/view/bdp-view-style-v0.1.mjs";
import { WHEEL_ATTACK_VIEW_COLORS } from "./wheel-attack-view-style-v0.1.mjs";

// Wheel Entry #n Top View (owner 2026-12-06, "CSEM 이후 ROLL IN 까지의 그래프 … OFFSET의 TOP VIEW라든지 그 포맷에 따라",
// "마우스를 대면 조건들이 나타나야지"): the Wheel Design entry (wheel-design-v0.1 `calculateWheelEntryDesign`, Wheel SPEC
// §22) in the V2 unified view grammar (common/diagram/SPEC.md), on the Wheel Top View's frame. This module only
// projects the BE's points:
//   the Return from the CSEM End to the first abeam (or the typed inbound), the abeam and its distance d to the Target
//   against the Roll-in circle's radius R, the entry path by leg (the 45° first turn, the leg, the join turn — orange
//   over the entry G — and the Roll-in circle to the Roll-in Point), the Roll-in circle and the Roll-in Point with its
//   heading. For the typed inbound, the regions over d: no entry within the maximum G (red), over the entry G (orange).
// - Attack Heading up; x = the Wheel side as flown (RIGHT right of the attack run; LEFT mirrors). North mark top right
//   (attack-frame overlay, options.attackHeadingDeg) and the optional Run-In (options.runIn).
// - Two-line labels with leaders (Common smart labels, movable with the 0.5 s long-press when options.movableLabels).
// - Every drawn element carries its conditions as `data-hover-note` (Common svg-hover-note shows them).
// - Self-contained: fills an empty <svg>; every stroke, fill and text halo is an attribute.
const C = Object.freeze({
  ...WHEEL_ATTACK_VIEW_COLORS,
  // The Return and the typed inbound: the decision is reached on them (slate, the Wheel aircraft grey).
  inbound: "#64748b",
  inboundText: "#475569",
  // The way onto the Roll-in circle: the BDP 3D Profile's Pattern colour (bdp-3d-view 0.1.28).
  entry: "#6b7fd7",
  entryText: "#4a5bb5",
  // A join over the entry G, and the typed-d region where the entry needs more than the entry G.
  over: "#d97706",
  overText: "#b45309",
});

export const WHEEL_ENTRY_TOP_VIEW_V0_1 = Object.freeze({
  id: "wheel-entry-top-view-v0.1",
  version: "0.1.0",
  owner: "AG/bombing/wheel-attack/SPEC.md",
  subject: "Wheel Entry",
  view: "Top View",
  orientation: "ATTACK_HEADING_UP",
  canvas: Object.freeze({ width: 900, minHeight: 560, maxHeight: 1200 }),
  colors: C,
  legend: Object.freeze([
    Object.freeze({ label: "Return (CSEM End → Abeam)", color: C.inbound }),
    Object.freeze({ label: "Entry (Abeam → Roll-in circle)", color: C.entry }),
    Object.freeze({ label: "Roll-in circle", color: C.wheel }),
    Object.freeze({ label: "Roll-in Point", color: C.roll }),
  ]),
  manualLegend: Object.freeze([
    Object.freeze({ label: "Inbound (typed d)", color: C.inbound }),
    Object.freeze({ label: "Entry (Abeam → Roll-in circle)", color: C.entry }),
    Object.freeze({ label: "Roll-in circle", color: C.wheel }),
    Object.freeze({ label: "Roll-in Point", color: C.roll }),
    Object.freeze({ label: "d: over the entry G", color: C.over }),
    Object.freeze({ label: "d: no entry", color: C.invalid }),
  ]),
});

export const wheelEntryTopViewTitle = ({ aircraftNumber = 1 } = {}) => bdpViewTitle("Wheel Entry", "Top View", { aircraftNumber });

const WIDTH = WHEEL_ENTRY_TOP_VIEW_V0_1.canvas.width;
const TURN_TEXT = Object.freeze({ IN: "IN (toward the Target)", OUT: "OUT (away from the Target)", NONE: "none" });

const unit = (from, to) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
};
const stationCandidates = (preferred, mirror = false) => {
  const all = {
    left: { dx: -14, dy: 4, anchor: "end" },
    right: { dx: 14, dy: 4, anchor: "start" },
    above: { dx: 0, dy: -16, anchor: "middle" },
    below: { dx: 0, dy: 26, anchor: "middle" },
    upLeft: { dx: -16, dy: -14, anchor: "end" },
    upRight: { dx: 16, dy: -14, anchor: "start" },
    downLeft: { dx: -16, dy: 22, anchor: "end" },
    downRight: { dx: 16, dy: 22, anchor: "start" },
  };
  const swap = { left: "right", right: "left", upLeft: "upRight", upRight: "upLeft", downLeft: "downRight", downRight: "downLeft" };
  const keys = preferred.map((key) => (mirror ? swap[key] ?? key : key));
  return [...keys, ...Object.keys(all).filter((key) => !keys.includes(key))].map((key) => all[key]);
};
// Away from a centre first (a label on a curve stays outside it).
const outwardCandidates = (center, point) => {
  const out = unit(center, point);
  const anchor = out.x > 0.3 ? "start" : out.x < -0.3 ? "end" : "middle";
  return [[20, anchor], [42, anchor], [70, anchor]].map(([distance, a]) => ({ dx: out.x * distance, dy: out.y * distance + 5, anchor: a }))
    .concat(stationCandidates(["right", "left", "above", "below"]));
};
const middleOf = (points) => points[Math.floor(points.length / 2)];
const lengthOf = (points) => points.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y) : 0), 0);

// The parts of `outer` intervals not in `inner` ones (d, NM).
function subtract(outer, inner) {
  const out = [];
  for (const o of outer) {
    let pieces = [[o.fromNm, o.toNm]];
    for (const i of inner) {
      pieces = pieces.flatMap(([a, b]) => {
        if (i.toNm <= a || i.fromNm >= b) return [[a, b]];
        return [[a, Math.max(a, i.fromNm)], [Math.min(b, i.toNm), b]].filter(([x, y]) => y - x > 1e-6);
      });
    }
    out.push(...pieces);
  }
  return out;
}

export function renderWheelEntryTopView(svg, entry, options = {}) {
  if (!(svg instanceof SVGElement)) throw new TypeError("svg must be an SVGElement");
  if (!entry?.abeam?.point || !entry?.rollInPoint || !Array.isArray(entry?.wheelPoints)) throw new TypeError("entry must be a Wheel Design entry result");
  const sign = entry.turnSideSign === -1 ? -1 : 1;
  const textScale = clamp(Number(options.textScale) || 1, 0.5, 2);
  const a = entry.abeam;
  const p = entry.path;
  const R = entry.wheelRadiusNm;
  const d = a.rangeNm;
  const manual = a.source === "MANUAL" || a.fallback === true;
  const fromCsem = !manual && Array.isArray(a.returnPath) && a.returnPath.length > 1;
  const w = (q) => ({ x: q.xNm, y: q.yNm });
  const W = {
    target: { x: 0, y: 0 },
    abeam: w(a.point),
    rollIn: w(entry.rollInPoint),
    wheelCircle: entry.wheelPoints.map(w),
  };
  W.inbound = fromCsem ? a.returnPath.map(w) : [{ x: W.abeam.x - 2 * a.headingVector.xNm, y: W.abeam.y - 2 * a.headingVector.yNm }, W.abeam];
  if (fromCsem) W.csemEnd = w(a.csemEnd);
  if (p) {
    W.firstTurn = p.segments.firstTurn.map(w);
    W.leg = p.segments.leg.map(w);
    W.joinTurn = p.segments.joinTurn.map(w);
    W.onCircle = p.segments.wheel.map(w);
    W.turnStart = w(p.turnStart);
    W.firstTurnEnd = w(p.firstTurnEnd);
    W.join = w(p.join);
  }
  // The attack axis through the Target: from below the Roll-in circle to above the drawn path.
  const drawnYs = [...W.wheelCircle, ...W.inbound, W.abeam, ...(p ? p.points.map(w) : [])].map((q) => q.y);
  W.axisFrom = { x: 0, y: Math.min(...drawnYs) - 0.25 * R - 0.2 };
  W.axisTo = { x: 0, y: Math.max(...drawnYs) + 0.25 * R + 0.2 };
  const regionEnds = manual && entry.feasibleIntervals
    ? [...entry.feasibleIntervals, ...entry.comfortIntervals].flatMap((iv) => [iv.fromNm, iv.toNm]).filter((v) => Math.abs(v) < 4 * R + 6).map((v) => ({ x: sign * v, y: 0 }))
    : [];

  const headerLines = [];
  const rule = entry.rule;
  headerLines.push({
    text: `d ${formatNm(d)} NM ${rule.inward ? "≥" : "<"} R ${formatNm(R)} NM → First Turn ${rule.firstTurn} ${formatDeg(rule.firstTurnDeg)}° at ${formatG(rule.firstTurnG)} G`,
    color: C.reference, weight: 850, size: 1,
  });
  headerLines.push({
    text: fromCsem
      ? `First abeam after the CSEM: ${formatSec(a.timeFromCsemEndSec)} s after the CSEM End · Return Turn ${formatG(a.returnTurnG)} G · ${formatFt(a.altitudeMslFt)} ft · ${formatKt(a.casKt)} KCAS`
      : a.fallback ? `No CSEM abeam (${a.reason}) · typed inbound d` : "Typed inbound d, opposite the Attack Heading",
    color: fromCsem ? C.inboundText : C.overText, weight: 750, size: 0.9,
  });
  if (p) {
    headerLines.push({
      text: p.withinEntryG
        ? `Recommended G ${formatG(p.recommendedG)} (join turn) · ${formatSec(p.timeSec)} s from the abeam to the Roll-in Point`
        : `Join over the entry G ${formatG(entry.entryMaxG)}: Recommended G ${formatG(p.recommendedG)} · ${formatSec(p.timeSec)} s`,
      color: p.withinEntryG ? C.entryText : C.overText, weight: 800, size: 0.9,
    });
  } else {
    headerLines.push({
      text: `NO ENTRY within ${formatG(entry.joinMaxG)} G${Number.isFinite(entry.minJoinGNeeded) ? ` (needs ${formatG(entry.minJoinGNeeded)} G)` : ""}`,
      color: C.invalid, weight: 900, size: 0.9,
    });
  }
  const headerSize = 15 * textScale;
  const headerBlockHeight = 22 + headerLines.reduce((sum, line) => sum + headerSize * line.size * 1.4, 0);

  const fitPoints = [W.target, W.abeam, W.rollIn, W.axisFrom, W.axisTo, ...W.wheelCircle, ...W.inbound, ...regionEnds,
    ...(p ? [...W.firstTurn, ...W.leg, ...W.joinTurn, ...W.onCircle] : [])];
  const fit = createSvgAutoCanvas(fitPoints, {
    width: WIDTH,
    minHeight: WHEEL_ENTRY_TOP_VIEW_V0_1.canvas.minHeight,
    maxHeight: WHEEL_ENTRY_TOP_VIEW_V0_1.canvas.maxHeight,
    margins: { top: Math.max(96, headerBlockHeight + 40), bottom: 70, left: 170, right: 170 },
    minSpan: 0.3,
    flipY: true,
  });
  const HEIGHT = fit.height;
  const P = Object.fromEntries(Object.entries(W).map(([key, value]) => [key, Array.isArray(value) ? value.map(fit.project) : fit.project(value)]));
  const origin = fit.project({ x: 0, y: 0 });
  const pxPerNm = fit.project({ x: 1, y: 0 }).x - origin.x;

  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  svg.dataset.canvasHeight = String(HEIGHT);
  svg.style.aspectRatio = `${WIDTH} / ${HEIGHT}`;
  const title = wheelEntryTopViewTitle({ aircraftNumber: options.aircraftNumber });
  svg.setAttribute("aria-label", title);
  const defs = svgNode("defs");
  [["inbound", C.inbound], ["entry", C.entry], ["over", C.over], ["wheel", C.wheel], ["roll", C.roll], ["axis", C.reference], ["dim", C.reference], ["runin", "#067a3a"]]
    .forEach(([name, color]) => defs.append(createOpenArrowMarker(`wheel-entry-top-${name}`, color)));
  defs.append(createOpenArrowMarker("wheel-entry-top-leader", SVG_DIAGRAM_COLORS_V0_1.helper, SVG_DIAGRAM_STYLE_V0_1.arrow.leader));
  const root = svgNode("g", { "data-view": WHEEL_ENTRY_TOP_VIEW_V0_1.id });
  svg.append(defs, root);
  root.append(svgNode("rect", { x: 0, y: 0, width: WIDTH, height: HEIGHT, fill: SVG_DIAGRAM_COLORS_V0_1.background }));

  const note = (lines) => lines.filter(Boolean).join("\n");
  const polyline = (points) => points.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ");
  // A drawn path and, over it, a wide invisible stroke that carries its hover note.
  const path = (points, color, { markerId, role, width = 3.5, dasharray, opacity, hover } = {}) => {
    if (points.length < 2) return;
    root.append(svgNode("path", {
      d: polyline(points), fill: "none", stroke: color, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round",
      "stroke-dasharray": dasharray, opacity, "marker-end": markerId ? `url(#${markerId})` : undefined, "data-top-view-role": role,
    }));
    if (hover) root.append(svgNode("path", { d: polyline(points), fill: "none", stroke: "#000000", "stroke-opacity": 0, "stroke-width": 16, "data-hover-note": hover }));
  };

  // The typed inbound: the regions over d (vertical bands through the canvas).
  if (manual && entry.feasibleIntervals && entry.comfortIntervals) {
    const xOf = (dNm) => origin.x + sign * dNm * pxPerNm;
    const left = -origin.x / pxPerNm * sign;
    const right = (WIDTH - origin.x) / pxPerNm * sign;
    const all = [{ fromNm: Math.min(left, right), toNm: Math.max(left, right) }];
    const band = ([from, to], color, opacity, text, role) => {
      const x0 = Math.min(xOf(from), xOf(to));
      const x1 = Math.max(xOf(from), xOf(to));
      if (x1 - x0 < 0.5) return;
      root.append(svgNode("rect", { x: x0, y: 0, width: x1 - x0, height: HEIGHT, fill: color, "fill-opacity": opacity, "data-top-view-role": role, "data-hover-note": text }));
    };
    subtract(all, entry.feasibleIntervals).forEach((iv) => band(iv, C.invalid, 0.09, note(["No entry", `typed d here needs more than ${formatG(entry.joinMaxG)} G`]), "no-entry"));
    subtract(entry.feasibleIntervals, entry.comfortIntervals).forEach((iv) => band(iv, C.over, 0.12, note(["Over the entry G", `typed d here joins at ${formatG(entry.entryMaxG)}–${formatG(entry.joinMaxG)} G (Recommended G)`]), "over-entry-g"));
  }

  appendDirectedLine(root, P.axisFrom, P.axisTo, { color: C.reference, width: 1.3, dasharray: "7 6", markerEndId: "wheel-entry-top-axis" });

  // The Roll-in circle and its radius to the Roll-in Point.
  const circleNote = note(["Roll-in circle", `R ${formatNm(R)} NM (the Wheel Radius = the Roll-in Distance)`, `Wheel TAS ${formatKt(entry.wheelTasKt)} kt`]);
  path(P.wheelCircle, C.wheel, { role: "roll-in-circle", width: 1.6, opacity: 0.55, hover: circleNote });
  root.append(svgNode("line", { x1: P.target.x, y1: P.target.y, x2: P.rollIn.x, y2: P.rollIn.y, stroke: C.wheel, "stroke-width": 1.3, "stroke-dasharray": "5 5", opacity: 0.8, "data-top-view-role": "radius" }));

  // Before the decision: the Return from the CSEM End, or the typed inbound.
  const inboundNote = fromCsem
    ? note(["Return (CSEM End → first abeam)", `MIL Climb, then the Return Turn at ${formatG(a.returnTurnG)} G`, `${formatSec(a.timeFromCsemEndSec)} s · ${formatNm(a.distanceFromCsemEndNm)} NM flown`, a.performance ? "PW-229 research model (not BMS-validated)" : null])
    : note(["Inbound (typed d)", "parallel to and opposite the Attack Heading", `at the Wheel TAS ${formatKt(entry.wheelTasKt)} kt`]);
  path(P.inbound, C.inbound, { role: "inbound", width: 2.6, dasharray: "8 6", markerId: "wheel-entry-top-inbound", hover: inboundNote });

  // d: the abeam's distance to the Target, against R.
  const dimension = appendAlignedDimension(root, {
    from: P.target, to: P.abeam, color: C.reference, markerId: "wheel-entry-top-dim", offset: -24 * sign,
    title: "d", detail: `${formatNm(d)} NM ${rule.inward ? "≥" : "<"} R`, titleSize: SVG_DIAGRAM_STYLE_V0_1.font.dimensionTitlePx * textScale,
    detailSize: SVG_DIAGRAM_STYLE_V0_1.font.detailPx * textScale,
  });

  // The entry path by leg.
  if (p) {
    const joinColor = p.withinEntryG ? C.entry : C.over;
    path(P.firstTurn, C.entry, { role: "first-turn", width: 3.8, hover: note([`First Turn ${TURN_TEXT[p.firstTurn]}`, `${formatDeg(p.firstTurnDeg)}° at ${formatG(p.firstTurnG)} G · radius ${formatNm(entry.entryTurnRadiusNm)} NM`, `entry TAS ${formatKt(entry.tasKt)} kt`]) });
    if (lengthOf(P.leg) > 2) path(P.leg, C.entry, { role: "leg", width: 3.8, hover: note(["Leg", `${formatNm(p.legNm)} NM straight`]) });
    path(P.joinTurn, joinColor, { role: "join-turn", width: 3.8, markerId: P.onCircle.length < 2 ? "wheel-entry-top-wheel" : undefined, hover: note(["Join Turn (onto the Roll-in circle)", `${formatG(p.joinTurnG)} G · ${formatDeg(p.joinTurnDeg)}° · radius ${formatNm(p.joinTurnRadiusNm)} NM`, `Recommended G ${formatG(p.recommendedG)}${p.withinEntryG ? "" : ` (over the entry G ${formatG(entry.entryMaxG)})`}`]) });
    path(P.onCircle, C.wheel, { role: "on-circle", width: 3.8, markerId: "wheel-entry-top-wheel", hover: note(["On the Roll-in circle", `${formatDeg(p.joinBeforeRollInDeg)}° before the Roll-in Point`]) });
  }

  // Stations.
  const station = (point, color, key, radius, hover, fill = "#ffffff") => {
    root.append(svgNode("circle", { cx: point.x, cy: point.y, r: radius, fill, stroke: color, "stroke-width": 2.5, "data-entry-station": key }));
    if (hover) root.append(svgNode("circle", { cx: point.x, cy: point.y, r: Math.max(radius + 6, 11), fill: "#000000", "fill-opacity": 0, "data-hover-note": hover }));
  };
  // The Roll-in Point and its heading.
  const rp = entry.rollInPoint;
  const ahead = fit.project({ x: W.rollIn.x + 0.35 * rp.headingVector.xNm, y: W.rollIn.y + 0.35 * rp.headingVector.yNm });
  appendDirectedLine(root, P.rollIn, ahead, { color: C.roll, width: 3.2, markerEndId: "wheel-entry-top-roll", fromGap: 8 });
  station(P.rollIn, C.roll, "roll-in", 7, note(["Roll-in Point", `bearing ${formatDeg(rp.bearingDeg)}° · heading ${formatDeg(rp.headingDeg)}° (from the Attack Heading)`, `R ${formatNm(R)} NM`, p ? `${formatSec(p.timeSec)} s from the abeam` : null]));
  if (fromCsem) {
    const s0 = a.csemEndState;
    station(P.csemEnd, C.inbound, "csem-end", 5, note(["CSEM End", s0 ? `${formatFt(s0.altitudeMslFt)} ft · ${formatKt(s0.casKt)} KCAS · FPA ${formatDeg(s0.fpaDeg)}°` : null]), C.inbound);
  }
  if (p) {
    station(P.turnStart, C.entry, "join-turn-start", 4.5, note(["Join Turn start", `${formatG(p.joinTurnG)} G`]), C.entry);
    station(P.join, C.wheel, "join", 4.5, note(["Join (on the Roll-in circle)", `bearing ${formatDeg(p.joinBearingDeg)}° from the Target`]), C.wheel);
  }
  station(P.abeam, C.entry, "abeam", 7, note([
    fromCsem ? "Abeam — first after the CSEM (decision)" : "Abeam (decision)",
    `d ${formatNm(d)} NM ${rule.inward ? "≥" : "<"} R ${formatNm(R)} NM → ${rule.firstTurn} ${formatDeg(rule.firstTurnDeg)}°`,
    `Target ${a.targetSide === "RIGHT" ? "right" : "left"} · heading ${formatDeg(a.headingDeg)}° from the Attack Heading`,
    Number.isFinite(a.altitudeMslFt) ? `${formatFt(a.altitudeMslFt)} ft · ${formatKt(a.casKt)} KCAS · TAS ${formatKt(a.tasKt)} kt` : `TAS ${formatKt(a.tasKt)} kt`,
    fromCsem ? `${formatSec(a.timeFromCsemEndSec)} s after the CSEM End (${a.phase})` : null,
  ]));
  // The abeam heading.
  const abeamAhead = fit.project({ x: W.abeam.x + 0.3 * a.headingVector.xNm, y: W.abeam.y + 0.3 * a.headingVector.yNm });
  appendDirectedLine(root, P.abeam, abeamAhead, { color: C.entryText, width: 2, markerEndId: "wheel-entry-top-entry", fromGap: 8 });
  root.append(svgNode("circle", { cx: P.target.x, cy: P.target.y, r: 6, fill: C.target, stroke: "#ffffff", "stroke-width": 2, "data-entry-station": "target" }));
  root.append(svgNode("line", { x1: P.target.x - 10, y1: P.target.y, x2: P.target.x + 10, y2: P.target.y, stroke: C.target, "stroke-width": 2 }));
  root.append(svgNode("line", { x1: P.target.x, y1: P.target.y - 10, x2: P.target.x, y2: P.target.y + 10, stroke: C.target, "stroke-width": 2 }));
  root.append(svgNode("circle", { cx: P.target.x, cy: P.target.y, r: 12, fill: "#000000", "fill-opacity": 0, "data-hover-note": note(["Target", `R ${formatNm(R)} NM · d ${formatNm(d)} NM`]) }));

  // In-plot header.
  let y = 22;
  headerLines.forEach((line) => {
    y += headerSize * line.size * 1.25;
    root.append(svgNode("text", { x: 22, y, fill: line.color, "font-size": headerSize * line.size, "font-weight": line.weight, "data-top-view-role": "header" }, line.text));
    y += headerSize * line.size * 0.15;
  });

  // Labels.
  const labels = createSmartLabelLayout(root, { width: WIDTH, height: HEIGHT, labelPad: 8, pathPad: 6, charWidthEm: 0.7 });
  const headerWidth = Math.max(...headerLines.map((line) => line.text.length * headerSize * line.size * 0.56));
  labels.reserveRect({ x: 16, y: 16, w: headerWidth, h: headerBlockHeight - 8 });
  [P.abeam, P.rollIn, P.target].forEach((q) => labels.reservePoint(q, 11));
  if (P.csemEnd) labels.reservePoint(P.csemEnd, 8);
  const reserve = (points, pad = 6) => { for (let i = 1; i < points.length; i += 1) labels.reserveSegment(points[i - 1], points[i], pad); };
  reserve(P.wheelCircle, 3);
  reserve(P.inbound);
  reserve([P.axisFrom, P.axisTo], 3);
  reserve([P.target, P.rollIn], 3);
  if (dimension) { reserve([dimension.a, dimension.b], 4); labels.reservePoint(dimension.label, 18); }
  if (p) { reserve(P.firstTurn); reserve(P.leg); reserve(P.joinTurn); reserve(P.onCircle); labels.reservePoint(P.turnStart, 7); labels.reservePoint(P.join, 7); }
  const titleSize = SVG_DIAGRAM_STYLE_V0_1.font.lineTitlePx * textScale;
  const detailSize = SVG_DIAGRAM_STYLE_V0_1.font.detailPx * textScale;
  const stationSize = 12 * textScale;
  const mirror = sign < 0;
  const label = (point, text, labelOptions) => labels.append(point, text, {
    background: false,
    movable: options.movableLabels === true,
    fontSize: titleSize,
    detailFontSize: detailSize,
    leaderMarkerId: "wheel-entry-top-leader",
    ...labelOptions,
  });
  const overlay = appendAttackFrameOverlay(root, { project: fit.project, width: WIDTH, height: HEIGHT, attackHeadingDeg: options.attackHeadingDeg ?? 0, runIn: options.runIn ?? null, textScale, labels, label, markerId: "wheel-entry-top-runin" });

  label(P.target, "Target", { labelKey: "target", color: C.target, fontSize: stationSize, candidates: stationCandidates(["downLeft", "left", "downRight"], mirror) });
  label(P.abeam, fromCsem ? "Abeam (first after CSEM)" : "Abeam", { labelKey: "abeam", color: C.entryText, fontSize: stationSize, detail: Number.isFinite(a.altitudeMslFt) ? `${formatFt(a.altitudeMslFt)} ft · ${formatKt(a.casKt)} KCAS` : undefined, detailFontSize: stationSize * 0.92, candidates: outwardCandidates(P.target, P.abeam) });
  label(P.rollIn, "Roll-in Point", { labelKey: "roll-in", color: C.rollText, fontSize: stationSize, candidates: outwardCandidates(P.target, P.rollIn) });
  if (P.csemEnd) label(P.csemEnd, "CSEM End", { labelKey: "csem-end", color: C.inboundText, fontSize: stationSize, candidates: stationCandidates(["left", "downLeft", "upLeft"], mirror) });
  label(middleOf(P.inbound), fromCsem ? "Return" : "Inbound", { labelKey: "inbound", color: C.inboundText, detail: fromCsem ? `${formatG(a.returnTurnG)} G · ${formatSec(a.timeFromCsemEndSec)} s` : `d ${formatNm(d)} NM`, candidates: outwardCandidates(P.target, middleOf(P.inbound)) });
  const circleSpot = P.wheelCircle[Math.round(P.wheelCircle.length * 0.75) % P.wheelCircle.length];
  label(circleSpot, "Roll-in circle", { labelKey: "roll-in-circle", color: C.wheelText, detail: `R ${formatNm(R)} NM`, candidates: outwardCandidates(P.target, circleSpot) });
  if (p) {
    label(middleOf(P.firstTurn), `First Turn ${p.firstTurn} ${formatDeg(p.firstTurnDeg)}°`, { labelKey: "first-turn", color: C.entryText, detail: `${formatG(p.firstTurnG)} G`, candidates: outwardCandidates(P.target, middleOf(P.firstTurn)) });
    if (p.legNm > 0.05) label(middleOf(P.leg), "Leg", { labelKey: "leg", color: C.entryText, detail: `${formatNm(p.legNm)} NM`, candidates: outwardCandidates(P.target, middleOf(P.leg)) });
    label(middleOf(P.joinTurn), "Join Turn", { labelKey: "join-turn", color: p.withinEntryG ? C.entryText : C.overText, detail: `${formatG(p.joinTurnG)} G · ${formatDeg(p.joinTurnDeg)}°`, candidates: outwardCandidates(P.target, middleOf(P.joinTurn)) });
  }

  applyTextHalo(root);
  scopeSvgMarkerIds(svg, options.scope ?? "wheel-entry-top");
  overlay.placeLabel();
  const legend = manual ? WHEEL_ENTRY_TOP_VIEW_V0_1.manualLegend : WHEEL_ENTRY_TOP_VIEW_V0_1.legend;
  return {
    title,
    orientation: WHEEL_ENTRY_TOP_VIEW_V0_1.orientation,
    canvas: { width: WIDTH, height: HEIGHT },
    legend,
    manual,
    // The typed inbound d (NM, on the Wheel side) under a drawing x (view units).
    inboundAbeamNmAt: (x) => sign * ((x - origin.x) / pxPerNm),
  };
}
