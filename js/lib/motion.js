// Motion that CSS alone cannot express: a node arriving from where another
// one was. Under "reduce motion" nothing flies; the node is simply in place.

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** One tile's flight: the pace of --calm. */
const FLIGHT_MS = 220;
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
const TOO_SHORT_PX = 1;

export function reducedMotion() {
  return typeof matchMedia === "function" && matchMedia(REDUCED_MOTION).matches;
}

/**
 * Let `node` arrive from the place and height that `from` had.
 * @param {HTMLElement} node  already at its final place in the page
 * @param {DOMRect} from      measured before the change
 */
export function arriveFrom(node, from) {
  if (reducedMotion() || typeof node.animate !== "function") return;
  const to = node.getBoundingClientRect();
  if (to.width === 0 || to.height === 0) return;
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  if (Math.abs(dx) < TOO_SHORT_PX && Math.abs(dy) < TOO_SHORT_PX) return;
  const start = `translate(${dx}px, ${dy}px) scale(${from.height / to.height})`;
  node.animate([{ transform: start }, { transform: "none" }], { duration: FLIGHT_MS, easing: EASE });
}

/** Make a change to the page and let each of `nodes` glide from its old place to its new one. */
export function glide(nodes, change) {
  const before = nodes.map((node) => node.getBoundingClientRect());
  change();
  nodes.forEach((node, at) => {
    if (node.isConnected) arriveFrom(node, before[at]);
  });
}
