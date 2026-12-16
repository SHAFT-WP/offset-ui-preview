// Offset Design tab: the planning steps (owner 2026-11-23, "핍업 부분 뺀 나머지를 옮겨줘": the POP-UP planning steps of
// popup-design-steps-ui-v1.1 0.1.11 without the pop-up parts — no Popup Angle step, no Apex, no Approach-Pop).
// 1 BDP, 2 Offset conditions (the possible region on the Top View), 3 fine tuning. #1 only.
// Nothing new is computed here: every number is a readout of the page's last Offset Flight answer, or of the BE's
// region (offset-design-region-v1.1) and Fine tune (offset-fine-tune-v1.1).
//   Input links: each step's inputs are more copies of the page's own fields (the same data-key), so typing here is
//     typing there and every copy shows the one value.
//   확정 / 해제: each step turns its bundle of the page's existing LOCKs on or off by pressing the page's own LOCK
//     buttons: 1 Dive Angle; 2 VRP and one of Angle Off / Attack Heading (exclusive), with the Offset Angle / Action /
//     Approach Range LOCKs released so the BE solves them.
import { mirrorFieldControls, syncFieldControls } from "./shared/design-field-mirror-v1.1.mjs?v=1.1";
import { ANGLE_OFF_GRID, coarseFirst, regionBaseline, regionSummary } from "./AG/bombing/offset-bombing/offset-design-region-v1.1.mjs?v=1.1";
import { OFFSET_FINE_TUNE_V0_1, fineTuneBaseline } from "./AG/bombing/offset-bombing/offset-fine-tune-v1.1.mjs?v=1.1";
import { followerTimeBaseline, releaseFromPredecessorImpactSec } from "./AG/bombing/offset-bombing/offset-follower-time-v1.1.mjs?v=1.1";
import { attackPairing, pumpingPath } from "./AG/bombing/offset-bombing/offset-follower-pumping-v1.1.mjs?v=1.1";
import { OFFSET_DESIGN_VRP_MAP_V0_1, pinVrpMap, renderVrpMap } from "./offset-design-vrp-map-v1.1.mjs?v=1.1";
import { POPUP_DESIGN_TOPVIEW_V0_1, pinTopView, renderRegionTopView } from "./popup-design-topview-v1.1.mjs?v=1.1";
import { installSvgViewport } from "./common/diagram/svg-viewport-v1.1.mjs?v=1.1";

// 0.1.1 (owner 2026-11-23, "2번기 셋팅은 좀 다르다", S1): a #2 step after the three — the Formation, the attack side
// (and whether a cross-over is needed; the cross-over path itself is S2), the release time relative to #1's impact as
// a target (− = before the impact) with #1's Bomb TOF beside it, #2's Offset fields with their LOCKs (copies of the #2
// slot's fields), and "시간 맞추기" (offset-follower-time-v1.1: #2's Angle Off or its Roll-in position).
export const OFFSET_DESIGN_STEPS_UI_V0_1 = Object.freeze({ id: "offset-design-steps-ui-v1.1", version: "1.1" });
// 2026-12-16 (owner, "디자인 탭에서 #2에 오프셋 앵글오프 테이블이 없네"): step 5 opens with #2's Action Range × Angle Off map (5-1, the
// counterpart of step 3's VRP × Angle Off map: colour = #2's Offset Angle, a target Offset Angle line, a cell or a target
// button applies Action Range LOCK + Angle Off LOCK to #2), then its Top View (5-2).
// 0.1.18 (owner 2026-12-15): the Design tab holds the Element's #2 beside #1 — a #1 / #2 bar hides or shows each aircraft's
// steps (#2 only when the Flight has two or more; the choice is kept in this browser); #2's step is headed by its Angle Off
// possible region like #1's step 3; opening Design releases #2's Offset Angle LOCK, Angle #1 and Attack Heading LOCK once
// per page (the defaults; Echelon / Bracket still LOCKs the Attack Heading it types); a hand-picked time-matching knob with
// no solution goes on to #1's Angle Off and Dive Angle ("2번기 타이밍 맞출 때 해가 없으면 1번기 조건도 바꿔줘").
// 0.1.15 (owner 2026-11-28: "롤인 고도를 움직이는 이유는 해가 없는 상황을 극복하기 위한 것", "미세 튜닝으로 옮기는 것이 좋겠네",
// "approaching range에서 속도 유지하면서 상승하려면 한계가 클 것", "디자이너 빠져나가면 계산 중지"): step 2's "Roll-in 고도 변경
// 허용" is gone (with the VRP and the Offset Angle held it drew every Roll-in Point on the one Approach line); step 3 is
// the Roll-in Altitude held sweep only. The make-up is step 4's Fine tune target "Offset Angle" by the Roll-in Altitude,
// with a climb / descent limit (fpm, constant speed, Approach start → 3 s before the Roll-in; default +3,000 / −4,000).
// Leaving the Design tab stops the automatic calculations.
// 0.1.11 (owner 2026-11-24): #2 시간 맞추기 — "3초까지는 트래킹 타임을 먼저 줄이고 그다음에는 다이브를 바꾸되 유저가 입력을
// 새로 넣으면 그 기준으로 다시 계산", "dive는 #1처럼, 단 전체 다 50초과의 다이브 각도는 사용하지 않는다", "2초까지 줄여",
// "roll in 고도 변경 체크는 피치 값을 주고 (Roll-in고도 변경 피치, fpm) 그 위에 lock 버튼 … 디폴트는 lock". The order is
// #2 Angle Off → Offset Angle → Action Range → #2 Tracking Time (→ 3 s) → #2 Dive (Track 3 s, ≤ 50°) → #2 Tracking Time
// (3 → 2 s) → #1 Angle Off → #1 Dive (≤ 50°) → #2 Roll-in Altitude (only with its LOCK released). The baseline is the
// #2 Tracking Time / Dive the user typed: what the matcher typed is put back before the next run unless the user has
// typed a new value since. The Roll-in Altitude change shows its constant-speed climb / descent in fpm.
// 0.1.10 (owner 2026-11-24): "2초 라인의 범위를 연한 색으로 … 오프셋도 마찬가지" — with the Roll-in Altitude held, each step-3
// sweep point carries its Tracking Time 2 s point (offset-design-region-v1.1 0.2.2 regionTask, minTrack), drawn as a
// light band on the Top View; a point flown with less than 2 s of tracking is not part of the region (either mode).
// "왼쪽으로 오프셋했을 때, 롤인턴 방향이 반대인 경우(즉 왼쪽)는 roll in 가능영역이 아닌 것으로 처리해" — only the Roll-in side
// opposite the Offset turn (the side flown) is a possible region; a point on the other side is left out.

// The Top View's texts on the Offset page: the level is the Flight's status (there is no Approach-Pop).
const REGION_LABELS = Object.freeze({
  ok: "VALID", warn: "WARNING", okDot: "VALID 점", warnDot: "WARNING 점",
  footer: "R/L = Roll-in 방향 · INVALID / Approach < 0은 그리지 않음",
  pointTail: (p) => (Number.isFinite(p.approachSec) ? ` · Approach ${p.approachSec.toFixed(1)} s` : ""),
});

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
const one = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : "-");
const ft = (v) => (Number.isFinite(v) ? Math.round(v).toLocaleString("en-US") : "-");

// A picture with the common zoom (− / % / + / Fit; drag pans when zoomed), as on the POP-UP Design tab.
function zoomable(svg, width, height, { maxZoom = 4, lead = [] } = {}) {
  const button = (text, label) => el("button", { class: "capture-button design-zoom-button", type: "button", "aria-label": label, text });
  const out = button("−", "Zoom out"), size = button("100%", "Zoom 100%"), into = button("+", "Zoom in"), fit = button("Fit", "Fit");
  const bar = el("div", { class: "design-zoom-bar" }, ...lead, out, size, into, fit);
  const viewport = installSvgViewport(svg, {
    baseViewBox: { x: 0, y: 0, w: width, h: height },
    panOnlyWhenZoomed: true,
    buttonOnlyZoom: true,
    allowPageScrollWhenPanDisabled: true,
    maxZoom,
    maxZoomOut: 1,
    onViewBoxChange: (box) => {
      svg.__onView?.(box);
      const percent = Math.round((width / box.w) * 100);
      size.textContent = `${percent}%`;
      into.disabled = percent >= maxZoom * 100;
      out.disabled = percent <= 100;
    },
  });
  const step = (delta) => {
    const now = width / viewport.getViewBox().w;
    const next = Math.max(1, Math.min(maxZoom, Math.round((now + delta) * 100) / 100));
    viewport.zoomCenter(now / next);
  };
  into.addEventListener("click", () => step(0.5));
  out.addEventListener("click", () => step(-0.5));
  size.addEventListener("click", () => viewport.reset());
  fit.addEventListener("click", () => viewport.reset());
  svg.__viewport = viewport;
  return el("div", { class: "design-zoom" }, bar, svg);
}

// The fields linked into the Design tab: label, unit note.
const LINKS = Object.freeze({
  diveAngleDeg: ["Dive Angle (deg)", "강하각"],
  releaseAltitudeMslFt: ["Release Altitude (ft MSL)", "폭탄 투하 고도"],
  releaseSpeedKcas: ["Release Speed (kcas)", "투하 속도"],
  trackingTimeSec: ["Tracking Time (sec)", "Track Point → 투하 · Roll-in 고도와 짝"],
  rollInAltitudeMslFt: ["Roll-in Altitude (ft MSL)", "Roll-in 시작 고도 · Tracking Time과 짝"],
  vrpRangeNm: ["VRP Range (NM)", "Target → VRP"],
  angleOffDeg: ["Angle Off (deg)", "Run-In → Attack Heading"],
  attackHeadingDeg: ["Attack Heading (deg)", "Final attack axis"],
  offsetAngleDeg: ["Offset Angle (deg)", "Run-In → Approaching Heading"],
  actionRangeNm: ["Action Range (NM)", "Target → Action Point"],
  rollInG: ["Roll-in G (G)", "Roll-in"],
  offsetG: ["Offset G (G)", "Offset Turn"],
  gOnsetRateGSec: ["G Onset Rate (G/s)", "Roll-in · Offset"],
  offsetSpeedValue: ["Offset Speed", "Offset Turn"],
  initialSpeedValue: ["Initial Speed", "Roll-in start speed"],
  initialAltitudeMslFt: ["Initial Altitude (ft MSL)", "Roll-in start"],
});
// A linked field whose page field has a LOCK gets a Design LOCK that presses the page's and shows its state.
const LINK_LOCKS = Object.freeze({
  diveAngleDeg: "diveAngleDeg",
  rollInAltitudeMslFt: "rollInAltitudeMslFt",
  vrpRangeNm: "vrpReference",
  offsetG: "offsetG",
  offsetSpeedValue: "offsetSpeedValue",
  actionRangeNm: "actionRangeNm",
  offsetAngleDeg: "offsetAngleDeg",
});

// The page's own control (never a Design copy, never a follower's).
const mainOf = (selector, host) => [...document.querySelectorAll(selector)].find((node) => !host.contains(node) && !node.closest(".flight-slot")) ?? null;
const pressed = (button) => button?.getAttribute("aria-pressed") === "true";

