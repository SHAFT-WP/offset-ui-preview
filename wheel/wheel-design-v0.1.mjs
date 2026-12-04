// Wheel page Design tab (owner 2026-11-30 / 2026-12-01; Wheel SPEC §21, page SPEC "Design tab").
//
// 1. Level Turn: speed conditions 1..5 (condition 1 LINKed to the Wheel tab's Initial Speed and Roll-in Altitude), the
//    Radius–Bank curves overlaid, the 5.5 G line, the reference radius (AUTO = the Wheel Radius) and the TGP masking
//    line (ε typed, blank = off); the table under the graph. Mouse wheel zooms (Shift: X only, Alt: Y only), drag pans,
//    double-click resets.
// 2. Roll-in entry (#1; owner 2026-12-03): the decision at the first abeam after the CSEM (#1's SEM, the Wheel-BOX
//    Return's Climb and Return Turn at the Return Turn G), or a typed inbound d (no CSEM, or chosen); the rule: 45°
//    toward the Target when d ≥ R, away inside, at the entry G (2 G); the join at the G it needs (the recommended G,
//    above 2 G a warning, above 4 G none). The path, the Return before the abeam and d against R are drawn; for the
//    typed d the regions over d are shaded and a click on the view sets d.
// Every number is the Wheel Design BE's (wheel-design-v0.1, in its Worker); this module only maps NM / degrees to the
// SVG and formats text. Nothing is saved.
const WORKER_URL = new URL("../AG/bombing/wheel-attack/wheel-design-worker-v0.1.mjs?v=0.1.3", import.meta.url);

export const WHEEL_DESIGN_UI_V0_1 = Object.freeze({ id: "wheel-design-ui-v0.1", version: "0.1.3" });

