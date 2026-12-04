import { BDP_PROFILE_VIEW_V0_2, bdpProfileTitle, renderBdpProfileView } from "./bdp-profile-view-v0.2.mjs?v=0.2.8";
import { BDP_TOP_VIEW_V0_2, bdpTopViewTitle, renderBdpTopView } from "./bdp-top-view-v0.2.mjs?v=0.2.12";
import { installSvgViewControls, svgViewControlsMarkup } from "../../../../common/diagram/svg-view-controls-v0.1.mjs?v=0.1.0";
import { installSvgLegend } from "../../../../common/diagram/svg-legend-v0.1.mjs?v=0.1.1";
import { BDP_FLIGHT_PATH_V0_1, buildBdpFlightPath } from "./bdp-flight-path-v0.1.mjs?v=0.1.6";
import { BDP_3D_VIEW_V0_1, bdp3dDefaultOrbit, bdp3dGestureInit, bdp3dGestureStep, renderBdp3dView, zoomAbout } from "./bdp-3d-view-v0.1.mjs?v=0.1.28";
import { BDP_HUD_VIEW_V0_1, hudLookIsForward, renderBdpHudView, stepHudLook } from "./bdp-hud-view-v0.1.mjs?v=0.1.18";
import { bdpViewTitle } from "./bdp-view-style-v0.1.mjs";

// Full BDP diagrams panel — BDP-owned presentation reused by every BE that embeds a BDP input tab
// (Offset now; BOX, Wheel and Wheel-BOX next). While the consumer's Full BDP is on, the tab shows
// the Roll-in Top View and the Dive Profile of the profile it solved, each in its own collapsible
// panel (open by default). While Full BDP is off, neither panel nor its title is shown.
//
// Contract with the consumer:
// - place bdpDiagramsMarkup({ aircraftNumber }) inside the element that receives the class
//   "show-full-bdp" when Full BDP is on (the app-common CSS shows .bdp-diagrams only there);
// - call renderBdpDiagrams(container, bdpResult, { scope }) after each solve with the BDP v0.3
//   result the BE used (for Offset, result.profile), or clearBdpDiagrams(container) without one.
// 0.2.0 (2026-09-29): the views are self-contained (bdp-top-view-v0.2 / bdp-profile-view-v0.2),
// so the panels hold empty svgs; titles follow TERMINOLOGY "Diagram titles" (Roll-in #n Top View,
// Dive #n Profile). The views scope their own marker ids per panel.
// 0.3.0 (2026-09-29): `topView` options pass through to the Roll-in Top View, e.g. Offset's north-up
// map `{ orientation: "NORTH_UP", inHeadingDeg, rollDirection }`. Without them the view keeps its
// default orientation.
// 0.4.0 (2026-09-29): each panel carries the Common Text / Size / Reset toolbar
// (common/diagram/svg-view-controls-v0.1.mjs); its labels move by the 0.5 s long-press.

export const BDP_DIAGRAMS_PANEL_V0_1 = Object.freeze({
  id: "bdp-diagrams-panel-v0.1",
  // 0.4.1 (2026-10-03): Roll-in Top View 0.2.3 (hosts may pass topView.rollInRangeStyle).
  // 0.4.2 (2026-10-06): `topTitle` (markup) / `topView.title` name the Top View panel for a host
  // (Offset: "BDP (Bomb Delivery Planner) #n Top View").
  // 0.4.3 (2026-10-06): Roll-in Top View 0.2.5 (remarkDetail, oneLineLabels).
  // 0.5.0 (2026-10-07, user, Offset): `layout` passes to both views; a view that returns `legend`
  // items (layout "OFFSET") gets them in a legend box under its drawing (Offset Top View format).
  // 0.5.1 (2026-10-07): imports BDP Top View 0.2.7 (no Roll-in Radius label in the Offset layout).
  // 0.6.0 (2026-10-07, user, Offset): bdpDiagramsMarkup({ topAdvanced: true }) puts an
  // "Advanced: Off/On" button beside the Top View title; it redraws the Top View with
  // topView.advanced. Legend boxes follow a view's `legendColumns`.
  // 0.7.0 (2026-10-15, owner R5 / R6, Offset): `profileView` options pass to the Profile (SEM, fragment
  // cylinder and the aircraft at `timeAfterReleaseSec`); Top View 0.2.9 (upHeadingDeg), Profile 0.2.4.
  // 0.8.0 (2026-10-15, owner R6, Offset): bdpDiagramsMarkup({ flightViews: true }) adds the 3D Profile and
  // HUD View panels under the Top View (bdp-3d-view-v0.1 / bdp-hud-view-v0.1 from bdp-flight-path-v0.1 of a
  // BDP v0.4.1 result). The 3D Profile turns by drag (Reset); the HUD inputs sit under the HUD
  // (size, screen FOV, AOA, FPM path, the host's time dial markup, Padlock held at 60°/s). renderBdpDiagrams
  // takes `flightView: { rollDirection, timeSec }` (seconds from the Roll-in Point; null: no aircraft in 3D,
  // the Track Point in the HUD).
  // 0.9.0 (2026-10-18, owner handoff §3–§5, §8): Top View Initial Up / North Up buttons (topOrientation); the 3D
  // Profile and HUD View title tools (Reset View, − / % / +), 3D pinch / wheel zoom and pan, HUD zoom by camera FOV,
  // the HUD starting at Roll-in −3 s with the host's approach samples (flightView.approach); the Profile Advanced
  // button (profileAdvanced: SEM, MINALT and the fragment envelope, off by default); legend notes.
  // 0.10.0 (2026-10-18, owner addendum "BDP view touch / layout"): panel order Dive Profile → 3D Profile → Top View →
  // HUD View (DOM order); 3D gestures through bdp3dGestureStep (drag turns, 0.5 s hold then drag pans, pinch only
  // zooms), drawing coalesced per animation frame, cleared on cancel / Reset View / collapse; no Altitude ×2.
  // 0.10.1 (2026-10-18, owner): renderBdpDiagrams takes the host's `viewportWidth` for the Offset-layout Top View and
  // Dive Profile text base (PC 1.2×, phone 2×); the 3D legend notes (3D 0.1.3).
  // 0.10.2 (2026-10-19, owner): views of the Level SEM turn (flight path 0.1.2, 3D 0.1.4, HUD 0.1.2, Profile 0.2.7).
  // 0.10.3 (2026-10-19, owner): the 3D Profile / HUD window, Roll-in −3 s to 1 s after the SEM's end (flight path
  // 0.1.3); bdpFlightViewWindow(container) gives it to the host (its HUD Play stops there).
  // 0.10.4 (2026-10-19, owner): the host's time dial copy under the 3D Profile title too (`threeDTimeMarkup`, a Play
  // for the 3D); a refresh with the same result and Top View options (a clock step) keeps the Top View as drawn.
  // 0.11.0 (2026-10-20, Offset): progressive draws the Profile first; other charts yield to paint.
  // Unchanged Profile/3D/HUD drawings and the flight path are reused. Other hosts remain synchronous.
  // 0.11.1 (2026-10-20, owner): 3D Profile 0.1.7 draws the bomb trajectory (flight path 0.1.4).
  // 0.11.2 (2026-10-21, owner: a smoother Play): a progressive clock step (only the time moved, nothing queued) redraws
  // the 3D Profile and HUD at once; 3D Profile 0.1.8 then redraws only its time layers, HUD 0.1.5 creates only the
  // ladder inside its square.
  // 0.11.3 (2026-10-28): flightView.startSec passes through for the Popup climb window.
  // 0.11.4: 3D 0.1.9 keeps the first Popup frame visible across clock conversion.
  // 0.11.5 (2026-10-29): 3D Profile 0.1.10, approved F-16 polygon aircraft.
  // 0.11.6 (2026-10-29): per-panel Aircraft size selector, Auto or 1–50× actual dimensions; camera zoom independent.
  // 0.11.7 (2026-10-29): HUD 0.1.6 overlays the shared 3D scene in its cockpit camera.
  // 0.13.0 (2026-11-01, owner): 3D "Bank line" length (Off, 0.5×–3×; 3D 0.1.17), and the key points of the flight
  // (Roll-in −3 s, Roll-in, Track, Release, Impact, SEM End) marked on the 3D and HUD play bars, each a button that
  // moves the clock there (Play then runs from it). The host's dial keeps its own range; the marks follow its end.
  // 0.13.1: 3D 0.1.18 (bomb at the F-16 scale, no minimum size).
  // 0.13.2: 3D 0.1.19 (one screen winding for the merged aircraft faces: no unpainted wings).
  // 0.13.3: 3D 0.1.20 (black bomb, no upper zoom limit); the 3D − / + buttons zoom by ×1.25 / ÷1.25 (from 100%:
  // 125%, as before), so they keep working at any zoom.
  // 0.14.0 (owner 2026-11-03, "슬라이드와 재생 축은 3d 프로파일 밑 허드뷰 모두 아래쪽에 메뉴는 위쪽에 / 휴대폰으로 가로
  // 모드로 바꾸면 오른쪽에 메뉴들, 아래쪽에 슬라이더"): the 3D Profile and HUD View are menus → picture → time dial (the
  // dial and its key points under the picture, the HUD's options above it); a phone held landscape puts the menus to the
  // right of the picture and keeps the dial under both (common-ui .bdp-flight-layout). The HUD follows the device's
  // light / dark setting (HUD 0.1.14) and shows the Flight's other aircraft and every bomb in the air (3D 0.1.21).
  // 0.15.0 (owner 2026-11-03): 3D Bank line 1× / 0.5× / 0.2× / Off; the HUD's PAD LOCK moves under the picture, after
  // the key points (SEM End); an Aircraft size select (Auto, 1×–10×) joins the HUD's options; a host can state its clock
  // offset (dial `data-clock-offset-sec`: the host's clock at the path's t = 0), so the key points stay right when its
  // dial runs past this path's end (the Offset 3D Profile plays until the last aircraft ends its SEM).
  // 0.15.1 (owner 2026-11-04): 3D 0.1.23 and Profile 0.2.8 (the CSEM turn in the SEM legends).
  // 0.16.0 (owner 2026-11-06, Offset / POP-UP): flightView.keyPoints — the host's own key points ({ key, label, t } in
  // seconds from the Roll-in Point, e.g. the Offset Point, the Pop Point and a "start" that replaces Roll-in −3 s) join
  // the play bar marks and buttons; 3D 0.1.26 draws the approach by leg with Offset / Pop marks.
  // 0.16.1 (owner 2026-11-20): the 3D Bank line starts at 0.25× (new choice; 1× / 0.5× / 0.2× / Off stay).
  // 0.17.0 also: a host's `hudContext.holdObserverEnd` (Offset's merged HUD Timeline) holds the observer's cockpit at its
  // window end while the clock runs past it ("#n held at its end"); before its start it stays unavailable.
  // 0.17.0 (owner 2026-11-29): the HUD's `Mouse look: Off / On` — while On, a drag on the HUD turns the view with the
  // pointer (drag right / up: look right / up, one screen pixel per pixel), it stays there, and a double-click brings it
  // back to the HUD; `Pan` and `Return` speeds ½× / 1× / 1.5× of 60°/s (default 1×) for the PAD LOCK turn toward TGT / WM
  // and for the way back to the HUD on release (was an immediate return), the same Return for the double-click (HUD
  // 0.1.18). A press on the way back turns from where the view is. View state only; no solve.
  // 0.18.0 (owner 2026-11-30): `Show aircraft` is #1–#4 toggle buttons (and All) instead of one choice, in the 3D Profile and the
  // same group in the HUD View: one selection per panel for both. The 3D draws every chosen aircraft's approach by leg from its IP
  // (3D 0.1.27); the HUD draws the chosen others in its Flight; `bdpFlightSelection(container)` gives the host the chosen numbers
  // (null: all) and a `bdp-fleet-select` event says when they change (the Offset HUD play bar spans them).
  version: "0.18.0",
  views: Object.freeze([BDP_TOP_VIEW_V0_2.id, BDP_PROFILE_VIEW_V0_2.id, BDP_3D_VIEW_V0_1.id, BDP_HUD_VIEW_V0_1.id]),
});