export function mountOffsetDesignSteps({ host, offsetUi, regionPool = null, tunePool = null, mapPool = null, followerPool = null, followerMapPool = null }) {
  const root = el("section", { class: "design-wizard", "data-design-wizard": "" });
  const statusLine = el("p", { class: "design-graph-status", role: "status", text: "-" });
  const outs = new Map();
  const cards = {};
  const linkInputs = [];

  const lockButton = (name, label) => el("button", { class: "lock-button", type: "button", "data-design-lock": name, "aria-pressed": "false", "aria-label": `Lock ${label}`, text: "LOCK" });
  const linkLocks = []; // [button, page LOCK key]
  const link = (key, extra = {}) => {
    const [label, unit] = LINKS[key];
    if (!extra.lock && LINK_LOCKS[key]) {
      extra = { ...extra, lock: lockButton(key, label) };
      linkLocks.push([extra.lock, LINK_LOCKS[key]]);
    }
    const input = el("input", { "data-key": key, "data-design-link": "", type: "text", inputmode: "decimal", "aria-label": label });
    linkInputs.push(input);
    const title = extra.lock ? el("span", { class: "lock-title" }, el("span", { text: label }), extra.lock) : el("span", { text: label });
    return el("label", { class: "field" }, title, input, el("span", { class: "unit", text: unit }));
  };
  const readout = (key, label, unit = "") => {
    const out = el("output", { class: "readout", "data-design-out": key, text: "-" });
    outs.set(key, out);
    return el("div", { class: "field" }, el("span", { text: label }), out, el("span", { class: "unit", text: unit }));
  };
  const LAST = 4; // cards 1–3 have 확정 / 해제
  const card = (n, title, note, body, hint = "") => {
    const pill = el("span", { class: "design-step-pill", text: "미확정" });
    const confirm = el("button", { class: "btn", type: "button", "data-design-confirm": String(n), text: "확정" });
    const release = el("button", { class: "capture-button", type: "button", "data-design-release": String(n), text: "해제" });
    const node = el("details", { class: "design-step", "data-design-step": String(n), open: "" },
      el("summary", { class: "design-step-head" }, el("b", { class: "step", text: String(n) }), el("span", { class: "design-step-title", text: title }), ...(n < LAST ? [pill] : [])),
      el("p", { class: "flight-draft-note", text: note }),
      ...body,
      ...(n < LAST ? [el("div", { class: "design-graph-actions" }, confirm, release, ...(hint ? [el("span", { class: "design-confirm-hint", text: hint })] : []))] : []));
    cards[n] = { node, pill, confirm, release };
    return node;
  };
  const grid = (...nodes) => el("div", { class: "input-grid design-step-grid" }, ...nodes);
  const sub = (text) => el("h4", { class: "design-step-sub", text });

  const regionStatus = el("p", { class: "design-graph-status", role: "status", text: "Top View 가능 영역: Design 탭을 열면 계산합니다." });
  const regionNote = el("p", { class: "design-region-note", role: "status", text: "" });
  const topSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  topSvg.setAttribute("class", "design-steps-svg design-topview-svg");
  topSvg.setAttribute("data-design-topview", "");
  topSvg.setAttribute("role", "img");
  topSvg.setAttribute("aria-label", "Top View possible region");
  let topIpBottom = true;
  const ipBottomButton = el("button", { class: "capture-button view-toggle active", type: "button", "data-design-ip-bottom": "", "aria-pressed": "true", title: "Run-In (IP → Target) up; off = north up", text: "IP Bottom" });
  ipBottomButton.addEventListener("click", () => {
    topIpBottom = !topIpBottom;
    ipBottomButton.setAttribute("aria-pressed", String(topIpBottom));
    ipBottomButton.classList.toggle("active", topIpBottom);
    renderRegionStep(answer?.output?.aircraftResults?.[1]);
    renderFollowerRegion();
  });
  // Step 5 #2 Top View (owner 2026-11-25): its own IP Bottom button (the same setting as step 3's).
  const ipBottomButton2 = el("button", { class: "capture-button view-toggle active", type: "button", "aria-pressed": "true", title: "Run-In (IP → Target) up; off = north up", text: "IP Bottom" });
  ipBottomButton2.addEventListener("click", () => ipBottomButton.click());
  const followerSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  followerSvg.setAttribute("class", "design-steps-svg design-topview-svg");
  followerSvg.setAttribute("data-design-follower-topview", "");
  followerSvg.setAttribute("role", "img");
  followerSvg.setAttribute("aria-label", "Top View possible region of #2 with #1");
  const followerRegionStatus = el("p", { class: "design-graph-status", role: "status", "data-design-follower-region-status": "", text: "" });
  // Step 5-1: #2's Action Range × Angle Off map (owner 2026-12-16), the Offset Angle of every pair.
  const followerMapSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  followerMapSvg.setAttribute("class", "design-steps-svg design-vrp-map-svg");
  followerMapSvg.setAttribute("data-design-follower-map", "");
  followerMapSvg.setAttribute("role", "img");
  followerMapSvg.setAttribute("aria-label", "#2 Action Range by Angle Off map of the Offset Angle");
  const followerMapStatus = el("p", { class: "design-graph-status", role: "status", "data-design-follower-map-status": "", text: "#2 Action Range × Angle Off 지도: Design 탭을 열면 계산합니다." });
  const followerMapTargets = el("div", { class: "design-map-targets", "data-design-follower-map-targets": "" }, el("span", { class: "unit", text: "-" }));
  const followerTargetOa = el("input", { type: "text", inputmode: "decimal", "aria-label": "#2 목표 Offset Angle (deg)", "data-design-follower-target-oa": "" });
  let followerTargetEdited = false;
  // Step 2 (owner 2026-11-24): the Offset Angle wanted. Its Roll-in Altitude make-up is step 4's (0.1.15).
  const targetOa = el("input", { type: "text", inputmode: "decimal", "aria-label": "Offset Angle (deg)", "data-design-target-oa": "" });
  let targetEdited = false;
  // Step 3, the VRP × Angle Off map (owner 2026-11-24): the Offset Angle of every VRP / Angle Off pair, altitude held.
  const mapTargets = el("div", { class: "design-map-targets", "data-design-map-targets": "" }, el("span", { class: "unit", text: "-" }));
  const mapSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  mapSvg.setAttribute("class", "design-steps-svg design-vrp-map-svg");
  mapSvg.setAttribute("data-design-vrp-map", "");
  mapSvg.setAttribute("role", "img");
  mapSvg.setAttribute("aria-label", "VRP Range by Angle Off map of the Offset Angle");
  const mapStatus = el("p", { class: "design-graph-status", role: "status", "data-design-map-status": "", text: "VRP × Angle Off 지도: Design 탭을 열면 계산합니다." });
  // Step 3: the Angle Off to fly (applied with 확정).
  const pickAo = el("input", { type: "text", inputmode: "decimal", "aria-label": "Angle Off (deg)", "data-design-pick-ao": "" });
  const angleOffLock = lockButton("angleOffDeg", "Angle Off");
  const attackLock = lockButton("attackHeadingDeg", "Attack Heading");
  const fineTune = el("button", { class: "btn", type: "button", "data-design-fine-tune": "", text: "Fine tune" });
  const tuneTarget = el("select", { "aria-label": "Fine tune target", "data-design-tune-target": "" },
    el("option", { value: "approachSec", text: "Approach Time (s)" }),
    el("option", { value: "approachRangeNm", text: "Approach Range (NM)" }),
    el("option", { value: "rollInAltitudeMslFt", text: "Roll-in Alt (ft)" }),
    el("option", { value: "offsetAngleDeg", text: "Offset Angle (Roll-in 고도)" }));
  // 0.1.15: the Roll-in Altitude change limit (constant speed, Approach start → 3 s before the Roll-in). Design values.
  const climbLimit = el("input", { type: "text", inputmode: "decimal", "aria-label": "상승 한도 (fpm)", "data-design-climb-limit": "", value: String(OFFSET_FINE_TUNE_V0_1.defaultLimits.climbFpm) });
  const descentLimit = el("input", { type: "text", inputmode: "decimal", "aria-label": "하강 한도 (fpm)", "data-design-descent-limit": "", value: String(OFFSET_FINE_TUNE_V0_1.defaultLimits.descentFpm) });
  const tuneValue = el("input", { type: "text", inputmode: "decimal", "aria-label": "Fine tune value", "data-design-tune-value": "" });
  const tuneKnob = el("select", { "aria-label": "Fine tune knob", "data-design-tune-knob": "" },
    el("option", { value: "bdp", text: "BDP 쪽 (기본)" }),
    el("option", { value: "offset", text: "Offset Angle" }));
  const tuneStatus = el("p", { class: "design-graph-status", role: "status", "data-design-tune-status": "", text: "목표 하나를 골라 값을 고친 뒤 Fine tune을 누르세요." });
  const tuneField = (label, node, unit) => el("label", { class: "field" }, el("span", { text: label }), node, el("span", { class: "unit", text: unit }));

  // ---- #2 step: copies of the #2 slot's fields (data-flight-field) and LOCK / Angle #1 / Time #1 buttons ----
  const FOLLOWER = 2;
  let followerRegion = null; // step-5 #2 region: { signature, points, done, total, ms }
  const slotOf = () => document.querySelector(`.flight-slot[data-aircraft="${FOLLOWER}"]`);
  const followerMain = (key) => slotOf()?.querySelector(`[data-flight-field="${key}"]`) ?? null;
  const followerInputs = [];
  const followerButtons = [];
  const followerLink = (key, label, unit, lockKeys = []) => {
    const input = el("input", { "data-design-follower": key, type: "text", inputmode: "decimal", "aria-label": `#2 ${label}` });
    followerInputs.push(input);
    // Typing here types into the #2 slot's own field (its input / change events reach the page's follower handler).
    const forward = (type) => {
      const main = followerMain(key);
      if (!main) return;
      main.value = input.value;
      main.dispatchEvent(new Event(type, { bubbles: true }));
    };
    input.addEventListener("input", () => forward("input"));
    input.addEventListener("change", () => forward("change"));
    const buttons = lockKeys.map((lk) => {
      const b = el("button", { class: "lock-button", type: "button", "data-design-follower-lock": lk, "aria-pressed": "false", text: "LOCK" });
      b.addEventListener("click", (event) => { event.preventDefault(); run(async () => { const main = followerMain(lk); if (main) { const answered = nextAnswer(); main.click(); await settled(answered); } }); });
      followerButtons.push(b);
      return b;
    });
    const title = buttons.length ? el("span", { class: "lock-title" }, el("span", { text: label }), el("span", { class: "lock-group" }, ...buttons)) : el("span", { text: label });
    return el("label", { class: "field" }, title, input, el("span", { class: "unit", text: unit }));
  };
  const timeTarget = el("input", { type: "text", inputmode: "decimal", "aria-label": "#1 Impact 기준 #2 Release (s)", "data-design-time-target": "" });
  const timeKnob = el("select", { "aria-label": "시간 맞추는 쪽", "data-design-time-knob": "" },
    el("option", { value: "auto", text: "자동 (아래 순서대로)" }),
    el("option", { value: "angleOffTime", text: "추천: #2 Angle Off (TIME #1 켜고 Offset 조건 계산)" }),
    el("option", { value: "angleOff", text: "#2 Angle Off" }),
    el("option", { value: "offsetAngle", text: "Roll-in 위치: #2 Offset Angle" }),
    el("option", { value: "actionRange", text: "Roll-in 위치: #2 Action Range" }),
    el("option", { value: "trackingTime", text: "#2 Tracking Time (입력값 → 3 s)" }),
    el("option", { value: "followerDive", text: "#2 Dive Angle (Track 3 s, 50° 이하)" }),
    el("option", { value: "trackingTimeMin", text: "#2 Tracking Time (3 → 2 s)" }),
    el("option", { value: "leadAngleOff", text: "해가 없을 때: #1 Angle Off" }),
    el("option", { value: "leadDive", text: "해가 없을 때: #1 Dive Angle (50° 이하)" }),
    el("option", { value: "rollInAltitude", text: "그래도 없을 때: #2 Roll-in Altitude (LOCK 해제 시)" }),
    el("option", { value: "formationDistance", text: "마지막: #2 Formation 거리" }),
    el("option", { value: "formationBearing", text: "마지막: #2 Formation 각도" }));
  // Roll-in 고도 변경 (0.1.11): LOCK (default) = the matcher never changes #2's Roll-in Altitude; released, it may, and
  // the field shows the climb / descent it needs (fpm, constant speed, Approach start → 3 s before the Roll-in).
  const altLock = el("button", { class: "lock-button active", type: "button", "data-design-alt-change-lock": "", "aria-pressed": "true", "aria-label": "Lock Roll-in 고도 변경", text: "LOCKED" });
  const altPitch = el("input", { type: "text", readonly: "", "aria-label": "Roll-in 고도 변경 피치 (fpm)", "data-design-alt-change-fpm": "", placeholder: "-" });
  const timeButton = el("button", { class: "btn", type: "button", "data-design-time-solve": "", text: "시간 맞추기" });
  const timeStatus = el("p", { class: "design-graph-status", role: "status", "data-design-time-status": "", text: "목표 시간을 넣고 시간 맞추기를 누르세요. − = #1 Impact 전." });
  const pumpG = el("input", { type: "text", inputmode: "decimal", "aria-label": "Pumping G", "data-design-pump-g": "", value: "4" });
  const pumpButton = el("button", { class: "btn", type: "button", "data-design-pump-apply": "", text: "Pumping 적용" });
  const pumpStatus = el("p", { class: "design-graph-status", role: "status", "data-design-pump-status": "", text: "" });
  // Step 5 first choice (owner 2026-11-29, "a로 하자" / "어차피 1번기가 결정이 되었으니까 2번기도 된다"): Echelon / Bracket
  // is chosen first; with #1's Roll-in side known it decides #2's L / R, typed as #2's Attack Heading on that side of
  // the Run-In (Attack Heading LOCK), so the pumping, the #2 Top View and the time matching all work on that side.
  const leadSideSelect = el("select", { "aria-label": "#1 Roll-in 방향 (Left / Right)", "data-design-lead-side": "" },
    el("option", { value: "LEFT", text: "Left" }),
    el("option", { value: "RIGHT", text: "Right" }));
  const leadSideStatus = el("p", { class: "design-graph-status", role: "status", "data-design-lead-side-status": "", text: "" });
  const pairSelect = el("select", { "aria-label": "#2 공격방향 (Echelon / Bracket)", "data-design-pairing": "" },
    el("option", { value: "ECHELON", text: "Echelon (#1과 같은 방향)" }),
    el("option", { value: "BRACKET", text: "Bracket (#1과 반대 방향)" }));
  const pairStatus = el("p", { class: "design-graph-status", role: "status", "data-design-pairing-status": "", text: "" });
  const followerCard = card(5, "#2 설정", "2번기는 포메이션부터 봅니다. 공격방향(L/R)은 #1과 같으면 Echelon, 반대면 Bracket. 공격방향이 포메이션 쪽과 다르면 pumping: 공격 쪽으로 90° 선회, Run-In을 가로질러 리더 꼬리 뒤를 지날 때 반대로 90° 선회 (기본 4G, #2 Offset 속도). Pumping 적용은 끝난 위치를 #2 Formation에 넣습니다. 시간차 = #1 폭탄 Impact 기준 #2 Release 시간 (− = Impact 전 몇 초). 시간 맞추기는 #2의 Angle Off, 또는 Offset 조건(Offset Angle / Action Range, Angle Off는 그대로)으로 Roll-in 위치를 옮겨 맞춥니다.", [
    // #2 BDP (owner 2026-11-28, "넘버2도 bdp있어야 할 것"): #2's own BDP inputs (its slot's fields, LOCKs shared) and results.
    sub("#2 공격방향 (먼저 고르기)"),
    grid(tuneField("Echelon / Bracket", pairSelect, "#1 방향 기준으로 #2 L/R이 정해집니다"), readout("attackSide2", "공격방향 #2", "결과 · Roll-in 방향 L/R")),
    pairStatus,
    sub("#2 BDP (폭탄 투하 조건)"),
    grid(followerLink("diveAngleDeg", "Dive Angle (deg)", "#2 강하각", ["diveAngleLocked"]),
      followerLink("releaseAltitudeMslFt", "Release Altitude (ft MSL)", "#2 폭탄 투하 고도"),
      followerLink("releaseSpeedKcas", "Release Speed (kcas)", "#2 투하 속도")),
    grid(followerLink("trackingTimeSec", "Tracking Time (sec)", "#2 · Roll-in 고도와 짝"),
      followerLink("rollInAltitudeMslFt", "Roll-in Altitude (ft MSL)", "#2 · Tracking Time과 짝", ["rollInAltitudeLocked"]),
      readout("map2", "MAP #2 (NM)", "Roll-in 지점 ~ 표적 거리"), readout("minAlt2", "MINALT #2 (ft MSL)", "회복 최저 고도")),
    sub("#2 Formation · Pumping"),
    grid(readout("formation2", "Formation #2", "#1 기준 · L/R · 각도 · 거리"), readout("crossover2", "Pumping", "포메이션 쪽 ≠ 공격방향")),
    grid(tuneField("Pumping G (G)", pumpG, "기본 4G · 수평 선회"), readout("pumpPath", "Pumping 경로", "선회반경 · 직선 · 시간"), readout("pumpEnd", "Pumping 후 #2", "공격 쪽 · 각도 · 거리")),
    el("div", { class: "design-graph-actions" }, pumpButton),
    pumpStatus,
    sub("5-1 #2 Action Range × Angle Off 지도"),
    el("p", { class: "flight-draft-note", text: "칸 색 = #2 Offset Angle (진할수록 큼) · 빨간 점 = 목표 Offset Angle이 나오는 곳 · 테두리 원 = 지금 값 · 칸이나 아래 버튼을 누르면 #2에 적용 (Action Range LOCK + Angle Off LOCK, Angle #1 · Time #1 해제) · #2의 다른 조건은 그대로" }),
    followerMapStatus,
    el("div", { class: "design-steps-shell" }, zoomable(followerMapSvg, OFFSET_DESIGN_VRP_MAP_V0_1.canvas.width, OFFSET_DESIGN_VRP_MAP_V0_1.canvas.height)),
    grid(tuneField("#2 목표 Offset Angle (deg)", followerTargetOa, "기본 = 지금 #2 값 · 빨간 점이 이 값을 따라갑니다")),
    el("div", { class: "field" }, el("span", { text: "목표 Offset Angle이 되는 #2 Action Range / Angle Off (누르면 적용)" }), followerMapTargets),
    sub("5-2 #2 Angle Off 가용 범위 (Top View · 회색 = #1)"),
    followerRegionStatus,
    el("div", { class: "design-steps-shell" }, zoomable(followerSvg, POPUP_DESIGN_TOPVIEW_V0_1.canvas.width, POPUP_DESIGN_TOPVIEW_V0_1.canvas.height, { lead: [ipBottomButton2] })),
    grid(readout("regionAo2", "#2 가능 Angle Off", "VALID · WARNING"), readout("regionAtk2", "#2 가능 Attack Heading", "VALID · WARNING"), readout("regionTime2", "#1 Impact → #2 Release 범위 (s)", "− = Impact 전")),
    grid(readout("release2", "#1 Impact → #2 Release (s)", "현재 · − = Impact 전"), readout("tof1", "#1 Bomb TOF (s)", "참고")),
    grid(followerLink("offsetAngleDeg", "Offset Angle (deg)", "#2", ["offsetAngleLocked", "sameAngleAsLead"]),
      followerLink("angleOffDeg", "Angle-Off (deg)", "#2", ["angleOffLocked"]),
      followerLink("attackHeadingDeg", "Attack Heading (deg)", "#2", ["attackHeadingLocked"]),
      followerLink("actionRangeNm", "Action Range (NM)", "#2", ["actionRangeLocked", "sameTimeAsLead"]),
      followerLink("approachRangeNm", "Approach Range (NM)", "#2 · Roll-in 위치", ["approachRangeLocked"])),
    grid(tuneField("목표: #1 Impact 기준 Release (s)", timeTarget, "− = Impact 전"), tuneField("맞추는 쪽", timeKnob, "자동: TIME #1 + #2 Angle Off → #2 → Track 3 s → Dive → Track 2 s → #1 → #2 고도 → Formation"),
      el("label", { class: "field" }, el("span", { class: "lock-title" }, el("span", { text: "Roll-in 고도 변경 피치 (fpm)" }), altLock), altPitch, el("span", { class: "unit", text: "LOCK = 고도 안 바꿈 · 풀면 #2 고도도 써서 맞춤" }))),
    el("div", { class: "design-graph-actions" }, timeButton),
    timeStatus,
  ]);

  root.append(
    el("h3", { class: "design-steps-title", text: "단계별 플래닝 (#1)" }),
    statusLine,
    // Step 1 (owner 2026-11-25, "디자인의 첫번 째 탭이 이해가 안되"): inputs and results in two rows, the Tracking Time /
    // Roll-in Altitude pair said once, Korean captions, what 확정 does beside the button.
    card(1, "BDP (폭탄 투하 조건)", "폭탄을 어떻게 떨굴지 정해서, Roll-in을 어디서 시작해야 하는지 구합니다. 입력 탭의 BDP Profile과 같은 값입니다.", [
      sub("투하 조건 (입력)"),
      grid(link("diveAngleDeg"), link("releaseAltitudeMslFt"), link("releaseSpeedKcas")),
      el("p", { class: "flight-draft-note", text: "Tracking Time과 Roll-in Altitude는 둘 중 하나만 정하면 나머지는 자동으로 계산됩니다." }),
      grid(link("trackingTimeSec"), link("rollInAltitudeMslFt")),
      sub("결과"),
      grid(readout("map", "MAP (NM)", "Roll-in 지점 ~ 표적 거리"), readout("minAlt", "MINALT (ft MSL)", "회복 최저 고도")),
    ], "확정하면 Dive Angle이 LOCK되어 다음 단계에서 바뀌지 않습니다."),
    card(2, "Offset 조건", "VRP와 Offset Angle을 정합니다. 지금 Roll-in 고도로 그 Offset Angle이 나오는 Angle Off를 3단계에서 찾고, 해가 없거나 조금 어긋나면 4단계 미세튜닝에서 Roll-in 고도로 메이크업합니다(상승·하강 한도 안에서). 확정 = VRP LOCK.", [
      grid(readout("reference", "Reference", "VRP / VIP"), link("vrpRangeNm"),
        tuneField("Offset Angle (deg)", targetOa, "Run-In → Approaching Heading · 목표")),
      grid(tuneField("#1 Roll-in 방향", leadSideSelect, "Run-In 기준 L/R (방위) · 고르면 #1 Attack Heading이 그쪽으로")),
      leadSideStatus,
    ]),
    // Step 3 (owner 2026-11-25): a short note, the map (3-1) and the Top View (3-2) under their own headings, the target
    // crossings as buttons that apply.
    card(3, "Angle Off 가용 범위", "3-1 지도에서 VRP와 Angle Off를 고르고, 3-2 Top View에서 그 결과를 확인합니다.", [
      sub("3-1 VRP × Angle Off 지도"),
      el("p", { class: "flight-draft-note", text: "칸 색 = Offset Angle (진할수록 큼) · 빨간 점 = 목표 Offset Angle이 나오는 곳 · 테두리 원 = 지금 값 · 칸이나 아래 버튼을 누르면 적용" }),
      mapStatus,
      el("div", { class: "design-steps-shell" }, zoomable(mapSvg, OFFSET_DESIGN_VRP_MAP_V0_1.canvas.width, OFFSET_DESIGN_VRP_MAP_V0_1.canvas.height)),
      el("div", { class: "field" }, el("span", { text: "목표 Offset Angle이 되는 VRP / Angle Off (누르면 적용)" }), mapTargets),
      sub("3-2 Top View (현재 VRP의 가능 영역)"),
      regionStatus,
      el("div", { class: "design-steps-shell" }, zoomable(topSvg, POPUP_DESIGN_TOPVIEW_V0_1.canvas.width, POPUP_DESIGN_TOPVIEW_V0_1.canvas.height, { lead: [ipBottomButton] })),
      grid(readout("regionAo", "가능 Angle Off", "VALID · WARNING (VALID만)"), readout("regionAtk", "가능 Attack Heading", "VALID · WARNING")),
      regionNote,
      grid(el("label", { class: "field" }, el("span", { class: "lock-title" }, el("span", { text: "Angle Off (deg)" }), angleOffLock), pickAo, el("span", { class: "unit", text: "가능 범위 안에서 고르기 · LOCK = 페이지 Angle Off LOCK" })), readout("pickOa", "Offset Angle (deg)", "현재 계산값"),
        readout("approach", "Approach Range (NM)", "Turn End → Roll-in Start"), readout("approachSec", "Approach Time (sec)", "Turn End → Roll-in Start")),
    ], "확정하면 고른 Angle Off가 LOCK되고 Offset Angle은 목표값으로 풀립니다."),
    card(4, "미세튜닝", "G와 속도·고도로 다듬습니다. Fine tune: Approach Time, Approach Range, Roll-in Alt, Offset Angle 중 하나를 목표로 고치고 누르면, BE가 BDP 쪽(Roll-in Altitude 또는 Tracking Time) 또는 Offset Angle(3단계 LOCK)을 바꿔 맞춥니다. BDP 쪽을 바꾸면 MAP과 Roll-in Point도 같이 바뀝니다. Roll-in 고도 메이크업 = 목표 Offset Angle(2단계 값)을 Roll-in 고도로 맞추기(3단계 확정 후). 고도 변경은 Approach 시작부터 Roll-in 3초 전까지 속도를 유지하며 오르내린다고 보고, 상승·하강 한도(fpm)를 넘으면 한도 안의 가장 가까운 값을 넣습니다.", [
      grid(link("rollInG"), link("offsetG"), link("gOnsetRateGSec"), link("offsetSpeedValue"), link("initialSpeedValue"), link("initialAltitudeMslFt"),
        readout("approachSec3", "Approach Time (sec)", "result"), readout("approach3", "Approach Range (NM)", "result"), readout("rollInAlt3", "Roll-in Altitude (ft MSL)", "result")),
      grid(tuneField("Fine tune 목표", tuneTarget, "하나만 고릅니다"), tuneField("목표값", tuneValue, "계산값에서 고치기 · Offset Angle은 2단계 목표값"), tuneField("맞추는 쪽", tuneKnob, "Offset Angle은 Approach만, 3단계 확정 후")),
      grid(tuneField("상승 한도 (fpm)", climbLimit, "Roll-in 고도를 올릴 때 · 등속 (기본 +3,000)"), tuneField("하강 한도 (fpm)", descentLimit, "Roll-in 고도를 내릴 때 · 등속 (기본 −4,000)"),
        readout("tuneFpm", "Roll-in 고도 변경 (fpm)", "Fine tune 결과 · Approach 시작 → Roll-in 3초 전")),
      el("div", { class: "design-graph-actions" }, fineTune),
      tuneStatus,
    ]),
    followerCard,
  );
  // ---- the aircraft bar (0.1.18): #1 / #2 each hide or show their own steps; #2's button only with a 2+ Flight ----
  const HIDDEN_KEY = "offset-design-hidden-aircraft";
  const hiddenAircraft = new Set();
  try { JSON.parse(globalThis.localStorage?.getItem(HIDDEN_KEY) ?? "[]").forEach((n) => { if (n === 1 || n === 2) hiddenAircraft.add(n); }); } catch { /* storage may be blocked */ }
  const leadGroup = el("div", { class: "design-aircraft-group", "data-design-aircraft-group": "1" });
  const followerGroup = el("div", { class: "design-aircraft-group", "data-design-aircraft-group": String(FOLLOWER) });
  cards[1].node.before(leadGroup);
  leadGroup.append(cards[1].node, cards[2].node, cards[3].node, cards[4].node);
  followerCard.before(followerGroup);
  followerGroup.append(followerCard);
  const aircraftBar = el("div", { class: "design-aircraft-bar", role: "group", "aria-label": "Design 기체 표시" }, el("span", { class: "design-aircraft-bar-label", text: "기체" }));
  const aircraftButtons = new Map([[1, leadGroup], [FOLLOWER, followerGroup]]);
  for (const [n, group] of aircraftButtons) {
    const button = el("button", { class: "capture-button view-toggle", type: "button", "data-design-aircraft-toggle": String(n), "aria-pressed": "true", title: `#${n} 단계 숨기기 / 보이기`, text: `#${n}` });
    button.addEventListener("click", () => {
      if (hiddenAircraft.has(n)) hiddenAircraft.delete(n); else hiddenAircraft.add(n);
      try { globalThis.localStorage?.setItem(HIDDEN_KEY, JSON.stringify([...hiddenAircraft])); } catch { /* per-viewer convenience only */ }
      syncAircraftBar();
      if (n === FOLLOWER && hiddenAircraft.has(n)) dropFollowerMap();
      if (n === FOLLOWER && !hiddenAircraft.has(n)) { scheduleFollowerRegion(); renderFollowerRegion(); renderFollower(); scheduleFollowerMap(); renderFollowerMap(); }
    });
    aircraftBar.append(button);
    group.__button = button;
  }
  statusLine.before(aircraftBar);
  function syncAircraftBar() {
    const size = Number(answer?.input?.flightSize ?? 1);
    for (const [n, group] of aircraftButtons) {
      const on = !hiddenAircraft.has(n);
      group.__button.hidden = n > size;
      group.__button.setAttribute("aria-pressed", String(on));
      group.__button.classList.toggle("active", on);
      group.hidden = !on;
    }
  }
  host.prepend(root);

  // ---- the page's controls ----
  const mainLock = (key) => mainOf(`[data-lock-key="${key}"]`, root);
  const mainField = (key) => mainOf(`[data-key="${key}"]`, root);
  const isVip = () => answer?.input?.aircraft?.[1]?.state?.referenceMode === "VIP";
  let answer = null;
  let waiting = [];
  const nextAnswer = () => new Promise((resolve) => {
    const timer = setTimeout(() => { waiting = waiting.filter((w) => w !== done); resolve(); }, 6000);
    const done = () => { clearTimeout(timer); resolve(); };
    waiting.push(done);
  });
  // A press / field waits until every edit sent has its answer (the page's calculation scheduler is idle); a long
  // guard keeps the steps from waiting forever on a lost answer (as on the POP-UP Design tab, 0.1.11).
  const IDLE_GUARD_MS = 120000;
  const settled = (sent) => (typeof offsetUi.whenIdle !== "function" ? sent
    : Promise.race([offsetUi.whenIdle(), new Promise((resolve) => setTimeout(resolve, IDLE_GUARD_MS))]));
  const press = async (button, on) => {
    if (!button || pressed(button) === on) return;
    const answered = nextAnswer();
    button.click();
    await settled(answered);
  };
  const setField = async (key, text) => {
    const input = mainField(key);
    if (!input || input.value === text) return;
    const answered = nextAnswer();
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await settled(answered);
  };
  let busy = false;
  const run = async (job) => {
    if (busy) return;
    busy = true;
    root.classList.add("design-wizard-busy");
    try { await settled(Promise.resolve()); await job(); } finally { busy = false; root.classList.remove("design-wizard-busy"); render(); }
  };
  const releaseSolved = async () => {
    for (const key of ["offsetAngleDeg", "actionRangeNm", "approachRangeNm"]) await press(mainLock(key), false);
  };
  // Angle Off / Attack Heading: one LOCK at a time (VRP + both is a CONSTRAINT CONFLICT).
  const exclusive = (key) => run(async () => {
    const other = key === "angleOffDeg" ? "attackHeadingDeg" : "angleOffDeg";
    const on = !pressed(mainLock(key));
    if (on) { await press(mainLock(other), false); await releaseSolved(); }
    await press(mainLock(key), on);
  });
  angleOffLock.addEventListener("click", (event) => { event.preventDefault(); exclusive("angleOffDeg"); });
  attackLock.addEventListener("click", (event) => { event.preventDefault(); exclusive("attackHeadingDeg"); });
  for (const [button, name] of linkLocks) button.addEventListener("click", (event) => {
    event.preventDefault();
    run(async () => { const main = mainLock(name); await press(main, !pressed(main)); });
  });

  const confirmed = {
    1: () => pressed(mainLock("diveAngleDeg")),
    2: () => isVip() || pressed(mainLock("vrpReference")),
    3: () => (isVip() || pressed(mainLock("vrpReference"))) && pressed(mainLock("angleOffDeg")) && !pressed(mainLock("attackHeadingDeg")),
  };
  const confirmStep = {
    1: () => press(mainLock("diveAngleDeg"), true),
    2: async () => { if (!isVip()) await press(mainLock("vrpReference"), true); },
    3: () => applyAngleOff(),
  };
  const releaseStep = {
    1: () => press(mainLock("diveAngleDeg"), false),
    2: async () => { if (!isVip()) await press(mainLock("vrpReference"), false); },
    3: async () => {
      await press(mainLock("angleOffDeg"), false);
      await press(mainLock("attackHeadingDeg"), false);
    },
  };
  for (const n of [1, 2, 3]) {
    cards[n].confirm.addEventListener("click", () => run(confirmStep[n]));
    cards[n].release.addEventListener("click", () => run(releaseStep[n]));
  }

  // ---- render from the last answer ----
  const setOut = (key, text, level = null) => {
    const out = outs.get(key);
    if (!out) return;
    out.textContent = text;
    if (level) out.dataset.level = level; else delete out.dataset.level;
  };
  const mirrorPress = (fn) => run(async () => { const answered = nextAnswer(); fn(); await settled(answered); });
  function syncLinks() {
    for (const input of linkInputs) {
      if (document.activeElement === input) continue;
      const main = mainField(input.dataset.key);
      if (!main) { input.closest(".field").hidden = true; continue; }
      input.value = main.value;
      input.placeholder = main.placeholder ?? "";
      input.readOnly = main.readOnly;
      input.toggleAttribute("data-lock-solved", main.hasAttribute("data-lock-solved"));
      // Every other control of the page field (LINK, TIME / ANGLE, unit select) mirrored, same state both sides.
      mirrorFieldControls(input, main, { covered: (b) => linkLocks.some(([, name]) => mainLock(name) === b), press: mirrorPress });
      syncFieldControls(input, { busy });
    }
  }
  function render() {
    const ar = answer?.output?.aircraftResults?.[1];
    const pub = ar?.result?.profile?.public ?? {};
    const resolved = ar?.result?.resolved ?? {};
    const approachSec = ar?.result?.timing?.approachSec;
    syncAircraftBar();
    syncLinks();
    syncLeadSide();
    const notes = [...(ar?.errors ?? []), ...(ar?.warnings ?? [])];
    statusLine.textContent = !ar ? "#1의 계산 결과가 아직 없습니다." : `#1 ${ar.status}${notes.length ? ` · ${notes[0]}` : ""}`;
    statusLine.dataset.level = !ar ? "none" : ar.status === "VALID" ? "ok" : ar.status === "WARNING" ? "warn" : "bad";
    setOut("map", Number.isFinite(pub.groundRangeNm) ? one(pub.groundRangeNm, 2) : "-");
    for (const key of ["rollInAlt", "rollInAlt3"]) setOut(key, ft(pub.resolvedInitialAltitudeMslFt));
    setOut("tracking", one(pub.trackingTimeSec));
    setOut("minAlt", ft(pub.minAltMslFt));
    setOut("reference", !ar ? "-" : isVip() ? "VIP (VRP LOCK 없음)" : `VRP${pressed(mainLock("vrpReference")) ? " · LOCK" : ""}`);
    const approachLevel = Number.isFinite(resolved.approachRangeNm) && resolved.approachRangeNm < 0 ? "bad" : null;
    for (const key of ["approach", "approach3"]) setOut(key, Number.isFinite(resolved.approachRangeNm) ? one(resolved.approachRangeNm, 2) : "-", approachLevel);
    for (const key of ["approachSec", "approachSec3"]) setOut(key, Number.isFinite(approachSec) ? one(approachSec) : "-", approachLevel);
    for (const [button, name] of linkLocks) {
      const main = mainLock(name);
      const on = pressed(main);
      button.hidden = !main;
      button.setAttribute("aria-pressed", String(on));
      button.classList.toggle("active", on);
      button.textContent = on ? "LOCKED" : "LOCK";
      button.disabled = busy;
    }
    for (const [button, key] of [[angleOffLock, "angleOffDeg"], [attackLock, "attackHeadingDeg"]]) {
      const on = pressed(mainLock(key));
      button.setAttribute("aria-pressed", String(on));
      button.classList.toggle("active", on);
      button.textContent = on ? "LOCKED" : "LOCK";
    }
    if (!targetEdited && document.activeElement !== targetOa) targetOa.value = Number.isFinite(ar?.result?.geometry?.offsetAngleDeg) ? Math.abs(ar.result.geometry.offsetAngleDeg).toFixed(1) : "";
    if (document.activeElement !== pickAo && !pickEdited) pickAo.value = Number.isFinite(ar?.result?.geometry?.angleOffDeg) ? ar.result.geometry.angleOffDeg.toFixed(1) : "";
    setOut("pickOa", Number.isFinite(ar?.result?.geometry?.offsetAngleDeg) ? one(Math.abs(ar.result.geometry.offsetAngleDeg)) : "-");
    renderRegionStep(ar);
    if (vrpMap) renderMapStep(ar);
    if (followerMap) renderFollowerMap(); // the cells / target buttons are pressable again when a job ends
    syncTune(ar);
    renderFollower();
    for (const n of [1, 2, 3]) {
      const on = confirmed[n]();
      cards[n].pill.textContent = on ? "확정" : "미확정";
      cards[n].pill.dataset.on = String(on);
      cards[n].confirm.disabled = busy || on || !ar;
      cards[n].release.disabled = busy || !on;
    }
    const vrpField = root.querySelector('[data-design-link][data-key="vrpRangeNm"]')?.closest(".field");
    if (vrpField) vrpField.hidden = isVip();
  }

  // ---- #2 step ----
  // 0.1.13 (owner 2026-11-25): TIME #1 with the Angle Off first (recommended), the formation last.
  const AUTO_ORDER = ["angleOffTime", "angleOff", "offsetAngle", "actionRange", "trackingTime", "followerDive", "trackingTimeMin", "leadAngleOff", "leadDive", "rollInAltitude", "formationDistance", "formationBearing"];
  const KNOB_LABEL = { angleOffTime: "#2 Angle Off (TIME #1)", formationDistance: "#2 Formation 거리", formationBearing: "#2 Formation 각도", angleOff: "#2 Angle Off", offsetAngle: "#2 Offset Angle", actionRange: "#2 Action Range", trackingTime: "#2 Tracking Time → 3 s", followerDive: "#2 Dive (Track 3 s)", trackingTimeMin: "#2 Tracking Time → 2 s", leadAngleOff: "#1 Angle Off", leadDive: "#1 Dive", rollInAltitude: "#2 Roll-in Altitude" };
  const TRACK_KNOBS = new Set(["trackingTime", "followerDive", "trackingTimeMin"]);
  const LEAD_FALLBACK = ["leadAngleOff", "leadDive"];
  let altChangeLocked = true;
  altLock.addEventListener("click", (event) => {
    event.preventDefault();
    altChangeLocked = !altChangeLocked;
    altLock.setAttribute("aria-pressed", String(altChangeLocked));
    altLock.classList.toggle("active", altChangeLocked);
    altLock.textContent = altChangeLocked ? "LOCKED" : "LOCK";
  });
  // The baseline (0.1.11): #2's Tracking Time / Dive state as the user left it, and what the matcher typed over it.
  // { snapshot: { mode, rollInLocked, trackingTimeSec, rollInAltitudeMslFt, releaseAltitudeMslFt, diveAngleDeg, diveLocked },
  //   applied: { tt, dive } } (the "release" mode the matcher flies solves #2's Release Altitude, so it goes back too).
  let followerBase = null;
  const followerRecord = () => answer?.output?.nextInput?.aircraft?.[FOLLOWER] ?? answer?.input?.aircraft?.[FOLLOWER] ?? null;
  const followerSnapshot = () => {
    const rec = followerRecord();
    const pub = answer?.output?.aircraftResults?.[FOLLOWER]?.result?.profile?.public ?? {};
    return {
      mode: rec?.state?.solveMode ?? "height", rollInLocked: rec?.options?.rollInAltitudeLocked === true,
      trackingTimeSec: Number.isFinite(pub.trackingTimeSec) ? Math.round(pub.trackingTimeSec * 10) / 10 : Number(rec?.values?.trackingTimeSec),
      rollInAltitudeMslFt: Number.isFinite(pub.resolvedInitialAltitudeMslFt) ? Math.round(pub.resolvedInitialAltitudeMslFt) : Number(rec?.values?.rollInAltitudeMslFt),
      releaseAltitudeMslFt: Number(rec?.values?.releaseAltitudeMslFt),
      diveAngleDeg: Number(rec?.values?.diveAngleDeg), diveLocked: rec?.options?.diveAngleLocked === true,
    };
  };
  const nearly = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
  const SIDE_LR = { LEFT: "L", RIGHT: "R" };
  let timeEdited = false;
  function renderFollower() {
    const size = Number(answer?.input?.flightSize ?? 1);
    followerCard.hidden = size < FOLLOWER;
    if (size < FOLLOWER) return;
    const rec = answer?.input?.aircraft?.[FOLLOWER];
    const ar2 = answer?.output?.aircraftResults?.[FOLLOWER];
    const f = rec?.formation;
    setOut("formation2", f ? `${SIDE_LR[f.side] ?? f.side} ${one(Number(f.bearingDeg), 0)}° · ${one(Number(f.distanceNm), 1)} NM` : "-");
    // The Roll-in side (owner 2026-11-28, "요기보면 아예 입력이 안되는뎅": #2 without a geometry left every pumping field
    // "-"): #2's own Roll-in direction; else from #2's Attack Heading against the Run-In (its answer, else its input);
    // else the side of #2's region points nearest its Angle Off.
    const runIn = Number(answer?.output?.aircraftResults?.[1]?.result?.geometry?.runInHeadingDeg ?? answer?.output?.aircraftResults?.[1]?.result?.resolved?.runInHeadingDeg);
    const sideOf = (atk) => { if (!Number.isFinite(atk) || !Number.isFinite(runIn)) return null; const dl = ((atk - runIn + 540) % 360) - 180; return Math.abs(dl) < 0.5 ? null : dl > 0 ? "RIGHT" : "LEFT"; };
    const ao2 = Number(ar2?.result?.resolved?.angleOffDeg ?? rec?.values?.angleOffDeg);
    const nearRegion = (followerRegion?.points ?? []).filter((p) => p.level !== "bad" && p.rollDirection).sort((a, b) => Math.abs(a.angleOffDeg - ao2) - Math.abs(b.angleOffDeg - ao2))[0];
    const attack = ar2?.result?.geometry?.direction?.rollDirection
      ?? sideOf(Number(ar2?.result?.resolved?.attackHeadingDeg ?? ar2?.result?.geometry?.attackHeadingDeg))
      ?? sideOf(Number(rec?.values?.attackHeadingDeg))
      ?? (Number.isFinite(ao2) ? nearRegion?.rollDirection : null)
      ?? null;
    const attackGuessed = attack && !ar2?.result?.geometry?.direction?.rollDirection;
    const why2 = ar2?.errors?.[0] ?? ar2?.error ?? ar2?.messages?.[0] ?? null;
    const pairing = attackPairing(answer?.output?.aircraftResults?.[1]?.result?.geometry?.direction?.rollDirection, attack);
    setOut("attackSide2", attack ? `${SIDE_LR[attack]} · ${pairing === "ECHELON" ? "Echelon" : pairing === "BRACKET" ? "Bracket" : "-"}${attackGuessed ? " (#2 결과 없음, 입력값 기준)" : ""}` : `- (#2 계산 결과 없음${why2 ? `: ${why2}` : ""})`, attack ? null : "warn");
    if (pairing && document.activeElement !== pairSelect) pairSelect.value = pairing;
    pairSelect.disabled = busy || !answer?.output?.aircraftResults?.[1]?.result?.geometry?.direction?.rollDirection;
    const cross = f && attack ? f.side !== attack : null;
    setOut("crossover2", cross === null ? "-" : cross ? `필요 (편대 ${SIDE_LR[f.side]} → 공격 ${SIDE_LR[attack]})` : "불필요", cross ? "warn" : cross === false ? "ok" : null);
    // #2's Offset TAS, else #1's (#2 without an answer).
    const tas2 = ar2?.result?.resolved?.offsetTasKt ?? answer?.output?.aircraftResults?.[1]?.result?.resolved?.offsetTasKt;
    pump = cross ? pumpingPath({ formation: f, attackSide: attack, tasKt: tas2, g: Number(pumpG.value) }) : null;
    setOut("pumpPath", pump?.needed && pump.radiusNm ? `R ${one(pump.radiusNm, 2)} NM · 직선 ${one(pump.legNm, 2)} NM · ${one(pump.timeSec)} s` : "-", pump?.message ? "warn" : null);
    setOut("pumpEnd", pump?.end ? `${SIDE_LR[pump.end.side]} ${one(pump.end.bearingDeg)}° · ${one(pump.end.distanceNm, 2)} NM` : "-");
    if (!pumpEdited) pumpStatus.textContent = pump?.message ?? (cross === false ? "포메이션 쪽 = 공격방향: pumping 없이 갑니다." : "");
    pumpButton.disabled = busy || !pump?.end;
    const pub2 = ar2?.result?.profile?.public ?? {};
    setOut("map2", Number.isFinite(pub2.groundRangeNm) ? one(pub2.groundRangeNm, 2) : "-");
    setOut("minAlt2", ft(pub2.minAltMslFt));
    const t = releaseFromPredecessorImpactSec(answer?.output, FOLLOWER);
    setOut("release2", Number.isFinite(t) ? `${t >= 0 ? "+" : ""}${one(t)}${ar2 && ar2.status === "INVALID" ? " · #2 INVALID" : ""}` : "-", ar2?.status === "INVALID" ? "bad" : null);
    setOut("tof1", one(answer?.output?.flightTiming?.[FOLLOWER]?.predecessorBombTofSec ?? answer?.output?.aircraftResults?.[1]?.result?.profile?.public?.bombTofSec));
    for (const input of followerInputs) {
      if (document.activeElement === input) continue;
      const main = followerMain(input.dataset.designFollower);
      input.closest(".field").hidden = !main;
      if (main) { input.value = main.value; input.placeholder = main.placeholder ?? ""; }
    }
    for (const b of followerButtons) {
      const main = followerMain(b.dataset.designFollowerLock);
      b.hidden = !main;
      const on = pressed(main);
      b.setAttribute("aria-pressed", String(on));
      b.classList.toggle("active", on);
      b.textContent = main?.textContent?.trim() || "LOCK";
      b.disabled = busy;
    }
    if (!timeEdited && document.activeElement !== timeTarget) timeTarget.value = Number.isFinite(t) ? t.toFixed(1) : "";
    timeButton.disabled = busy || !tunePool || !ar2;
  }
  let pump = null;
  let pumpEdited = false;
  pumpG.addEventListener("input", () => { pumpEdited = false; renderFollower(); });
  // Pumping 적용: #2's formation becomes the end of the pumping (side, bearing, distance typed into #2's own fields).
  pairSelect.addEventListener("change", () => run(applyPairing));
  async function applyPairing() {
    const g1 = answer?.output?.aircraftResults?.[1]?.result?.geometry;
    const leadSide = g1?.direction?.rollDirection;
    const runIn = Number(g1?.runInHeadingDeg ?? answer?.output?.aircraftResults?.[1]?.result?.resolved?.runInHeadingDeg);
    if (!leadSide || !Number.isFinite(runIn)) { pairStatus.textContent = "#1의 Roll-in 방향이 정해져야 고를 수 있습니다."; return; }
    const want = pairSelect.value === "ECHELON" ? leadSide : leadSide === "RIGHT" ? "LEFT" : "RIGHT";
    const ar2 = answer?.output?.aircraftResults?.[FOLLOWER];
    const signed = (h) => ((h - runIn + 540) % 360) - 180;
    // The size of #2's turn off the Run-In is kept (its Attack Heading now, else its input, else #1's); only the side moves.
    const cands = [ar2?.result?.resolved?.attackHeadingDeg, ar2?.result?.geometry?.attackHeadingDeg, answer?.input?.aircraft?.[FOLLOWER]?.values?.attackHeadingDeg, g1.attackHeadingDeg].map(Number).filter(Number.isFinite);
    let size = cands.length ? Math.abs(signed(cands[0])) : 30;
    if (size < 1) size = Math.abs(signed(Number(g1.attackHeadingDeg))) || 30;
    const atk = (((runIn + (want === "RIGHT" ? size : -size)) % 360) + 360) % 360;
    const current = ar2?.result?.geometry?.direction?.rollDirection;
    if (current === want) { pairStatus.textContent = `이미 ${pairSelect.value === "ECHELON" ? "Echelon" : "Bracket"}입니다 (#2 ${SIDE_LR[want]}).`; return; }
    const click = async (key, on) => { const main = followerMain(key); if (main && pressed(main) !== on) { const answered = nextAnswer(); main.click(); await settled(answered); } };
    const main = followerMain("attackHeadingDeg");
    if (!main) { pairStatus.textContent = "#2 Attack Heading 칸을 찾을 수 없습니다."; return; }
    await click("angleOffLocked", false);
    const answered = nextAnswer();
    main.value = String(Math.round(atk)).padStart(3, "0");
    main.dispatchEvent(new Event("input", { bubbles: true }));
    main.dispatchEvent(new Event("change", { bubbles: true }));
    await settled(answered);
    await click("attackHeadingLocked", true);
    pairStatus.textContent = `${pairSelect.value === "ECHELON" ? "Echelon" : "Bracket"}: #1 ${SIDE_LR[leadSide]} → #2 ${SIDE_LR[want]} · #2 Attack Heading ${String(Math.round(atk)).padStart(3, "0")}° (Run-In에서 ${Math.round(size)}°, LOCK). 헤딩은 아래 #2 Top View와 시간 맞추기로 다듬으세요.`;
  }
  // #1's Roll-in side chosen (owner 2026-11-29, "#1은 어때? Left/Right 혹은 East West이런게 있어야 하지 않나?"): #1's
  // Attack Heading typed on that side of the Run-In (the same turn off the Run-In), Attack Heading LOCK; #2 then keeps
  // its Echelon / Bracket.
  const COMPASS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"];
  const compassOf = (h) => COMPASS[Math.round((((h % 360) + 360) % 360) / 45) % 8];
  function syncLeadSide() {
    const g1 = answer?.output?.aircraftResults?.[1]?.result?.geometry;
    const runIn = Number(g1?.runInHeadingDeg ?? answer?.output?.aircraftResults?.[1]?.result?.resolved?.runInHeadingDeg);
    for (const o of leadSideSelect.options) o.textContent = `${o.value === "RIGHT" ? "Right" : "Left"}${Number.isFinite(runIn) ? ` (${compassOf(runIn + (o.value === "RIGHT" ? 90 : -90))}쪽)` : ""}`;
    const side = g1?.direction?.rollDirection;
    if (side && document.activeElement !== leadSideSelect) leadSideSelect.value = side;
    leadSideSelect.disabled = busy || !Number.isFinite(runIn);
  }
  leadSideSelect.addEventListener("change", () => run(async () => {
    const g1 = answer?.output?.aircraftResults?.[1]?.result?.geometry;
    const runIn = Number(g1?.runInHeadingDeg ?? answer?.output?.aircraftResults?.[1]?.result?.resolved?.runInHeadingDeg);
    if (!Number.isFinite(runIn)) { leadSideStatus.textContent = "#1 Run-In 헤딩이 있어야 고를 수 있습니다."; return; }
    const want = leadSideSelect.value;
    if (g1?.direction?.rollDirection === want) { leadSideStatus.textContent = `이미 ${want === "RIGHT" ? "Right" : "Left"}입니다.`; return; }
    const signed = (h) => ((h - runIn + 540) % 360) - 180;
    let size = Math.abs(signed(Number(g1?.attackHeadingDeg ?? answer?.input?.aircraft?.[1]?.values?.attackHeadingDeg)));
    if (!(size >= 1)) size = 30;
    const atk = (((runIn + (want === "RIGHT" ? size : -size)) % 360) + 360) % 360;
    const text = String(Math.round(atk)).padStart(3, "0");
    const keepPairing = pairSelect.value; // the render below would show the pairing the move leaves, not the chosen one
    await press(mainLock("angleOffDeg"), false);
    await setField("attackHeadingDeg", text);
    await press(mainLock("attackHeadingDeg"), true);
    leadSideStatus.textContent = `#1 ${want === "RIGHT" ? "Right" : "Left"} (${compassOf(runIn + (want === "RIGHT" ? 90 : -90))}쪽) · #1 Attack Heading ${text}° (Run-In에서 ${Math.round(size)}°, LOCK).`;
    // #2 keeps the Echelon / Bracket chosen in step 5.
    if (Number(answer?.input?.flightSize ?? 1) >= FOLLOWER) { pairSelect.value = keepPairing; await applyPairing(); }
  }));
  pumpButton.addEventListener("click", () => run(async () => {
    const path = pump;
    if (!path?.end) return;
    for (const [key, value] of [["side", path.end.side], ["bearingDeg", path.end.bearingDeg.toFixed(1)], ["distanceNm", path.end.distanceNm.toFixed(2)]]) {
      const main = followerMain(key);
      if (!main) continue;
      const answered = nextAnswer();
      main.value = value;
      main.dispatchEvent(new Event("input", { bubbles: true }));
      main.dispatchEvent(new Event("change", { bubbles: true }));
      await settled(answered);
    }
    pumpEdited = true;
    pumpStatus.textContent = `Pumping ${path.g}G 적용: #2 Formation ${SIDE_LR[path.end.side]} ${path.end.bearingDeg.toFixed(1)}° · ${path.end.distanceNm.toFixed(2)} NM (pumping ${path.timeSec.toFixed(1)} s, IP 전에 끝난다고 봅니다)${path.message ? ` · ${path.message}` : ""}`;
  }));
  timeTarget.addEventListener("input", () => { timeEdited = true; });
  timeButton.addEventListener("click", () => run(async () => {
    const value = Number(timeTarget.value);
    if (!Number.isFinite(value)) { timeStatus.textContent = "목표 시간을 숫자로 넣어 주세요 (− = #1 Impact 전)."; return; }
    let base;
    try { base = followerTimeBaseline(answer, FOLLOWER); } catch { timeStatus.textContent = "#2의 계산 결과가 있어야 합니다."; return; }
    const knob = timeKnob.value;
    if (knob === "rollInAltitude" && altChangeLocked) { timeStatus.textContent = "Roll-in 고도 변경이 LOCK입니다. 고도를 바꿔도 되면 LOCK을 푸세요."; return; }
    const started = performance.now();
    timeStatus.textContent = "시간 맞추는 중…";
    // Setting #2's own fields (the slot's), each waiting for its answer.
    const setFollower = async (key, text) => {
      const main = followerMain(key);
      if (!main) return;
      const answered = nextAnswer();
      main.value = text;
      main.dispatchEvent(new Event("input", { bubbles: true }));
      main.dispatchEvent(new Event("change", { bubbles: true }));
      await settled(answered);
    };
    const lockOn = async (key) => { const main = followerMain(key); if (main && !pressed(main)) { const answered = nextAnswer(); main.click(); await settled(answered); } };
    const lockOff = async (key) => { const main = followerMain(key); if (main && pressed(main)) { const answered = nextAnswer(); main.click(); await settled(answered); } };
    // 0.1.11 baseline: if #2's Tracking Time / Dive are still what the matcher typed, put the user's back first (the
    // results do not pile up); a value the user typed since is the new baseline.
    const nowSnap = followerSnapshot();
    if (followerBase && nearly(nowSnap.trackingTimeSec, followerBase.applied.tt, 0.05) && nearly(nowSnap.diveAngleDeg, followerBase.applied.dive, 0.05)) {
      const b = followerBase.snapshot;
      timeStatus.textContent = `입력 기준으로 되돌리는 중… (Tracking ${b.trackingTimeSec} s · Dive ${b.diveAngleDeg}°)`;
      if (Number.isFinite(b.diveAngleDeg) && !nearly(nowSnap.diveAngleDeg, b.diveAngleDeg, 0.05)) await setFollower("diveAngleDeg", b.diveAngleDeg.toFixed(1));
      if (b.diveLocked) await lockOn("diveAngleLocked"); else await lockOff("diveAngleLocked");
      if (b.mode !== "release" && Number.isFinite(b.releaseAltitudeMslFt)) {
        if (!b.rollInLocked) await lockOff("rollInAltitudeLocked");
        await setFollower("releaseAltitudeMslFt", String(Math.round(b.releaseAltitudeMslFt)));
      }
      if (b.mode === "height") {
        if (b.rollInLocked) await lockOn("rollInAltitudeLocked"); else await lockOff("rollInAltitudeLocked");
        await setFollower("rollInAltitudeMslFt", String(b.rollInAltitudeMslFt));
      } else {
        if (b.mode === "release" || b.rollInLocked) await lockOn("rollInAltitudeLocked"); else await lockOff("rollInAltitudeLocked");
        await setFollower("trackingTimeSec", b.trackingTimeSec.toFixed(1));
      }
      try { base = followerTimeBaseline(answer, FOLLOWER); } catch { timeStatus.textContent = "#2의 계산 결과가 있어야 합니다."; return; }
    } else {
      followerBase = null;
    }
    const baseSnap = followerBase?.snapshot ?? followerSnapshot();
    // 자동 (owner 2026-11-23, 0.1.11): #2's Angle Off / Roll-in position, then #2's Tracking Time → 3 s, Dive at 3 s,
    // Tracking Time → 2 s, then #1's Angle Off / Dive, then #2's altitude (its LOCK released); the first that fits is
    // used, else the closest of all.
    // 0.1.18 (owner 2026-12-15, "2번기 타이밍 맞출 때 해가 없으면 1번기 조건도 바꿔줘"): a knob picked by hand that finds no
    // solution goes on to #1's Angle Off, then #1's Dive Angle (the auto order's own #1 knobs). A #1 knob taken as a
    // fallback is used only when it fits (OK); the picked knob's closest answer stays the closest otherwise.
    const order = knob === "auto" ? AUTO_ORDER.filter((k) => k !== "rollInAltitude" || !altChangeLocked) : [knob, ...LEAD_FALLBACK.filter((k) => k !== knob)];
    let r = null;
    let lastFailure = "";
    const missed = [];
    for (const k of order) {
      const fallback = knob !== "auto" && k !== knob;
      timeStatus.textContent = `시간 맞추는 중… (${KNOB_LABEL[k]}${fallback ? " · 해가 없어 #1 조건 변경" : ""})`;
      const res = await tunePool.point(base, { number: FOLLOWER, request: { value, knob: k, trackFromSec: baseSnap.trackingTimeSec } }, "followerTime");
      if (res && res.status !== "FAILED" && Number.isFinite(res.value) && (!fallback || res.status === "OK") && (!r || Math.abs(res.achieved - value) < Math.abs(r.achieved - value))) r = res;
      if (res?.status === "FAILED" && res.message) lastFailure = `${KNOB_LABEL[k]}: ${res.message}`;
      if (res?.status === "OK") break;
      missed.push(KNOB_LABEL[k]);
    }
    if (!r || r.status === "FAILED" || !Number.isFinite(r.value)) { timeStatus.textContent = `실패: ${r?.message ?? (lastFailure || "답이 없습니다")}`; return; }
    // Type the value into #2's own field, its LOCK on (Roll-in position: Angle Off LOCKed as it is, then the Approach).
    if (r.knob === "leadAngleOff") {
      await press(mainLock("attackHeadingDeg"), false);
      await releaseSolved();
      await press(mainLock("angleOffDeg"), true);
      await setField("angleOffDeg", r.value.toFixed(1));
    } else if (r.knob === "leadDive") {
      await setField("diveAngleDeg", r.value.toFixed(1));
      await press(mainLock("diveAngleDeg"), true);
    } else if (r.knob === "formationDistance" || r.knob === "formationBearing") {
      await setFollower(r.key, r.knob === "formationDistance" ? r.value.toFixed(2) : r.value.toFixed(1));
    } else if (r.knob === "angleOffTime") {
      // TIME #1 on: the Offset Angle / Action Range follow #1's timing (ANGLE #1 and their LOCKs off), Angle Off LOCKed.
      for (const k of ["sameAngleAsLead", "offsetAngleLocked", "actionRangeLocked", "approachRangeLocked"]) await lockOff(k);
      await lockOn("sameTimeAsLead");
      await lockOn("angleOffLocked");
      await setFollower("angleOffDeg", r.value.toFixed(1));
    } else if (r.knob === "rollInAltitude") {
      await setFollower("rollInAltitudeMslFt", String(Math.round(r.value)));
      await lockOn("rollInAltitudeLocked");
    } else if (TRACK_KNOBS.has(r.knob)) {
      // #2's Roll-in Altitude held (LOCK): the Tracking Time entry flies the "release" mode.
      await lockOn("rollInAltitudeLocked");
      if (r.knob === "followerDive") {
        await setFollower("trackingTimeSec", r.trackingTimeSec.toFixed(1));
        await setFollower("diveAngleDeg", r.value.toFixed(1));
        await lockOn("diveAngleLocked");
      } else {
        await setFollower("trackingTimeSec", r.value.toFixed(1));
      }
    } else {
    await lockOn("angleOffLocked");
    if (r.key === "angleOffDeg") {
      await setFollower("angleOffDeg", r.value.toFixed(1));
    } else if (r.key === "offsetAngleDeg") {
      // Roll-in position by the Offset Angle: Angle Off held, the Action Range solved.
      for (const k of ["sameAngleAsLead", "sameTimeAsLead", "actionRangeLocked", "approachRangeLocked"]) await lockOff(k);
      await setFollower("offsetAngleDeg", r.value.toFixed(1));
      await lockOn("offsetAngleLocked");
    } else {
      // Roll-in position by the Action Range: Angle Off held, the Offset Angle solved.
      for (const k of ["sameAngleAsLead", "sameTimeAsLead", "offsetAngleLocked", "approachRangeLocked"]) await lockOff(k);
      await setFollower("actionRangeNm", r.value.toFixed(2));
      await lockOn("actionRangeLocked");
    }
    }
    timeEdited = false;
    // 0.1.11: remember the user's baseline while the matcher's Tracking Time / Dive stand on #2.
    if (TRACK_KNOBS.has(r.knob)) {
      const after = followerSnapshot();
      followerBase = { snapshot: baseSnap, applied: { tt: after.trackingTimeSec, dive: after.diveAngleDeg } };
    }
    if (r.knob === "rollInAltitude" && r.pitch && Number.isFinite(r.pitch.verticalFpm)) altPitch.value = `${r.pitch.verticalFpm >= 0 ? "+" : ""}${Math.round(r.pitch.verticalFpm).toLocaleString("en-US")}`;
    const flown = releaseFromPredecessorImpactSec(answer?.output, FOLLOWER);
    const label = {
      angleOffTime: `TIME #1 + #2 Angle Off ${r.value.toFixed(1)}°`, formationDistance: `#2 Formation 거리 ${r.value.toFixed(2)} NM`, formationBearing: `#2 Formation 각도 ${r.value.toFixed(1)}°`,
      angleOff: `#2 Angle Off ${r.value.toFixed(1)}°`, offsetAngle: `#2 Offset Angle ${r.value.toFixed(1)}°`, actionRange: `#2 Action Range ${r.value.toFixed(2)} NM`,
      leadAngleOff: `#1 Angle Off ${r.value.toFixed(1)}°`, leadDive: `#1 Dive Angle ${r.value.toFixed(1)}°`,
      trackingTime: `#2 Tracking Time 입력 ${baseSnap.trackingTimeSec} s → 적용 ${r.value.toFixed(1)} s (Roll-in 고도 유지, Release 고도 풀림)`,
      trackingTimeMin: `#2 Tracking Time 입력 ${baseSnap.trackingTimeSec} s → 적용 ${r.value.toFixed(1)} s (Roll-in 고도 유지)`,
      followerDive: `#2 Dive 입력 ${baseSnap.diveAngleDeg}° → 적용 ${r.value.toFixed(1)}° · Tracking 입력 ${baseSnap.trackingTimeSec} s → ${r.trackingTimeSec?.toFixed(1)} s`,
      rollInAltitude: `#2 Roll-in Altitude ${Math.round(r.value).toLocaleString("en-US")} ft${r.pitch ? ` · 요구 피치 ${r.pitch.requiredPitchDeg >= 0 ? "+" : ""}${r.pitch.requiredPitchDeg.toFixed(1)}° (${r.pitch.deltaFt >= 0 ? "+" : ""}${Math.round(r.pitch.deltaFt).toLocaleString("en-US")} ft / ${r.pitch.groundNm.toFixed(1)} NM, ${Math.round(r.pitch.verticalFpm).toLocaleString("en-US")} fpm, Approach 시작 → Roll-in 3초 전, 등속)` : ""}`,
    }[r.knob] ?? `${r.key} ${r.value}`;
    timeStatus.textContent = `${label} 입력 → #1 Impact 기준 Release ${Number.isFinite(flown) ? `${flown >= 0 ? "+" : ""}${flown.toFixed(1)}` : "-"} s (목표 ${r.want}) · 계산 ${r.runs}회, ${((performance.now() - started) / 1000).toFixed(1)} s${r.status === "CLOSEST" ? ` · ${r.message}` : ""}${missed.length && r.status === "OK" && (knob === "auto" || r.knob !== knob) ? ` · 앞 단계(${missed.join(", ")})로는 안 맞음` : ""}`;
  }));

  // ---- step 3: Fine tune ----
  let tuneEdited = false;
  const tuneNow = (ar) => {
    const t = tuneTarget.value;
    if (t === "approachSec") return Number.isFinite(ar?.result?.timing?.approachSec) ? ar.result.timing.approachSec.toFixed(1) : "";
    if (t === "approachRangeNm") return Number.isFinite(ar?.result?.resolved?.approachRangeNm) ? ar.result.resolved.approachRangeNm.toFixed(2) : "";
    if (t === "offsetAngleDeg") return wantOa() > 0 ? String(wantOa()) : Number.isFinite(ar?.result?.geometry?.offsetAngleDeg) ? Math.abs(ar.result.geometry.offsetAngleDeg).toFixed(1) : "";
    const alt = ar?.result?.profile?.public?.resolvedInitialAltitudeMslFt;
    return Number.isFinite(alt) ? String(Math.round(alt)) : "";
  };
  // What the target reads now (the "목표값" field starts from it, except the Offset Angle, which starts from step 2).
  const tuneFlown = (ar, t) => (t === "offsetAngleDeg" ? (Number.isFinite(ar?.result?.geometry?.offsetAngleDeg) ? Math.abs(ar.result.geometry.offsetAngleDeg).toFixed(1) : "") : tuneNow(ar));
  const limitValue = (input, fallback) => { const v = Number(input.value); return Number.isFinite(v) ? Math.abs(v) : fallback; };
  function syncTune(ar) {
    tuneKnob.disabled = tuneTarget.value === "rollInAltitudeMslFt" || tuneTarget.value === "offsetAngleDeg";
    if (tuneKnob.disabled) tuneKnob.value = "bdp";
    if (!tuneEdited && document.activeElement !== tuneValue) tuneValue.value = tuneNow(ar);
    fineTune.disabled = busy || !tunePool || !ar;
  }
  tuneTarget.addEventListener("change", () => { tuneEdited = false; syncTune(answer?.output?.aircraftResults?.[1]); });
  tuneValue.addEventListener("input", () => { tuneEdited = true; });
  const KNOB_TEXT = { rollInAltitudeMslFt: ["Roll-in Altitude", "ft", 0], trackingTimeSec: ["Tracking Time", "s", 1], angleOffDeg: ["Angle Off", "°", 0], attackHeadingDeg: ["Attack Heading", "°", 0] };
  const TARGET_TEXT = { approachSec: ["Approach Time", "s", 1], approachRangeNm: ["Approach Range", "NM", 2], rollInAltitudeMslFt: ["Roll-in Alt", "ft", 0], offsetAngleDeg: ["Offset Angle", "°", 1] };
  const fpmText = (v) => (Number.isFinite(v) ? `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v)).toLocaleString("en-US")}` : "Approach 3 s 이하");
  fineTune.addEventListener("click", () => run(async () => {
    const limits = { climbFpm: limitValue(climbLimit, OFFSET_FINE_TUNE_V0_1.defaultLimits.climbFpm), descentFpm: limitValue(descentLimit, OFFSET_FINE_TUNE_V0_1.defaultLimits.descentFpm) };
    const request = { target: tuneTarget.value, value: Number(tuneValue.value), knob: tuneKnob.value, limits };
    if (!Number.isFinite(request.value)) { tuneStatus.textContent = "목표값을 숫자로 넣어 주세요."; return; }
    const step3 = (isVip() || pressed(mainLock("vrpReference"))) && (pressed(mainLock("angleOffDeg")) || pressed(mainLock("attackHeadingDeg")));
    if ((request.knob === "offset" || request.target === "offsetAngleDeg") && !step3) {
      tuneStatus.textContent = request.target === "offsetAngleDeg"
        ? "Roll-in 고도로 Offset Angle을 맞추려면 3단계를 먼저 확정하세요 (VRP LOCK + Angle Off 또는 Attack Heading LOCK, Offset Angle은 풀림)."
        : "Offset Angle로 맞추려면 3단계를 먼저 확정하세요 (VRP LOCK + Angle Off 또는 Attack Heading LOCK).";
      return;
    }
    if (request.target === "offsetAngleDeg" && pressed(mainLock("offsetAngleDeg"))) { tuneStatus.textContent = "Offset Angle이 LOCK이면 Roll-in 고도로 바뀌지 않습니다. Offset Angle LOCK을 푸세요."; return; }
    let base;
    try { base = fineTuneBaseline(answer); } catch { tuneStatus.textContent = "#1의 계산 결과가 있어야 합니다."; return; }
    const started = performance.now();
    tuneStatus.textContent = "Fine tune 계산 중…";
    const r = await tunePool.point(base, request, "fineTune");
    if (!r || r.status === "FAILED" || !Number.isFinite(r.value)) { tuneStatus.textContent = `Fine tune 실패: ${r?.message ?? "답이 없습니다"}`; return; }
    const [kLabel, kUnit, kDigits] = KNOB_TEXT[r.key] ?? [r.key, "", 1];
    const [tLabel, tUnit, tDigits] = TARGET_TEXT[r.target];
    const text = r.key === "trackingTimeSec" ? r.value.toFixed(1) : String(Math.round(r.value));
    await setField(r.key, text);
    tuneEdited = false;
    const flown = Number(tuneFlown(answer?.output?.aircraftResults?.[1], r.target));
    const c = r.change;
    const fpm = c && Math.abs(c.deltaFt) >= 0.5 ? `${fpmText(c.verticalFpm)} fpm (${c.deltaFt >= 0 ? "+" : "−"}${ft(Math.abs(c.deltaFt))} ft / ${Number.isFinite(c.sec) ? c.sec.toFixed(1) : "-"} s)` : c ? "0 (고도 그대로)" : "-";
    setOut("tuneFpm", fpm);
    const over = c && r.target === "rollInAltitudeMslFt" && (c.verticalFpm > limits.climbFpm || c.verticalFpm < -limits.descentFpm) ? ` · 한도(+${limits.climbFpm.toLocaleString("en-US")} / −${limits.descentFpm.toLocaleString("en-US")} fpm) 초과` : "";
    tuneStatus.textContent = `${kLabel} ${Number(text).toFixed(kDigits)}${kUnit === "°" ? "°" : ` ${kUnit}`} 입력 → ${tLabel} ${Number.isFinite(flown) ? flown.toFixed(tDigits) : "-"}${tUnit === "°" ? "°" : ` ${tUnit}`} (목표 ${r.want}) · Roll-in 고도 변경 ${fpm}${over} · 계산 ${r.runs}회, ${((performance.now() - started) / 1000).toFixed(1)} s${r.status === "CLOSEST" || r.status === "LIMIT" ? ` · ${r.message}` : ""}`;
    tuneStatus.dataset.level = r.status === "LIMIT" || over ? "warn" : "none";
  }));

  // ---- step 3: the Angle Off range for the step-2 VRP and Offset Angle ----
  let region = null; // { signature, points, solutions, done, total, ms, rollInFree, offsetAngleDeg }
  let regionJob = 0;
  let regionTimer = null;
  let active = false;
  let pickEdited = false;
  const round = (k, v) => (typeof v === "number" ? +v.toFixed(3) : v);
  const wantOa = () => Math.abs(Number(targetOa.value));
  // The baseline's own Angle Off / heading / solved Offset values and LOCKs do not change the region; the Roll-in
  // Altitude does only when it is held.
  const regionSignatureOf = (base) => {
    const b = structuredClone(base);
    for (const key of ["angleOffDeg", "attackHeadingDeg", "offsetAngleDeg", "actionRangeNm", "approachRangeNm"]) delete b.values[key];
    delete b.locks; delete b.state.driver;
    return JSON.stringify([b, wantOa()], round);
  };
  function scheduleRegion(delay = 700) {
    if (!active || !regionPool || isVip() || !(wantOa() > 0)) return;
    let base;
    try { base = regionBaseline(answer); } catch { return; }
    const signature = regionSignatureOf(base);
    if (region?.signature === signature) return;
    clearTimeout(regionTimer);
    regionTimer = setTimeout(() => runRegion(base, signature), delay);
  }
  targetOa.addEventListener("input", () => { targetEdited = true; scheduleRegion(900); });
  targetOa.addEventListener("change", () => { targetEdited = true; scheduleRegion(0); });
  pickAo.addEventListener("input", () => { pickEdited = true; });
  async function runRegion(base, signature) {
    const id = ++regionJob;
    regionPool.clear();
    const started = performance.now();
    const points = [];
    const offsetAngleDeg = wantOa();
    // 0.1.15: the Roll-in Altitude is held (its make-up is step 4's Fine tune).
    const rollInFree = false;
    region = { signature, base, points, solutions: [], done: 0, total: ANGLE_OFF_GRID.length, ms: 0, rollInFree, offsetAngleDeg };
    renderRegionStep(answer?.output?.aircraftResults?.[1]);
    let queued = false;
    await Promise.all(coarseFirst(ANGLE_OFF_GRID).map((ao) => regionPool.point(base, { angleOffDeg: ao, offsetAngleDeg, rollInFree, minTrack: !rollInFree }, "region").then((point) => {
      if (id !== regionJob || !point) return;
      points.push(point);
      region.done += 1;
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (id === regionJob) renderRegionStep(answer?.output?.aircraftResults?.[1]); }); }
    })));
    if (id !== regionJob) return;
    // Roll-in Altitude held: the Angle Offs where the solved Offset Angle crosses the set one.
    if (!rollInFree) {
      // Whole points (not only the residuals): a solution may be a sweep point itself and needs its Attack Heading.
      const found = await regionPool.point(base, { points, offsetAngleDeg }, "regionHeld");
      if (id !== regionJob) return;
      region.solutions = Array.isArray(found) ? found.filter((p) => p.fits) : [];
    }
    region.ms = performance.now() - started;
    renderRegionStep(answer?.output?.aircraftResults?.[1]);
  }
  // 0.1.10: only the Roll-in side opposite the Offset turn (the side flown) is a possible region.
  const flownSide = () => answer?.output?.aircraftResults?.[1]?.result?.geometry?.direction?.rollDirection ?? null;
  const onSide = (p) => { const sd = flownSide(); return !sd || !p?.rollDirection || p.rollDirection === sd; };
  // The points drawn: with the altitude free, every Angle Off that found its Roll-in Altitude; held, the solutions only.
  const drawnPoints = () => (!region ? [] : region.solutions.filter(onSide));
  // The Top View (owner 2026-11-24, "vrp와 옵셋 앵글을 변화시키면서 가용 오프셋 영역이나 헤딩 영역 그래프가 나오지 않고 그냥 픽스된
  // 값만 나오네"): with the Roll-in Altitude held, the region drawn is the whole Angle Off sweep at this VRP, each point
  // with the Offset Angle it gives (the Offset Angle changing along it), and the set Offset Angle's solutions are red
  // rings on it. With the altitude free, the points that fit.
  const regionDrawn = () => (!region ? [] : region.points.filter(onSide));
  const regionMarks = () => (!region ? [] : region.solutions.filter((p) => p.level !== "bad").map((p) => ({ ...p, label: `Offset Angle ${region.offsetAngleDeg}° · ` })));
  const span = (r, key, f) => (r && Number.isFinite(r[`${key}FromDeg`]) ? `${f(r[`${key}FromDeg`])}–${f(r[`${key}ToDeg`])}` : null);
  const hdg3 = (v) => String(Math.round(((v % 360) + 360) % 360)).padStart(3, "0");
  const deg0 = (v) => `${Math.round(v)}°`;
  const deg1 = (v) => `${v.toFixed(1)}°`;
  const SIDE_NAME = { RIGHT: "R", LEFT: "L" };
  function renderRegionStep(ar) {
    const g = ar?.result?.geometry;
    const pts = drawnPoints();
    const side = g?.direction?.rollDirection ?? null;
    const sweep = region ? regionSummary(region.points, side) : null;
    const done = region && region.done >= region.total && region.ms > 0;
    if (isVip()) regionStatus.textContent = "VIP 모드: 가능 범위는 VRP 모드에서 그립니다.";
    else if (!(wantOa() > 0)) regionStatus.textContent = "2단계에 Offset Angle을 넣으세요.";
    else if (!regionPool) regionStatus.textContent = "-";
    else if (!region) regionStatus.textContent = "Angle Off 가용 범위: 계산 대기";
    else {
      const mode = "Roll-in 고도 고정";
      regionStatus.textContent = !done
        ? `Angle Off 가용 범위 계산 중 ${region.done} / ${region.total} (VRP 고정, Offset Angle ${region.offsetAngleDeg}°, ${mode})`
        : `VRP 고정 · 선은 Offset Angle이 변하는 Angle Off 전체 (점 옆 숫자 = Offset Angle), 빨간 원 = Offset Angle ${region.offsetAngleDeg}°, 연한 띠 = Tracking Time 2 s까지 · ${mode} · Track 2 s 미만 제외 · Roll-in은 Offset 반대쪽만 · Angle Off ${ANGLE_OFF_GRID[0]}–${ANGLE_OFF_GRID.at(-1)}° 5° 간격 · ${(region.ms / 1000).toFixed(1)} s · 점에 마우스를 올리면 값`;
    }
    renderRegionTopView(topSvg, {
      points: regionDrawn(), marks: regionMarks(), summaries: region && side ? { [side]: sweep } : {}, labels: REGION_LABELS, maxJoinDeg: 5.01,
      current: g ? { geometry: g, popPoint: null, approachRangeNm: ar.result.resolved?.approachRangeNm, attackHeadingDeg: g.attackHeadingDeg } : null,
      upHeadingDeg: topIpBottom ? Number(ar?.result?.resolved?.runInHeadingDeg ?? g?.runInHeadingDeg ?? 0) : 0,
    });
    topSvg.__onView = (box) => pinTopView(topSvg, box);
    topSvg.__viewport?.refresh();
    if (!followerCard.hidden) renderFollowerRegion(); // #1's region is drawn in grey there
    const fitting = pts.filter((p) => p.level === "ok" || p.level === "warn").sort((a, b) => a.angleOffDeg - b.angleOffDeg);
    if (region) {
      // The sweep's range (any Offset Angle) first, then the Angle Offs that give the set one.
      const aoAll = span(sweep?.possible, "angleOff", deg0);
      const atkAll = span(sweep?.possible, "attackHeading", hdg3);
      const oas = region.points.filter((p) => p.level !== "bad" && (!side || p.rollDirection === side)).map((p) => Math.abs(p.offsetAngleDeg)).filter(Number.isFinite);
      const oaAll = oas.length ? `${Math.round(Math.min(...oas))}–${Math.round(Math.max(...oas))}°` : null;
      const atOa = `OA ${region.offsetAngleDeg}°: `;
      setOut("regionAo", !done ? (aoAll ?? "-") : `${aoAll ?? "없음"}${oaAll ? ` (OA ${oaAll})` : ""} · ${atOa}${fitting.length ? fitting.map((p) => `${deg1(p.angleOffDeg)}${p.level === "warn" ? " (WARNING)" : ""}`).join(" / ") : "없음"}`);
      const atks = fitting.map((p) => p.attackHeadingDeg).filter(Number.isFinite).map(hdg3);
      setOut("regionAtk", !done ? (atkAll ?? "-") : `${atkAll ?? "없음"} · ${atOa}${atks.length ? atks.join(" / ") : "없음"}`);
    } else {
      setOut("regionAo", "-");
      setOut("regionAtk", "-");
    }
    regionNote.textContent = !done || !g || fitting.length ? ""
      : `지금 Roll-in 고도로는 Offset Angle ${region.offsetAngleDeg}°가 되는 Angle Off가 없습니다. 선 위에서 가까운 Angle Off를 고른 뒤 4단계 미세튜닝의 목표 "Offset Angle (Roll-in 고도)"로 맞추거나, VRP·Offset Angle을 바꿔 보세요.`;
    regionNote.dataset.level = regionNote.textContent ? "warn" : "none";
  }
  // 확정 3: the Angle Off picked (or the nearest fitting one).
  async function applyAngleOff() {
    if (isVip() || !region) return;
    const fitting = drawnPoints().filter((p) => p.level === "ok" || p.level === "warn");
    let ao = Number(pickAo.value);
    if (!Number.isFinite(ao)) ao = fitting[0]?.angleOffDeg;
    if (!Number.isFinite(ao)) { regionNote.textContent = "Angle Off를 넣으세요."; return; }
    if (!pickEdited && fitting.length) ao = fitting.reduce((b, p) => (Math.abs(p.angleOffDeg - ao) < Math.abs(b.angleOffDeg - ao) ? p : b)).angleOffDeg;
    await press(mainLock("attackHeadingDeg"), false);
    await releaseSolved();
    await press(mainLock("angleOffDeg"), true);
    await setField("angleOffDeg", ao.toFixed(1));
    pickEdited = false;
  }
  // ---- step 3: the VRP × Angle Off map ----
  const MAP_AO = Object.freeze(Array.from({ length: 17 }, (_, i) => 10 + i * 10));
  let vrpMap = null; // { signature, vrps, cells, done, total, ms }
  let mapJob = 0;
  let mapTimer = null;
  const mapSignatureOf = (base) => {
    const b = structuredClone(base);
    for (const key of ["angleOffDeg", "attackHeadingDeg", "offsetAngleDeg", "actionRangeNm", "approachRangeNm", "vrpRangeNm", "ipRangeNm"]) delete b.values[key];
    delete b.locks; delete b.state.driver;
    return JSON.stringify(b, round);
  };
  const mapVrps = (cur) => {
    const c = Math.round(Number.isFinite(cur) ? cur : 7);
    const from = Math.max(2, c - 5);
    return Array.from({ length: 11 }, (_, i) => from + i);
  };
  function scheduleMap() {
    if (!active || !mapPool || isVip()) return;
    let base;
    try { base = regionBaseline(answer); } catch { return; }
    const signature = mapSignatureOf(base);
    const vrps = mapVrps(Number(base.values.vrpRangeNm));
    // A VRP outside the drawn rows redraws the rows; otherwise the same map stays.
    if (vrpMap?.signature === signature && vrpMap.vrps.includes(Math.round(Number(base.values.vrpRangeNm)))) return;
    clearTimeout(mapTimer);
    mapTimer = setTimeout(() => runMap(base, vrps, signature), 700);
  }
  async function runMap(base, vrps, signature) {
    const id = ++mapJob;
    mapPool.clear();
    const started = performance.now();
    const cells = [];
    vrpMap = { signature, vrps, cells, done: 0, total: vrps.length * MAP_AO.length, ms: 0 };
    renderMapStep(answer?.output?.aircraftResults?.[1]);
    let queued = false;
    // Coarse first (every 15° and every other VRP), so the map shows early.
    const jobs = vrps.flatMap((v, vi) => MAP_AO.map((ao) => [v, ao, (ao % 30 === 10 && vi % 2 === 0) ? 0 : 1])).sort((a, b) => a[2] - b[2]);
    await Promise.all(jobs.map(([v, ao]) => {
      const b = structuredClone(base);
      b.values.vrpRangeNm = v;
      return mapPool.point(b, { angleOffDeg: ao }, "region").then((cell) => {
        if (id !== mapJob || !cell) return;
        cells.push({ ...cell, vrpRangeNm: v, angleOffDeg: ao });
        vrpMap.done += 1;
        if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (id === mapJob) renderMapStep(answer?.output?.aircraftResults?.[1]); }); }
      });
    }));
    if (id !== mapJob) return;
    vrpMap.ms = performance.now() - started;
    renderMapStep(answer?.output?.aircraftResults?.[1]);
  }
  function renderMapStep(ar) {
    if (isVip()) { mapStatus.textContent = "VIP 모드: 지도는 VRP 모드에서 그립니다."; mapSvg.replaceChildren(); setTargets("-"); return; }
    if (!vrpMap) { mapStatus.textContent = mapPool ? "VRP × Angle Off 지도: 계산 대기" : "-"; return; }
    const g = ar?.result?.geometry;
    const out = renderVrpMap(mapSvg, vrpMap.cells, {
      vrps: vrpMap.vrps, angleOffs: MAP_AO, targetOffsetAngleDeg: wantOa(),
      current: g ? { vrpRangeNm: Number(ar?.result?.resolved?.vrpRangeNm), angleOffDeg: g.angleOffDeg } : null,
      onPick: busy ? null : pickCell,
    });
    mapSvg.__onView = (box) => pinVrpMap(mapSvg, box);
    mapSvg.__viewport?.refresh();
    const done = vrpMap.done >= vrpMap.total && vrpMap.ms > 0;
    mapStatus.textContent = done
      ? `Roll-in ${ft(Number(regionBaseOf()?.values?.rollInAltitudeMslFt))} ft 고정 · VRP ${vrpMap.vrps[0]}–${vrpMap.vrps.at(-1)} NM × Angle Off ${MAP_AO[0]}–${MAP_AO.at(-1)}° · ${vrpMap.total}칸 ${(vrpMap.ms / 1000).toFixed(1)} s · 칸에 마우스를 올리면 값, 누르면 적용`
      : `VRP × Angle Off 지도 계산 중 ${vrpMap.done} / ${vrpMap.total}`;
    const crossings = [...(out?.crossings ?? [])].sort((a, b) => a.vrpRangeNm - b.vrpRangeNm || a.angleOffDeg - b.angleOffDeg);
    if (!(wantOa() > 0)) setTargets("2단계에 Offset Angle을 넣으세요");
    else if (crossings.length) setTargets(crossings);
    else setTargets(done ? `이 범위에 Offset Angle ${wantOa()}°가 되는 곳이 없습니다` : "-");
  }
  // The target crossings, one button each ("VRP 4 NM → Angle Off 47°"); pressing applies it as a map cell would.
  function setTargets(list) {
    if (!Array.isArray(list)) { mapTargets.replaceChildren(el("span", { class: "unit", text: list })); return; }
    mapTargets.replaceChildren(...list.map((c) => {
      const ao = Math.round(c.angleOffDeg * 10) / 10;
      const b = el("button", { class: "capture-button design-map-target", type: "button", "data-design-map-target": `${c.vrpRangeNm}/${ao}`, text: `VRP ${c.vrpRangeNm} NM → Angle Off ${ao.toFixed(1)}°` });
      b.disabled = busy;
      b.addEventListener("click", () => pickCell({ vrpRangeNm: c.vrpRangeNm, angleOffDeg: ao, offsetAngleDeg: wantOa() }));
      return b;
    }));
  }
  const regionBaseOf = () => { try { return regionBaseline(answer); } catch { return null; } };
  // A cell pressed: its VRP and Angle Off go to the page (VRP LOCK, Angle Off LOCK; the Offset Angle is solved), and
  // its Offset Angle becomes the step-2 target so the Top View below follows.
  function pickCell(cell) {
    run(async () => {
      targetOa.value = Math.abs(cell.offsetAngleDeg).toFixed(1);
      targetEdited = true;
      await setField("vrpRangeNm", String(cell.vrpRangeNm));
      await press(mainLock("vrpReference"), true);
      await press(mainLock("attackHeadingDeg"), false);
      await releaseSolved();
      await press(mainLock("angleOffDeg"), true);
      await setField("angleOffDeg", String(cell.angleOffDeg));
      pickEdited = false;
      scheduleRegion(0);
    });
  }
  targetOa.addEventListener("input", () => renderMapStep(answer?.output?.aircraftResults?.[1]));

  // ---- step 5: the #2 Top View (owner 2026-11-25, "2번기 angle off와 attack heading 구하는 탑뷰에서 1번기의 영역도 구해줘") ----
  // #2's Angle Off swept 5–175° (5°) with the whole Flight as the page sends it (offset-follower-region-v1.1, one Flight
  // solve each), drawn as the step-3 region; #1's step-3 region and flown path in grey under it.
  let followerJob = 0;
  let followerTimer = null;
  const followerSignatureOf = (base) => {
    const b = structuredClone(base);
    delete b.edits;
    const r = b.aircraft?.[FOLLOWER];
    if (r) { delete r.values?.angleOffDeg; delete r.values?.attackHeadingDeg; if (r.options) { delete r.options.angleOffLocked; delete r.options.attackHeadingLocked; } }
    return JSON.stringify(b, round);
  };
  function scheduleFollowerRegion() {
    if (!active || !followerPool || isVip() || hiddenAircraft.has(FOLLOWER) || Number(answer?.input?.flightSize ?? 1) < FOLLOWER) return;
    let base;
    try { base = followerTimeBaseline(answer, FOLLOWER); } catch { return; }
    delete base.edits;
    const signature = followerSignatureOf(base);
    if (followerRegion?.signature === signature) return;
    clearTimeout(followerTimer);
    followerTimer = setTimeout(() => runFollowerRegion(base, signature), 900);
  }
  async function runFollowerRegion(base, signature) {
    const id = ++followerJob;
    followerPool.clear();
    const started = performance.now();
    const points = [];
    followerRegion = { signature, points, done: 0, total: ANGLE_OFF_GRID.length, ms: 0 };
    renderFollowerRegion();
    let queued = false;
    await Promise.all(coarseFirst(ANGLE_OFF_GRID).map((ao) => followerPool.point(base, { number: FOLLOWER, angleOffDeg: ao }, "followerRegion").then((point) => {
      if (id !== followerJob || !point) return;
      points.push(point);
      followerRegion.done += 1;
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (id === followerJob) renderFollowerRegion(); }); }
    })));
    if (id !== followerJob) return;
    followerRegion.ms = performance.now() - started;
    renderFollowerRegion();
    renderFollower(); // the Roll-in side may come from the region when #2 has no answer
  }
  function renderFollowerRegion() {
    if (followerCard.hidden) return;
    const ar1 = answer?.output?.aircraftResults?.[1];
    const ar2 = answer?.output?.aircraftResults?.[FOLLOWER];
    const g2 = ar2?.result?.geometry;
    const side = g2?.direction?.rollDirection ?? null;
    const pts = followerRegion?.points ?? [];
    const done = followerRegion && followerRegion.done >= followerRegion.total && followerRegion.ms > 0;
    followerRegionStatus.textContent = isVip() ? "VIP 모드: 가능 범위는 VRP 모드에서 그립니다."
      : !followerPool ? "-"
      : !followerRegion ? "#2 가능 영역: 계산 대기"
      : !done ? `#2 Angle Off 가능 영역 계산 중 ${followerRegion.done} / ${followerRegion.total}`
      : `#2의 다른 조건은 그대로 두고 Angle Off ${ANGLE_OFF_GRID[0]}–${ANGLE_OFF_GRID.at(-1)}°를 5° 간격으로 계산 · 현재 #2 Roll-in 쪽 · 회색 = #1 가능 영역과 #1 경로 · ${(followerRegion.ms / 1000).toFixed(1)} s · 점에 마우스를 올리면 값`;
    const summary = regionSummary(pts, side);
    const g1 = ar1?.result?.geometry;
    renderRegionTopView(followerSvg, {
      points: pts, summaries: side ? { [side]: summary } : {}, labels: { ...REGION_LABELS, footer: "회색 = #1 · INVALID는 그리지 않음", pointTail: (p) => `${Number.isFinite(p.releaseFromLeadImpactSec) ? ` · #1 Impact → #2 Release ${p.releaseFromLeadImpactSec >= 0 ? "+" : ""}${p.releaseFromLeadImpactSec.toFixed(1)} s` : ""}${Number.isFinite(p.approachSec) ? ` · Approach ${p.approachSec.toFixed(1)} s` : ""}` },
      maxJoinDeg: 5.01, aircraftLabel: "#2",
      ghosts: g1 ? [{ label: "#1", points: regionDrawn(), geometry: g1 }] : [],
      current: g2 ? { geometry: g2, popPoint: null, approachRangeNm: ar2.result.resolved?.approachRangeNm, attackHeadingDeg: g2.attackHeadingDeg } : null,
      upHeadingDeg: topIpBottom ? Number(ar2?.result?.resolved?.runInHeadingDeg ?? g2?.runInHeadingDeg ?? 0) : 0,
    });
    followerSvg.__onView = (box) => pinTopView(followerSvg, box);
    followerSvg.__viewport?.refresh();
    ipBottomButton2.setAttribute("aria-pressed", String(topIpBottom));
    ipBottomButton2.classList.toggle("active", topIpBottom);
    setOut("regionAo2", span(summary?.possible, "angleOff", deg0) ?? (done ? "없음" : "-"));
    setOut("regionAtk2", span(summary?.possible, "attackHeading", hdg3) ?? (done ? "없음" : "-"));
    const times = pts.filter((p) => (p.level === "ok" || p.level === "warn") && (!side || p.rollDirection === side)).map((p) => p.releaseFromLeadImpactSec).filter(Number.isFinite);
    const sg = (v) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}`;
    setOut("regionTime2", times.length ? `${sg(Math.min(...times))} ~ ${sg(Math.max(...times))}` : done ? "없음" : "-");
  }

  // ---- step 5-1: the #2 Action Range × Angle Off map (owner 2026-12-16, "디자인 탭에서 #2에 오프셋 앵글오프 테이블이 없네") ----
  // Step 3's VRP × Angle Off map for #2: its Action Range (Target → its Action Point, a row) and Angle Off (a column) both
  // LOCKed, one Flight solve each (offset-follower-region followerMapPoint), the colour = #2's Offset Angle. #1 and #2's other
  // conditions stay as the page has them; Angle #1 and Time #1 are off in every cell (the cell sets the Action Range itself).
  // Only #1 and #2 are flown (#3 / #4 do not move #2).
  let followerMap = null; // { signature, rows, cells, done, total, ms }
  let followerMapJob = 0;
  let followerMapTimer = null;
  const wantFollowerOa = () => Math.abs(Number(followerTargetOa.value));
  const followerSide = () => answer?.output?.aircraftResults?.[FOLLOWER]?.result?.geometry?.direction?.rollDirection ?? null;
  const followerActionNow = () => Number(answer?.output?.aircraftResults?.[FOLLOWER]?.result?.resolved?.actionRangeNm ?? answer?.input?.aircraft?.[FOLLOWER]?.values?.actionRangeNm);
  const followerMapBase = () => {
    const base = followerTimeBaseline(answer, FOLLOWER);
    delete base.edits;
    base.flightSize = FOLLOWER;
    for (const n of Object.keys(base.aircraft)) if (Number(n) > FOLLOWER) delete base.aircraft[n];
    return base;
  };
  // #2's own Angle Off / heading / Offset values and LOCKs do not change the map (each cell sets them), nor do the values the BE
  // writes back as results (derivedKeys, the IAA: a cell pressed moves them); the side its Attack Heading is on does (the BE
  // keeps that Roll-in side), and so does the rest of the Flight.
  const followerMapSignatureOf = (base) => {
    const b = structuredClone(base);
    const r = b.aircraft?.[FOLLOWER];
    if (r) {
      for (const key of [...(r.derivedKeys ?? []), "iaaDeg", "angleOffDeg", "attackHeadingDeg", "offsetAngleDeg", "actionRangeNm", "approachRangeNm"]) delete r.values?.[key];
      delete r.derivedKeys;
      if (r.options) for (const key of ["angleOffLocked", "attackHeadingLocked", "offsetAngleLocked", "actionRangeLocked", "approachRangeLocked", "sameAngleAsLead", "sameTimeAsLead"]) delete r.options[key];
      if (r.state) delete r.state.driver;
    }
    return JSON.stringify([b, followerSide()], round);
  };
  const followerMapRows = (cur) => {
    const c = Math.round(Number.isFinite(cur) ? cur : 7);
    const from = Math.max(1, c - 5);
    return Array.from({ length: 11 }, (_, i) => from + i);
  };
  function scheduleFollowerMap() {
    if (!active || !followerMapPool || isVip() || hiddenAircraft.has(FOLLOWER) || Number(answer?.input?.flightSize ?? 1) < FOLLOWER) return;
    let base;
    try { base = followerMapBase(); } catch { return; }
    const signature = followerMapSignatureOf(base);
    const cur = followerActionNow();
    const rows = followerMapRows(cur);
    // An Action Range outside the drawn rows redraws the rows; otherwise the same map stays.
    clearTimeout(followerMapTimer); // a change that came back to the drawn map's own conditions needs no new run
    if (followerMap?.signature === signature && (!Number.isFinite(cur) || followerMap.rows.includes(Math.round(cur)))) return;
    followerMapTimer = setTimeout(() => runFollowerMap(base, rows, signature), 1100);
  }
  async function runFollowerMap(base, rows, signature) {
    const id = ++followerMapJob;
    followerMapPool.clear();
    const started = performance.now();
    const cells = [];
    followerMap = { signature, rows, cells, done: 0, total: rows.length * MAP_AO.length, ms: 0 };
    renderFollowerMap();
    let queued = false;
    // Coarse first (every 30° from 10° and every other row), so the map shows early.
    const jobs = rows.flatMap((r, ri) => MAP_AO.map((ao) => [r, ao, (ao % 30 === 10 && ri % 2 === 0) ? 0 : 1])).sort((a, b) => a[2] - b[2]);
    await Promise.all(jobs.map(([r, ao]) => followerMapPool.point(base, { number: FOLLOWER, actionRangeNm: r, angleOffDeg: ao }, "followerMap").then((cell) => {
      if (id !== followerMapJob || !cell) return;
      cells.push({ ...cell, actionRangeNm: r, angleOffDeg: ao });
      followerMap.done += 1;
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (id === followerMapJob) renderFollowerMap(); }); }
    })));
    if (id !== followerMapJob) return;
    followerMap.ms = performance.now() - started;
    renderFollowerMap();
  }
  // An unfinished map is dropped (it is drawn again when #2 is shown / Design is entered again).
  function dropFollowerMap() {
    clearTimeout(followerMapTimer);
    if (followerMap && !(followerMap.ms > 0)) { followerMapJob += 1; followerMap = null; followerMapPool?.clear?.(); }
  }
  followerTargetOa.addEventListener("input", () => { followerTargetEdited = true; renderFollowerMap(); });
  function renderFollowerMap() {
    if (followerCard.hidden) return;
    const ar2 = answer?.output?.aircraftResults?.[FOLLOWER];
    const g2 = ar2?.result?.geometry;
    if (!followerTargetEdited && document.activeElement !== followerTargetOa) followerTargetOa.value = Number.isFinite(g2?.offsetAngleDeg) ? Math.abs(g2.offsetAngleDeg).toFixed(1) : "";
    if (isVip()) { followerMapStatus.textContent = "VIP 모드: 지도는 VRP 모드에서 그립니다."; followerMapSvg.replaceChildren(); setFollowerTargets("-"); return; }
    if (!followerMap) { followerMapStatus.textContent = followerMapPool ? "#2 Action Range × Angle Off 지도: 계산 대기" : "-"; return; }
    const side = g2?.direction?.rollDirection ?? null;
    // Only the Roll-in side #2 flies is a possible region (as on its Top View).
    const cells = followerMap.cells.filter((c) => !side || !c.rollDirection || c.rollDirection === side);
    const out = renderVrpMap(followerMapSvg, cells, {
      vrps: followerMap.rows, angleOffs: MAP_AO, targetOffsetAngleDeg: wantFollowerOa(),
      current: g2 ? { actionRangeNm: followerActionNow(), angleOffDeg: g2.angleOffDeg } : null,
      onPick: busy ? null : pickFollowerCell,
      rowKey: "actionRangeNm", rowName: "#2 Action Range", rowAxisLabel: "#2 Action Range (NM)",
      title: "#2 Action Range × Angle Off · 칸 색 = #2 Offset Angle", hatchId: "follower-map-hatch",
      pickHint: "이 Action Range와 Angle Off를 #2에 넣음",
      tooltipTail: (c) => (Number.isFinite(c.releaseFromLeadImpactSec) ? ` · #1 Impact → #2 Release ${c.releaseFromLeadImpactSec >= 0 ? "+" : ""}${c.releaseFromLeadImpactSec.toFixed(1)} s` : ""),
    });
    followerMapSvg.__onView = (box) => pinVrpMap(followerMapSvg, box);
    followerMapSvg.__viewport?.refresh();
    const done = followerMap.done >= followerMap.total && followerMap.ms > 0;
    followerMapStatus.textContent = done
      ? `#2 Action Range ${followerMap.rows[0]}–${followerMap.rows.at(-1)} NM × Angle Off ${MAP_AO[0]}–${MAP_AO.at(-1)}° · ${followerMap.total}칸 ${(followerMap.ms / 1000).toFixed(1)} s${side ? ` · #2 Roll-in ${SIDE_LR[side]}` : ""} · 칸에 마우스를 올리면 값, 누르면 적용`
      : `#2 Action Range × Angle Off 지도 계산 중 ${followerMap.done} / ${followerMap.total}`;
    const crossings = [...(out?.crossings ?? [])].sort((a, b) => a.actionRangeNm - b.actionRangeNm || a.angleOffDeg - b.angleOffDeg);
    if (!(wantFollowerOa() > 0)) setFollowerTargets("#2 목표 Offset Angle을 넣으세요");
    else if (crossings.length) setFollowerTargets(crossings);
    else setFollowerTargets(done ? `이 범위에 #2 Offset Angle ${wantFollowerOa()}°가 되는 곳이 없습니다` : "-");
  }
  // The target crossings, one button each ("Action Range 5 NM → Angle Off 47°"); pressing applies it as a map cell would.
  function setFollowerTargets(list) {
    if (!Array.isArray(list)) { followerMapTargets.replaceChildren(el("span", { class: "unit", text: list })); return; }
    followerMapTargets.replaceChildren(...list.map((c) => {
      const ao = Math.round(c.angleOffDeg * 10) / 10;
      const b = el("button", { class: "capture-button design-map-target", type: "button", "data-design-follower-map-target": `${c.actionRangeNm}/${ao}`, text: `Action Range ${c.actionRangeNm} NM → Angle Off ${ao.toFixed(1)}°` });
      b.disabled = busy;
      b.addEventListener("click", () => pickFollowerCell({ actionRangeNm: c.actionRangeNm, angleOffDeg: ao, offsetAngleDeg: wantFollowerOa() }));
      return b;
    }));
  }
  // A cell pressed: its Action Range and Angle Off go into #2's own fields with both LOCKs on (Angle #1, Time #1, the Offset
  // Angle / Attack Heading / Approach LOCKs off, so the BE solves them as the cell did), and its Offset Angle becomes the target.
  function pickFollowerCell(cell) {
    run(async () => {
      followerTargetOa.value = Math.abs(cell.offsetAngleDeg).toFixed(1);
      followerTargetEdited = true;
      const lockTo = async (key, on) => { const main = followerMain(key); if (main && pressed(main) !== on) { const answered = nextAnswer(); main.click(); await settled(answered); } };
      const typeTo = async (key, text) => {
        const main = followerMain(key);
        if (!main || main.value === text) return;
        const answered = nextAnswer();
        main.value = text;
        main.dispatchEvent(new Event("input", { bubbles: true }));
        main.dispatchEvent(new Event("change", { bubbles: true }));
        await settled(answered);
      };
      for (const key of ["sameAngleAsLead", "sameTimeAsLead", "offsetAngleLocked", "attackHeadingLocked", "approachRangeLocked"]) await lockTo(key, false);
      await lockTo("angleOffLocked", true);
      await typeTo("angleOffDeg", String(cell.angleOffDeg));
      await typeTo("actionRangeNm", String(cell.actionRangeNm));
      await lockTo("actionRangeLocked", true);
    });
  }

  // 0.1.18 (owner 2026-12-15): #2's Offset Angle LOCK, Angle #1 and Attack Heading LOCK start released when Design opens
  // (once per page; a LOCK the user sets afterwards stays, and Echelon / Bracket still LOCKs the heading it types).
  let followerLocksDefaulted = false;
  function releaseFollowerDefaultLocks() {
    if (followerLocksDefaulted || !active || Number(answer?.input?.flightSize ?? 1) < FOLLOWER || !followerMain("offsetAngleLocked")) return;
    run(async () => {
      followerLocksDefaulted = true;
      for (const key of ["offsetAngleLocked", "sameAngleAsLead", "attackHeadingLocked"]) {
        const main = followerMain(key);
        if (main && pressed(main)) { const answered = nextAnswer(); main.click(); await settled(answered); }
      }
    });
  }

  offsetUi.onFlightAnswer?.((next) => {
    answer = next;
    const done = waiting;
    waiting = [];
    render();
    releaseFollowerDefaultLocks();
    scheduleRegion();
    scheduleMap();
    scheduleFollowerRegion();
    renderFollowerRegion();
    scheduleFollowerMap();
    renderFollowerMap();
    done.forEach((resolve) => resolve());
  });
  return {
    root,
    activate() { active = true; answer = offsetUi.flightAnswer?.() ?? answer; render(); releaseFollowerDefaultLocks(); scheduleRegion(); scheduleMap(); scheduleFollowerRegion(); renderFollowerRegion(); scheduleFollowerMap(); renderFollowerMap(); },
    // Leaving the Design tab (owner 2026-11-28, "디자이너 빠져나가면 계산 중지"): the automatic calculations (step-3 region,
    // VRP map, #2 Top View) stop and an unfinished one is dropped, so it runs again on the next entry. Fine tune and
    // time matching, which the user started and which type into the page, finish.
    deactivate() {
      active = false;
      clearTimeout(regionTimer); clearTimeout(mapTimer); clearTimeout(followerTimer); dropFollowerMap();
      if (region && !(region.ms > 0)) { regionJob += 1; region = null; }
      if (vrpMap && !(vrpMap.ms > 0)) { mapJob += 1; vrpMap = null; }
      if (followerRegion && !(followerRegion.ms > 0)) { followerJob += 1; followerRegion = null; }
      regionPool?.stop?.(); mapPool?.stop?.(); followerPool?.stop?.(); followerMapPool?.stop?.();
    },
    // Read-only hook for the browser checks.
    state: () => ({ busy, map: vrpMap && { done: vrpMap.done, total: vrpMap.total, ms: vrpMap.ms, vrps: vrpMap.vrps, flying: vrpMap.cells.filter((c) => c.level !== "bad").length }, followerMap: followerMap && { done: followerMap.done, total: followerMap.total, ms: followerMap.ms, rows: followerMap.rows, flying: followerMap.cells.filter((c) => c.level === "ok" || c.level === "warn").length }, confirmed: { 1: confirmed[1](), 2: confirmed[2](), 3: confirmed[3]() }, region: region && { done: region.done, total: region.total, ms: region.ms, rollInFree: region.rollInFree, offsetAngleDeg: region.offsetAngleDeg, summary: regionSummary(drawnPoints()), solutions: region.solutions.map((p) => p.angleOffDeg), fitting: drawnPoints().filter((p) => p.level !== "bad").map((p) => p.angleOffDeg) } }),
  };
}
