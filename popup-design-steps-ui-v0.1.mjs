// POP-UP Design tab: the four planning steps (owner 2026-11-20, "확정하고 진행하자"; AG/bombing/popup/DESIGN-STEPS.md, S1).
// 1 BDP, 2 POP-UP parameters (MAP confirmed with the pop-up), 3 Offset conditions, 4 fine tuning. #1 only.
// Nothing is computed here: every number is a readout of the page's last Flight answer (the POP-UP Flight BE).
//   Input links: each step's inputs are more copies of the page's own fields (the same data-key), so typing here is
//     typing there and every copy shows the one value (DESIGN-STEPS.md §0 "입력 링크").
//   확정 / 해제: each step turns its bundle of the page's existing LOCKs on or off by pressing the page's own LOCK
//     buttons (no new LOCK system): 1 Dive Angle; 2 Popup Angle (integer, the Roll-in Speed LOCK released, §6);
//     3 VRP and one of Angle Off / Attack Heading (exclusive, decision 3); the Offset Angle / Action / Approach Range
//     LOCKs are released so the BE solves them. Step 4's Fine tune comes with S4.
// The graph, ranges, Top View region and Fine tune are S2–S4 (DESIGN-STEPS.md §5).
import { mirrorFieldControls, syncFieldControls } from "./shared/design-field-mirror-v0.1.mjs?v=0.1.1";
import { sweepBaseline } from "./AG/bombing/popup/popup-dependency-sweep-v0.1.mjs?v=0.1.3";
import { POPUP_ANGLE_GRID, popupAngleRange, popupProfileLine } from "./AG/bombing/popup/popup-design-steps-v0.1.mjs?v=0.1.2";
import { defaultPopupAngleDeg } from "./AG/bombing/popup/popup-be-v0.2.mjs?v=0.2.6";
import { renderAngleCharts, renderProfile } from "./popup-design-popup-chart-v0.1.mjs?v=0.1.3";
import { ANGLE_OFF_GRID, coarseFirst, insideSpan, regionBaseline, regionSummary } from "./AG/bombing/popup/popup-offset-region-v0.1.mjs?v=0.1.3";
import { POPUP_DESIGN_TOPVIEW_V0_1, pinTopView, renderRegionTopView } from "./popup-design-topview-v0.1.mjs?v=0.1.13";
import { followerTimeBaseline, releaseFromPredecessorImpactSec } from "./AG/bombing/offset-bombing/offset-follower-time-v0.1.mjs?v=0.1.5";
import { attackPairing, pumpingPath } from "./AG/bombing/offset-bombing/offset-follower-pumping-v0.1.mjs?v=0.1.0";
import { installSvgViewport } from "./common/diagram/svg-viewport-v0.1.mjs?v=0.1.5";
import { fineTuneBaseline } from "./AG/bombing/popup/popup-fine-tune-v0.1.mjs?v=0.1.1";

// 0.1.1 (S2): step 2 shows the Popup Angle sweep first (five small charts over the Popup Angle: Exposure, Apex speed,
// Min Pop-up Distance, Approach-Pop Distance / Time; Apex 300–350 KCAS area, AUTO angle, the range), the range
// (AUTO and the Apex area together) with the Min Pop-up Distance at both ends, one value once step 2 is confirmed,
// and the flown pop-up profile as a red line. The sweep runs again when an input other than the Popup Angle changes.
// 0.1.2 (S3): step 3 draws the possible region on a Top View (popup-offset-region-v0.1: VRP held, Popup Angle LOCKed,
// Angle Off swept) with the Angle Off / Attack Heading range, says when the value typed is outside it, and once
// confirmed shows step 2 again (Popup Angle range, Approach-Pop, Apex at the new Offset).
// 0.1.3 (S4): step 4 Fine tune — the user picks one target (Approach-Pop Time in whole seconds, Roll-in Alt or Pull
// Down Alt), types it and presses Fine tune; the BE (popup-fine-tune-v0.1) finds the Apex-side input (Roll-in Altitude in
// height mode, Tracking Time in time mode) or, for the Approach-Pop Time, the Offset Angle through the step-3 LOCK,
// and that value is typed into the page's field.
// 0.1.4 (owner 2026-11-20 follow-up): the linked fields are the page's size (CSS); every chart draws its first
// derivative behind it (one "1차 미분" button hides / shows them all) and is read with the mouse; every picture zooms
// (common svg-viewport: − / % / + / Fit, drag when zoomed); the profile draws the Approach-Pop leg before the Pop;
// the Top View region is solved on both Roll-in sides (the Attack Heading mirrored about the Run-In) and drawn in
// the Offset Top View symbols with the turn paths.
export const POPUP_DESIGN_STEPS_UI_V0_1 = Object.freeze({ id: "popup-design-steps-ui-v0.1", version: "0.1.17" });
// 0.1.16 (owner 2026-11-29, "추천대로 진행"): step 5 "#2 설정" — the Offset Design #2 step (offset-design-steps-ui-v0.1
// 0.1.16) on this page: #2 BDP and #2 POP-UP fields (copies of the #2 slot's, LOCKs shared), Formation, attack side
// (Echelon / Bracket), Pumping (4 G default), #2 Top View (#2 region swept by Angle Off, Approach-Pop graded, #1's region
// and path in grey) and 시간 맞추기 (#1 Impact → #2 Release on the POP-UP clock; the Offset page's knobs and order,
// popup-follower-v0.1). The #2 Roll-in Altitude knob gives no fpm here (the pop-up climb reaches it).
// 0.1.14 (owner 2026-11-24): "왼쪽으로 오프셋했을 때, 롤인턴 방향이 반대인 경우(즉 왼쪽)는 roll in 가능영역이 아닌 것으로
// 처리해" — the possible region is only the Roll-in side opposite the Offset turn (the side flown: the BE pairs a left
// Offset with a right Roll-in and the other way round). The mirrored side (regionMirrorBaseline, 0.1.4) is no longer
// solved, drawn or written in the readouts; a point on the other side is left out. And "2초 라인의 범위를 연한 색으로":
// each region point carries its Tracking Time 2 s point (popup-offset-region-v0.1 0.1.3 regionTask), drawn as a light
// band on the Top View; a point flown with less than 2 s of tracking is not part of the region.
// 0.1.11 (review 2026-11-23): 확정 / 해제, the linked LOCKs and Fine tune start once the page is idle and each press waits
// for the page to be idle again (every edit answered), not for the first answer within 6 s.
// 0.1.9 (owner 2026-11-22): Action Range / Offset Angle are linked fields (step 2 and 3) and every linked field whose page field has a LOCK has a Design LOCK that follows it.
// 0.1.8 (owner 2026-11-22): step 2 also shows Action Range and Offset Angle (BE results); step 3 shows Action Range too.
// 0.1.7 (owner 2026-11-22): the IP Bottom button sits in the Top View zoom row, left of the size buttons (zoomable lead).
// 0.1.6 (owner 2026-11-22): the step-2 range is Approach-Pop 2 s .. Apex 300 KCAS (or the arc limit), drawn as a green
// area with the 0–2 s lead-in light; the readout says what sets the upper end, or why the range is empty.
// 0.1.5 (owner 2026-11-22, "탑뷰 ip가 bottom에 있는 것이 default 옵션을 넣어서 북쪽이 위로"): the step 3 Top View has the
// Offset Top View's IP Bottom button, on by default (Run-In up, IP at the bottom); off = north up.