// The 3D Bank line length a view starts with (owner 2026-11-20).
const BANK_LINE_DEFAULT = 0.25;

function escapeText(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

export function bdpDiagramsMarkup({ aircraftNumber, topTitle, topAdvanced = false, topOrientation = false, profileAdvanced = false, flightViews = false, threeDTitle, hudTitle, hudTimeMarkup = "", threeDTimeMarkup = "" } = {}) {
  // Run In / North Up (0.9.0, Offset; renamed from Initial Up 2026-12-04): the Top View map up, Run In by default.
  const orientationButtons = (kind) => kind === "top" && topOrientation
    ? `<span class="bdp-orientation" role="group" aria-label="Top View up" style="margin-left:12px;display:inline-flex;gap:4px">`
      + `<button class="capture-button view-toggle" type="button" data-bdp-orientation="RUN_IN" aria-pressed="true" title="The Run In heading points up">Run In</button>`
      + `<button class="capture-button view-toggle" type="button" data-bdp-orientation="INITIAL_UP" aria-pressed="false" title="The Initial (Approaching) heading into the Roll-in Point points up">Initial Up</button>`
      + `<button class="capture-button view-toggle" type="button" data-bdp-orientation="NORTH_UP" aria-pressed="false" title="True north points up">North Up</button></span>`
    : "";
  const advancedButton = (kind) => (kind === "top" && topAdvanced
    ? `<button class="capture-button view-toggle bdp-advanced-toggle" type="button" data-bdp-advanced aria-pressed="false" style="margin-left:12px;margin-right:auto">Advanced: Off</button>`
    : kind === "profile" && profileAdvanced
      // Profile Advanced (0.9.0, owner handoff §8): off by default, it adds the SEM, MINALT and the fragment envelope.
      ? `<button class="capture-button view-toggle bdp-advanced-toggle" type="button" data-bdp-profile-advanced aria-pressed="false" style="margin-left:12px;margin-right:auto" title="SEM path, SEM Min Height, MINALT and the fragment envelope (Dive Angle over 10°)">Advanced: Off</button>`
      : "");
  const panel = (kind, title) => `<details class="input-panel bdp-diagram" open data-bdp-diagram="${kind}">`
    + `<summary>${escapeText(title)}${orientationButtons(kind)}${advancedButton(kind)}</summary><div class="diagram-actions">${svgViewControlsMarkup({ title })}</div><div class="bdp-diagram-canvas">`
    + `<svg viewBox="0 0 900 700" role="img" aria-label="${escapeText(title)}"></svg>`
    + `<svg class="diagram-legend-box" data-bdp-legend="${kind}" role="img" aria-label="${escapeText(title)} legend" hidden></svg></div></details>`;
  // Owner 2026-10-30: 2D Top View first, then Dive Profile, 3D and HUD; DOM and focus order agree.
  const flight = flightViews ? flightViewsMarkup({ aircraftNumber, threeDTitle, hudTitle, hudTimeMarkup, threeDTimeMarkup }) : { threeD: "", hud: "" };
  return `<div class="bdp-diagrams" data-bdp-diagrams>`
    + panel("top", topTitle || bdpTopViewTitle({ aircraftNumber }))
    + panel("profile", bdpProfileTitle({ aircraftNumber }))
    + flight.threeD
    + flight.hud
    + `</div>`;
}

export function bdpHudPanelMarkup(options = {}) { return flightViewsMarkup(options).hud; }
export function renderBdpHudPanel(container, context, scope = "offset-hud") {
  const state = flightState(container);
  const previous = state.hudContext;
  if (previous?.you !== context?.you || previous?.aircraft?.some((a, i) => a.path !== context?.aircraft?.[i]?.path)) state.stopHud?.();
  state.hudContext = context;
  state.path = context?.aircraft?.find(a => a.number === context.you)?.path ?? null;
  installFlightControls(container, scope);
  drawHud(container, scope);
}

const HUD_AIRCRAFT_SCALES = Object.freeze([1, 2, 5, 10]);
// PAD LOCK pan and return speeds (owner 2026-11-29: "현재 스피드, 1/2 스피드, 1.5배 스피드"), times the 60°/s padlock rate.
const HUD_GAZE_SPEEDS = Object.freeze([0.5, 1, 1.5]);
const gazeSpeedOptions = () => HUD_GAZE_SPEEDS.map((k) => `<option value="${k}"${k === 1 ? " selected" : ""}>${k === 0.5 ? "½" : k}× · ${Math.round(k * BDP_FLIGHT_PATH_V0_1.padlockRateDegSec)}°/s</option>`).join("");
const CONTROL_STYLE = "min-height:32px;padding:4px 6px;font-size:12px;border-radius:9px";
// Show aircraft (0.18.0): the group is filled with All / #1–#4 toggles from the host's aircraft (syncFleetControls).
const fleetGroupMarkup = (kind) => `<span class="diagram-control-label" data-bdp-fleet-label="${kind}" hidden style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">Show aircraft<span role="group" aria-label="${kind === "hud" ? "HUD" : "3D"} aircraft selection" data-bdp-fleet-group="${kind}" style="display:inline-flex;gap:4px;flex-wrap:wrap"></span></span>`;

// 3D Profile and HUD View panels (0.8.0). The HUD inputs are only the HUD's own (BDP values are not repeated).
function flightViewsMarkup({ aircraftNumber, threeDTitle, hudTitle, hudTimeMarkup, threeDTimeMarkup }) {
  const t3 = escapeText(threeDTitle || bdpViewTitle("BDP", "3D Profile", { aircraftNumber }));
  const th = escapeText(hudTitle || bdpViewTitle("BDP", "HUD View", { aircraftNumber }));
  const { width: w3, height: h3 } = BDP_3D_VIEW_V0_1.canvas;
  const { width: wh, height: hh } = BDP_HUD_VIEW_V0_1.canvas;
  const d = BDP_HUD_VIEW_V0_1.defaults;
  const fov = [30, 70, 120].map((value) => `<option value="${value}"${value === d.fovDeg ? " selected" : ""}>${value}°</option>`).join("");
  const aircraftScales = BDP_3D_VIEW_V0_1.aircraftScaleOptions.map((value) => `<option value="${value}">${value}×</option>`).join("");
  // Title tools (0.9.0, owner handoff §3.2 / §4.4): Reset View and − / % / + beside each title.
  const viewTools = (kind, extra = "") => `<span class="bdp-view-tools" style="margin-left:12px;margin-right:auto;display:inline-flex;flex-wrap:wrap;gap:4px">`
    + `<button class="capture-button" type="button" data-bdp-${kind}="reset" title="Back to the default view (camera, zoom${kind === "3d" ? ", pan" : ", FOV, padlock"})">Reset View</button>`
    + `<button class="capture-button" type="button" data-bdp-${kind}="zoom-out" aria-label="Zoom out">−</button>`
    + `<button class="capture-button diagram-scale-output" type="button" data-bdp-${kind}="zoom-reset" aria-label="Zoom 100%">100%</button>`
    + `<button class="capture-button" type="button" data-bdp-${kind}="zoom-in" aria-label="Zoom in">+</button>${extra}</span>`;
  // 3D (0.10.0, addendum §4–§7): no Altitude ×2; the gesture area alone takes the touch (no page scroll / selection
  // / long-press menu inside it).
  // 0.14.0 (owner): menus → picture → time dial; the legend after them.
  const threeD = `<details class="input-panel bdp-diagram" open data-bdp-diagram="3d"><summary>${t3}${viewTools("3d")}</summary>`
    + `<div class="bdp-flight-layout" style="--bdp-aspect:${w3}/${h3}">`
    + `<div class="diagram-actions bdp-flight-menus"><div class="diagram-action-row" data-bdp-3d-controls>`
    + `${fleetGroupMarkup("3d")}<span data-bdp-fleet-status role="status"></span>`
    + `<label class="diagram-control-label" style="display:inline-flex;align-items:center;gap:6px">Aircraft <select data-bdp-3d="aircraft-scale" style="${CONTROL_STYLE};width:auto" aria-label="Aircraft size (times actual)" title="Aircraft size relative to the real F-16. Auto sizes it to the flight path."><option value="auto" selected>Auto</option>${aircraftScales}</select></label>`
    + `<label class="diagram-control-label" style="display:inline-flex;align-items:center;gap:6px">Bank line <select data-bdp-3d="bank-line" style="${CONTROL_STYLE};width:auto" aria-label="Bank line length (the wing line every 1 s)" title="The wing line drawn every 1 s along the path; its tilt is the bank."><option value="1">1×</option><option value="0.5">0.5×</option><option value="0.25" selected>0.25×</option><option value="0.2">0.2×</option><option value="0">Off</option></select></label>`
    + `<span class="diagram-control-label">Drag: turn · Hold 0.5 s, then drag: pan · Pinch / wheel: zoom · Double-click: centre on it</span></div></div>`
    + `<div class="bdp-diagram-canvas bdp-flight-canvas"><svg class="bdp-3d-svg" viewBox="0 0 ${w3} ${h3}" role="img" aria-label="${t3}" style="touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none"></svg></div>`
    + `<div class="bdp-flight-time" data-bdp-time="3d">${threeDTimeMarkup}</div></div>`
    + `<svg class="diagram-legend-box" data-bdp-legend="3d" role="img" aria-label="${t3} legend" hidden></svg></details>`;
  // 0.14.0 (owner): the observer row and the HUD's options above the picture, the time dial under it.
  const hud = `<details class="input-panel bdp-diagram" open data-bdp-diagram="hud"><summary>${th}${viewTools("hud")}</summary>`
    + `<div class="bdp-flight-layout" style="--bdp-aspect:${wh}/${hh}">`
    + `<div class="diagram-actions bdp-flight-menus bdp-hud-controls" data-bdp-hud-controls>`
    + `<div class="diagram-action-row" role="tablist" aria-label="HUD observer"><button class="capture-button" type="button" role="tab" data-hud-observer="you" aria-selected="true">You</button><button class="capture-button" type="button" role="tab" data-hud-observer="wingman" aria-selected="false" disabled>Wingman</button><label data-hud-pair-label hidden>Wingman <select data-hud-pair aria-label="Wingman aircraft" style="${CONTROL_STYLE};width:auto"></select></label><span data-hud-availability role="status"></span></div>`
    + `<div class="diagram-action-row">`
    + fleetGroupMarkup("hud")
    + `<span class="diagram-control-label">HUD</span><input type="number" data-bdp-hud="size" min="4" max="40" step="1" value="${d.hudSizeDeg}" inputmode="numeric" style="${CONTROL_STYLE};width:4.2em" aria-label="HUD size (degrees, square)"><span class="diagram-control-label">°</span>`
    + `<span class="diagram-control-label">FOV</span><select data-bdp-hud="fov" style="${CONTROL_STYLE};width:auto" aria-label="Screen vertical field of view">${fov}</select>`
    + `<button class="capture-button view-toggle" type="button" data-bdp-hud="aoa" aria-pressed="${d.aoa}">AOA: ${d.aoa ? "On" : "Off"}</button>`
    + `<button class="capture-button view-toggle" type="button" data-bdp-hud="fpm-path" aria-pressed="${d.fpmPath}">FPM path: ${d.fpmPath ? "On" : "Off"}</button>`
    + `<button class="capture-button view-toggle" type="button" data-bdp-hud="mouse-look" aria-pressed="false" title="While On, drag on the HUD to look around; double-click to come back to the HUD">Mouse look: Off</button>`
    + `<label class="diagram-control-label" style="display:inline-flex;align-items:center;gap:6px">Pan <select data-bdp-hud="pan-speed" style="${CONTROL_STYLE};width:auto" aria-label="PAD LOCK pan speed toward TGT / WM" title="PAD LOCK: how fast the view turns toward TGT / WM while held">${gazeSpeedOptions()}</select></label>`
    + `<label class="diagram-control-label" style="display:inline-flex;align-items:center;gap:6px">Return <select data-bdp-hud="return-speed" style="${CONTROL_STYLE};width:auto" aria-label="Return speed to the HUD" title="How fast the view comes back to the HUD when PAD LOCK is released (or on a double-click after Mouse look)">${gazeSpeedOptions()}</select></label>`
    + `<label class="diagram-control-label" style="display:inline-flex;align-items:center;gap:6px">Aircraft <select data-bdp-hud="aircraft-scale" style="${CONTROL_STYLE};width:auto" aria-label="HUD aircraft size (times actual)" title="Size of the other aircraft seen from the cockpit. Auto enlarges a far aircraft so it stays visible; N× is N times the real F-16."><option value="auto" selected>Auto</option>${HUD_AIRCRAFT_SCALES.map((value) => `<option value="${value}">${value}×</option>`).join("")}</select></label>`
    + `</div></div>`
    + `<div class="bdp-diagram-canvas bdp-flight-canvas"><svg class="bdp-hud-svg" viewBox="0 0 ${wh} ${hh}" role="img" aria-label="${th}"></svg></div>`
    + `<div class="bdp-flight-time" data-bdp-time="hud">${hudTimeMarkup}`
    + `<span class="bdp-padlock-group" data-bdp-padlock-group style="display:inline-flex;align-items:center;gap:4px;margin-left:8px"><span class="diagram-control-label">PAD LOCK :</span><button class="capture-button view-toggle" type="button" data-bdp-hud="padlock" data-hud-lock="TGT" aria-pressed="false" style="touch-action:none;user-select:none">TGT</button><button class="capture-button view-toggle" type="button" data-hud-lock="WM" aria-pressed="false" disabled style="touch-action:none;user-select:none">WM</button></span>`
    + `</div></div></details>`;
  return { threeD, hud };
}

// One toolbar per panel svg, installed on its first render; each redraw draws the panel's latest
// arguments at the panel's own Text scale.

// 0.12.3 (Play speed): Play redraws these panels every frame; a control or data attribute is written only when its
// value changes, so an unchanged frame does not invalidate the page's style.
const setAttr = (el, name, value) => { if (el && el.getAttribute(name) !== value) el.setAttribute(name, value); };
const setText = (el, value) => { if (el && el.textContent !== value) el.textContent = value; };
const setValue = (el, value) => { if (el && el.value !== value) el.value = value; };
const setHidden = (el, value) => { if (el && el.hidden !== value) el.hidden = value; };
const setDisabled = (el, value) => { if (el && el.disabled !== value) el.disabled = value; };
const setData = (el, name, value) => { const text = String(value); if (el.dataset[name] !== text) el.dataset[name] = text; };

const panelControls = new WeakMap();
function panelView(container, kind, draw) {
  const panel = container.querySelector(`[data-bdp-diagram="${kind}"]`);
  const svg = panel?.querySelector("svg");
  if (!svg) return null;
  let entry = panelControls.get(svg);
  if (!entry) {
    entry = { draw: null };
    entry.controls = installSvgViewControls(svg, { controls: panel, render: ({ textScale }) => entry.draw?.(svg, textScale) ?? null });
    panelControls.set(svg, entry);
  }
  entry.draw = draw;
  return entry.controls;
}

// The legend box under a panel's drawing, rebuilt with each draw's items (hidden without any).
const panelLegends = new WeakMap();
function showLegend(container, kind, items, columns, notes = []) {
  const box = container.querySelector(`[data-bdp-legend="${kind}"]`);
  if (!box) return;
  // Rebuilt only when its content changes (the 3D view redraws on every drag and clock step).
  const key = JSON.stringify([items ?? [], columns ?? 0, notes ?? []]);
  if (panelLegends.has(box) && box.dataset.legendKey === key) return;
  panelLegends.get(box)?.destroy();
  panelLegends.delete(box);
  box.dataset.legendKey = key;
  box.toggleAttribute("hidden", !items?.length);
  if (items?.length) panelLegends.set(box, installSvgLegend(box, items, notes ?? [], { columns: columns ?? 0 }));
}

// The Top View does not depend on the clock: a refresh with the same result and options keeps it as drawn (0.10.4).
const drawnTopViews = new WeakMap();

// Run one queued chart after a paint, not inside the animation-frame callback that precedes it.
function afterPaint(draw) {
  let timer = null;
  const frame = requestAnimationFrame(() => { timer = setTimeout(draw, 0); });
  return () => { cancelAnimationFrame(frame); if (timer !== null) clearTimeout(timer); };
}

// One shared queue across aircraft. Replacing a pending chart keeps its place, so rapid clock/input
// changes cannot starve the HUD. Each callback uses the newest request; hidden/removed hosts cancel.
export function createBdpRenderQueue(schedule = afterPaint) {
  const owners = new Map();
  let cancelFrame = null;
  function arm() {
    if (cancelFrame || !owners.size) return;
    cancelFrame = schedule(() => {
      cancelFrame = null;
      const [owner, charts] = owners.entries().next().value;
      const [name, draw] = charts.entries().next().value;
      charts.delete(name);
      owners.delete(owner);
      if (charts.size) owners.set(owner, charts);
      try { draw(); } finally { arm(); }
    });
  }
  return {
    enqueue(owner, name, draw) {
      if (!owners.has(owner)) owners.set(owner, new Map());
      owners.get(owner).set(name, draw);
      arm();
    },
    has: (owner) => owners.has(owner),
    cancel(owner) {
      owners.delete(owner);
      if (!owners.size && cancelFrame) { cancelFrame(); cancelFrame = null; }
    },
  };
}

// A cached render also keeps the DOM nodes (and the user's moved labels/zoom) intact. An emptied
// SVG is always rebuilt, including after an invalid result. Keys contain every presentation input.
export function createBdpViewCache() {
  const drawn = new WeakMap();
  return {
    draw(svg, result, key, render) {
      const previous = drawn.get(svg);
      if (previous?.result === result && previous.key === key && svg.childElementCount > 0) return previous.rendered;
      const rendered = render();
      drawn.set(svg, { result, key, rendered });
      return rendered;
    },
  };
}
const renderQueue = createBdpRenderQueue();
const viewCache = createBdpViewCache();

export function cancelBdpDiagramRender(container) {
  if (!container) return;
  renderQueue.cancel(container);
  flightStates.get(container)?.stopHud?.();
  container.dataset.bdpDiagramsState = "paused";
}

export function renderBdpDiagrams(container, bdpResult, { scope = "bdp", aircraftNumber, topView = {}, profileView = {}, flightView, layout, viewportWidth, progressive = false } = {}) {
  if (!container) return false;
  container.dataset.bdpScope = scope;
  const withLegend = (kind, rendered) => { showLegend(container, kind, rendered?.legend, rendered?.legendColumns); return rendered; };
  // Advanced button (bdpDiagramsMarkup topAdvanced): its state lives on the button.
  const advancedButton = container.querySelector("[data-bdp-advanced]");
  const advancedOn = () => advancedButton?.getAttribute("aria-pressed") === "true";
  // Run In / North Up buttons (0.9.0): Run In turns the map so the host's Initial heading
  // (topView.inHeadingDeg) points up; North Up keeps true north up.
  const orientationButtons = [...container.querySelectorAll("[data-bdp-orientation]")];
  const orientationUp = () => {
    if (!orientationButtons.length || !Number.isFinite(Number(topView.inHeadingDeg))) return {};
    const mode = orientationButtons.find((button) => button.getAttribute("aria-pressed") === "true")?.dataset.bdpOrientation ?? "RUN_IN";
    // Run In: the Flight Run-In heading up (topView.runInHeadingDeg; a host without one falls back to the Initial
    // heading). Initial Up: the Initial (Approaching) heading up. North Up: true north.
    const runIn = Number.isFinite(Number(topView.runInHeadingDeg)) ? Number(topView.runInHeadingDeg) : Number(topView.inHeadingDeg);
    return { upHeadingDeg: mode === "RUN_IN" ? runIn : mode === "INITIAL_UP" ? Number(topView.inHeadingDeg) : 0 };
  };
  const top = panelView(container, "top", (svg, textScale) =>
    withLegend("top", renderBdpTopView(svg, bdpResult, { ...topView, ...orientationUp(), ...(advancedButton ? { advanced: advancedOn() } : {}), layout, viewportWidth, textScale, movableLabels: true, scope: `${scope}-top`, aircraftNumber })));
  const profileAdvancedButton = container.querySelector("[data-bdp-profile-advanced]");
  const profileDetail = () => (profileAdvancedButton ? { semDetail: profileAdvancedButton.getAttribute("aria-pressed") === "true" } : {});
  const profile = panelView(container, "profile", (svg, textScale) => {
    const options = { ...profileView, ...profileDetail(), layout, viewportWidth, textScale, movableLabels: true, scope: `${scope}-profile`, aircraftNumber };
    const draw = () => withLegend("profile", renderBdpProfileView(svg, bdpResult, options));
    // With Advanced off the Profile has no time overlay; clock ticks leave its static picture alone.
    const key = JSON.stringify({ ...options, timeAfterReleaseSec: options.semDetail === false ? null : options.timeAfterReleaseSec });
    return progressive ? viewCache.draw(svg, bdpResult, key, draw) : draw();
  });
  if (profileAdvancedButton && !profileAdvancedButton.dataset.bdpAdvancedReady) {
    profileAdvancedButton.dataset.bdpAdvancedReady = "true";
    profileAdvancedButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const on = profileAdvancedButton.getAttribute("aria-pressed") !== "true";
      profileAdvancedButton.setAttribute("aria-pressed", String(on));
      profileAdvancedButton.textContent = `Advanced: ${on ? "On" : "Off"}`;
      panelControls.get(container.querySelector('[data-bdp-diagram="profile"] svg'))?.controls.redraw();
    });
  }
  if (!top || !profile) return false;
  if (advancedButton && !advancedButton.dataset.bdpAdvancedReady) {
    advancedButton.dataset.bdpAdvancedReady = "true";
    advancedButton.addEventListener("click", (event) => {
      // The button sits in the panel's <summary>: keep the panel open.
      event.preventDefault();
      event.stopPropagation();
      const on = !advancedOn();
      advancedButton.setAttribute("aria-pressed", String(on));
      advancedButton.textContent = `Advanced: ${on ? "On" : "Off"}`;
      panelControls.get(container.querySelector('[data-bdp-diagram="top"] svg'))?.controls.redraw();
    });
  }
  orientationButtons.forEach((button) => {
    if (button.dataset.bdpOrientationReady) return;
    button.dataset.bdpOrientationReady = "true";
    button.addEventListener("click", (event) => {
      // The buttons sit in the panel's <summary>: keep the panel open.
      event.preventDefault();
      event.stopPropagation();
      orientationButtons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
      panelControls.get(container.querySelector('[data-bdp-diagram="top"] svg'))?.controls.redraw();
    });
  });
  const topKey = JSON.stringify({ scope, aircraftNumber, topView, layout, viewportWidth });
  const drawTop = () => {
    const drawn = drawnTopViews.get(container);
    const topSvg = container.querySelector('[data-bdp-diagram="top"] svg:not([data-bdp-legend])');
    if (!(drawn?.result === bdpResult && drawn.key === topKey && topSvg?.childElementCount > 0)) {
      top.redraw();
      drawnTopViews.set(container, { result: bdpResult, key: topKey });
    }
  };
  if (progressive) {
    drawTop();
    profile.redraw();
    // Prepare the small path/state now so Play knows the current start/end even before 3D is drawn.
    const previousPath = flightStates.get(container)?.path ?? null;
    const hasFlight = prepareFlightViews(container, bdpResult, flightView, true);
    // A clock step (0.11.2): everything drawn, nothing queued, and the same result, Top View and flight path — only the
    // time moved. The 3D Profile (its time layers) and the HUD redraw at once, in step with the Profile, rather than
    // one per paint; the Top View stays as drawn.
    const drawnTop = drawnTopViews.get(container);
    if (hasFlight && container.dataset.bdpDiagramsState === "rendered" && !renderQueue.has(container)
      && flightStates.get(container).path === previousPath && drawnTop?.result === bdpResult && drawnTop.key === topKey) {
      // 0.12.3 (Play speed): a Play frame (flightView.playing) draws only the 3D Profile / HUD that is on screen; one
      // scrolled away is drawn when it comes back into view (a phone shows one of them at a time). A set clock draws both.
      // A test page that renders off screen (the FE oracles) sets globalThis.BDP_DRAW_OFFSCREEN to draw every frame.
      const draw = flightView?.playing && globalThis.BDP_DRAW_OFFSCREEN !== true ? drawIfOnScreen : (c, kind, run) => run();
      draw(container, "3d", () => draw3d(container, scope));
      draw(container, "hud", () => drawHud(container, scope));
      return true;
    }
    container.dataset.bdpDiagramsState = "profile-ready";
    const later = (name, draw) => renderQueue.enqueue(container, name, () => {
      if (!container.isConnected) { cancelBdpDiagramRender(container); return; }
      try {
        draw();
        if (!renderQueue.has(container)) container.dataset.bdpDiagramsState = "rendered";
      } catch (error) { showFlightViewError(container, name, error); }
    });
    // Both 2D charts are ready before any deferred 3D/HUD work.
    if (hasFlight) later("3d", () => draw3d(container, scope));
    if (hasFlight) later("hud", () => drawHud(container, scope));
    return true;
  }
  renderQueue.cancel(container);
  drawTop();
  profile.redraw();
  renderFlightViews(container, bdpResult, flightView);
  container.dataset.bdpDiagramsState = "rendered";
  return true;
}

