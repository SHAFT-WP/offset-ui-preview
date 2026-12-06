// Wheel page Design tab (owner 2026-11-30 / 2026-12-01; Wheel SPEC §21, page SPEC "Design tab").
//
// 1. Level Turn: speed conditions 1..5 (condition 1 LINKed to the Wheel tab's Initial Speed and Roll-in Altitude), the
//    Radius–Bank curves overlaid, the 5.5 G line, the reference radius (AUTO = the Wheel Radius) and the TGP masking
//    line (ε typed, blank = off); the table under the graph. The chart is wheel-design-level-turn-chart-v0.1 (the POP-UP
//    Design chart look, mouse reading; owner 2026-12-06).
// 2. Roll-in entry (#1; owner 2026-12-03): the decision at the first abeam after the CSEM (#1's SEM, the Wheel-BOX
//    Return's Climb and Return Turn at the Return Turn G), or a typed inbound d (no CSEM, or chosen); the rule: 45°
//    toward the Target when d ≥ R, away inside, at the entry G (2 G); the join at the G it needs (the recommended G,
//    above 2 G a warning, above 4 G none). The path, the Return before the abeam and d against R are drawn; for the
//    typed d the regions over d are shaded and a click on the view sets d. The picture is the Wheel-owned
//    `Wheel Entry #1 Top View` (wheel-entry-top-view-v0.1, the V2 Top View format; owner 2026-12-06).
// Both graphs (owner 2026-12-06, "휠로 사이즈 조절하지 말고 기존 top VIEW들 처럼 … 0.5초 누르면 손나와서 이동 그래프 사이즈랑 폰트
// 사이즈 조절하는 옵션"): the Common view toolbar (Text / Size / Reset) and PNG, labels moved by the 0.5 s long-press,
// no mouse-wheel zoom; the conditions under the pointer ("마우스를 대면 조건들이 나타나야지").
// Every number is the Wheel Design BE's (wheel-design-v0.1, in its Worker); this module only wires the views and
// formats text. Nothing is saved.
import { WHEEL_ENTRY_TOP_VIEW_V0_1, renderWheelEntryTopView, wheelEntryTopViewTitle } from "../AG/bombing/wheel-attack/view/wheel-entry-top-view-v0.1.mjs?v=0.1.0";
import { WHEEL_LEVEL_TURN_CHART_V0_1, installLevelTurnChartHover, renderWheelLevelTurnChart } from "./wheel-design-level-turn-chart-v0.1.mjs?v=0.1.0";
import { installSvgViewControls, svgViewControlsMarkup } from "../common/diagram/svg-view-controls-v0.1.mjs?v=0.1.0";
import { installSvgHoverNote } from "../common/diagram/svg-hover-note-v0.1.mjs?v=0.1.0";
import { installSvgLegend } from "../common/diagram/svg-legend-v0.1.mjs";
import { saveSvgAsPng } from "../common/diagram/svg-png-export-v0.1.mjs";

const WORKER_URL = new URL("../AG/bombing/wheel-attack/wheel-design-worker-v0.1.mjs?v=0.1.4", import.meta.url);

export const WHEEL_DESIGN_UI_V0_1 = Object.freeze({ id: "wheel-design-ui-v0.1", version: "0.1.4" });

const COLORS = WHEEL_LEVEL_TURN_CHART_V0_1.colors;
const MAX_CONDITIONS = 5;
const SVG_NS = "http://www.w3.org/2000/svg";
const FIRST_TURN_TEXT = { OUT: "바깥 (Target 반대쪽)", IN: "안쪽 (Target 쪽)", NONE: "없음" };
const SIDE_TEXT = { RIGHT: "오른쪽", LEFT: "왼쪽" };
const REASON_TEXT = { MAX_MACH_EXCEEDED: "Mach 0.95 초과", MAX_POSITIVE_LOAD_FACTOR_EXCEEDED: "5.5 G 초과" };

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
};
const svg = (tag, attrs = {}, text = null) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== null) node.textContent = text;
  return node;
};
const num = (v) => typeof v === "number" && Number.isFinite(v);
const fx = (v, digits) => (num(v) ? v.toFixed(digits) : "-");
const fk = (v) => (num(v) ? Math.round(v).toLocaleString("en-US") : "-");
const parse = (text) => {
  const t = String(text ?? "").trim();
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : NaN;
};
const niceStep = (span, target) => {
  const raw = span / target;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
};