// A picture with the common zoom (the Offset Top View's button zoom: − / % / + / Fit; drag pans when zoomed).
// The renderers keep a fixed canvas, so svg.__viewport.refresh() after a redraw keeps the zoom.
export function zoomable(svg, width, height, { maxZoom = 4, lead = [] } = {}) {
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

// Approach-Pop (Hold-Down) time: 0 s allowed with a warning, 2 s recommended, under 0 INVALID (DESIGN-STEPS.md §0).
export const APPROACH_POP_RECOMMENDED_SEC = 2;
export function approachPopLevel(sec) {
  if (!Number.isFinite(sec)) return "none";
  if (sec < 0) return "bad";
  if (sec < APPROACH_POP_RECOMMENDED_SEC) return "warn";
  return "ok";
}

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

// The fields linked into the Design tab: label, unit note.
const LINKS = Object.freeze({
  diveAngleDeg: ["Dive Angle (deg)", "BDP"],
  releaseAltitudeMslFt: ["Release Altitude (ft MSL)", "BDP"],
  trackingTimeSec: ["Tracking Time (sec)", "Track Point → Release"],
  rollInAltitudeMslFt: ["Roll-in Altitude (ft MSL)", "BDP entry"],
  popupSpeedKcas: ["Pop-up Speed (kcas)", "blank = Initial Speed"],
  popupAngleDeg: ["Popup Angle (deg)", "0–55°"],
  popupG: ["Popup G (G)", "Pull-up G"],
  vrpRangeNm: ["VRP Range (NM)", "Target → VRP"],
  angleOffDeg: ["Angle Off (deg)", "Run-In → Attack Heading"],
  attackHeadingDeg: ["Attack Heading (deg)", "Final attack axis"],
  rollInG: ["Roll-in G (G)", "Roll-in"],
  offsetG: ["Offset G (G)", "Offset Turn"],
  gOnsetRateGSec: ["G Onset Rate (G/s)", "Roll-in · Offset · Popup"],
  offsetSpeedValue: ["Initial Speed (kcas)", "IP → Offset → Pop"],
  initialAltitudeMslFt: ["Initial Altitude (ft MSL)", "= Offset Altitude (Pop)"],
  actionRangeNm: ["Action Range (NM)", "Target → Action Point"],
  offsetAngleDeg: ["Offset Angle (deg)", "Run-In → Approaching Heading"],
});
// 0.1.9 (owner 2026-11-22, "디자인 탭에서 수정 가능한 녀석들은 lock 버튼도 있어서 따라 움직이는게 좋을 것 같아"): a linked field whose
// page field has a LOCK gets a Design LOCK that presses the page's and shows its state ([selector kind, name]).
const LINK_LOCKS = Object.freeze({
  diveAngleDeg: ["lock", "diveAngleDeg"],
  rollInAltitudeMslFt: ["lock", "rollInAltitudeMslFt"],
  popupAngleDeg: ["popup", "angle"],
  vrpRangeNm: ["lock", "vrpReference"],
  offsetG: ["lock", "offsetG"],
  offsetSpeedValue: ["lock", "offsetSpeedValue"],
  actionRangeNm: ["lock", "actionRangeNm"],
  offsetAngleDeg: ["lock", "offsetAngleDeg"],
});

// The page's own control for a LOCK (never a Design copy, never a follower's).
const mainOf = (selector, host) => [...document.querySelectorAll(selector)].find((node) => !host.contains(node) && !node.closest(".flight-slot")) ?? null;
const pressed = (button) => button?.getAttribute("aria-pressed") === "true";

export function mountPopupDesignSteps({ host, offsetUi, rangeTools = null, pool = null, regionPool = null, tunePool = null, followerPool = null }) {
  const root = el("section", { class: "design-wizard", "data-design-wizard": "" });
  const statusLine = el("p", { class: "design-graph-status", role: "status", text: "-" });
  const outs = new Map();
  const cards = {};
  const linkInputs = [];

  // A Design LOCK button standing for a page LOCK (pressing it presses the page's).
  const lockButton = (name, label) => el("button", { class: "lock-button", type: "button", "data-design-lock": name, "aria-pressed": "false", "aria-label": `Lock ${label}`, text: "LOCK" });
  const linkLocks = []; // [button, kind, name]
  const link = (key, extra = {}) => {
    const [label, unit] = LINKS[key];
    if (!extra.lock && LINK_LOCKS[key]) {
      extra = { ...extra, lock: lockButton(key, label) };
      linkLocks.push([extra.lock, ...LINK_LOCKS[key]]);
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
  const card = (n, title, note, body) => {
    const pill = el("span", { class: "design-step-pill", text: "미확정" });
    const confirm = el("button", { class: "btn", type: "button", "data-design-confirm": String(n), text: "확정" });
    const release = el("button", { class: "capture-button", type: "button", "data-design-release": String(n), text: "해제" });
    const node = el("details", { class: "design-step", "data-design-step": String(n), open: "" },
      el("summary", { class: "design-step-head" }, el("b", { class: "step", text: String(n) }), el("span", { class: "design-step-title", text: title }), ...(n < 4 ? [pill] : [])),
      el("p", { class: "flight-draft-note", text: note }),
      ...body,
      ...(n < 4 ? [el("div", { class: "design-graph-actions" }, confirm, release)] : []));
    cards[n] = { node, pill, confirm, release };
    return node;
  };
  const grid = (...nodes) => el("div", { class: "input-grid design-step-grid" }, ...nodes);

  let showDerivative = true;
  const derivativeButton = el("button", { class: "capture-button", type: "button", "data-design-derivative": "", "aria-pressed": "true", text: "1차 미분 숨기기" });
  derivativeButton.addEventListener("click", () => {
    showDerivative = !showDerivative;
    derivativeButton.setAttribute("aria-pressed", String(showDerivative));
    derivativeButton.textContent = showDerivative ? "1차 미분 숨기기" : "1차 미분 보이기";
    renderPopupStep(answer?.output?.aircraftResults?.[1]);
  });
  const sweepStatus = el("p", { class: "design-graph-status", role: "status", text: "Popup Angle 그래프: Design 탭을 열면 계산합니다." });
  const profileSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  profileSvg.setAttribute("class", "design-steps-svg");
  profileSvg.setAttribute("data-design-profile", "");
  profileSvg.setAttribute("role", "img");
  profileSvg.setAttribute("aria-label", "Pop-up profile");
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
  const angleOffLock = lockButton("angleOffDeg", "Angle Off");
  const attackLock = lockButton("attackHeadingDeg", "Attack Heading");
  const fineTune = el("button", { class: "btn", type: "button", "data-design-fine-tune": "", text: "Fine tune" });
  const tuneTarget = el("select", { "aria-label": "Fine tune target", "data-design-tune-target": "" },
    el("option", { value: "holdDownSec", text: "Approach-Pop (s)" }),
    el("option", { value: "rollInAltitudeMslFt", text: "Roll-in Alt (ft)" }),
    el("option", { value: "pullDownAltitudeMslFt", text: "Pull Down Alt (ft)" }));
  const tuneValue = el("input", { type: "text", inputmode: "decimal", "aria-label": "Fine tune value", "data-design-tune-value": "" });
  const tuneKnob = el("select", { "aria-label": "Fine tune knob", "data-design-tune-knob": "" },
    el("option", { value: "apex", text: "Apex 쪽 (기본)" }),
    el("option", { value: "offset", text: "Offset Angle" }));
  const tuneStatus = el("p", { class: "design-graph-status", role: "status", "data-design-tune-status": "", text: "목표 하나를 골라 값을 고친 뒤 Fine tune을 누르세요. Apex는 직접 넣지 않습니다." });
  const tuneField = (label, node, unit) => el("label", { class: "field" }, el("span", { text: label }), node, el("span", { class: "unit", text: unit }));
  const folded = el("details", { class: "design-step-fold" }, el("summary", { text: "Dive Angle · Release Altitude" }), grid(link("diveAngleDeg"), link("releaseAltitudeMslFt")));
  const rangeFold = rangeTools ? el("details", { class: "design-step-fold" }, el("summary", { text: "범위 계산 (Step by Step)" }), rangeTools) : null;

  // ---- step 5 #2 설정 (owner 2026-11-29, "추천대로 진행"): the Offset Design #2 step (offset-design-steps-ui-v0.1 0.1.16)
  // on this page, flown by the POP-UP Flight (popup-follower-v0.1). Copies of the #2 slot's fields (data-flight-field,
  // its POP-UP Angle LOCK data-popup-lock) with their LOCK / ANGLE #1 / TIME #1 buttons (the same state both sides).
  const FOLLOWER = 2;
  let followerRegion = null; // step-5 #2 region: { signature, points, done, total, ms }
  const slotOf = () => document.querySelector(`.flight-slot[data-aircraft="${FOLLOWER}"]`);
  const followerMain = (key) => slotOf()?.querySelector(`[data-flight-field="${key}"]`) ?? null;
  // A follower LOCK: "popup:<kind>" is the slot's POP-UP LOCK (data-popup-lock), else its data-flight-field button.
  const followerLockMain = (lk) => (lk.startsWith("popup:") ? slotOf()?.querySelector(`[data-popup-lock="${lk.slice(6)}"]`) ?? null : followerMain(lk));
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
      b.addEventListener("click", (event) => { event.preventDefault(); run(async () => { const main = followerLockMain(lk); if (main) { const answered = nextAnswer(); main.click(); await settled(answered); } }); });
      followerButtons.push(b);
      return b;
    });
    const title = buttons.length ? el("span", { class: "lock-title" }, el("span", { text: label }), el("span", { class: "lock-group" }, ...buttons)) : el("span", { text: label });
    return el("label", { class: "field" }, title, input, el("span", { class: "unit", text: unit }));
  };
  // Step 5 #2 Top View: its own IP Bottom button (the same setting as step 3's).
  const ipBottomButton2 = el("button", { class: "capture-button view-toggle active", type: "button", "aria-pressed": "true", title: "Run-In (IP → Target) up; off = north up", text: "IP Bottom" });
  ipBottomButton2.addEventListener("click", () => ipBottomButton.click());
  const followerSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  followerSvg.setAttribute("class", "design-steps-svg design-topview-svg");
  followerSvg.setAttribute("data-design-follower-topview", "");
  followerSvg.setAttribute("role", "img");
  followerSvg.setAttribute("aria-label", "Top View possible region of #2 with #1");
  const followerRegionStatus = el("p", { class: "design-graph-status", role: "status", "data-design-follower-region-status": "", text: "" });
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
  // Roll-in 고도 변경: LOCK (default) = the matcher never changes #2's Roll-in Altitude; released, it may. On this page the
  // new Roll-in Altitude is reached by #2's pop-up climb, so there is no level-speed pitch (fpm) as on the Offset page.
  const altLock = el("button", { class: "lock-button active", type: "button", "data-design-alt-change-lock": "", "aria-pressed": "true", "aria-label": "Lock Roll-in 고도 변경", text: "LOCKED" });
  const altOut = el("output", { class: "readout", "data-design-alt-change-out": "", text: "-" });
  const timeButton = el("button", { class: "btn", type: "button", "data-design-time-solve": "", text: "시간 맞추기" });
  const timeStatus = el("p", { class: "design-graph-status", role: "status", "data-design-time-status": "", text: "목표 시간을 넣고 시간 맞추기를 누르세요. − = #1 Impact 전." });
  const pumpG = el("input", { type: "text", inputmode: "decimal", "aria-label": "Pumping G", "data-design-pump-g": "", value: "4" });
  const pumpButton = el("button", { class: "btn", type: "button", "data-design-pump-apply": "", text: "Pumping 적용" });
  const pumpStatus = el("p", { class: "design-graph-status", role: "status", "data-design-pump-status": "", text: "" });
  const sub = (text) => el("h4", { class: "design-step-sub", text });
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
  const followerCard = card(5, "#2 설정", "2번기는 포메이션부터 봅니다. 공격방향(L/R)은 #1과 같으면 Echelon, 반대면 Bracket. 공격방향이 포메이션 쪽과 다르면 pumping: 공격 쪽으로 90° 선회, Run-In을 가로질러 리더 꼬리 뒤를 지날 때 반대로 90° 선회 (기본 4G, #2 Offset 속도). Pumping 적용은 끝난 위치를 #2 Formation에 넣습니다. 시간차 = #1 폭탄 Impact 기준 #2 Release 시간 (− = Impact 전 몇 초, POP-UP 시계). 시간 맞추기는 #2의 Angle Off, 또는 Offset 조건(Offset Angle / Action Range, Angle Off는 그대로)으로 Roll-in 위치를 옮겨 맞춥니다.", [
    sub("#2 공격방향 (먼저 고르기)"),
    grid(tuneField("Echelon / Bracket", pairSelect, "#1 방향 기준으로 #2 L/R이 정해집니다"), readout("attackSide2", "공격방향 #2", "결과 · Roll-in 방향 L/R")),
    pairStatus,
    sub("#2 BDP (폭탄 투하 조건)"),
    grid(followerLink("diveAngleDeg", "Dive Angle (deg)", "#2 강하각", ["diveAngleLocked"]),
      followerLink("releaseAltitudeMslFt", "Release Altitude (ft MSL)", "#2 폭탄 투하 고도"),
      followerLink("releaseSpeedKcas", "Release Speed (kcas)", "#2 투하 속도 · 비우면 MIL")),
    grid(followerLink("trackingTimeSec", "Tracking Time (sec)", "#2 · Roll-in 고도와 짝"),
      followerLink("rollInAltitudeMslFt", "Roll-in Altitude (ft MSL)", "#2 · Tracking Time과 짝", ["rollInAltitudeLocked"]),
      readout("map2b", "MAP #2 (NM)", "Roll-in 지점 ~ 표적 거리"), readout("minAlt2", "MINALT #2 (ft MSL)", "회복 최저 고도")),
    sub("#2 POP-UP"),
    grid(followerLink("popupAngleDeg", "Popup Angle (deg)", "#2", ["popup:angle"]),
      followerLink("popupG", "Popup G (G)", "#2 · 비우면 #1"),
      followerLink("popupSpeedKcas", "Pop-up Speed (kcas)", "#2 · 비우면 Initial Speed"),
      readout("apex2", "Apex #2", "ft MSL · KCAS"), readout("appPop2", "Approach-Pop Time #2 (sec)", "0 s 경고 · 2 s 권장")),
    sub("#2 Formation · Pumping"),
    grid(readout("formation2", "Formation #2", "#1 기준 · L/R · 각도 · 거리"), readout("crossover2", "Pumping", "포메이션 쪽 ≠ 공격방향")),
    grid(tuneField("Pumping G (G)", pumpG, "기본 4G · 수평 선회"), readout("pumpPath", "Pumping 경로", "선회반경 · 직선 · 시간"), readout("pumpEnd", "Pumping 후 #2", "공격 쪽 · 각도 · 거리")),
    el("div", { class: "design-graph-actions" }, pumpButton),
    pumpStatus,
    sub("#2 Top View (#2 가능 영역 · 회색 = #1)"),
    followerRegionStatus,
    el("div", { class: "design-steps-shell" }, zoomable(followerSvg, POPUP_DESIGN_TOPVIEW_V0_1.canvas.width, POPUP_DESIGN_TOPVIEW_V0_1.canvas.height, { lead: [ipBottomButton2] })),
    grid(readout("regionAo2", "#2 가능 Angle Off", "Approach-Pop ≥ 0 s"), readout("regionAtk2", "#2 가능 Attack Heading", "Approach-Pop ≥ 0 s"), readout("regionTime2", "#1 Impact → #2 Release 범위 (s)", "− = Impact 전")),
    grid(readout("release2", "#1 Impact → #2 Release (s)", "현재 · − = Impact 전"), readout("tof1", "#1 Bomb TOF (s)", "참고")),
    grid(followerLink("offsetAngleDeg", "Offset Angle (deg)", "#2", ["offsetAngleLocked", "sameAngleAsLead"]),
      followerLink("angleOffDeg", "Angle-Off (deg)", "#2", ["angleOffLocked"]),
      followerLink("attackHeadingDeg", "Attack Heading (deg)", "#2", ["attackHeadingLocked"]),
      followerLink("actionRangeNm", "Action Range (NM)", "#2", ["actionRangeLocked", "sameTimeAsLead"]),
      followerLink("approachRangeNm", "Approach Range (NM)", "#2 · Roll-in 위치", ["approachRangeLocked"])),
    grid(tuneField("목표: #1 Impact 기준 Release (s)", timeTarget, "− = Impact 전"), tuneField("맞추는 쪽", timeKnob, "자동: TIME #1 + #2 Angle Off → #2 → Track 3 s → Dive → Track 2 s → #1 → #2 고도 → Formation"),
      el("div", { class: "field" }, el("span", { class: "lock-title" }, el("span", { text: "Roll-in 고도 변경" }), altLock), altOut, el("span", { class: "unit", text: "LOCK = 고도 안 바꿈 · 풀면 #2 고도도 써서 맞춤 (POP-UP 상승으로)" }))),
    el("div", { class: "design-graph-actions" }, timeButton),
    timeStatus,
  ]);

  root.append(
    el("h3", { class: "design-steps-title", text: "단계별 플래닝 (#1 · 5단계 #2)" }),
    statusLine,
    card(1, "BDP", "Dive, Release, Tracking (또는 Roll-in Altitude)를 정합니다. MAP은 2단계에서 Popup Angle과 함께 확정됩니다 (Popup Angle이 Roll-in 속도와 Release 속도를 바꿉니다). 확정 = Dive Angle LOCK.", [
      grid(link("diveAngleDeg"), link("releaseAltitudeMslFt"), link("trackingTimeSec"), link("rollInAltitudeMslFt"),
        readout("map", "MAP (NM)", "잠정 · 2단계에서 확정"), readout("rollInAlt", "Roll-in Altitude (ft MSL)", "result"), readout("releaseSpeed", "Release Speed (kcas)", "MIL dive · result")),
    ]),
    card(2, "POP-UP 파라미터 (MAP 확정)", "그래프를 먼저 보고 Popup Angle을 정합니다. 범위(초록) = Approach-Pop 2 s가 되는 각도 ~ Apex 300 KCAS가 되는 각도(그 전에 비행 한계면 거기까지). 연한 초록 = Approach-Pop 0–2 s. Approach-Pop은 0 s 경고, 2 s 권장. 확정 = Popup Angle을 정수로 LOCK (Roll-in Speed LOCK은 풀림), MAP과 Min Pop-up Distance 확정.", [
      sweepStatus,
      el("div", { class: "design-angle-charts", "data-design-angle-charts": "" }),
      el("p", { class: "design-chart-key" },
        el("i", { class: "key-apex" }), document.createTextNode("Apex 300–350 KCAS (참고) "),
        el("i", { class: "key-range" }), document.createTextNode("Popup Angle 범위 (진한 = Approach-Pop Time ≥ 2초, 연한 = 0–2초, 0초 미만은 칠하지 않음) "),
        el("i", { class: "key-auto" }), document.createTextNode("AUTO "),
        el("i", { class: "key-current" }), document.createTextNode("현재 각도 "),
        el("i", { class: "key-derivative" }), document.createTextNode("1차 미분 (오른쪽 눈금) "), derivativeButton),
      grid(readout("angleRange", "Popup Angle 범위", "Approach-Pop Time 2초 ~ Apex 300 KCAS"), readout("minPopRange", "Min Pop-up Distance (NM)", "범위 양 끝 · 확정하면 하나")),
      el("div", { class: "design-steps-shell" }, zoomable(profileSvg, 640, 240)),
      grid(link("popupAngleDeg"), link("popupSpeedKcas"), link("trackingTimeSec"), link("popupG"),
        readout("popupAngle", "Popup Angle 비행값", "driver"), readout("minPop", "Min Pop-up Distance (NM)", "Pop → Roll-in Start · 수평"),
        readout("appPopNm", "Approach-Pop Distance (NM)", "Approach start → Pop"), readout("appPopSec", "Approach-Pop Time (sec)", "0 s 경고 · 2 s 권장"),
        readout("apex", "Apex", "ft MSL · KCAS"), readout("exposure", "Exposure (sec)", "Pop → Apex"), readout("map2", "MAP (NM)", "확정하면 고정"),
        link("actionRangeNm"), link("offsetAngleDeg")),
      folded,
      ...(rangeFold ? [rangeFold] : []),
    ]),
    card(3, "Offset 조건", "VRP를 고정하고 Angle Off를 바꿔 가며 계산한 가능 영역입니다 (2단계 Popup Angle로). Angle Off나 Attack Heading 중 하나를 LOCK하면 BE가 Offset Angle, Approach Range, Approach-Pop을 찾습니다. 둘은 같이 LOCK할 수 없습니다. 확정 = VRP LOCK + 선택한 하나, 그 뒤 2단계 값을 다시 확인합니다.", [
      grid(tuneField("#1 Roll-in 방향", leadSideSelect, "Run-In 기준 L/R (방위) · 고르면 #1 Attack Heading이 그쪽으로")),
      leadSideStatus,
            regionStatus,
      el("div", { class: "design-steps-shell" }, zoomable(topSvg, POPUP_DESIGN_TOPVIEW_V0_1.canvas.width, POPUP_DESIGN_TOPVIEW_V0_1.canvas.height, { lead: [ipBottomButton] })),
      grid(readout("regionAo", "가능 Angle Off", "Approach-Pop ≥ 0 s · (≥ 2 s)"), readout("regionAtk", "가능 Attack Heading", "Approach-Pop ≥ 0 s · (≥ 2 s)")),
      regionNote,
      grid(readout("reference", "Reference", "VRP / VIP"), link("vrpRangeNm"),
        link("angleOffDeg", { lock: angleOffLock }), link("attackHeadingDeg", { lock: attackLock }),
        link("offsetAngleDeg"), link("actionRangeNm"), readout("approach", "Approach Range (NM)", "Turn End → Roll-in Start"),
        readout("appPopSec3", "Approach-Pop Time (sec)", "0 s 경고 · 2 s 권장")),
      grid(readout("recheckAngle", "2단계 재확인: Popup Angle", "범위 안 / 밖"), readout("recheckApex", "2단계 재확인: Apex", "300–350 KCAS"), readout("recheckAppPop", "2단계 재확인: Approach-Pop", "Distance · Time")),
    ]),
    card(4, "미세튜닝", "G와 진입 속도·고도로 다듬습니다. Fine tune: Approach-Pop Time(정수 초), Roll-in Alt, Pull Down Alt 중 하나를 목표로 고치고 누르면, BE가 Apex 쪽(Roll-in Altitude 또는 Tracking Time) 또는 Offset Angle을 바꿔 맞춥니다. Apex를 바꾸면 MAP과 Tracking Time도 같이 바뀝니다.", [
      grid(link("rollInG"), link("offsetG"), link("gOnsetRateGSec"), link("offsetSpeedValue"), link("initialAltitudeMslFt"),
        readout("appPopSec4", "Approach-Pop Time (sec)", "0 s 경고 · 2 s 권장"), readout("rollInAlt4", "Roll-in Altitude (ft MSL)", "result"),
        readout("pullDown", "Pull Down Alt (ft MSL)", "롤 끝, 당기기 시작"), readout("apex4", "Apex", "ft MSL · KCAS · 유저 입력 아님")),
      grid(tuneField("Fine tune 목표", tuneTarget, "하나만 고릅니다"), tuneField("목표값", tuneValue, "계산값에서 고치기"), tuneField("맞추는 쪽", tuneKnob, "Approach-Pop만 Offset Angle 선택 가능")),
      el("div", { class: "design-graph-actions" }, fineTune),
      tuneStatus,
    ]),
    followerCard,
  );
  host.prepend(root);

  // ---- the page's controls ----
  const mainLock = (key) => mainOf(`[data-lock-key="${key}"]`, root);
  const mainPopupLock = (kind) => mainOf(`[data-popup-lock="${kind}"]`, root);
  const mainField = (key) => mainOf(`[data-key="${key}"]`, root);
  const isVip = () => answer?.input?.aircraft?.[1]?.state?.referenceMode === "VIP";
  let answer = null;
  // The next Flight answer (each press waits for its answer before the next, so the edits keep their order).
  let waiting = [];
  const nextAnswer = () => new Promise((resolve) => {
    const timer = setTimeout(() => { waiting = waiting.filter((w) => w !== done); resolve(); }, 6000);
    const done = () => { clearTimeout(timer); resolve(); };
    waiting.push(done);
  });
  // 0.1.11 (review 2026-11-23): a press / field waits until every edit sent has its answer (the page's calculation
  // scheduler is idle), not for the first answer within 6 s. A Flight that took longer (Dive 30–40°, a slow Offset
  // solve: 10–25 s) let the next press go out on the old answer, so a confirm could read stale LOCK states. A long
  // guard (120 s) keeps the wizard from waiting forever on a lost answer.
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
    // 0.1.11: a step reads the last answer (e.g. step 2 the Popup Angle to LOCK), so it starts once the answer to
    // every edit already sent is in; pressed while an edit was still being calculated, it read the older answer.
    try { await settled(Promise.resolve()); await job(); } finally { busy = false; root.classList.remove("design-wizard-busy"); render(); }
  };
  const releaseSolved = async () => {
    for (const key of ["offsetAngleDeg", "actionRangeNm", "approachRangeNm"]) await press(mainLock(key), false);
  };
  // Angle Off / Attack Heading: one LOCK at a time (decision 3: VRP + both is always a CONSTRAINT CONFLICT).
  const exclusive = (key) => run(async () => {
    const other = key === "angleOffDeg" ? "attackHeadingDeg" : "angleOffDeg";
    const on = !pressed(mainLock(key));
    if (on) { await press(mainLock(other), false); await releaseSolved(); }
    await press(mainLock(key), on);
  });
  angleOffLock.addEventListener("click", (event) => { event.preventDefault(); exclusive("angleOffDeg"); });
  for (const [button, kind, name] of linkLocks) button.addEventListener("click", (event) => {
    event.preventDefault();
    run(async () => { const main = kind === "popup" ? mainPopupLock(name) : mainLock(name); await press(main, !pressed(main)); });
  });
  attackLock.addEventListener("click", (event) => { event.preventDefault(); exclusive("attackHeadingDeg"); });

  const confirmed = {
    1: () => pressed(mainLock("diveAngleDeg")),
    2: () => pressed(mainPopupLock("angle")),
    3: () => (isVip() || pressed(mainLock("vrpReference"))) && (pressed(mainLock("angleOffDeg")) !== pressed(mainLock("attackHeadingDeg"))),
  };
  const confirmStep = {
    1: () => press(mainLock("diveAngleDeg"), true),
    2: async () => {
      const deg = answer?.output?.aircraftResults?.[1]?.popup?.popupAngleDeg;
      await press(mainPopupLock("rollInSpeed"), false);
      if (Number.isFinite(deg)) await setField("popupAngleDeg", String(Math.round(deg)));
      await press(mainPopupLock("angle"), true);
    },
    3: async () => {
      await releaseSolved();
      if (pressed(mainLock("angleOffDeg")) && pressed(mainLock("attackHeadingDeg"))) await press(mainLock("attackHeadingDeg"), false);
      if (!pressed(mainLock("angleOffDeg")) && !pressed(mainLock("attackHeadingDeg"))) await press(mainLock("angleOffDeg"), true);
      if (!isVip()) await press(mainLock("vrpReference"), true);
    },
  };
  const releaseStep = {
    1: () => press(mainLock("diveAngleDeg"), false),
    2: () => press(mainPopupLock("angle"), false),
    3: async () => {
      if (!isVip()) await press(mainLock("vrpReference"), false);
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
      mirrorFieldControls(input, main, { covered: (b) => linkLocks.some(([, kind, name]) => (kind === "popup" ? mainPopupLock(name) : mainLock(name)) === b), press: mirrorPress });
      syncFieldControls(input, { busy });
    }
  }
  function render() {
    const ar = answer?.output?.aircraftResults?.[1];
    const p = ar?.popup ?? null;
    const pub = ar?.result?.profile?.public ?? {};
    const resolved = ar?.result?.resolved ?? {};
    syncLinks();
    syncLeadSide();
    statusLine.textContent = !ar ? "#1의 계산 결과가 아직 없습니다." : `#1 ${ar.status}${[...(ar.errors ?? []), ...(ar.warnings ?? [])].length ? ` · ${[...(ar.errors ?? []), ...(ar.warnings ?? [])][0]}` : ""}`;
    statusLine.dataset.level = !ar ? "none" : ar.status === "VALID" ? "ok" : ar.status === "WARNING" ? "warn" : "bad";
    const apex = p?.events?.find((e) => e.name === "APEX");
    const pullDown = p?.events?.find((e) => e.name === "PULL_DOWN");
    const apexText = Number.isFinite(apex?.altitudeMslFt) ? `${ft(apex.altitudeMslFt)} ft · ${one(p.apexKcas, 0)} KCAS` : "-";
    const apexLevel = Number.isFinite(p?.apexKcas) ? (p.apexKcas < 300 ? "bad" : p.apexKcas > 350 ? "warn" : "ok") : null;
    const sec = p?.holdDownSec;
    const secText = Number.isFinite(sec) ? `${one(sec)} s${sec < 0 ? " · INVALID" : sec < APPROACH_POP_RECOMMENDED_SEC ? " · 경고 (2 s 권장)" : ""}` : "-";
    setOut("map", Number.isFinite(pub.groundRangeNm) ? `${one(pub.groundRangeNm, 2)}` : "-");
    setOut("map2", Number.isFinite(pub.groundRangeNm) ? `${one(pub.groundRangeNm, 2)}${confirmed[2]() ? " · 확정" : ""}` : "-");
    setOut("rollInAlt", ft(pub.resolvedInitialAltitudeMslFt));
    setOut("rollInAlt4", ft(pub.resolvedInitialAltitudeMslFt));
    setOut("releaseSpeed", Number.isFinite(p?.releaseSpeedKcas) ? one(p.releaseSpeedKcas, 0) : "-");
    setOut("popupAngle", Number.isFinite(p?.popupAngleDeg) ? `${one(p.popupAngleDeg)}°${confirmed[2]() ? " · LOCK" : ""}` : "-");
    setOut("minPop", Number.isFinite(p?.groundDistanceNm) ? one(p.groundDistanceNm, 2) : "-");
    setOut("appPopNm", Number.isFinite(p?.holdDownNm) ? one(p.holdDownNm, 2) : "-", approachPopLevel(sec));
    for (const key of ["appPopSec", "appPopSec3", "appPopSec4"]) setOut(key, secText, approachPopLevel(sec));
    setOut("apex", apexText, apexLevel);
    setOut("apex4", apexText, apexLevel);
    setOut("exposure", Number.isFinite(p?.exposureTimeSec) ? one(p.exposureTimeSec) : "-");
    setOut("pullDown", ft(pullDown?.altitudeMslFt));
    setOut("reference", !ar ? "-" : isVip() ? "VIP (VRP LOCK 없음)" : `VRP${pressed(mainLock("vrpReference")) ? " · LOCK" : ""}`);
    for (const [button, kind, name] of linkLocks) {
      const main = kind === "popup" ? mainPopupLock(name) : mainLock(name);
      const on = pressed(main);
      button.hidden = !main;
      button.setAttribute("aria-pressed", String(on));
      button.classList.toggle("active", on);
      button.textContent = on ? "LOCKED" : "LOCK";
      button.disabled = busy;
    }
    setOut("approach", Number.isFinite(resolved.approachRangeNm) ? one(resolved.approachRangeNm, 2) : "-");
    for (const [button, key] of [[angleOffLock, "angleOffDeg"], [attackLock, "attackHeadingDeg"]]) {
      const on = pressed(mainLock(key));
      button.setAttribute("aria-pressed", String(on));
      button.classList.toggle("active", on);
      button.textContent = on ? "LOCKED" : "LOCK";
    }
    renderPopupStep(ar);
    renderRegionStep(ar);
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
  // ---- step 2: the Popup Angle sweep (S2) ----
  let sweep = null; // { signature, points, done, total, ms }
  let sweepJob = 0;
  let sweepTimer = null;
  let active = false;
  let lastAutoDeg = null;
  const round = (k, v) => (typeof v === "number" ? +v.toFixed(3) : v);
  const signatureOf = (base) => {
    const b = structuredClone(base);
    for (const key of ["popupAngleDeg", "popupGroundDistanceNm", "popupExposureTimeSec", "initialSpeedValue", "initialSpeedMode"]) delete b.values[key];
    delete b.state.popupDriver;
    return JSON.stringify(b, round);
  };
  function scheduleSweep() {
    if (!active || !pool) return;
    let base;
    try { base = sweepBaseline(answer, 1); } catch { return; }
    const signature = signatureOf(base);
    if (sweep?.signature === signature) return;
    clearTimeout(sweepTimer);
    sweepTimer = setTimeout(() => runSweep(base, signature), 500);
  }
  async function runSweep(base, signature) {
    const id = ++sweepJob;
    pool.clear();
    const started = performance.now();
    const points = POPUP_ANGLE_GRID.map((x) => ({ x }));
    sweep = { signature, points, done: 0, total: points.length, ms: 0 };
    renderPopupStep(answer?.output?.aircraftResults?.[1]);
    // Coarse first (every 5°), then the rest.
    const order = [...points.keys()].sort((i, j) => ((points[i].x % 5 === 0 ? 0 : 1) - (points[j].x % 5 === 0 ? 0 : 1)) || i - j);
    let queued = false;
    await Promise.all(order.map((i) => pool.point(base, { popupAngleDeg: points[i].x }).then((point) => {
      if (id !== sweepJob || !point) return;
      Object.assign(points[i], point);
      sweep.done += 1;
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (id === sweepJob) renderPopupStep(answer?.output?.aircraftResults?.[1]); }); }
    })));
    if (id !== sweepJob) return;
    sweep.ms = performance.now() - started;
    renderPopupStep(answer?.output?.aircraftResults?.[1]);
  }
  function renderPopupStep(ar) {
    const p = ar?.popup ?? null;
    if (p?.driver === "DEFAULT" && Number.isFinite(p.popupAngleDeg)) lastAutoDeg = p.popupAngleDeg;
    const dive = answer?.input?.aircraft?.[1]?.values?.diveAngleDeg;
    const autoDeg = p?.driver === "DEFAULT" ? p.popupAngleDeg : lastAutoDeg ?? (Number.isFinite(Number(dive)) ? Math.min(55, defaultPopupAngleDeg(Number(dive))) : null);
    const chartsHost = root.querySelector("[data-design-angle-charts]");
    const flown = sweep?.points.filter((pt) => pt.status) ?? [];
    const range = flown.length >= 2 ? popupAngleRange(flown, autoDeg) : null;
    if (sweep && flown.length >= 2) {
      const currentY = p ? { exposureTimeSec: p.exposureTimeSec, apexKcas: p.apexKcas, popToRollInNm: p.groundDistanceNm, offsetPopupRangeNm: p.holdDownNm, offsetPopupTimeSec: p.holdDownSec } : null;
      chartsHost.hidden = false;
      const svgs = renderAngleCharts(chartsHost, sweep.points.filter((pt) => pt.status), { apexArea: range?.apexArea, fromDeg: range?.fromDeg, toDeg: range?.toDeg, possibleFromDeg: range?.possibleFromDeg, autoDeg, currentDeg: p?.popupAngleDeg, currentY },
        { derivative: showDerivative, wrap: (svg) => zoomable(svg, 320, 170) });
      for (const svg of svgs) svg.__viewport?.refresh();
    } else chartsHost.hidden = true;
    sweepStatus.textContent = !pool ? "-" : !sweep ? "Popup Angle 그래프: 계산 대기" : sweep.done < sweep.total
      ? `Popup Angle 그래프 계산 중 ${sweep.done} / ${sweep.total}` : `Popup Angle ${POPUP_ANGLE_GRID[0]}–${POPUP_ANGLE_GRID.at(-1)}° · ${sweep.total}점 · ${(sweep.ms / 1000).toFixed(1)} s · 다른 값은 현재 그대로`;
    const done = sweep && sweep.done >= sweep.total;
    const upper = range?.highBy === "arc" ? "비행 한계" : "Apex 300";
    setOut("angleRange", range && Number.isFinite(range.fromDeg) ? `${one(range.fromDeg)}–${one(range.toDeg)}° (위: ${upper})${done ? "" : " (계산 중)"}`
      : range?.empty === "short" ? "없음 · Approach-Pop 2 s 부족" : range?.empty === "slow" ? "없음 · Apex 300 KCAS 미만" : "-", range?.empty ? "bad" : null);
    if (confirmed[2]() && Number.isFinite(p?.groundDistanceNm)) setOut("minPopRange", `${one(p.groundDistanceNm, 2)} · 확정`);
    else setOut("minPopRange", range?.ends ? `${one(range.ends.to.minPopupNm, 2)} – ${one(range.ends.from.minPopupNm, 2)}` : "-");
    renderProfile(profileSvg, ar ? popupProfileLine(ar) : null, {
      title: `Pop-up Profile (#1) · Popup ${one(p?.popupAngleDeg)}° · 빨간 선 = 이 각도의 Min Pop-up`,
      derivative: showDerivative,
      approach: p ? { nm: p.holdDownNm, sec: p.holdDownSec } : null,
    });
    profileSvg.__viewport?.refresh();
  }
  // ---- step 4: Fine tune (S4) ----
  let tuneEdited = false;
  const tuneNow = (ar) => {
    const t = tuneTarget.value;
    const p = ar?.popup;
    if (t === "holdDownSec") return Number.isFinite(p?.holdDownSec) ? String(Math.round(p.holdDownSec)) : "";
    if (t === "rollInAltitudeMslFt") return Number.isFinite(ar?.result?.profile?.public?.resolvedInitialAltitudeMslFt) ? String(Math.round(ar.result.profile.public.resolvedInitialAltitudeMslFt)) : "";
    const e = p?.events?.find((x) => x.name === "PULL_DOWN");
    return Number.isFinite(e?.altitudeMslFt) ? String(Math.round(e.altitudeMslFt)) : "";
  };
  function syncTune(ar) {
    tuneKnob.disabled = tuneTarget.value !== "holdDownSec";
    if (tuneKnob.disabled) tuneKnob.value = "apex";
    if (!tuneEdited && document.activeElement !== tuneValue) tuneValue.value = tuneNow(ar);
    fineTune.disabled = busy || !tunePool || !ar;
  }
  tuneTarget.addEventListener("change", () => { tuneEdited = false; syncTune(answer?.output?.aircraftResults?.[1]); });
  tuneValue.addEventListener("input", () => { tuneEdited = true; });
  const KNOB_TEXT = { rollInAltitudeMslFt: ["Roll-in Altitude", "ft", 0], trackingTimeSec: ["Tracking Time", "s", 1], angleOffDeg: ["Angle Off", "°", 0], attackHeadingDeg: ["Attack Heading", "°", 0] };
  const TARGET_TEXT = { holdDownSec: ["Approach-Pop Time", "s", 1], rollInAltitudeMslFt: ["Roll-in Alt", "ft", 0], pullDownAltitudeMslFt: ["Pull Down Alt", "ft", 0] };
  fineTune.addEventListener("click", () => run(async () => {
    const request = { target: tuneTarget.value, value: Number(tuneValue.value), knob: tuneKnob.value };
    if (!Number.isFinite(request.value)) { tuneStatus.textContent = "목표값을 숫자로 넣어 주세요."; return; }
    if (request.knob === "offset" && !(pressed(mainLock("vrpReference")) && (pressed(mainLock("angleOffDeg")) || pressed(mainLock("attackHeadingDeg"))))) {
      tuneStatus.textContent = "Offset Angle로 맞추려면 3단계를 먼저 확정하세요 (VRP LOCK + Angle Off 또는 Attack Heading LOCK).";
      return;
    }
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
    const ar = answer?.output?.aircraftResults?.[1];
    const flown = Number(tuneNow(ar));
    const exact = r.target === "holdDownSec" ? ar?.popup?.holdDownSec : flown;
    tuneStatus.textContent = `${kLabel} ${Number(text).toFixed(kDigits)}${kUnit === "°" ? "°" : ` ${kUnit}`} 입력 → ${tLabel} ${Number.isFinite(exact) ? exact.toFixed(tDigits) : "-"} ${tUnit} (목표 ${r.want}) · 계산 ${r.runs}회, ${((performance.now() - started) / 1000).toFixed(1)} s${r.status === "CLOSEST" ? ` · ${r.message}` : ""}`;
  }));

  // ---- step 3: the possible region (S3) ----
  let region = null; // { signature, points, done, total, ms }
  let regionJob = 0;
  let regionTimer = null;
  const regionSignatureOf = (base) => {
    const b = structuredClone(base);
    for (const key of ["angleOffDeg", "attackHeadingDeg", "offsetAngleDeg", "actionRangeNm", "approachRangeNm", "popupGroundDistanceNm", "popupExposureTimeSec", "initialSpeedValue", "initialSpeedMode"]) delete b.values[key];
    delete b.locks; delete b.state.driver; delete b.state.popupDriver;
    return JSON.stringify(b, round);
  };
  function scheduleRegion() {
    if (!active || !regionPool || isVip()) return;
    let base;
    try { base = regionBaseline(answer); } catch { return; }
    const signature = regionSignatureOf(base);
    if (region?.signature === signature) return;
    clearTimeout(regionTimer);
    // 0.1.14: the Roll-in side flown only (opposite the Offset turn); the mirrored side is not a possible region.
    regionTimer = setTimeout(() => runRegion([base], signature), 700);
  }
  async function runRegion(bases, signature) {
    const id = ++regionJob;
    regionPool.clear();
    const started = performance.now();
    const points = [];
    region = { signature, points, done: 0, total: ANGLE_OFF_GRID.length * bases.length, ms: 0 };
    renderRegionStep(answer?.output?.aircraftResults?.[1]);
    let queued = false;
    // Coarse points first, so the arc shows early.
    const jobs = coarseFirst(ANGLE_OFF_GRID).flatMap((ao) => bases.map((base) => [base, ao]));
    await Promise.all(jobs.map(([base, ao]) => regionPool.point(base, { angleOffDeg: ao }, "region").then((point) => {
      if (id !== regionJob || !point) return;
      points.push(point);
      region.done += 1;
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (id === regionJob) renderRegionStep(answer?.output?.aircraftResults?.[1]); }); }
    })));
    if (id !== regionJob) return;
    region.ms = performance.now() - started;
    renderRegionStep(answer?.output?.aircraftResults?.[1]);
    renderFollowerRegion(); // #1's region in grey under #2's
  }
  const span = (r, key, f) => (r && Number.isFinite(r[`${key}FromDeg`]) ? `${f(r[`${key}FromDeg`])}–${f(r[`${key}ToDeg`])}` : null);
  const hdg3 = (v) => String(Math.round(((v % 360) + 360) % 360)).padStart(3, "0");
  const deg0 = (v) => `${Math.round(v)}°`;
  const SIDE_NAME = { RIGHT: "R", LEFT: "L" };
  function renderRegionStep(ar) {
    const g = ar?.result?.geometry;
    const p = ar?.popup;
    const side = g?.direction?.rollDirection ?? null;
    // 0.1.14: only the Roll-in side opposite the Offset turn (the side flown) is a possible region.
    const sidePoints = (region?.points ?? []).filter((q) => !side || !q.rollDirection || q.rollDirection === side);
    const summaries = region && side ? { [side]: regionSummary(sidePoints, side) } : {};
    const summary = side ? summaries[side] : null;
    if (isVip()) {
      regionStatus.textContent = "VIP 모드: 가능 영역은 VRP 모드에서 그립니다 (VIP도 Angle Off에 따라 Approach Range가 바뀝니다).";
    } else {
      regionStatus.textContent = !regionPool ? "-" : !region ? "Top View 가능 영역: 계산 대기" : region.done < region.total
        ? `Top View 가능 영역 계산 중 ${region.done} / ${region.total} (VRP 고정, Offset 반대쪽 Roll-in, Angle Off ${ANGLE_OFF_GRID[0]}–${ANGLE_OFF_GRID.at(-1)}°)`
        : `VRP 고정 · Popup Angle ${one(p?.popupAngleDeg)}° · Roll-in은 Offset 반대쪽(${SIDE_NAME[side] ?? "-"})만 · 연한 띠 = Tracking Time 2 s까지 (2 s 미만 제외) · Angle Off ${ANGLE_OFF_GRID[0]}–${ANGLE_OFF_GRID.at(-1)}° 5° 간격 · ${(region.ms / 1000).toFixed(1)} s · 점에 마우스를 올리면 값`;
    }
    renderRegionTopView(topSvg, { points: sidePoints, summaries, current: g ? { geometry: g, popPoint: p?.popPoint, approachRangeNm: ar.result.resolved?.approachRangeNm, attackHeadingDeg: g.attackHeadingDeg } : null, upHeadingDeg: topIpBottom ? Number(ar?.result?.resolved?.runInHeadingDeg ?? g?.runInHeadingDeg ?? 0) : 0 });
    topSvg.__viewport?.refresh();
    const done = region && region.done >= region.total;
    const bothSides = (key, f) => {
      const parts = (side ? [side] : []).map((sd) => {
        const a = span(summaries[sd]?.possible, key, f);
        const b = span(summaries[sd]?.recommended, key, f);
        return a ? `${SIDE_NAME[sd]} ${a}${b && b !== a ? ` (2 s↑ ${b})` : ""}` : null;
      }).filter(Boolean);
      return parts.length ? parts.join(" · ") : done ? "없음" : "-";
    };
    setOut("regionAo", bothSides("angleOff", deg0));
    setOut("regionAtk", bothSides("attackHeading", hdg3));
    // A value outside the region still calculates; the range is said beside it (DESIGN-STEPS.md §3.5).
    const aoIn = insideSpan(summary?.possible, "angleOff", g?.angleOffDeg);
    const atkIn = insideSpan(summary?.possible, "attackHeading", g?.attackHeadingDeg);
    // 0.1.14: the other Roll-in side (same side as the Offset turn) is not offered.
    const otherText = "";
    regionNote.textContent = !done || !g ? "" : !summary?.possible ? `이 VRP와 Popup Angle로는 현재 쪽(${SIDE_NAME[side] ?? "-"}) Approach-Pop ≥ 0 s인 Angle Off가 없습니다. VRP Range를 늘리거나 2단계 Popup Angle을 바꿔 보세요.${otherText}`
      : aoIn === false || atkIn === false ? `현재 Angle Off ${deg0(g.angleOffDeg)} / Attack Heading ${hdg3(g.attackHeadingDeg)}은 가능 영역(5° 간격으로 계산) 밖입니다. 현재 쪽(${SIDE_NAME[side]}) 가능 범위: Angle Off ${span(summary.possible, "angleOff", deg0)}, Attack Heading ${span(summary.possible, "attackHeading", hdg3)}.${otherText}`
      : "";
    regionNote.dataset.level = regionNote.textContent ? "warn" : "none";
    // Step 2 again (DESIGN-STEPS.md §3.6): the step-2 sweep runs again on the new Offset; its range and values here.
    const flown = sweep?.points.filter((pt) => pt.status) ?? [];
    const dive = Number(answer?.input?.aircraft?.[1]?.values?.diveAngleDeg);
    const autoDeg = lastAutoDeg ?? (Number.isFinite(dive) ? Math.min(55, defaultPopupAngleDeg(dive)) : null);
    const r2 = flown.length >= 2 ? popupAngleRange(flown, autoDeg) : null;
    const a = p?.popupAngleDeg;
    const inside = r2 && Number.isFinite(a) && Number.isFinite(r2.fromDeg) ? a >= r2.fromDeg - 0.05 && a <= r2.toDeg + 0.05 : null;
    setOut("recheckAngle", Number.isFinite(a) ? `${one(a)}° · 범위 ${r2 && Number.isFinite(r2.fromDeg) ? `${one(r2.fromDeg)}–${one(r2.toDeg)}°` : "-"}${inside === null ? "" : inside ? " · 안" : " · 밖"}` : "-", inside === null ? null : inside ? "ok" : "warn");
    setOut("recheckApex", Number.isFinite(p?.apexKcas) ? `${one(p.apexKcas, 0)} KCAS` : "-", Number.isFinite(p?.apexKcas) ? (p.apexKcas < 300 ? "bad" : p.apexKcas > 350 ? "warn" : "ok") : null);
    setOut("recheckAppPop", Number.isFinite(p?.holdDownSec) ? `${one(p.holdDownNm, 2)} NM · ${one(p.holdDownSec)} s` : "-", approachPopLevel(p?.holdDownSec));
  }
  // ---- step 5: #2 (the Offset page's, offset-design-steps-ui-v0.1 0.1.16, on the POP-UP Flight) ----
  // 0.1.13 (owner 2026-11-25): TIME #1 with the Angle Off first (recommended), the formation last.
  const AUTO_ORDER = ["angleOffTime", "angleOff", "offsetAngle", "actionRange", "trackingTime", "followerDive", "trackingTimeMin", "leadAngleOff", "leadDive", "rollInAltitude", "formationDistance", "formationBearing"];
  const KNOB_LABEL = { angleOffTime: "#2 Angle Off (TIME #1)", formationDistance: "#2 Formation 거리", formationBearing: "#2 Formation 각도", angleOff: "#2 Angle Off", offsetAngle: "#2 Offset Angle", actionRange: "#2 Action Range", trackingTime: "#2 Tracking Time → 3 s", followerDive: "#2 Dive (Track 3 s)", trackingTimeMin: "#2 Tracking Time → 2 s", leadAngleOff: "#1 Angle Off", leadDive: "#1 Dive", rollInAltitude: "#2 Roll-in Altitude" };
  const TRACK_KNOBS = new Set(["trackingTime", "followerDive", "trackingTimeMin"]);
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
    setOut("map2b", Number.isFinite(pub2.groundRangeNm) ? one(pub2.groundRangeNm, 2) : "-");
    setOut("minAlt2", ft(pub2.minAltMslFt));
    const p2 = ar2?.popup ?? null;
    const apex2 = p2?.events?.find((e) => e.name === "APEX");
    setOut("apex2", Number.isFinite(apex2?.altitudeMslFt) ? `${ft(apex2.altitudeMslFt)} ft · ${one(p2.apexKcas, 0)} KCAS` : "-", Number.isFinite(p2?.apexKcas) ? (p2.apexKcas < 300 ? "bad" : p2.apexKcas > 350 ? "warn" : "ok") : null);
    const sec2 = p2?.holdDownSec;
    setOut("appPop2", Number.isFinite(sec2) ? `${one(sec2)} s${sec2 < 0 ? " · INVALID" : sec2 < APPROACH_POP_RECOMMENDED_SEC ? " · 경고 (2 s 권장)" : ""}` : "-", approachPopLevel(sec2));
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
      const main = followerLockMain(b.dataset.designFollowerLock);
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
    const order = knob === "auto" ? AUTO_ORDER.filter((k) => k !== "rollInAltitude" || !altChangeLocked) : [knob];
    let r = null;
    let lastFailure = "";
    const missed = [];
    for (const k of order) {
      timeStatus.textContent = `시간 맞추는 중… (${KNOB_LABEL[k]})`;
      const res = await tunePool.point(base, { number: FOLLOWER, request: { value, knob: k, trackFromSec: baseSnap.trackingTimeSec } }, "followerTime");
      if (res && res.status !== "FAILED" && Number.isFinite(res.value) && (!r || Math.abs(res.achieved - value) < Math.abs(r.achieved - value))) r = res;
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
    if (r.knob === "rollInAltitude") altOut.textContent = `#2 Roll-in Altitude ${Math.round(r.value).toLocaleString("en-US")} ft (POP-UP 상승)`;
    const flown = releaseFromPredecessorImpactSec(answer?.output, FOLLOWER);
    const label = {
      angleOffTime: `TIME #1 + #2 Angle Off ${r.value.toFixed(1)}°`, formationDistance: `#2 Formation 거리 ${r.value.toFixed(2)} NM`, formationBearing: `#2 Formation 각도 ${r.value.toFixed(1)}°`,
      angleOff: `#2 Angle Off ${r.value.toFixed(1)}°`, offsetAngle: `#2 Offset Angle ${r.value.toFixed(1)}°`, actionRange: `#2 Action Range ${r.value.toFixed(2)} NM`,
      leadAngleOff: `#1 Angle Off ${r.value.toFixed(1)}°`, leadDive: `#1 Dive Angle ${r.value.toFixed(1)}°`,
      trackingTime: `#2 Tracking Time 입력 ${baseSnap.trackingTimeSec} s → 적용 ${r.value.toFixed(1)} s (Roll-in 고도 유지, Release 고도 풀림)`,
      trackingTimeMin: `#2 Tracking Time 입력 ${baseSnap.trackingTimeSec} s → 적용 ${r.value.toFixed(1)} s (Roll-in 고도 유지)`,
      followerDive: `#2 Dive 입력 ${baseSnap.diveAngleDeg}° → 적용 ${r.value.toFixed(1)}° · Tracking 입력 ${baseSnap.trackingTimeSec} s → ${r.trackingTimeSec?.toFixed(1)} s`,
      rollInAltitude: `#2 Roll-in Altitude ${Math.round(r.value).toLocaleString("en-US")} ft (POP-UP 상승으로 도달)${r.pitch ? ` · 요구 피치 ${r.pitch.requiredPitchDeg >= 0 ? "+" : ""}${r.pitch.requiredPitchDeg.toFixed(1)}° (${r.pitch.deltaFt >= 0 ? "+" : ""}${Math.round(r.pitch.deltaFt).toLocaleString("en-US")} ft / ${r.pitch.groundNm.toFixed(1)} NM, ${Math.round(r.pitch.verticalFpm).toLocaleString("en-US")} fpm, Approach 시작 → Roll-in 3초 전, 등속)` : ""}`,
    }[r.knob] ?? `${r.key} ${r.value}`;
    timeStatus.textContent = `${label} 입력 → #1 Impact 기준 Release ${Number.isFinite(flown) ? `${flown >= 0 ? "+" : ""}${flown.toFixed(1)}` : "-"} s (목표 ${r.want}) · 계산 ${r.runs}회, ${((performance.now() - started) / 1000).toFixed(1)} s${r.status === "CLOSEST" ? ` · ${r.message}` : ""}${knob === "auto" && missed.length && r.status === "OK" ? ` · 앞 단계(${missed.join(", ")})로는 안 맞음` : ""}`;
  }));


  // #2's Angle Off swept 5–175° (5°) with the whole Flight as the page sends it (popup-follower-v0.1, one POP-UP Flight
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
    if (!active || !followerPool || isVip() || Number(answer?.input?.flightSize ?? 1) < FOLLOWER) return;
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
      : `#2의 다른 조건은 그대로 두고 Angle Off ${ANGLE_OFF_GRID[0]}–${ANGLE_OFF_GRID.at(-1)}°를 5° 간격으로 계산 · 현재 #2 Roll-in 쪽 · 진한 = Approach-Pop ≥ 2 s, 연한 = 0–2 s · 회색 = #1 가능 영역과 #1 경로 · ${(followerRegion.ms / 1000).toFixed(1)} s · 점에 마우스를 올리면 값`;
    const summary = regionSummary(pts, side);
    const g1 = ar1?.result?.geometry;
    renderRegionTopView(followerSvg, {
      points: pts, summaries: side ? { [side]: summary } : {}, labels: { ...FOLLOWER_LABELS, pointTail: (p) => `${Number.isFinite(p.holdDownSec) ? ` · Approach-Pop ${p.holdDownSec.toFixed(1)} s` : ""}${Number.isFinite(p.releaseFromLeadImpactSec) ? ` · #1 Impact → #2 Release ${p.releaseFromLeadImpactSec >= 0 ? "+" : ""}${p.releaseFromLeadImpactSec.toFixed(1)} s` : ""}` },
      maxJoinDeg: 5.01, aircraftLabel: "#2",
      ghosts: g1 ? [{ label: "#1", points: leadRegionDrawn(), geometry: g1 }] : [],
      current: g2 ? { geometry: g2, popPoint: ar2.popup?.popPoint ?? null, approachRangeNm: ar2.result.resolved?.approachRangeNm, attackHeadingDeg: g2.attackHeadingDeg } : null,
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

  // The Top View texts of the #2 region (the #1 region's, popup-design-topview POPUP_LABELS, with #1 in grey).
  const FOLLOWER_LABELS = Object.freeze({ ok: "App-Pop Time ≥ 2초", warn: "App-Pop Time 0–2초", okDot: "≥ 2초 점", warnDot: "0–2초 점", footer: "회색 = #1 · App-Pop = Approach-Pop · INVALID / App-Pop < 0은 그리지 않음" });
  // #1's step-3 region on its Roll-in side (drawn in grey under #2's).
  const leadRegionDrawn = () => {
    const sd = answer?.output?.aircraftResults?.[1]?.result?.geometry?.direction?.rollDirection ?? null;
    return (region?.points ?? []).filter((q) => !sd || !q.rollDirection || q.rollDirection === sd);
  };

  offsetUi.onFlightAnswer?.((next) => {
    answer = next;
    const done = waiting;
    waiting = [];
    render();
    scheduleSweep();
    scheduleRegion();
    scheduleFollowerRegion();
    renderFollowerRegion();
    done.forEach((resolve) => resolve());
  });
  return {
    root,
    activate() { active = true; answer = offsetUi.flightAnswer?.() ?? answer; render(); scheduleSweep(); scheduleRegion(); scheduleFollowerRegion(); renderFollowerRegion(); },
    // Leaving the Design tab (owner 2026-11-28): the automatic sweeps (Popup Angle, region) stop and an unfinished one
    // is dropped, so it runs again on the next entry. Fine tune, which the user started, finishes.
    deactivate() {
      active = false;
      clearTimeout(sweepTimer); clearTimeout(regionTimer); clearTimeout(followerTimer);
      if (sweep && !(sweep.ms > 0)) { sweepJob += 1; sweep = null; }
      if (region && !(region.ms > 0)) { regionJob += 1; region = null; }
      if (followerRegion && !(followerRegion.ms > 0)) { followerJob += 1; followerRegion = null; }
      pool?.stop?.(); regionPool?.stop?.(); followerPool?.stop?.();
    },
    // Read-only hook for the browser checks.
    state: () => ({ busy, confirmed: { 1: confirmed[1](), 2: confirmed[2](), 3: confirmed[3]() }, sweep: sweep && { done: sweep.done, total: sweep.total, ms: sweep.ms }, region: region && { done: region.done, total: region.total, ms: region.ms, summary: regionSummary(region.points), right: regionSummary(region.points, "RIGHT"), left: regionSummary(region.points, "LEFT") } }),
  };
}