// Which flight-view canvases are in the viewport (IntersectionObserver; unknown counts as on screen). A canvas that
// missed clock steps while away is drawn once when it returns.
const onScreen = new WeakMap();
const missed = new WeakMap();
let screenObserver = null;
function drawIfOnScreen(container, kind, draw) {
  const svg = container.querySelector(`[data-bdp-diagram="${kind}"] svg`);
  if (!svg) return;
  if (typeof IntersectionObserver === "function" && !onScreen.has(svg)) {
    screenObserver ??= new IntersectionObserver((entries) => entries.forEach((entry) => {
      onScreen.set(entry.target, entry.isIntersecting);
      const later = missed.get(entry.target);
      if (entry.isIntersecting && later) { missed.delete(entry.target); later(); }
    }));
    onScreen.set(svg, true);
    screenObserver.observe(svg);
  }
  if (onScreen.get(svg) === false) { missed.set(svg, draw); return; }
  missed.delete(svg);
  draw();
}

// 3D Profile and HUD View state of one container: the flight path, its clock, the orbit and the padlock.
const flightStates = new WeakMap();
function flightState(container) {
  let state = flightStates.get(container);
  if (!state) {
    state = { hudContext: null, fleetPick: null, observer: "you", pair: null, lockTarget: null, lockOwner: null, path: null, timeSec: null, orbit: null, zoom3d: 1, aircraftScale: null, bankLineScale: BANK_LINE_DEFAULT, pan3d: { x: 0, y: 0 }, panHint: false, resetGesture: null, hudZoom: 1, progressDeg: 0, holding: false, frame: 0, lastFrame: null,
      // The HUD gaze (0.17.0): the look from the HUD centre; locked on the PAD LOCK target; returning to the HUD.
      look: { yawDeg: 0, pitchDeg: 0 }, locked: false, returning: false, gazeLook: null, mouseLook: false, lookDrag: null };
    flightStates.set(container, state);
  }
  return state;
}