// ---- Worker client (latest request per kind wins; in-thread when a Worker cannot start) ---------------------------------
function createClient() {
  let worker = null;
  let fallback = null;
  let seq = 0;
  const pending = new Map();
  try {
    worker = new Worker(WORKER_URL, { type: "module" });
    worker.onmessage = ({ data }) => {
      const p = pending.get(data.id);
      if (!p) return;
      pending.delete(data.id);
      if (data.ok) p.resolve(data.result);
      else p.reject(new Error(data.error));
    };
    worker.onerror = () => {
      worker = null;
      for (const [id, p] of pending) {
        pending.delete(id);
        run(p.kind, p.input).then(p.resolve, p.reject);
      }
    };
  } catch {
    worker = null;
  }
  async function run(kind, input) {
    if (worker) {
      const id = ++seq;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject, kind, input });
        worker.postMessage({ id, kind, input });
      });
    }
    fallback ??= import("../AG/bombing/wheel-attack/wheel-design-worker-v0.1.mjs?v=0.1.4");
    const { runWheelDesign } = await fallback;
    return runWheelDesign(kind, input);
  }
  return { run };
}

export function mountWheelDesign({ host, wheelUi }) {
  if (!host) return { activate() {}, deactivate() {} };
  const client = createClient();
  let active = false;
  const latest = { levelTurn: 0, entry: 0 };
  const state = {
    conditions: [{ speedValue: null, speedMode: "CAS", altitudeMslFt: null, linked: true }],
    refRadius: null,
    epsilon: 0,
    entry: { source: "SEM_RETURN", d: 1, firstTurn: 45, gEntry: 2, gMax: 4, returnG: 1.5 },
  };
  let levelTurn = null;
  let entry = null;
  let timer = null;

  // ---- markup ----
  const root = el("div", { class: "wheel-design" });
  const ltBlock = el("section", { class: "wd-block" });
  const ltHead = el("h3", { class: "wd-title", text: "Level Turn · Radius – Bank" });
  const condHost = el("div", { class: "wd-conditions" });
  const addBtn = el("button", { type: "button", class: "wd-btn", text: "+ 조건" });
  const clearBtn = el("button", { type: "button", class: "wd-btn", text: "지우기" });
  const refInput = el("input", { type: "text", inputmode: "decimal", placeholder: "AUTO", "aria-label": "Reference radius NM" });
  const epsInput = el("input", { type: "text", inputmode: "decimal", value: "0", "aria-label": "TGP epsilon deg" });
  const maskNote = el("span", { class: "wd-note" });
  const ltStatus = el("p", { class: "wd-status" });
  // A graph: the Common toolbar (Text / Size / Reset) and PNG, the shell and its svg (the Top Views' markup).
  const toolbar = (title) => {
    const actions = el("div", { class: "diagram-actions" });
    actions.innerHTML = svgViewControlsMarkup({ title });
    const png = el("button", { type: "button", class: "capture-button", text: "PNG" });
    actions.querySelector("[data-view-controls]").append(png);
    return { actions, png };
  };
  const graph = svg("svg", { viewBox: "0 0 760 440", role: "img", "aria-label": WHEEL_LEVEL_TURN_CHART_V0_1.title });
  const ltTools = toolbar(WHEEL_LEVEL_TURN_CHART_V0_1.title);
  const table = el("table", { class: "wd-table" });
  ltBlock.append(
    ltHead,
    condHost,
    el("div", { class: "wd-actions" }, addBtn, clearBtn),
    el("div", { class: "wd-row" },
      el("label", { class: "wd-field" }, el("span", { text: "기준 반경 R_ref (NM)" }), refInput),
      el("label", { class: "wd-field" }, el("span", { text: "TGP ε (°, 빈칸 = 끔)" }), epsInput),
      maskNote),
    ltStatus,
    ltTools.actions,
    el("div", { class: "top-view-shell wd-graph-shell" }, graph),
    el("div", { class: "wd-table-wrap" }, table),
  );

  const enBlock = el("section", { class: "wd-block" });
  const sourceSelect = el("select", { "aria-label": "Abeam source" },
    el("option", { value: "SEM_RETURN", text: "CSEM 후 첫 abeam (자동)" }),
    el("option", { value: "MANUAL", text: "입항 d 직접 입력" }));
  const dInput = el("input", { type: "text", inputmode: "decimal", value: "1.0", "aria-label": "Inbound abeam range NM" });
  const tInput = el("input", { type: "text", inputmode: "decimal", value: "45", "aria-label": "First turn deg" });
  const gInput = el("input", { type: "text", inputmode: "decimal", value: "2.0", "aria-label": "Entry G" });
  const gMaxInput = el("input", { type: "text", inputmode: "decimal", value: "4.0", "aria-label": "Join G max" });
  const rgInput = el("input", { type: "text", inputmode: "decimal", value: "1.5", "aria-label": "Return Turn G" });
  const dField = el("label", { class: "wd-field" }, el("span", { text: "입항 abeam 거리 d (NM)" }), dInput);
  const rgField = el("label", { class: "wd-field" }, el("span", { text: "Return Turn G (≤ 3)" }), rgInput);
  const enStatus = el("p", { class: "wd-status" });
  const enSummary = el("ul", { class: "wd-summary" });
  const enView = svg("svg", { viewBox: "0 0 900 700", role: "img", "aria-label": wheelEntryTopViewTitle({ aircraftNumber: 1 }) });
  const enLegend = svg("svg", { class: "diagram-legend-box", role: "img", "aria-label": `${wheelEntryTopViewTitle({ aircraftNumber: 1 })} legend` });
  const enTools = toolbar(wheelEntryTopViewTitle({ aircraftNumber: 1 }));
  enBlock.append(
    el("h3", { class: "wd-title", text: "Roll-in 진입 · CSEM 후 첫 abeam에서 결정 (#1)" }),
    el("p", { class: "wd-note", text: "CSEM 후 처음으로 Target이 3/9(L/R)에 올 때의 거리 d를 Roll-in 원 반경 R(= Wheel Radius)과 비교한다. d ≥ R이면 Target 쪽으로, d < R이면 반대쪽으로 45° 꺾고(진입 G), 직선 후 한 번의 선회로 Roll-in 원에 접선 합류, 원을 따라 Roll-in Point까지. 진입 G로 합류가 안 되면 필요한 G를 권장 G로 낸다 (최대 G까지). CSEM이 없으면(SEM End LEVEL) 입항 d(Attack Heading 반대로 평행)를 쓴다. 이 경로는 BDP 탭의 3D Profile과 HUD에 Roll-in 전 경로로 나온다 (진입 불가면 Wheel 180°)." }),
    el("div", { class: "wd-row" },
      el("label", { class: "wd-field" }, el("span", { text: "결정 위치" }), sourceSelect),
      rgField,
      dField),
    el("div", { class: "wd-row" },
      el("label", { class: "wd-field" }, el("span", { text: "첫 선회 (°)" }), tInput),
      el("label", { class: "wd-field" }, el("span", { text: "진입 G (첫 선회 · 권장 상한)" }), gInput),
      el("label", { class: "wd-field" }, el("span", { text: "합류 최대 G" }), gMaxInput)),
    enStatus,
    enSummary,
    el("h4", { class: "wd-subtitle", text: wheelEntryTopViewTitle({ aircraftNumber: 1 }) }),
    enTools.actions,
    el("div", { class: "top-view-shell wd-graph-shell" }, enView),
    enLegend,
  );
  root.append(ltBlock, enBlock);
  host.replaceChildren(root);

  // ---- inputs ----
  const leadValues = () => wheelUi.leadValues?.() ?? {};
  const leadResult = () => wheelUi.leadEntry?.()?.result ?? null;
  function syncLinked() {
    const v = leadValues();
    const c = state.conditions[0];
    if (c?.linked) {
      c.speedValue = num(v.initialSpeedValue) ? v.initialSpeedValue : 350;
      c.speedMode = v.initialSpeedMode === "MACH" ? "MACH" : "CAS";
      c.altitudeMslFt = num(v.rollInAltitudeMslFt) ? v.rollInAltitudeMslFt : 16000;
    }
  }
  function renderConditions() {
    condHost.replaceChildren(
      ...state.conditions.map((c, i) => {
        const speed = el("input", { type: "text", inputmode: "decimal", value: num(c.speedValue) ? String(c.speedValue) : "", "aria-label": `조건 ${i + 1} speed` });
        const unit = el("select", { "aria-label": `조건 ${i + 1} unit` }, el("option", { value: "CAS", text: "kcas" }), el("option", { value: "MACH", text: "Mach" }));
        unit.value = c.speedMode;
        const alt = el("input", { type: "text", inputmode: "decimal", value: num(c.altitudeMslFt) ? String(c.altitudeMslFt) : "", "aria-label": `조건 ${i + 1} altitude` });
        const edit = () => {
          c.linked = false;
          c.speedValue = parse(speed.value);
          c.speedMode = unit.value;
          c.altitudeMslFt = parse(alt.value);
          link?.setAttribute("aria-pressed", "false");
          schedule();
        };
        speed.addEventListener("input", edit);
        alt.addEventListener("input", edit);
        unit.addEventListener("change", edit);
        let link = null;
        if (i === 0) {
          link = el("button", { type: "button", class: "wd-btn wd-link", "aria-pressed": String(c.linked), title: "Wheel 탭 Initial Speed · Roll-in Altitude와 연결", text: "LINK" });
          link.addEventListener("click", () => {
            c.linked = true;
            syncLinked();
            renderConditions();
            schedule();
          });
        }
        const remove = el("button", { type: "button", class: "wd-btn wd-x", "aria-label": `조건 ${i + 1} 삭제`, text: "×" });
        remove.disabled = state.conditions.length === 1;
        remove.addEventListener("click", () => {
          state.conditions.splice(i, 1);
          renderConditions();
          schedule();
        });
        return el("div", { class: "wd-cond" },
          el("span", { class: "wd-swatch", style: `background:${COLORS[i]}` }),
          el("b", { text: `조건 ${i + 1}` }),
          speed, unit,
          el("span", { class: "wd-unit", text: "@" }), alt, el("span", { class: "wd-unit", text: "ft" }),
          ...(link ? [link] : []), remove);
      }),
    );
    addBtn.disabled = state.conditions.length >= MAX_CONDITIONS;
  }
  addBtn.addEventListener("click", () => {
    const last = state.conditions.at(-1);
    const step = last.speedMode === "MACH" ? 0.05 : 50;
    state.conditions.push({ speedValue: num(last.speedValue) ? Math.round((last.speedValue + step) * 100) / 100 : null, speedMode: last.speedMode, altitudeMslFt: last.altitudeMslFt, linked: false });
    renderConditions();
    schedule();
  });
  clearBtn.addEventListener("click", () => {
    state.conditions = [{ speedValue: null, speedMode: "CAS", altitudeMslFt: null, linked: true }];
    syncLinked();
    renderConditions();
    schedule();
  });
  refInput.addEventListener("input", () => { state.refRadius = parse(refInput.value); schedule(); });
  epsInput.addEventListener("input", () => { state.epsilon = parse(epsInput.value); schedule(); });
  sourceSelect.addEventListener("change", () => { state.entry.source = sourceSelect.value; schedule(); });
  dInput.addEventListener("input", () => { state.entry.d = parse(dInput.value); schedule(); });
  tInput.addEventListener("input", () => { state.entry.firstTurn = parse(tInput.value); schedule(); });
  gInput.addEventListener("input", () => { state.entry.gEntry = parse(gInput.value); schedule(); });
  gMaxInput.addEventListener("input", () => { state.entry.gMax = parse(gMaxInput.value); schedule(); });
  rgInput.addEventListener("input", () => { state.entry.returnG = parse(rgInput.value); schedule(); });

  // ---- requests ----
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(recalc, 150);
  }
  function radiusRange() {
    const R = leadResult()?.wheel?.radiusNm;
    return [0, Math.max(6, Math.ceil((num(R) ? R : 3) * 1.5))];
  }
  function recalc() {
    if (!active) return;
    syncLinked();
    const result = leadResult();
    const values = leadValues();
    const R = result?.wheel?.radiusNm;
    // Level Turn
    const bad = state.conditions.findIndex((c) => !(num(c.speedValue) && c.speedValue > 0 && num(c.altitudeMslFt)));
    const refRadius = num(state.refRadius) && state.refRadius > 0 ? state.refRadius : num(R) ? R : 3;
    refInput.placeholder = num(R) ? `AUTO ${R.toFixed(2)}` : "AUTO 3.00";
    const height = num(values.rollInAltitudeMslFt) && num(values.targetElevationMslFt) ? values.rollInAltitudeMslFt - values.targetElevationMslFt : null;
    maskNote.textContent = height === null ? "" : `h = Roll-in Altitude − Target = ${fk(height)} ft${num(state.epsilon) ? " · 보라 점선 위의 Bank = TGP 가림 (오른쪽 chin, 선회 쪽 ε)" : ""}`;
    if (bad >= 0 || Number.isNaN(state.refRadius) || Number.isNaN(state.epsilon)) {
      ltStatus.textContent = bad >= 0 ? `조건 ${bad + 1}: 속도와 고도를 넣으세요.` : "숫자를 확인하세요.";
      ltStatus.dataset.level = "warn";
    } else {
      const id = ++latest.levelTurn;
      const input = {
        conditions: state.conditions.map(({ speedValue, speedMode, altitudeMslFt }) => ({ speedValue, speedMode, altitudeMslFt })),
        radiusRangeNm: radiusRange(),
        referenceRadiusNm: refRadius,
        mask: num(state.epsilon) && height !== null ? { heightAboveTargetFt: height, epsilonDeg: state.epsilon } : null,
      };
      client.run("levelTurn", input).then(
        (out) => { if (id === latest.levelTurn) { levelTurn = out; ltStatus.textContent = ""; delete ltStatus.dataset.level; drawLevelTurn(); } },
        (error) => { if (id === latest.levelTurn) { ltStatus.textContent = error.message; ltStatus.dataset.level = "bad"; } },
      );
    }
    // Entry
    const e = state.entry;
    if (!result?.wheel || !result?.geometry?.stations?.rollInStart) {
      entry = null;
      enStatus.textContent = "Wheel 답이 없습니다 (Wheel 탭의 상태를 확인하세요).";
      enStatus.dataset.level = "bad";
      enSummary.replaceChildren();
      enView.replaceChildren();
      return;
    }
    if (!entryValid()) {
      enStatus.textContent = "d, 첫 선회(0–90°), 진입 G(> 1), 합류 최대 G(≥ 진입 G), Return Turn G(1–3)를 확인하세요.";
      enStatus.dataset.level = "warn";
      return;
    }
    const id = ++latest.entry;
    const key = entryKey();
    enStatus.textContent = "계산 중…";
    enStatus.dataset.level = "busy";
    client.run("entry", entryInput(result)).then(
      (out) => {
        if (id !== latest.entry) return;
        entry = out;
        drawEntry();
        keepApproach(result, key, out.approach);
      },
      (error) => { if (id === latest.entry) { enStatus.textContent = error.message; enStatus.dataset.level = "bad"; } },
    );
  }

  // ---- BDP 3D Profile / HUD path (owner 2026-12-01, "hud나 3d에 비행기 경로가 나타났으면") ----
  // The entry path of the inputs above (or the Wheel when it is impossible) for #1's current answer, calculated in the
  // Worker without the region scan when the Design tab has not done it; the BDP views redraw when it arrives.
  const entryKey = () => JSON.stringify(state.entry);
  const entryValid = () => {
    const e = state.entry;
    return [e.d, e.firstTurn, e.gEntry, e.gMax, e.returnG].every(num) && e.firstTurn >= 0 && e.firstTurn <= 90 && e.gEntry > 1 && e.gMax >= e.gEntry && e.returnG > 1 && e.returnG <= 3;
  };
  // #1's SEM as the BE reads it (the first abeam after a CSEM): its state, the last SEM path sample and the Release
  // station; the Roll-in Altitude from the Wheel tab.
  function semOf(result) {
    const sem = result.bombDelivery?.public?.sem;
    if (!sem) return null;
    return { status: sem.status, end: sem.end, endSample: result.bombDelivery.visualization?.semPathSamples?.at(-1) ?? null, release: result.geometry?.stations?.release ?? null };
  }
  function entryInput(result, region = true) {
    const e = state.entry;
    const alt = leadValues().rollInAltitudeMslFt;
    return {
      wheel: { radiusNm: result.wheel.radiusNm, rollInStart: result.geometry.stations.rollInStart, tasKt: result.wheel.wheelTasKt, turnSideSign: result.turnSideSign },
      abeamSource: e.source,
      inboundAbeamNm: e.d,
      sem: e.source === "SEM_RETURN" ? semOf(result) : null,
      rollInAltitudeMslFt: num(alt) ? alt : null,
      returnTurnG: e.returnG,
      firstTurnDeg: e.firstTurn,
      entryMaxG: e.gEntry,
      joinMaxG: e.gMax,
      region,
    };
  }
  const approachCache = { result: null, key: "", value: null, asked: null };
  function keepApproach(result, key, approach) {
    if (result !== leadResult() || key !== entryKey()) return;
    if (approachCache.result === result && approachCache.key === key && approachCache.value === approach) return;
    Object.assign(approachCache, { result, key, value: approach });
    wheelUi.refreshBdpViews?.();
  }
  function bdpApproach(result) {
    if (!result?.wheel || !result?.geometry?.stations?.rollInStart || !entryValid()) return null;
    const key = entryKey();
    if (approachCache.result === result && approachCache.key === key) return approachCache.value;
    const ask = `${key}`;
    if (approachCache.asked?.result !== result || approachCache.asked?.key !== ask) {
      approachCache.asked = { result, key: ask };
      client.run("entry", entryInput(result, false)).then((out) => keepApproach(result, ask, out.approach), () => {});
    }
    return null;
  }
  wheelUi.setBdpApproachSource?.(bdpApproach);

  // ---- Level Turn chart (wheel-design-level-turn-chart-v0.1) ----
  const pngName = (title) => `${title.replace(/[^A-Za-z0-9-]+/g, "_")}.png`;
  const ltControls = installSvgViewControls(graph, {
    controls: ltTools.actions,
    render: ({ textScale }) => (levelTurn ? renderWheelLevelTurnChart(graph, levelTurn, { textScale, movableLabels: true }) : null),
  });
  installLevelTurnChartHover(graph);
  ltTools.png.addEventListener("click", () => saveSvgAsPng(graph, pngName(WHEEL_LEVEL_TURN_CHART_V0_1.title), { scale: 2, background: "#ffffff" }));
  function drawLevelTurn() {
    if (!levelTurn) return;
    ltControls.redraw();
    drawTable(levelTurn);
  }
  const speedText = (c) => (c.speedMode === "MACH" ? `M ${fx(c.speedValue, 2)}` : `${fk(c.speedValue)} kcas`);
  function drawTable(out) {
    const head = ["조건", "속도", "고도 (ft)", "TAS (kt)", "Mach", "Bank @R_ref (°)", "G", "Turn Rate (°/s)", "360° (s)", "Min R @5.5 G (NM)", "TGP", "상태"];
    const opt = new Set([2, 3, 4, 7, 8]);
    const thead = el("thead", {}, el("tr", {}, ...head.map((h, i) => el("th", { class: opt.has(i) ? "wd-opt" : "", text: h }))));
    const tbody = el("tbody");
    out.conditions.forEach((c, i) => {
      const r = c.reference;
      const tgp = r.tgpMasked === null ? "-" : r.tgpMasked ? `MASK (> ${fx(r.tgpMaskLimitBankDeg, 1)}°)` : "OK";
      const status = r.status === "VALID" ? "VALID" : `INVALID · ${r.reasons.map((x) => REASON_TEXT[x] ?? x).join(", ")}`;
      const cells = [
        el("td", {}, el("span", { class: "wd-swatch", style: `background:${COLORS[i]}` }), ` 조건 ${c.index}`),
        speedText(c), fk(c.altitudeMslFt), fk(c.tasKt), fx(c.mach, 2), fx(r.bankAngleDeg, 1), fx(r.loadFactorG, 2), fx(r.turnRateDegSec, 2), fk(r.turn360TimeSec), fx(c.minRadiusNm, 2), tgp, status,
      ].map((v, j) => (v instanceof Node ? v : el("td", { class: opt.has(j) ? "wd-opt" : "", text: v })));
      const row = el("tr", { "data-status": r.status, "data-mask": String(r.tgpMasked === true) }, ...cells);
      tbody.append(row);
    });
    table.replaceChildren(thead, tbody);
  }
  // ---- Entry view (Wheel Entry #1 Top View) ----
  const enLegendItems = [...WHEEL_ENTRY_TOP_VIEW_V0_1.legend];
  const enLegendBox = installSvgLegend(enLegend, enLegendItems);
  let enRendered = null;
  const enControls = installSvgViewControls(enView, {
    controls: enTools.actions,
    render: ({ textScale }) => {
      if (!entry) return null;
      const result = leadResult();
      enRendered = renderWheelEntryTopView(enView, entry, { textScale, aircraftNumber: 1, attackHeadingDeg: result?.attackHeadingDeg ?? 0, runIn: wheelUi.runIn?.() ?? null, movableLabels: true, scope: "wheel-design-entry" });
      if (enLegendItems.length !== enRendered.legend.length || enLegendItems.some((item, k) => item !== enRendered.legend[k])) {
        enLegendItems.splice(0, enLegendItems.length, ...enRendered.legend);
        enLegendBox.render?.();
      }
      return enRendered;
    },
  });
  installSvgHoverNote(enView);
  enTools.png.addEventListener("click", () => saveSvgAsPng(enView, pngName(wheelEntryTopViewTitle({ aircraftNumber: 1 })), { scale: 2, background: "#ffffff" }));
  function drawEntry() {
    const out = entry;
    enSummary.replaceChildren();
    if (!out) return;
    const R = out.wheelRadiusNm;
    const a = out.abeam;
    const manual = a.source === "MANUAL" || a.fallback;
    const d = out.inboundAbeamNm;
    const rp = out.rollInPoint;
    dField.dataset.off = String(!manual);
    rgField.dataset.off = String(a.source !== "SEM_RETURN");
    enControls.redraw();
    enView.style.cursor = manual ? "crosshair" : "";
    // Text.
    const li = (text, level) => el("li", { text, ...(level ? { "data-level": level } : {}) });
    const p = out.path;
    const ruleText = `${out.rule.inward ? "d ≥ R" : "d < R"} → ${FIRST_TURN_TEXT[out.rule.firstTurn]} ${fk(out.rule.firstTurnDeg)}°`;
    if (p) {
      enStatus.textContent = `d ${fx(a.rangeNm, 2)} NM · R ${fx(R, 2)} NM → ${ruleText} · 권장 G ${fx(p.recommendedG, 1)}${p.withinEntryG ? "" : ` (진입 G ${fx(out.entryMaxG, 1)} 초과)`}`;
      enStatus.dataset.level = p.withinEntryG ? "ok" : "warn";
    } else {
      const need = num(out.minJoinGNeeded) ? `필요 G ${fx(out.minJoinGNeeded, 1)} > ${fx(out.joinMaxG, 1)} G` : "접선 합류 경로 없음";
      enStatus.textContent = `d ${fx(a.rangeNm, 2)} NM · R ${fx(R, 2)} NM → ${ruleText}: 진입 불가 (${need})`;
      enStatus.dataset.level = "bad";
    }
    if (a.fallback) enSummary.append(li(`CSEM 후 abeam 없음 (${a.reason}) → 입항 d ${fx(d, 2)} NM를 씁니다. Wheel 탭에서 SEM End를 CLIMB로 하면 CSEM 후 abeam에서 결정합니다.`, "warn"));
    if (a.source === "SEM_RETURN" && !a.fallback) {
      enSummary.append(li(`첫 abeam: CSEM End 후 ${fk(a.timeFromCsemEndSec)} s · ${a.phase} (Return Turn ${fx(a.returnTurnG, 1)} G) · ${fk(a.altitudeMslFt)} ft · ${fk(a.casKt)} kcas (TAS ${fk(a.tasKt)} kt) · heading 변화 ${fk(a.headingChangeDeg)}° · Target ${SIDE_TEXT[a.targetSide]}`));
    }
    if (p) {
      const first = p.firstTurn === "NONE" ? "첫 선회 없음" : `${FIRST_TURN_TEXT[p.firstTurn]} ${fk(p.firstTurnDeg)}° (${fx(p.firstTurnG, 1)} G)`;
      enSummary.append(li(`${first} → 직선 ${fx(p.legNm, 2)} NM → 합류 선회 ${fx(p.joinTurnG, 2)} G · ${fk(p.joinTurnDeg)}° → Roll-in Point 앞 ${fx(p.joinBeforeRollInDeg, 1)}°에서 원 합류 → abeam부터 ${fk(p.timeSec)} s`));
      enSummary.append(li(`권장 G ${fx(p.recommendedG, 1)} (합류 선회)${p.withinEntryG ? "" : ` — 진입 G ${fx(out.entryMaxG, 1)}로는 합류가 안 됩니다`}`, p.withinEntryG ? null : "warn"));
    }
    if (manual && out.feasibleIntervals) {
      const ivText = (list) => list.map((iv) => `${iv.openStart ? "≤ " : ""}${fx(iv.fromNm, 2)} – ${fx(iv.toNm, 2)}${iv.openEnd ? " 이상" : ""}`).join(", ") || "없음";
      enSummary.append(li(`입항 d 진입 가능: ${fx(out.entryMaxG, 1)} G 이내 ${ivText(out.comfortIntervals)} NM · ${fx(out.joinMaxG, 1)} G 이내 ${ivText(out.feasibleIntervals)} NM`));
    }
    enSummary.append(li(`Wheel R ${fx(R, 2)} NM · 진입 TAS ${fk(out.tasKt)} kt (Wheel ${fk(out.wheelTasKt)} kt) · ${fx(out.entryMaxG, 1)} G 선회 반경 ${fx(out.entryTurnRadiusNm, 2)} NM · Roll-in Point 방위 ${fx(rp.bearingDeg, 1)}°, heading ${fx(rp.headingDeg, 1)}°`));
  }
  // The typed inbound: a click sets d to the x under the pointer (not a label move or a pan).
  enView.addEventListener("click", (event) => {
    if (!enRendered?.manual || event.target?.closest?.("[data-movable-label]")) return;
    const matrix = enView.getScreenCTM();
    if (!matrix) return;
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const d = Math.round(enRendered.inboundAbeamNmAt(at.x) * 20) / 20;
    dInput.value = d.toFixed(2);
    state.entry.d = d;
    schedule();
  });

  renderConditions();
  wheelUi.onLead?.(() => {
    if (!active) return;
    const c = state.conditions[0];
    const before = c ? `${c.speedValue}|${c.speedMode}|${c.altitudeMslFt}` : "";
    syncLinked();
    if (c && before !== `${c.speedValue}|${c.speedMode}|${c.altitudeMslFt}` && !condHost.contains(document.activeElement)) renderConditions();
    schedule();
  });
  return {
    activate() {
      active = true;
      syncLinked();
      renderConditions();
      recalc();
    },
    deactivate() {
      active = false;
      clearTimeout(timer);
    },
    state: () => ({ levelTurn, entry }),
  };
}