const COLORS = ["#2a78d6", "#e34948", "#1baf7a", "#eb6834", "#8e5bd6"];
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
    fallback ??= import("../AG/bombing/wheel-attack/wheel-design-worker-v0.1.mjs?v=0.1.3");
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
    view: null,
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
  const graph = svg("svg", { class: "wd-graph", viewBox: "0 0 760 420", role: "img", "aria-label": "Level Turn Radius Bank" });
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
    el("div", { class: "wd-shell" }, graph),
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
  const enView = svg("svg", { class: "wd-entry", viewBox: "0 0 760 560", role: "img", "aria-label": "Roll-in entry" });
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
    el("div", { class: "wd-shell" }, enView),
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
    state.view = null;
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

  // ---- Level Turn graph ----
  const G = { w: 760, h: 420, l: 52, r: 58, t: 16, b: 42 };
  const view = () => state.view ?? { x0: radiusRange()[0], x1: radiusRange()[1], y0: 0, y1: 90 };
  function drawLevelTurn() {
    const out = levelTurn;
    graph.replaceChildren();
    if (!out) return;
    const v = view();
    const X = (r) => G.l + ((r - v.x0) / (v.x1 - v.x0)) * (G.w - G.l - G.r);
    const Y = (b) => G.h - G.b - ((b - v.y0) / (v.y1 - v.y0)) * (G.h - G.t - G.b);
    const clip = svg("clipPath", { id: "wd-plot" });
    clip.append(svg("rect", { x: G.l, y: G.t, width: G.w - G.l - G.r, height: G.h - G.t - G.b }));
    const defs = svg("defs");
    defs.append(clip);
    graph.append(defs, svg("rect", { x: 0, y: 0, width: G.w, height: G.h, fill: "#fff" }));
    const grid = svg("g", { class: "wd-grid" });
    const xs = niceStep(v.x1 - v.x0, 8);
    for (let r = Math.ceil(v.x0 / xs) * xs; r <= v.x1 + 1e-9; r += xs) {
      grid.append(svg("line", { x1: X(r), x2: X(r), y1: G.t, y2: G.h - G.b }), svg("text", { x: X(r), y: G.h - G.b + 16, "text-anchor": "middle" }, fx(r, xs < 1 ? 1 : 0)));
    }
    const ys = niceStep(v.y1 - v.y0, 6);
    for (let b = Math.ceil(v.y0 / ys) * ys; b <= v.y1 + 1e-9; b += ys) {
      grid.append(svg("line", { x1: G.l, x2: G.w - G.r, y1: Y(b), y2: Y(b) }), svg("text", { x: G.l - 6, y: Y(b) + 4, "text-anchor": "end" }, fx(b, ys < 1 ? 1 : 0)));
    }
    grid.append(
      svg("text", { x: G.w - G.r, y: G.h - 6, "text-anchor": "end" }, "Radius (NM)"),
      svg("text", { x: 6, y: G.t + 10 }, "Bank (°)"),
      svg("text", { x: G.w - 4, y: G.t + 10, "text-anchor": "end" }, "G"),
    );
    for (const tick of out.gTicks) {
      if (tick.bankAngleDeg < v.y0 || tick.bankAngleDeg > v.y1) continue;
      grid.append(svg("line", { class: "wd-gtick", x1: G.w - G.r, x2: G.w - G.r + 5, y1: Y(tick.bankAngleDeg), y2: Y(tick.bankAngleDeg) }),
        svg("text", { x: G.w - G.r + 8, y: Y(tick.bankAngleDeg) + 4 }, fx(tick.loadFactorG, tick.loadFactorG % 1 ? 1 : 0)));
    }
    graph.append(grid);
    const plot = svg("g", { "clip-path": "url(#wd-plot)" });
    plot.append(svg("line", { class: "wd-limit", x1: G.l, x2: G.w - G.r, y1: Y(out.limits.bankAngleDeg), y2: Y(out.limits.bankAngleDeg) }));
    plot.append(svg("text", { class: "wd-limit-text", x: G.w - G.r - 4, y: Y(out.limits.bankAngleDeg) - 5, "text-anchor": "end" }, `${out.limits.loadFactorG} G · ${fx(out.limits.bankAngleDeg, 1)}°`));
    if (out.mask) {
      plot.append(svg("polyline", { class: "wd-mask", points: out.mask.curve.map((p) => `${X(p.radiusNm).toFixed(1)},${Y(p.bankAngleDeg).toFixed(1)}`).join(" ") }));
    }
    plot.append(svg("line", { class: "wd-ref", x1: X(out.referenceRadiusNm), x2: X(out.referenceRadiusNm), y1: G.t, y2: G.h - G.b }));
    plot.append(svg("text", { class: "wd-ref-text", x: X(out.referenceRadiusNm) + 4, y: G.h - G.b - 6 }, `R_ref ${fx(out.referenceRadiusNm, 2)}`));
    out.conditions.forEach((c, i) => {
      const color = COLORS[i];
      const line = svg("polyline", { class: "wd-curve", stroke: color, "data-status": c.status, points: c.points.map((p) => `${X(p.radiusNm).toFixed(1)},${Y(p.bankAngleDeg).toFixed(1)}`).join(" ") });
      line.append(svg("title", {}, `조건 ${c.index}: ${speedText(c)} @ ${fk(c.altitudeMslFt)} ft · TAS ${fk(c.tasKt)} kt`));
      plot.append(line);
      const dot = svg("circle", { cx: X(c.reference.radiusNm), cy: Y(c.reference.bankAngleDeg), r: 4.5, fill: color, "data-status": c.reference.status });
      dot.append(svg("title", {}, `조건 ${c.index}: R ${fx(c.reference.radiusNm, 2)} NM → Bank ${fx(c.reference.bankAngleDeg, 1)}° · ${fx(c.reference.loadFactorG, 2)} G`));
      plot.append(dot);
    });
    graph.append(plot, svg("rect", { class: "wd-frame", x: G.l, y: G.t, width: G.w - G.l - G.r, height: G.h - G.t - G.b }));
    drawTable(out);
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
  // Zoom / pan (linear mapping only).
  let drag = null;
  const toData = (event) => {
    const rect = graph.getBoundingClientRect();
    const sx = ((event.clientX - rect.left) / rect.width) * G.w;
    const sy = ((event.clientY - rect.top) / rect.height) * G.h;
    const v = view();
    return { r: v.x0 + ((sx - G.l) / (G.w - G.l - G.r)) * (v.x1 - v.x0), b: v.y0 + ((G.h - G.b - sy) / (G.h - G.t - G.b)) * (v.y1 - v.y0), sx, sy };
  };
  graph.addEventListener("wheel", (event) => {
    event.preventDefault();
    const p = toData(event);
    const v = view();
    const k = event.deltaY > 0 ? 1.15 : 1 / 1.15;
    const zx = !event.altKey;
    const zy = !event.shiftKey;
    state.view = {
      x0: zx ? p.r - (p.r - v.x0) * k : v.x0, x1: zx ? p.r + (v.x1 - p.r) * k : v.x1,
      y0: zy ? p.b - (p.b - v.y0) * k : v.y0, y1: zy ? p.b + (v.y1 - p.b) * k : v.y1,
    };
    drawLevelTurn();
  }, { passive: false });
  graph.addEventListener("pointerdown", (event) => { drag = { start: toData(event), v: { ...view() } }; graph.setPointerCapture(event.pointerId); });
  graph.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const rect = graph.getBoundingClientRect();
    const dx = (((event.clientX - rect.left) / rect.width) * G.w - drag.start.sx) / (G.w - G.l - G.r) * (drag.v.x1 - drag.v.x0);
    const dy = (((event.clientY - rect.top) / rect.height) * G.h - drag.start.sy) / (G.h - G.t - G.b) * (drag.v.y1 - drag.v.y0);
    state.view = { x0: drag.v.x0 - dx, x1: drag.v.x1 - dx, y0: drag.v.y0 + dy, y1: drag.v.y1 + dy };
    drawLevelTurn();
  });
  graph.addEventListener("pointerup", () => { drag = null; });
  graph.addEventListener("dblclick", () => { state.view = null; drawLevelTurn(); });

  // ---- Entry view ----
  let entryMap = null;
  const pts = (list) => list.map((p) => `${entryMap.X(p.xNm).toFixed(1)},${entryMap.Y(p.yNm).toFixed(1)}`).join(" ");
  // The complement of `intervals` (display x = side sign × d) within [left, right].
  function gapsOf(intervals, s, left, right) {
    const covered = intervals.map((iv) => [s * iv.fromNm, s * iv.toNm].sort((a, b) => a - b)).sort((p, q) => p[0] - q[0]);
    const gaps = [];
    let cursor = left;
    for (const [a, b] of covered) {
      if (a > cursor) gaps.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (cursor < right) gaps.push([cursor, right]);
    return gaps;
  }
  function drawEntry() {
    const out = entry;
    enView.replaceChildren();
    enSummary.replaceChildren();
    if (!out) return;
    const s = out.turnSideSign;
    const R = out.wheelRadiusNm;
    const a = out.abeam;
    const manual = a.source === "MANUAL" || a.fallback;
    const d = out.inboundAbeamNm;
    dField.dataset.off = String(!manual);
    rgField.dataset.off = String(a.source !== "SEM_RETURN");
    // Bounds: the Wheel, the abeam, the Return before it and the path, Attack Heading up.
    const shown = [...(out.path?.points ?? []), ...(a.returnPath ?? []), a.point, out.rollInPoint];
    const xsAll = [-R - 0.6, R + 0.6, ...shown.map((p) => p.xNm)];
    const ysAll = [-R - 0.8, Math.max(R + 0.6, 2.6), ...shown.map((p) => p.yNm)];
    const W = 760;
    const H = 560;
    const pad = 28;
    const xMin = Math.min(...xsAll) - 0.3;
    const xMax = Math.max(...xsAll) + 0.3;
    const yMin = Math.min(...ysAll) - 0.2;
    const yMax = Math.max(...ysAll) + 0.2;
    const k = Math.min((W - 2 * pad) / (xMax - xMin), (H - 2 * pad - 20) / (yMax - yMin));
    const ox = (W - k * (xMax - xMin)) / 2 - k * xMin;
    const oy = pad + 20 + k * yMax;
    const X = (x) => ox + k * x;
    const Y = (y) => oy - k * y;
    entryMap = { k, ox, oy, s, X, Y, manual };
    enView.append(svg("rect", { x: 0, y: 0, width: W, height: H, fill: "#fff" }));
    // The typed inbound: the regions over d (beyond the maximum G: none; between the entry G and it: more G).
    if (manual && out.feasibleIntervals && out.comfortIntervals) {
      const left = (0 - ox) / k;
      const right = (W - ox) / k;
      for (const [x0, x1] of gapsOf(out.comfortIntervals, s, left, right)) enView.append(svg("rect", { class: "wd-extra-g", x: X(x0), y: 0, width: Math.max(0, X(x1) - X(x0)), height: H }));
      for (const [x0, x1] of gapsOf(out.feasibleIntervals, s, left, right)) enView.append(svg("rect", { class: "wd-impossible", x: X(x0), y: 0, width: Math.max(0, X(x1) - X(x0)), height: H }));
    }
    enView.append(
      svg("line", { class: "wd-axis", x1: X(0), x2: X(0), y1: 0, y2: H }),
      svg("text", { class: "wd-label", x: X(0) + 6, y: 16 }, "Attack Heading ↑"),
      svg("polyline", { class: "wd-wheel", points: pts(out.wheelPoints) }),
      // R on the side away from the turn (the path keeps to the turn side).
      svg("text", { class: "wd-label wd-wheel-text", x: X(out.wheelPoints[108].xNm) - s * 6, y: Y(out.wheelPoints[108].yNm) - 6, "text-anchor": s > 0 ? "end" : "start" }, `R ${fx(R, 2)} NM`),
    );
    // Before the abeam: the Return from the CSEM End, or the typed inbound.
    if (a.returnPath?.length) {
      enView.append(
        svg("polyline", { class: "wd-return", points: pts(a.returnPath) }),
        svg("circle", { class: "wd-csem", cx: X(a.csemEnd.xNm), cy: Y(a.csemEnd.yNm), r: 4.5 }),
        svg("text", { class: "wd-label", x: X(a.csemEnd.xNm) + 7, y: Y(a.csemEnd.yNm) + 4 }, "CSEM End"),
      );
    } else {
      enView.append(svg("line", { class: "wd-return", x1: X(a.point.xNm), x2: X(a.point.xNm), y1: 0, y2: Y(a.point.yNm) }));
    }
    // d against R: the line of sight at the abeam (the 3/9 line).
    enView.append(
      svg("line", { class: "wd-los", x1: X(0), y1: Y(0), x2: X(a.point.xNm), y2: Y(a.point.yNm) }),
      svg("text", { class: "wd-label wd-los-text", x: X(a.point.xNm / 2) + 6, y: Y(a.point.yNm / 2) - 6 }, `d ${fx(a.rangeNm, 2)} NM ${out.rule.inward ? "≥" : "<"} R`),
      svg("circle", { cx: X(0), cy: Y(0), r: 4, fill: "#1f1f1e" }),
      svg("text", { class: "wd-label", x: X(0) - 6, y: Y(0) + 16, "text-anchor": "end" }, "Target"),
    );
    if (out.path) {
      const p = out.path;
      enView.append(svg("polyline", { class: "wd-path", "data-extra": String(!p.withinEntryG), points: pts(p.points) }));
      enView.append(svg("circle", { class: "wd-turnstart", cx: X(p.turnStart.xNm), cy: Y(p.turnStart.yNm), r: 5 }));
      enView.append(svg("rect", { class: "wd-join", x: X(p.join.xNm) - 5, y: Y(p.join.yNm) - 5, width: 10, height: 10 }));
    }
    enView.append(
      svg("line", { class: "wd-heading", x1: X(a.point.xNm), y1: Y(a.point.yNm), x2: X(a.point.xNm) + 26 * a.headingVector.xNm, y2: Y(a.point.yNm) - 26 * a.headingVector.yNm }),
      svg("circle", { class: "wd-abeam-pt", cx: X(a.point.xNm), cy: Y(a.point.yNm), r: 6 }),
      svg("text", { class: "wd-label", x: X(a.point.xNm) + 9, y: Y(a.point.yNm) + 18 }, "abeam (결정)"),
    );
    const rp = out.rollInPoint;
    enView.append(
      svg("line", { class: "wd-heading", x1: X(rp.xNm), y1: Y(rp.yNm), x2: X(rp.xNm) + 26 * rp.headingVector.xNm, y2: Y(rp.yNm) - 26 * rp.headingVector.yNm }),
      svg("circle", { cx: X(rp.xNm), cy: Y(rp.yNm), r: 6, fill: "#1f1f1e" }),
      svg("text", { class: "wd-label", x: X(rp.xNm), y: Y(rp.yNm) + 22, "text-anchor": "middle" }, "Roll-in Point"),
      svg("text", { class: "wd-legend", x: 10, y: H - 8 }, `${manual ? "음영: 진입 불가 · 연한 음영: 진입 G 초과 (권장 G) · " : "회색 점선: CSEM 후 Return · "}● 합류 선회 시작 · ■ Roll-in 원 합류`),
    );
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
  enView.addEventListener("click", (event) => {
    if (!entryMap?.manual) return;
    const rect = enView.getBoundingClientRect();
    const sx = ((event.clientX - rect.left) / rect.width) * 760;
    const x = (sx - entryMap.ox) / entryMap.k;
    const d = Math.round(entryMap.s * x * 20) / 20;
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
