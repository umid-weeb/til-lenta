// The app's tabs. On a phone they float at the foot of the screen, with the
// talk with a teacher raised in the middle of the bar; on a wide screen
// css/tabbar.css lays the same buttons out as a rail.

import { BAR, barOutline } from "../core/navshape.js";
import { h, mount } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { path, s } from "../lib/svg.js";
import { brandName } from "./logo.js";

/** The tab that is raised: the talk with a teacher. */
const RAISED = "suhbat";
const EDGE_LIGHT = "bar-edge-light";

/** The bars of a voice, quiet at the ends and full in the middle: half the height of each. */
const VOICE_BARS = Object.freeze([0.6, 1.9, 3.3, 5.1, 7.4, 9, 11.4, 9, 7.4, 5.1, 3.3, 1.9, 0.6]);
const VOICE = Object.freeze({ left: 3.4, step: 2.1, middle: 17 });
const SPARK = "M26.6 1.2C27 4.3 27.7 5 30.8 5.4C27.7 5.8 27 6.5 26.6 9.6C26.2 6.5 25.5 5.8 22.4 5.4C25.5 5 26.2 4.3 26.6 1.2Z";

function voiceMark() {
  return s(
    "svg",
    { class: "voice-mark", viewBox: "0 0 32 32", "aria-hidden": "true" },
    ...VOICE_BARS.map((half, at) => path(`M${VOICE.left + at * VOICE.step} ${VOICE.middle - half}v${2 * half}`, "voice-bar")),
    path(SPARK, "voice-spark"),
  );
}

/** What the bar is cut from. Its shape needs its width, so it is drawn again when that changes. */
function skin() {
  const glass = h("span", { class: "bar-glass" });
  const edge = path("", "");
  // Light falls on the edge from above: along the top and into the hollow it is brighter than at the foot.
  const light = s("linearGradient", { id: EDGE_LIGHT, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 0, y2: BAR.height }, s("stop", { offset: 0.1, class: "edge-top" }), s("stop", { offset: 0.9, class: "edge-foot" }));
  edge.setAttribute("stroke", `url(#${EDGE_LIGHT})`);
  const node = h("span", { class: "bar-skin", "aria-hidden": "true" }, glass, s("svg", { class: "bar-edge" }, light, edge));
  return {
    node,
    cut(width, hasHollow) {
      const outline = barOutline(width, { hasHollow });
      edge.setAttribute("d", outline);
      glass.style.clipPath = outline === "" ? "" : `path("${outline}")`;
    },
  };
}

function tabButton(name, tab, onChoose) {
  const isRaised = name === RAISED;
  return h(
    "button",
    { class: isRaised ? "tab raised" : "tab", type: "button", onclick: () => onChoose(name) },
    isRaised ? h("span", { class: "tab-knob" }, voiceMark()) : icon(tab.icon),
    h("span", { class: "tab-name" }, tab.label),
  );
}

/**
 * @param {HTMLElement} node
 * @param {(name: string) => void} onChoose
 * @returns {{ paint: (tabs: Record<string, { label: string, icon: string }>, current: string) => void }}
 */
export function createTabBar(node, onChoose) {
  const cloth = skin();
  // The buttons stay while the tabs do: made again at every change, they would lose the focus and start their motion anew.
  let shown = { key: null, buttons: [] };
  const cut = () => cloth.cut(node.clientWidth, shown.buttons.some(([name]) => name === RAISED));
  new ResizeObserver(cut).observe(node);

  function build(tabs) {
    const names = Object.keys(tabs);
    const key = names.join(" ");
    if (key === shown.key) return;
    shown = { key, buttons: names.map((name) => [name, tabButton(name, tabs[name], onChoose)]) };
    // On a wide screen the bar is a rail down the side and carries the name.
    mount(node, cloth.node, brandName("rail-brand", { "aria-hidden": "true" }), shown.buttons.map(([, button]) => button));
  }

  return {
    paint(tabs, current) {
      node.hidden = current === "";
      build(tabs);
      for (const [name, button] of shown.buttons) {
        if (name === current) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      }
      cut();
    },
  };
}