// HUD zoom (0.9.0): the camera FOV from the selected FOV F0 and the zoom z, FOV = 2·atan(tan(F0/2)/z); the HUD
// size (the glass) is not changed by it.
const HUD_ZOOM_LIMITS = [0.5, 2];
const ZOOM_STEP = 0.25;
// The HUD theme (owner 2026-11-03, "다크모드 화이트 모드에 따라"): the device's light / dark setting. A change of the
// setting redraws every HUD drawn so far.
const darkQuery = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
const hudTheme = () => (darkQuery?.matches === false ? "light" : "dark");
const hudContainers = new Map();
darkQuery?.addEventListener?.("change", () => { for (const [container, scope] of hudContainers) if (container.isConnected) drawHud(container, scope); else hudContainers.delete(container); });
function hudOptions(container) {
  const control = (name) => container.querySelector(`[data-bdp-hud="${name}"]`);
  const baseFovDeg = Number(control("fov")?.value) || BDP_HUD_VIEW_V0_1.defaults.fovDeg;
  const zoom = flightState(container).hudZoom || 1;
  return {
    hudSizeDeg: Number(control("size")?.value) || BDP_HUD_VIEW_V0_1.defaults.hudSizeDeg,
    fovDeg: (2 * Math.atan(Math.tan((baseFovDeg / 2) * Math.PI / 180) / zoom) * 180) / Math.PI,
    aoa: control("aoa") ? control("aoa").getAttribute("aria-pressed") === "true" : BDP_HUD_VIEW_V0_1.defaults.aoa,
    fpmPath: control("fpm-path") ? control("fpm-path").getAttribute("aria-pressed") === "true" : BDP_HUD_VIEW_V0_1.defaults.fpmPath,
    theme: hudTheme(),
    aircraftScale: HUD_AIRCRAFT_SCALES.includes(Number(control("aircraft-scale")?.value)) ? Number(control("aircraft-scale").value) : null,
  };
}

