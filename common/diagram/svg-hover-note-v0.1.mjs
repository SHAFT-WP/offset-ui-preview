import { svgNode } from "./svg-primitives-v0.1.mjs?v=0.1.6";

// Common hover note (2026-12-06, owner "마우스를 대면 조건들이 나타나야지"): the POP-UP Design chart's value box for any
// element of a drawing. A view writes its conditions on an element as `data-hover-note` (lines split by "\n", the
// first line the title); while the pointer is over it (or after a tap on a touch screen) a dark box with those lines
// is drawn next to the pointer, inside the view box. It is removed when the pointer leaves, presses (a long-press
// label move or a pan) or the view redraws. Presentation only: no value is read or changed.
export const SVG_HOVER_NOTE_V0_1 = Object.freeze({ id: "svg-hover-note-v0.1", version: "0.1.0", fontPx: 11.5 });

const BOX = "data-hover-note-box";

function viewBoxOf(svg) {
  const parts = svg.getAttribute("viewBox")?.trim().split(/\s+/).map(Number);
  return parts?.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 ? { x: parts[0], y: parts[1], w: parts[2], h: parts[3] } : null;
}

// options.fontPx: the box text at 100% on the screen (it keeps that size at any picture size).
export function installSvgHoverNote(svg, options = {}) {
  if (!(svg instanceof SVGElement)) throw new TypeError("svg must be an SVGElement");
  if (svg.__hoverNote) return svg.__hoverNote;
  const fontPx = Number(options.fontPx) > 0 ? Number(options.fontPx) : SVG_HOVER_NOTE_V0_1.fontPx;
  let shownFor = null;
  const clear = () => {
    svg.querySelector(`[${BOX}]`)?.remove();
    shownFor = null;
  };
  const show = (event) => {
    const target = event.target?.closest?.("[data-hover-note]");
    if (!target || !svg.contains(target)) {
      clear();
      return;
    }
    const box = viewBoxOf(svg);
    const matrix = svg.getScreenCTM();
    if (!box || !matrix) return;
    const at = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const lines = String(target.getAttribute("data-hover-note")).split("\n").filter(Boolean);
    if (!lines.length) {
      clear();
      return;
    }
    svg.querySelector(`[${BOX}]`)?.remove();
    shownFor = target;
    // Screen pixels → view units, so the box reads the same at any picture size.
    const unit = box.w / Math.max(1, svg.getBoundingClientRect().width || box.w);
    const fs = fontPx * unit;
    const lh = fs * 1.35;
    const pad = 7 * unit;
    const width = Math.max(...lines.map((line, index) => line.length * fs * (index ? 0.56 : 0.6))) + pad * 2;
    const height = lines.length * lh + pad * 1.4;
    const gap = 14 * unit;
    let x = at.x + gap;
    if (x + width > box.x + box.w - 4 * unit) x = at.x - gap - width;
    x = Math.max(box.x + 4 * unit, x);
    let y = at.y + gap;
    if (y + height > box.y + box.h - 4 * unit) y = at.y - gap - height;
    y = Math.max(box.y + 4 * unit, y);
    const group = svgNode("g", { [BOX]: "", "pointer-events": "none" });
    group.append(svgNode("rect", { x, y, width, height, rx: 5 * unit, fill: "#1f1f1e", opacity: 0.9 }));
    lines.forEach((line, index) => group.append(svgNode("text", {
      x: x + pad, y: y + pad * 0.7 + lh * (index + 1) - lh * 0.28, "font-size": fs, "font-weight": index ? 600 : 800,
      fill: index ? "#ffffff" : "#ffd27a", "font-family": "inherit",
    }, line)));
    svg.append(group);
  };
  svg.addEventListener("pointermove", (event) => {
    if (event.buttons) {
      clear();
      return;
    }
    if (event.pointerType !== "touch") show(event);
  });
  svg.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") clear(); });
  svg.addEventListener("pointerdown", (event) => { if (event.pointerType !== "touch") clear(); });
  svg.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch") return;
    const target = event.target?.closest?.("[data-hover-note]");
    if (target && target === shownFor) clear();
    else show(event);
  });
  svg.__hoverNote = { clear };
  return svg.__hoverNote;
}
