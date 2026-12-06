// Wheel Design tab, Level Turn chart (owner 2026-11-30; restyled 2026-12-06, "그래프 모양도 POP UP에서 가져와", "마우스를
// 대면 조건들이 나타나야지", "휠로 사이즈 조절하지 말고 기존 top VIEW들 처럼"). Drawing only: every number is the Wheel
// Design BE's (`calculateWheelLevelTurnDesign`: the curves' points with Bank, G, turn rate and 360° time, the 5.5 G
// line, the reference radius and the TGP mask line); this module maps them to the chart and interpolates between the
// BE's points for the mouse reading.
//   The POP-UP Design chart look: white canvas, the title in the chart, a light grid, grey axis numbers, the curves in
//   the Design colours, and the mouse reading (a crosshair and a dark box with each condition at that radius).
//   Labels are Common smart labels (the 0.5 s long-press moves them); Text / Size / Reset are the Common view
//   toolbar's (no mouse-wheel zoom).
import { createSmartLabelLayout } from "../common/diagram/svg-smart-label-v0.1.mjs?v=0.1.5";

export const WHEEL_LEVEL_TURN_CHART_V0_1 = Object.freeze({
  id: "wheel-design-level-turn-chart-v0.1",
  version: "0.1.0",
  title: "Level Turn · Radius – Bank",
  canvas: Object.freeze({ width: 760, height: 440 }),
  colors: Object.freeze(["#2a78d6", "#e34948", "#1baf7a", "#eb6834", "#8e5bd6"]),
});

const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs = {}, text = null) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  if (text !== null) node.textContent = text;
  return node;
};
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const niceStep = (span, target) => {
  const raw = span / target;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
};
const fx = (v, digits) => (finite(v) ? v.toFixed(digits) : "-");
const speedText = (c) => (c.speedMode === "MACH" ? `M ${fx(c.speedValue, 2)}` : `${Math.round(c.speedValue)} kcas`);
const MASK = "#8e5bd6";
const INK = "#2e2d2a";
const MUTED = "#5f5e5a";
const GRID = "#ebeae6";

// Straight-line reading of the BE's curve points at a radius (null outside the curve).
function readAt(points, radiusNm) {
  if (!points?.length || radiusNm < points[0].radiusNm - 1e-9 || radiusNm > points.at(-1).radiusNm + 1e-9) return null;
  for (let i = 1; i < points.length; i += 1) {
    if (radiusNm <= points[i].radiusNm) {
      const a = points[i - 1];
      const b = points[i];
      const k = b.radiusNm === a.radiusNm ? 0 : (radiusNm - a.radiusNm) / (b.radiusNm - a.radiusNm);
      const mix = (key) => (finite(a[key]) && finite(b[key]) ? a[key] + (b[key] - a[key]) * k : null);
      return { bankAngleDeg: mix("bankAngleDeg"), loadFactorG: mix("loadFactorG"), turnRateDegSec: mix("turnRateDegSec"), turn360TimeSec: mix("turn360TimeSec") };
    }
  }
  return { ...points.at(-1) };
}