// The gaze straight back on the HUD at once, nothing held (recalculation, observer change, Reset View, hidden panel).
function resetGaze(state) {
  if (state.frame) cancelAnimationFrame(state.frame);
  Object.assign(state, { frame: 0, lastFrame: null, holding: false, progressDeg: 0, lockOwner: null, look: { yawDeg: 0, pitchDeg: 0 }, locked: false, returning: false, lookDrag: null });
}
const gazeRate = (container, name) => {
  const k = Number(container.querySelector(`[data-bdp-hud="${name}"]`)?.value);
  return BDP_FLIGHT_PATH_V0_1.padlockRateDegSec * (HUD_GAZE_SPEEDS.includes(k) ? k : 1);
};

function showFlightViewError(container, kind, error) {
  const panel = container.querySelector(`[data-bdp-diagram="${kind}"]`);
  if (!panel) return;
  if (kind === 'hud') {
    const state = flightStates.get(container);
    if (state) resetGaze(state);
    panel.querySelectorAll('[data-hud-lock]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  }
  let note = panel.querySelector('[data-view-error]');
  if (!note) { note = document.createElement('p'); note.dataset.viewError = ''; note.setAttribute('role', 'status'); panel.append(note); }
  note.textContent = `${kind.toUpperCase()} view unavailable: ${error?.message ?? 'Render error'}`;
  panel.querySelector('svg')?.replaceChildren();
}
// Show aircraft (0.18.0): the numbers chosen among the host's aircraft; no pick (or every aircraft picked) is All, so an aircraft
// that joins the Flight joins the view. Never empty: a pick that matches nothing falls back to All.
function fleetSelection(state, entries) {
  const numbers = entries.map(a => a.number);
  const pick = Array.isArray(state.fleetPick) ? state.fleetPick.filter(n => numbers.includes(n)) : null;
  if (!pick?.length || pick.length === numbers.length) { state.fleetPick = null; return numbers; }
  state.fleetPick = pick;
  return pick;
}
function syncFleetControls(container, entries, selected) {
  const key = `${entries.map(a => a.number).join(',')}|${selected.join(',')}`;
  for (const group of container.querySelectorAll('[data-bdp-fleet-group]')) {
    if (group.dataset.fleetKey !== key) {
      const all = selected.length === entries.length;
      group.innerHTML = `<button class="capture-button view-toggle" type="button" data-bdp-fleet-aircraft="all" aria-pressed="${all}" style="${CONTROL_STYLE}">All</button>`
        + entries.map(a => `<button class="capture-button view-toggle" type="button" data-bdp-fleet-aircraft="${a.number}" aria-pressed="${selected.includes(a.number)}" style="${CONTROL_STYLE}">#${a.number}</button>`).join('');
      group.dataset.fleetKey = key;
    }
    setHidden(group.closest('[data-bdp-fleet-label]'), !entries.length);
  }
}
// The numbers chosen in the panel's Show aircraft (null: all of them), for a host that follows them.
export function bdpFlightSelection(container) {
  const pick = flightStates.get(container)?.fleetPick;
  return Array.isArray(pick) && pick.length ? [...pick] : null;
}
function draw3d(container, scope) {
  try { draw3dFrame(container, scope); container.querySelector('[data-bdp-diagram="3d"] [data-view-error]')?.remove(); }
  catch (error) { showFlightViewError(container, '3d', error); }
}
function draw3dFrame(container, scope) {
  const svg = container.querySelector('[data-bdp-diagram="3d"] svg.bdp-3d-svg');
  const state = flightState(container);
  if (!svg || !state.path) return;
  const context = state.hudContext, entries = context?.aircraft ?? [];
  const selected = fleetSelection(state, entries);
  syncFleetControls(container, entries, selected);
  const fleet = entries.filter(a => selected.includes(a.number));
  const path = fleet.find(a => a.number === context.you)?.path ?? fleet[0]?.path ?? state.path;
  state.viewPath = path;
  const clock = fleet.length ? context.threeDClockSec ?? context.clockSec : state.timeSec;
  const note = container.querySelector('[data-bdp-fleet-status]');
  setText(note, fleet.flatMap(a => [a.warning, !a.at(clock) ? `#${a.number}: ${a.unavailableReason}` : '']).filter(Boolean).join(' · '));
  // Heights are true (0.10.0: no altitude stretch, whatever an older state held).
  const options = { orbit: state.orbit ?? undefined, zoom: state.zoom3d, aircraftScale: state.aircraftScale, bankLineScale: state.bankLineScale, pan: state.pan3d, panHint: state.panHint, timeSec: clock, scope: `${scope}-3d`, ...(fleet.length ? { fleet } : {}), ...(state.focus3d ? { focus: state.focus3d } : {}) };
  const draw = () => renderBdp3dView(svg, path, options);
  const rendered = state.progressive && !fleet.length ? viewCache.draw(svg, path, JSON.stringify(options), draw) : draw();
  state.rendered3d = rendered;
  setData(svg, 'focus', state.focus3d ? state.focus3d.label : '');
  setData(svg, 'aircraftSelection', state.fleetPick ? state.fleetPick.join(',') : 'all');
  setData(svg, 'timeSec', String(clock ?? ''));
  setData(svg, 'orbit', `${Math.round(rendered.orbit.azimuthDeg)}/${Math.round(rendered.orbit.elevationDeg)}`);
  setData(svg, 'zoom', String(Math.round(rendered.zoom * 100)));
  setData(svg, 'pan', `${Math.round(rendered.pan.x)}/${Math.round(rendered.pan.y)}`);
  setData(svg, 'aircraftScale', String(rendered.aircraftScale));
  const autoScale = container.querySelector('[data-bdp-3d="aircraft-scale"] option[value="auto"]');
  setText(autoScale, state.aircraftScale === null ? `Auto (${rendered.aircraftScale.toFixed(1)}×)` : "Auto");
  const output = container.querySelector('[data-bdp-3d="zoom-reset"]');
  setText(output, `${Math.round(rendered.zoom * 100)}%`);
  showLegend(container, "3d", rendered.legend, rendered.legendColumns, rendered.legendNotes);
}

function hudFrame(container) {
  const state = flightState(container), context = state.hudContext;
  if (!context) return { path: state.path, timeSec: hudTime(state), otherAircraft: null, number: null };
  const entries = context.aircraft ?? [];
  const you = entries.find(a => a.number === context.you);
  const others = entries.filter(a => a.number !== context.you);
  if (!others.some(a => a.number === state.pair)) {
    const pair = others.find(a => a.number === (context.you % 2 ? context.you + 1 : context.you - 1))?.number ?? others[0]?.number ?? null;
    if (pair !== state.pair) { state.pair = pair; resetGaze(state); }
  }
  if (!others.length) state.observer = "you";
  const wm = others.find(a => a.number === state.pair);
  const observer = state.observer === "wingman" ? wm : you;
  const other = state.observer === "wingman" ? you : wm;
  const time = Number.isFinite(context.clockSec) ? context.clockSec : context.defaultTimeSec ?? 0;
  // A host's merged timeline (`holdObserverEnd`, 0.17.0) runs past the observer's window: its cockpit is held at its end.
  let pose = observer?.at(time);
  const held = !pose && !!context.holdObserverEnd && Number.isFinite(time) && Number.isFinite(observer?.endSec) && time > observer.endSec + 1e-6;
  if (held) pose = observer.at(observer.endSec);
  const otherPose = other?.at(time);
  const tab = name => container.querySelector(`[data-hud-observer="${name}"]`);
  setText(tab("you"), `You #${context.you}`);
  setText(tab("wingman"), wm ? `Wingman #${wm.number}` : "Wingman"); setDisabled(tab("wingman"), !wm);
  const select = container.querySelector('[data-hud-pair]');
  if (select) {
    const key = others.map(a => a.number).join(',');
    if (select.dataset.options !== key) { select.innerHTML = others.map(a => `<option value="${a.number}">#${a.number}</option>`).join(''); select.dataset.options = key; }
    setValue(select, String(state.pair));
    setHidden(container.querySelector('[data-hud-pair-label]'), others.length < 2);
  }
  // 0.18.0: the aircraft chosen in Show aircraft (the 3D Profile's choice) are the ones drawn, and the ones that may warn.
  const selected = fleetSelection(state, entries);
  syncFleetControls(container, entries, selected);
  const note = container.querySelector('[data-hud-availability]');
  setText(note, [observer?.warning, selected.includes(other?.number) ? other?.warning : '', held && pose ? `#${observer.number} held at its end` : '', !pose ? observer?.unavailableReason ?? 'No current flight path' : !wm ? 'No available wingman' : !otherPose ? `Wingman: ${other?.unavailableReason ?? 'Outside flight window'}` : ''].filter(Boolean).join(' · '));
  // The HUD's Flight (owner 2026-11-03): every other aircraft with a place at this time, and its path for its bomb.
  // 0.18.0: only the chosen aircraft are drawn; the wingman too, so PAD LOCK WM follows it.
  const fleet = entries.filter(a => a !== observer && selected.includes(a.number)).map(a => ({ number: a.number, state: a.at(time) ?? null, path: a.path ?? null })).filter(a => a.state || a.path);
  return { path: observer?.path, state: pose, unavailable: !pose, number: observer?.number, timeSec: time,
    gridStepFt: context.gridStepFt, otherAircraft: otherPose && selected.includes(other.number) ? { number: other.number, state: otherPose } : null, fleet };
}
function drawHud(container, scope) {
  hudContainers.set(container, scope);
  try { drawHudFrame(container, scope); container.querySelector('[data-bdp-diagram="hud"] [data-view-error]')?.remove(); }
  catch (error) { showFlightViewError(container, 'hud', error); }
}
function drawHudFrame(container, scope) {
  const svg = container.querySelector('[data-bdp-diagram="hud"] svg.bdp-hud-svg');
  const state = flightState(container);
  // On screen (IntersectionObserver) means displayed: no forced layout for the check then.
  if (!svg || (onScreen.get(svg) !== true && !svg.getClientRects().length)) return;
  const frame = hudFrame(container);
  container.querySelectorAll('[data-hud-observer]').forEach(b => { setAttr(b, 'aria-selected', String(b.dataset.hudObserver === state.observer)); setAttr(b, 'aria-pressed', String(b.dataset.hudObserver === state.observer)); });
  const wmButton = container.querySelector('[data-hud-lock="WM"]');
  const separation = frame.otherAircraft && frame.state ? Math.hypot(frame.otherAircraft.state.x-frame.state.x, frame.otherAircraft.state.y-frame.state.y, frame.otherAircraft.state.z-frame.state.z) : 0;
  setDisabled(wmButton, !frame.path || frame.unavailable || separation < 1e-6);
  const tgtButton = container.querySelector('[data-hud-lock="TGT"]');
  setDisabled(tgtButton, !frame.path || frame.unavailable);
  if (frame.unavailable || !frame.path || ((state.holding || state.returning) && state.lockTarget === 'WM' && wmButton?.disabled)) resetGaze(state);
  container.querySelectorAll('[data-hud-lock]').forEach(b => setAttr(b, 'aria-pressed', String(state.holding && b.dataset.hudLock === state.lockTarget)));
  if (!frame.path || frame.unavailable) { svg.replaceChildren(); setData(svg, 'available', 'false'); return; }
  setData(svg, 'available', 'true');
  setData(svg, 'observer', String(frame.number ?? 'you'));
  // The gaze (0.17.0): the look the panel moves (drag, PAD LOCK pan / return); held and arrived, locked on the target.
  const gaze = { look: state.look, padlockActive: state.holding, lockOnTarget: state.holding && state.locked };
  const options = { ...hudOptions(container), ...frame, ...gaze, scope: `${scope}-hud`, padlockTarget: state.lockTarget,
    lookAt: state.lockTarget === 'WM' ? frame.otherAircraft?.state : undefined };
  const key = JSON.stringify({ ...hudOptions(container), state: frame.state, timeSec: frame.timeSec, gridStepFt: frame.gridStepFt,
    otherAircraft: frame.otherAircraft, fleet: (frame.fleet ?? []).map(a => [a.number, a.state]), ...gaze, padlockTarget: state.lockTarget });
  const rendered = viewCache.draw(svg, frame.path, key, () => renderBdpHudView(svg, frame.path, options));
  state.progressDeg = rendered.progressDeg;
  state.gazeLook = rendered.gazeLook ?? null;
  if (rendered.look) state.look = rendered.look;
  setData(svg, 'fleet', (frame.fleet ?? []).map(a => a.number).join(','));
  setData(svg, 'look', `${rendered.look ? rendered.look.yawDeg.toFixed(1) : 0}/${rendered.look ? rendered.look.pitchDeg.toFixed(1) : 0}`);
  setData(svg, 'fovDeg', rendered.fovDeg.toFixed(2));
  setData(svg, 'zoom', String(Math.round((state.hudZoom || 1) * 100)));
  const output = container.querySelector('[data-bdp-hud="zoom-reset"]');
  setText(output, `${Math.round((state.hudZoom || 1) * 100)}%`);
  setData(svg, 'padlockDeg', rendered.progressDeg.toFixed(1));
  setData(svg, 'padlockTotalDeg', rendered.totalDeg.toFixed(1));
  setData(svg, 'padlockLocked', String(rendered.locked));
  setData(svg, 'timeSec', String(frame.timeSec));
}

// The HUD's time: the clock's, else its start, Roll-in −3 s (owner handoff §3.1).
const hudTime = (state) => (Number.isFinite(state.timeSec) ? state.timeSec : BDP_FLIGHT_PATH_V0_1.hudStartSec);

// While held, the gaze turns toward the selected target at the Pan speed (60°/s at 1×) and then stays locked on it;
// released (or a double-click after Mouse look) it comes back to the HUD at the Return speed (0.17.0; it was immediate).
// One animation frame loop per container runs only while held or coming back.
function padlockFrame(container, scope, now) {
  const state = flightState(container);
  if ((!state.holding && !state.returning) || !container.isConnected || !container.querySelector("svg.bdp-hud-svg")?.getClientRects().length) {
    if (state.holding || state.returning) resetGaze(state);
    state.frame = 0;
    container.querySelectorAll('[data-hud-lock]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    return;
  }
  const dt = state.lastFrame === null ? 0 : Math.min(.1, (now - state.lastFrame) / 1000);
  state.lastFrame = now;
  if (state.holding && !state.locked && state.gazeLook) {
    const step = stepHudLook(state.look, state.gazeLook, gazeRate(container, "pan-speed") * dt);
    state.look = step.look;
    state.locked = step.reached;
  } else if (state.returning) {
    const step = stepHudLook(state.look, { yawDeg: 0, pitchDeg: 0 }, gazeRate(container, "return-speed") * dt);
    state.look = step.look;
    if (step.reached) state.returning = false;
  }
  drawHud(container, scope);
  state.frame = state.holding || state.returning ? requestAnimationFrame(time => padlockFrame(container, scope, time)) : 0;
}
function runGaze(container, scope) {
  const state = flightState(container);
  if (!state.frame) { state.lastFrame = null; state.frame = requestAnimationFrame(time => padlockFrame(container, scope, time)); }
}

function installFlightControls(container, scope) {
  if (container.dataset.bdpFlightReady) return;
  container.dataset.bdpFlightReady = "true";
  const state = flightState(container);
  // Show aircraft (0.18.0): toggles, at least one stays chosen; the 3D Profile and the HUD View share the choice.
  container.addEventListener('click', event => {
    const button = event.target.closest?.('[data-bdp-fleet-aircraft]');
    if (!button || !container.contains(button)) return;
    const numbers = (state.hudContext?.aircraft ?? []).map(a => a.number);
    const value = button.dataset.bdpFleetAircraft;
    let pick = Array.isArray(state.fleetPick) ? state.fleetPick.filter(n => numbers.includes(n)) : numbers;
    if (value === 'all') pick = numbers;
    else {
      const n = Number(value);
      pick = pick.includes(n) ? pick.filter(x => x !== n) : [...pick, n].sort((a, b) => a - b);
      if (!pick.length) return;
    }
    state.fleetPick = pick.length === numbers.length ? null : pick;
    draw3d(container, scope);
    drawHud(container, scope);
    container.dispatchEvent(new CustomEvent('bdp-fleet-select', { bubbles: true, detail: { selection: bdpFlightSelection(container) } }));
  });
  const svg3d = container.querySelector('[data-bdp-diagram="3d"] svg.bdp-3d-svg');
  // 3D gestures (0.10.0, owner addendum 2026-10-18 §4–§6; bdp3dGestureStep): drag turns about the fixed scene centre;
  // a 0.5 s hold within 8 CSS px, then drag, pans ("PAN" shows); two pointers only zoom about their starting midpoint;
  // Shift-drag or the middle button pans at once; the wheel zooms about the cursor. View state only: no solve, no
  // Save; drawing is coalesced to one per animation frame.
  let gesture = bdp3dGestureInit();
  let holdTimer = 0;
  let frame = 0;
  const request3d = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; draw3d(container, scope); });
  };
  const viewNow = () => ({ orbit: state.orbit ?? bdp3dDefaultOrbit(state.viewPath ?? state.path), zoom: state.zoom3d, pan: state.pan3d });
  const step = (event) => {
    if (!state.path) return;
    const before = viewNow();
    const out = bdp3dGestureStep(gesture, event, before);
    gesture = out.gesture;
    const moved = out.view.orbit !== before.orbit || out.view.zoom !== before.zoom || out.view.pan !== before.pan;
    if (out.view.orbit !== before.orbit) state.orbit = out.view.orbit;
    state.zoom3d = out.view.zoom;
    state.pan3d = out.view.pan;
    if (out.armTimer) {
      clearTimeout(holdTimer);
      const seq = gesture.seq;
      holdTimer = setTimeout(() => step({ type: "timer", seq, t: performance.now() }), BDP_3D_VIEW_V0_1.gesture.holdMs);
    }
    if (gesture.mode === "idle" || gesture.mode === "pinch") clearTimeout(holdTimer);
    const hint = out.panHint;
    if (hint !== state.panHint || moved) {
      state.panHint = hint;
      request3d();
    }
    svg3d.style.cursor = gesture.mode === "idle" ? "grab" : hint ? "move" : "grabbing";
  };
  const resetGesture = () => {
    clearTimeout(holdTimer);
    gesture = bdp3dGestureStep(gesture, { type: "reset" }, viewNow()).gesture;
    if (state.panHint) { state.panHint = false; request3d(); }
    if (svg3d) svg3d.style.cursor = "grab";
  };
  state.resetGesture = resetGesture;
  const at = (event) => {
    const box = svg3d.getBoundingClientRect();
    const k = BDP_3D_VIEW_V0_1.canvas.width / Math.max(1, box.width);
    return { id: event.pointerId, x: event.clientX, y: event.clientY, cx: (event.clientX - box.left) * k, cy: (event.clientY - box.top) * k, t: event.timeStamp || performance.now() };
  };
  // Double click / double tap (owner 2026-11-06): on an object, keep it at the centre (3D view 0.1.25 focus); on empty
  // space, release it where the picture is now. Reset View also releases it.
  let lastTap = null;
  const doubleTap = (event) => {
    const now = performance.now(), p = at(event);
    const second = lastTap && now - lastTap.t < 350 && Math.hypot(event.clientX - lastTap.x, event.clientY - lastTap.y) < 24;
    lastTap = second ? null : { t: now, x: event.clientX, y: event.clientY };
    if (!second) return false;
    const rendered = state.rendered3d;
    const hit = rendered?.pick?.(p.cx, p.cy, rendered.timeSec ?? null) ?? null;
    if (hit) state.focus3d = hit;
    else if (state.focus3d) { state.pan3d = rendered?.pan ?? state.pan3d; state.focus3d = null; }
    else return true;
    resetGesture();
    draw3d(container, scope);
    return true;
  };
  svg3d?.addEventListener("pointerdown", (event) => {
    if (!state.path) return;
    if (event.isPrimary !== false && doubleTap(event)) { event.preventDefault(); return; }
    try { svg3d.setPointerCapture(event.pointerId); } catch { /* synthetic or ended pointer */ }
    event.preventDefault();
    step({ type: "down", ...at(event), t: performance.now(), button: event.button, shiftKey: event.shiftKey });
  });
  svg3d?.addEventListener("pointermove", (event) => step({ type: "move", ...at(event) }));
  svg3d?.addEventListener("pointerup", (event) => step({ type: "up", id: event.pointerId }));
  ["pointercancel", "lostpointercapture"].forEach((name) => svg3d?.addEventListener(name, (event) => step({ type: "cancel", id: event.pointerId })));
  svg3d?.addEventListener("contextmenu", (event) => event.preventDefault());
  // A collapsed panel leaves no gesture or timer behind.
  container.querySelector('[data-bdp-diagram="3d"]')?.addEventListener("toggle", (event) => { if (!event.currentTarget.open) resetGesture(); });
  svg3d?.addEventListener("wheel", (event) => {
    if (!state.path) return;
    event.preventDefault();
    const p = at(event);
    const zoomed = zoomAbout({ zoom: state.zoom3d, pan: state.pan3d }, Math.exp(-event.deltaY * 0.0015), p.cx, p.cy);
    state.zoom3d = zoomed.zoom;
    state.pan3d = zoomed.pan;
    request3d();
  }, { passive: false });
  // Title tools sit in <summary>: keep the panel open on their clicks.
  const tool = (selector, action) => container.querySelector(selector)?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    action(event.currentTarget);
  });
  const { width: W3, height: H3 } = BDP_3D_VIEW_V0_1.canvas;
  container.querySelector('[data-bdp-3d="aircraft-scale"]')?.addEventListener("change", (event) => {
    const value = Number(event.currentTarget.value);
    state.aircraftScale = BDP_3D_VIEW_V0_1.aircraftScaleOptions.includes(value) ? value : null;
    draw3d(container, scope);
  });
  container.querySelector('[data-bdp-3d="bank-line"]')?.addEventListener("change", (event) => {
    const value = Number(event.currentTarget.value);
    state.bankLineScale = Number.isFinite(value) && value >= 0 ? value : BANK_LINE_DEFAULT;
    draw3d(container, scope);
  });
  const zoom3dBy = (factor) => {
    const zoomed = zoomAbout({ zoom: state.zoom3d, pan: state.pan3d }, factor, W3 / 2, H3 / 2);
    state.zoom3d = zoomed.zoom;
    state.pan3d = zoomed.pan;
    draw3d(container, scope);
  };
  tool('[data-bdp-3d="reset"]', () => {
    resetGesture();
    state.focus3d = null;
    state.orbit = null;
    state.zoom3d = 1;
    state.pan3d = { x: 0, y: 0 };
    draw3d(container, scope);
  });
  tool('[data-bdp-3d="zoom-in"]', () => zoom3dBy(1 + ZOOM_STEP));
  tool('[data-bdp-3d="zoom-out"]', () => zoom3dBy(1 / (1 + ZOOM_STEP)));
  tool('[data-bdp-3d="zoom-reset"]', () => { state.zoom3d = 1; state.pan3d = { x: 0, y: 0 }; draw3d(container, scope); });
  const hudZoomTo = (zoom) => { state.hudZoom = Math.min(HUD_ZOOM_LIMITS[1], Math.max(HUD_ZOOM_LIMITS[0], Math.round(zoom * 100) / 100)); drawHud(container, scope); };
  tool('[data-bdp-hud="zoom-in"]', () => hudZoomTo(state.hudZoom + ZOOM_STEP));
  tool('[data-bdp-hud="zoom-out"]', () => hudZoomTo(state.hudZoom - ZOOM_STEP));
  tool('[data-bdp-hud="zoom-reset"]', () => hudZoomTo(1));
  tool('[data-bdp-hud="reset"]', () => {
    // Camera only: FOV, zoom and the padlock gaze; never the inputs, the SEM or the clock.
    const fov = container.querySelector('[data-bdp-hud="fov"]');
    if (fov) fov.value = String(BDP_HUD_VIEW_V0_1.defaults.fovDeg);
    resetGaze(state);
    container.querySelector('[data-bdp-hud="padlock"]')?.setAttribute("aria-pressed", "false");
    hudZoomTo(1);
  });
  container.querySelectorAll('[data-bdp-hud="size"], [data-bdp-hud="fov"], [data-bdp-hud="aircraft-scale"]').forEach((input) => {
    input.addEventListener(input.type === "number" ? "input" : "change", () => drawHud(container, scope));
  });
  container.querySelectorAll('[data-bdp-hud="aoa"], [data-bdp-hud="fpm-path"]').forEach((button) => {
    button.addEventListener("click", () => {
      const on = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(on));
      button.textContent = `${button.dataset.bdpHud === "aoa" ? "AOA" : "FPM path"}: ${on ? "On" : "Off"}`;
      drawHud(container, scope);
    });
  });
  // stop: the gaze back on the HUD at once (a cancel); release: the held PAD LOCK lets go and the view comes back at the
  // Return speed (0.17.0).
  const stop = () => {
    resetGaze(state);
    drawHud(container, scope);
  };
  state.stopHud = stop;
  const release = () => {
    state.holding = false; state.locked = false; state.lockOwner = null; state.returning = !hudLookIsForward(state.look);
    drawHud(container, scope);
    if (state.returning) runGaze(container, scope);
  };
  for (const button of container.querySelectorAll('[data-hud-lock]')) {
    const begin = owner => {
      if (button.disabled) return;
      // From where the view is now (on the way back, or after a free look); a new target unlocks.
      state.lockTarget = button.dataset.hudLock; state.lockOwner = owner; state.holding = true; state.locked = false; state.returning = false; state.lookDrag = null;
      drawHud(container, scope);
      runGaze(container, scope);
    };
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      try { button.setPointerCapture(event.pointerId); } catch {}
      begin(`p:${event.pointerId}`);
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(name, event => { if (state.lockOwner === `p:${event.pointerId}`) release(); });
    button.addEventListener('keydown', event => { if ([' ','Enter'].includes(event.key)) { event.preventDefault(); if (!event.repeat) begin(`k:${button.dataset.hudLock}:${event.key}`); } });
    button.addEventListener('keyup', event => { if (state.lockOwner === `k:${button.dataset.hudLock}:${event.key}`) { event.preventDefault(); release(); } });
    button.addEventListener('blur', () => { if (state.lockOwner?.startsWith('k:')) release(); });
    button.addEventListener('contextmenu', event => event.preventDefault());
  }
  container.querySelectorAll('[data-hud-observer]').forEach(button => button.addEventListener('click', () => { stop(); state.observer = button.dataset.hudObserver; drawHud(container, scope); }));
  // Mouse look (0.17.0): while On, a drag on the HUD turns the view with the pointer — the scene moves one screen pixel
  // per pixel (the current FOV over the HUD's height) — and the view stays where it is left; a double-click brings it
  // back at the Return speed. Not while PAD LOCK is held. Only the drag area takes the touch while On.
  const svgHud = container.querySelector('[data-bdp-diagram="hud"] svg.bdp-hud-svg');
  const lookButton = container.querySelector('[data-bdp-hud="mouse-look"]');
  const applyMouseLook = () => {
    setAttr(lookButton, 'aria-pressed', String(state.mouseLook));
    setText(lookButton, `Mouse look: ${state.mouseLook ? 'On' : 'Off'}`);
    if (svgHud) { svgHud.style.cursor = state.mouseLook ? 'grab' : ''; svgHud.style.touchAction = state.mouseLook ? 'none' : ''; svgHud.style.userSelect = state.mouseLook ? 'none' : ''; }
  };
  lookButton?.addEventListener('click', () => { state.mouseLook = !state.mouseLook; state.lookDrag = null; applyMouseLook(); });
  let lookQueued = false;
  svgHud?.addEventListener('pointerdown', event => {
    if (!state.mouseLook || state.holding || event.button !== 0 || svgHud.dataset.available !== 'true') return;
    event.preventDefault();
    try { svgHud.setPointerCapture(event.pointerId); } catch {}
    state.returning = false;
    state.lookDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    svgHud.style.cursor = 'grabbing';
  });
  svgHud?.addEventListener('pointermove', event => {
    const drag = state.lookDrag;
    if (!drag || drag.id !== event.pointerId || state.holding) return;
    const height = svgHud.getBoundingClientRect().height || BDP_HUD_VIEW_V0_1.canvas.height;
    const k = (Number(svgHud.dataset.fovDeg) || BDP_HUD_VIEW_V0_1.defaults.fovDeg) / height;
    const yaw = state.look.yawDeg + (event.clientX - drag.x) * k;
    state.look = { yawDeg: ((yaw + 180) % 360 + 360) % 360 - 180, pitchDeg: Math.min(90, Math.max(-90, state.look.pitchDeg - (event.clientY - drag.y) * k)) };
    drag.x = event.clientX; drag.y = event.clientY;
    if (!lookQueued) { lookQueued = true; requestAnimationFrame(() => { lookQueued = false; drawHud(container, scope); }); }
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) svgHud?.addEventListener(name, event => {
    if (state.lookDrag?.id !== event.pointerId) return;
    state.lookDrag = null;
    if (svgHud) svgHud.style.cursor = state.mouseLook ? 'grab' : '';
  });
  svgHud?.addEventListener('dblclick', event => {
    if (!state.mouseLook || state.holding) return;
    event.preventDefault();
    state.lookDrag = null;
    state.returning = !hudLookIsForward(state.look);
    if (state.returning) runGaze(container, scope);
  });
  container.querySelector('[data-hud-pair]')?.addEventListener('change', event => { const number = Number(event.target.value); stop(); state.pair = number; drawHud(container, scope); });
  container.querySelector('[data-bdp-diagram="hud"]')?.addEventListener('toggle', event => { if (!event.currentTarget.open) stop(); });
  // A lost focus, a hidden page or any closed section cannot show PAD LOCK's release or a drag's end, so they let go of
  // both; a free look the user left stays where it is (0.17.0). Closing the HUD panel itself resets it, above.
  const letGo = () => { state.lookDrag = null; if (state.holding) release(); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
  container.addEventListener('toggle', event => { if (event.target instanceof HTMLDetailsElement && !event.target.open) letGo(); }, true);

}

function prepareFlightViews(container, bdpResult, flightView, progressive = false) {
  const panels = container.querySelector('[data-bdp-diagram="3d"], [data-bdp-diagram="hud"]');
  if (!panels) return false;
  const scope = container.dataset.bdpScope || "bdp";
  const state = flightState(container);
  const pathOptions = { rollDirection: flightView?.rollDirection, approach: flightView?.approach ?? null, startSec: flightView?.startSec };
  // 0.12.3 (Play speed): the same approach array as last time is not stringified again (hundreds of points a frame).
  const sameApproach = state.pathOptions && state.pathOptions.approach === pathOptions.approach
    && state.pathOptions.rollDirection === pathOptions.rollDirection && state.pathOptions.startSec === pathOptions.startSec;
  const pathKey = sameApproach ? state.pathKey : JSON.stringify(pathOptions);
  state.pathOptions = pathOptions;
  try {
    if (!progressive || !state.path || state.result !== bdpResult || state.pathKey !== pathKey) {
      state.path = buildBdpFlightPath(bdpResult, pathOptions);
      state.result = bdpResult;
      state.pathKey = pathKey;
    }
  } catch {
    clearFlightViews(container);
    return false;
  }
  const nextContext = flightView?.hudContext ?? null;
  if (state.hudContext?.you !== nextContext?.you || state.hudContext?.aircraft?.some((a,i) => a.path !== nextContext?.aircraft?.[i]?.path)) state.stopHud?.();
  state.hudContext = nextContext;
  state.progressive = progressive;
  state.timeSec = Number.isFinite(flightView?.timeSec) ? flightView.timeSec : null;
  installFlightControls(container, scope);
  syncKeyPoints(container, state.path, flightView?.keyPoints ?? null);
  return true;
}

function renderFlightViews(container, bdpResult, flightView) {
  if (!prepareFlightViews(container, bdpResult, flightView)) return;
  const scope = container.dataset.bdpScope || "bdp";
  draw3d(container, scope);
  drawHud(container, scope);
}

// Key points of a flight path (seconds from the Roll-in Point) for the play bars (0.13.0).
const KEY_POINT_COLORS = { start: "#7d8b99", offset: "#e08a1e", pop: "#c9a227", rollIn: "#c247c2", track: "#176dac", release: "#087b4c", impact: "#d64545", semEnd: "#7048b6" };
export function bdpFlightKeyPoints(path) {
  if (!path?.samples?.length) return [];
  const sem = path.samples.filter((s) => s.phase === "sem");
  const impactT = path.fragment?.impactT ?? path.bomb?.at(-1)?.t;
  return [
    { key: "start", label: "Roll-in −3 s", t: path.startT },
    { key: "rollIn", label: "Roll-in", t: path.samples[0].t },
    { key: "track", label: "Track", t: path.trackPointT },
    { key: "release", label: "Release", t: path.releaseT },
    { key: "impact", label: "Impact", t: impactT },
    { key: "semEnd", label: "SEM End", t: sem.length ? sem.at(-1).t : null },
  ].filter((p) => Number.isFinite(p.t) && p.t >= path.startT - 1e-6 && p.t <= path.endT + 1e-6)
    .sort((a, b) => a.t - b.t)
    .map((p) => ({ ...p, label: p.key === "start" ? `Roll-in ${p.t < 0 ? "−" : "+"}${Math.abs(Math.round(p.t * 10) / 10)} s` : p.label, color: KEY_POINT_COLORS[p.key] }));
}
// Marks on each 3D / HUD dial's bar and a button row under it. The host's clock may differ from the path's (the Offset
// clock counts from the IP): the dial's end is the path's end, so a point's dial value is t + (range.max − path.endT).
const keyPointObservers = new WeakMap();
// 0.16.0: the host's key points join the path's; a host "start" replaces the path's.
function withHostKeyPoints(points, extra) {
  const host = (extra ?? []).filter((p) => p && p.key && Number.isFinite(p.t));
  if (!host.length) return points;
  const keys = new Set(host.map((p) => p.key));
  return [...points.filter((p) => !keys.has(p.key)), ...host.map((p) => ({ ...p, color: p.color ?? KEY_POINT_COLORS[p.key] ?? "#7d8b99" }))]
    .sort((a, b) => a.t - b.t);
}
function syncKeyPoints(container, path, extra = null) {
  const extraKey = extra ? JSON.stringify(extra) : "";
  container.querySelectorAll('[data-bdp-diagram="3d"] [data-time-dial], [data-bdp-diagram="hud"] [data-time-dial]').forEach((dial) => {
    const range = dial.querySelector("[data-time-range]");
    if (!range) return;
    let kept = keyPointObservers.get(dial);
    if (kept?.path === path && kept.extraKey === extraKey) return;
    if (!kept) {
      const track = document.createElement("span");
      track.className = "time-dial-track";
      track.setAttribute("style", "position:relative;display:inline-flex;align-items:center;align-self:center;height:24px");
      range.before(track);
      track.append(range);
      const marks = document.createElement("span");
      marks.dataset.timeMarks = "";
      marks.setAttribute("style", "position:absolute;left:0;right:0;top:0;bottom:0;pointer-events:none");
      track.append(marks);
      const row = document.createElement("div");
      row.className = "diagram-action-row time-dial-points";
      row.dataset.timePoints = "";
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", "Key points: move the time there");
      row.setAttribute("style", "display:flex;flex-wrap:wrap;width:auto;max-width:100%;gap:4px;margin-top:4px");
      dial.after(row);
      kept = { marks, row, path: null, points: [] };
      keyPointObservers.set(dial, kept);
      kept.dial = dial;
      const place = () => placeKeyPoints(range, kept);
      if (typeof MutationObserver === "function") {
        new MutationObserver(place).observe(range, { attributes: true, attributeFilter: ["min", "max"] });
        new MutationObserver(place).observe(dial, { attributes: true, attributeFilter: ["data-clock-offset-sec"] });
      }
      row.addEventListener("click", (event) => {
        const button = event.target.closest?.("[data-time-point]");
        if (!button || !kept.path) return;
        const point = kept.points.find((p) => p.key === button.dataset.timePoint);
        if (!point) return;
        range.value = String(point.t + keyPointOffset(dial, range, kept.path));
        range.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }
    kept.path = path;
    kept.extraKey = extraKey;
    kept.points = withHostKeyPoints(bdpFlightKeyPoints(path), extra);
    const padlock = dial.closest("[data-bdp-diagram]")?.querySelector("[data-bdp-padlock-group]");
    kept.row.replaceChildren(...kept.points.map((p) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "capture-button";
      button.dataset.timePoint = p.key;
      button.title = `Move the time to ${p.label}`;
      button.setAttribute("style", `min-height:26px;padding:2px 8px;font-size:11px;border-left:4px solid ${p.color}`);
      button.textContent = p.label;
      return button;
    }), ...(padlock ? [padlock] : []));
    placeKeyPoints(range, kept);
  });
}
// The host's dial value at the path's t = 0: stated by the host, else the dial's end is the path's end.
function keyPointOffset(dial, range, path) {
  const stated = Number(dial?.dataset.clockOffsetSec);
  return dial?.dataset.clockOffsetSec !== undefined && Number.isFinite(stated) ? stated : Number(range.max) - path.endT;
}
function placeKeyPoints(range, kept) {
  const min = Number(range.min), max = Number(range.max);
  const ticks = kept.path && max > min ? kept.points.map((p) => {
    const frac = (p.t + keyPointOffset(kept.dial, range, kept.path) - min) / (max - min);
    if (!(frac >= -1e-6 && frac <= 1 + 1e-6)) return null;
    const tick = document.createElement("span");
    tick.dataset.timeMark = p.key;
    tick.title = p.label;
    tick.setAttribute("style", `position:absolute;top:0;bottom:0;width:3px;margin-left:-1.5px;border-radius:2px;left:calc(8px + ${(Math.min(1, Math.max(0, frac)) * 100).toFixed(2)}% - ${(Math.min(1, Math.max(0, frac)) * 16).toFixed(2)}px);background:${p.color};opacity:.9`);
    return tick;
  }).filter(Boolean) : [];
  kept.marks.replaceChildren(...ticks);
}

// The 3D Profile / HUD window of the path last drawn in this container (seconds from the Roll-in Point), or null.
export function bdpFlightViewWindow(container) {
  const path = container ? flightStates.get(container)?.path : null;
  return path ? { startSec: path.startT, endSec: path.endT } : null;
}

function clearFlightViews(container) {
  const state = flightStates.get(container);
  if (state) {
    state.hudContext = null;
    resetGaze(state);
    state.path = null;
  }
  container.querySelector('[data-bdp-hud="padlock"]')?.setAttribute("aria-pressed", "false");
  container.querySelectorAll('[data-bdp-diagram="3d"] svg.bdp-3d-svg, [data-bdp-diagram="hud"] svg.bdp-hud-svg').forEach((svg) => svg.replaceChildren());
}

export function clearBdpDiagrams(container) {
  if (container) renderQueue.cancel(container);
  if (container) clearFlightViews(container);
  container?.querySelectorAll("[data-bdp-legend]").forEach((box) => {
    panelLegends.get(box)?.destroy();
    panelLegends.delete(box);
    box.replaceChildren();
    box.setAttribute("hidden", "");
  });
  container?.querySelectorAll("[data-bdp-diagram] svg:not([data-bdp-legend])").forEach((svg) => {
    const entry = panelControls.get(svg);
    if (entry) entry.draw = null;
    svg.replaceChildren();
  });
  if (container) container.dataset.bdpDiagramsState = "empty";
}