// out: the Level Turn answer; options: { textScale, movableLabels }.
export function renderWheelLevelTurnChart(svg, out, options = {}) {
  const { width: W, height: H } = WHEEL_LEVEL_TURN_CHART_V0_1.canvas;
  const ts = Math.max(0.5, Math.min(2, Number(options.textScale) || 1));
  const L = 50 + 8 * (ts - 1), R = 54 + 8 * (ts - 1), T = 40 * Math.max(1, ts * 0.9), B = 40 + 8 * (ts - 1);
  const pw = W - L - R;
  const ph = H - T - B;
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.style.aspectRatio = `${W} / ${H}`;
  svg.setAttribute("aria-label", WHEEL_LEVEL_TURN_CHART_V0_1.title);
  const [x0, x1] = out.radiusRangeNm;
  const y0 = 0;
  const y1 = 90;
  const X = (r) => L + ((r - x0) / (x1 - x0)) * pw;
  const Y = (b) => T + (1 - (b - y0) / (y1 - y0)) * ph;
  const root = svgEl("g", { "data-view": WHEEL_LEVEL_TURN_CHART_V0_1.id });
  svg.append(root);
  root.append(svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#ffffff" }));
  root.append(svgEl("text", { x: 10, y: 20 * Math.max(1, ts * 0.9), "font-size": 13 * ts, "font-weight": 700, fill: INK }, WHEEL_LEVEL_TURN_CHART_V0_1.title));
  root.append(svgEl("text", { x: W - 8, y: 20 * Math.max(1, ts * 0.9), "text-anchor": "end", "font-size": 10.5 * ts, fill: MUTED }, "Bank (°) · 오른쪽 축 G"));
  // Grid and axis numbers.
  const xs = niceStep(x1 - x0, 8);
  for (let r = Math.ceil(x0 / xs) * xs; r <= x1 + 1e-9; r += xs) {
    root.append(svgEl("line", { x1: X(r), x2: X(r), y1: T, y2: T + ph, stroke: GRID }));
    root.append(svgEl("text", { x: X(r), y: T + ph + 16 * ts, "text-anchor": "middle", "font-size": 10.5 * ts, fill: MUTED }, fx(r, xs < 1 ? 1 : 0)));
  }
  for (let b = 0; b <= 90 + 1e-9; b += 15) {
    root.append(svgEl("line", { x1: L, x2: L + pw, y1: Y(b), y2: Y(b), stroke: GRID }));
    root.append(svgEl("text", { x: L - 6, y: Y(b) + 4, "text-anchor": "end", "font-size": 10.5 * ts, fill: MUTED }, `${b}°`));
  }
  root.append(svgEl("text", { x: L + pw, y: H - 8, "text-anchor": "end", "font-size": 10.5 * ts, fill: MUTED }, "Radius (NM)"));
  for (const tick of out.gTicks) {
    root.append(svgEl("line", { x1: L + pw, x2: L + pw + 5, y1: Y(tick.bankAngleDeg), y2: Y(tick.bankAngleDeg), stroke: "#8a8983" }));
    root.append(svgEl("text", { x: L + pw + 8, y: Y(tick.bankAngleDeg) + 4, "font-size": 10.5 * ts, fill: MUTED }, `${fx(tick.loadFactorG, tick.loadFactorG % 1 ? 1 : 0)} G`));
  }
  root.append(svgEl("rect", { x: L, y: T, width: pw, height: ph, fill: "none", stroke: "#c9c7bf" }));
  const clipId = `wd-lt-clip-${Math.random().toString(36).slice(2, 8)}`;
  const clip = svgEl("clipPath", { id: clipId });
  clip.append(svgEl("rect", { x: L, y: T, width: pw, height: ph }));
  root.append(clip);
  const plot = svgEl("g", { "clip-path": `url(#${clipId})` });
  root.append(plot);
  const line = (points, attrs) => plot.append(svgEl("polyline", { fill: "none", points: points.map((p) => `${X(p.radiusNm).toFixed(1)},${Y(p.bankAngleDeg).toFixed(1)}`).join(" "), ...attrs }));
  // 5.5 G, the TGP mask, the reference radius.
  plot.append(svgEl("line", { x1: L, x2: L + pw, y1: Y(out.limits.bankAngleDeg), y2: Y(out.limits.bankAngleDeg), stroke: "#e34948", "stroke-width": 1.4, "stroke-dasharray": "6 4" }));
  if (out.mask) line(out.mask.curve, { stroke: MASK, "stroke-width": 1.8, "stroke-dasharray": "4 3" });
  plot.append(svgEl("line", { x1: X(out.referenceRadiusNm), x2: X(out.referenceRadiusNm), y1: T, y2: T + ph, stroke: "#8a8983", "stroke-dasharray": "2 4" }));
  // Curves and their points at the reference radius.
  const colors = WHEEL_LEVEL_TURN_CHART_V0_1.colors;
  out.conditions.forEach((c, i) => {
    const invalid = c.status !== "VALID";
    line(c.points, { stroke: colors[i], "stroke-width": 2.8, "stroke-linejoin": "round", "stroke-dasharray": invalid ? "6 4" : undefined, opacity: invalid ? 0.45 : 1, "data-condition": c.index });
    if (finite(c.reference.bankAngleDeg) && c.reference.bankAngleDeg <= 90) {
      plot.append(svgEl("circle", { cx: X(c.reference.radiusNm), cy: Y(c.reference.bankAngleDeg), r: 4.8, fill: colors[i], stroke: "#ffffff", "stroke-width": 1.5, opacity: c.reference.status === "VALID" ? 1 : 0.5 }));
    }
  });
  // Labels (movable with the long-press).
  const labels = createSmartLabelLayout(root, { width: W, height: H, labelPad: 6, pathPad: 5, charWidthEm: 0.62 });
  labels.reserveRect({ x: 0, y: 0, w: W, h: T - 4 });
  out.conditions.forEach((c) => { for (let k = 1; k < c.points.length; k += 4) labels.reserveSegment({ x: X(c.points[k - 1].radiusNm), y: Y(c.points[k - 1].bankAngleDeg) }, { x: X(c.points[k].radiusNm), y: Y(c.points[k].bankAngleDeg) }, 4); });
  const label = (point, text, opts) => labels.append(point, text, { background: false, movable: options.movableLabels !== false, fontSize: 11 * ts, detailFontSize: 10.5 * ts, ...opts });
  label({ x: L + pw - 60, y: Y(out.limits.bankAngleDeg) }, `${out.limits.loadFactorG} G`, { labelKey: "limit", color: "#c23b3a", detail: `Bank ${fx(out.limits.bankAngleDeg, 1)}°`, candidates: [{ dx: 0, dy: -8, anchor: "middle" }, { dx: 0, dy: 18, anchor: "middle" }] });
  label({ x: X(out.referenceRadiusNm), y: T + ph - 6 }, `R_ref ${fx(out.referenceRadiusNm, 2)} NM`, { labelKey: "rref", color: MUTED, candidates: [{ dx: 6, dy: -4, anchor: "start" }, { dx: -6, dy: -4, anchor: "end" }] });
  if (out.mask) {
    const m = out.mask.curve[Math.floor(out.mask.curve.length * 0.7)];
    label({ x: X(m.radiusNm), y: Y(m.bankAngleDeg) }, "TGP 가림", { labelKey: "mask", color: MASK, detail: `ε ${fx(out.mask.epsilonDeg, 1)}°`, candidates: [{ dx: 8, dy: -10, anchor: "start" }, { dx: 8, dy: 18, anchor: "start" }] });
  }
  out.conditions.forEach((c, i) => {
    const end = c.points.at(-1);
    if (!end) return;
    label({ x: X(end.radiusNm), y: Y(end.bankAngleDeg) }, `조건 ${c.index}`, { labelKey: `condition-${c.index}`, color: colors[i], detail: speedText(c), candidates: [{ dx: -6, dy: -10, anchor: "end" }, { dx: -6, dy: 16, anchor: "end" }, { dx: -40, dy: -24, anchor: "end" }] });
  });
  // The mouse reading.
  svg.__levelTurnRead = {
    L, T, pw, ph,
    radiusAt: (x) => x0 + ((x - L) / pw) * (x1 - x0),
    rows(radiusNm) {
      const rows = [{ text: `R ${fx(radiusNm, 2)} NM`, color: null }];
      out.conditions.forEach((c, i) => {
        const v = readAt(c.points, radiusNm);
        const head = `조건 ${c.index} · ${speedText(c)} @ ${Math.round(c.altitudeMslFt).toLocaleString("en-US")} ft`;
        if (!v) rows.push({ text: `${head}: ${radiusNm < c.minRadiusNm ? `5.5 G 초과 (Min R ${fx(c.minRadiusNm, 2)} NM)` : "-"}`, color: colors[i] });
        else rows.push({ text: `${head}: Bank ${fx(v.bankAngleDeg, 1)}° · ${fx(v.loadFactorG, 2)} G · ${fx(v.turnRateDegSec, 2)}°/s · 360° ${Math.round(v.turn360TimeSec)} s`, color: colors[i], cy: Y(v.bankAngleDeg) });
      });
      if (out.mask) {
        const m = readAt(out.mask.curve, radiusNm);
        if (m) rows.push({ text: `TGP 가림 한계 Bank ${fx(m.bankAngleDeg, 1)}° (위 = 가림)`, color: MASK, cy: Y(m.bankAngleDeg) });
      }
      return rows;
    },
  };
  return { canvas: { width: W, height: H } };
}

// The mouse reading on the chart: a crosshair and a dark box listing each condition at the pointer's radius
// (the POP-UP Design chart's reading). Installed once; it reads the last render.
export function installLevelTurnChartHover(svg) {
  if (svg.__levelTurnHover) return;
  svg.__levelTurnHover = true;
  const clear = () => svg.querySelector("[data-chart-hover]")?.remove();
  const move = (event) => {
    const read = svg.__levelTurnRead;
    if (!read || event.buttons) { clear(); return; }
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse());
    if (p.x < read.L || p.x > read.L + read.pw || p.y < read.T || p.y > read.T + read.ph) { clear(); return; }
    const rows = read.rows(read.radiusAt(p.x));
    clear();
    const box = svg.viewBox.baseVal;
    const unit = box && box.width ? box.width / Math.max(1, svg.getBoundingClientRect().width) : 1;
    const g = svgEl("g", { "data-chart-hover": "", "pointer-events": "none" });
    g.append(svgEl("line", { x1: p.x, x2: p.x, y1: read.T, y2: read.T + read.ph, stroke: INK, "stroke-width": 0.8 * unit, "stroke-dasharray": `${3 * unit} ${2 * unit}` }));
    for (const r of rows) if (finite(r.cy)) g.append(svgEl("circle", { cx: p.x, cy: r.cy, r: 3.6 * unit, fill: r.color, stroke: "#ffffff", "stroke-width": 1.2 * unit }));
    const fs = 11 * unit;
    const lh = fs * 1.3;
    const boxW = Math.max(...rows.map((r) => r.text.length)) * fs * 0.56 + 14 * unit;
    const boxH = rows.length * lh + 9 * unit;
    const right = p.x + boxW + 12 * unit <= read.L + read.pw;
    const bx = Math.max(4 * unit, Math.min((box?.width || read.L + read.pw) - boxW - 4 * unit, right ? p.x + 8 * unit : p.x - boxW - 8 * unit));
    const by = read.T + 4 * unit;
    g.append(svgEl("rect", { x: bx, y: by, width: boxW, height: boxH, rx: 5 * unit, fill: "#1f1f1e", opacity: 0.9 }));
    rows.forEach((r, i) => {
      const y = by + 5 * unit + lh * (i + 1) - lh * 0.28;
      if (r.color) g.append(svgEl("rect", { x: bx + 6 * unit, y: y - fs * 0.72, width: 7 * unit, height: 7 * unit, rx: 1.5 * unit, fill: r.color }));
      g.append(svgEl("text", { x: bx + (r.color ? 17 : 7) * unit, y, "font-size": fs, "font-weight": i ? 600 : 800, fill: i ? "#ffffff" : "#ffd27a" }, r.text));
    });
    svg.append(g);
  };
  svg.addEventListener("pointermove", move);
  svg.addEventListener("pointerleave", clear);
  svg.addEventListener("pointerdown", clear);
}
