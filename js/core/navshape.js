// The outline of the floating bottom bar. With a talk button it has a round
// hollow in the middle: the button sits in it, and the bar's edge runs down
// into the hollow and up again in arcs that meet without a corner.

/** Sizes in CSS pixels; css/tabbar.css lays the buttons out by the same ones. */
export const BAR = Object.freeze({ height: 72, corner: 26, button: 60, lift: 28 });

const GAP = 7;
export const HOLLOW = Object.freeze({
  gap: GAP,
  radius: BAR.button / 2 + GAP,
  /** The middle of the button, measured down from the bar's upper edge. */
  centreY: BAR.button / 2 - BAR.lift,
  /** How round the edge is where it turns down into the hollow. */
  shoulder: 36,
});

const round = (value) => Math.round(value * 1000) / 1000;
const arc = (radius, isTurningOut, x, y) => `A${radius} ${radius} 0 0 ${isTurningOut ? 1 : 0} ${round(x)} ${round(y)}`;

/** Half of what the hollow and its shoulders take of the upper edge. */
const HALF_WIDTH = Math.sqrt((HOLLOW.radius + HOLLOW.shoulder) ** 2 - (HOLLOW.shoulder - HOLLOW.centreY) ** 2);

function hollowAt(middle) {
  const share = HOLLOW.radius / (HOLLOW.radius + HOLLOW.shoulder);
  const joinX = HALF_WIDTH * share;
  const joinY = HOLLOW.centreY + (HOLLOW.shoulder - HOLLOW.centreY) * share;
  return [
    `L${round(middle - HALF_WIDTH)} 0`,
    arc(HOLLOW.shoulder, true, middle - joinX, joinY),
    arc(HOLLOW.radius, false, middle + joinX, joinY),
    arc(HOLLOW.shoulder, true, middle + HALF_WIDTH, 0),
  ];
}

/**
 * @param {number} width  of the bar
 * @param {{ hasHollow: boolean }} options
 * @returns {string}  an SVG path; empty while the bar has no width to speak of
 */
export function barOutline(width, { hasHollow }) {
  const { height, corner } = BAR;
  if (!(width >= 2 * (corner + (hasHollow ? HALF_WIDTH : 0)))) return "";
  return [
    `M${corner} 0`,
    ...(hasHollow ? hollowAt(width / 2) : []),
    `L${round(width - corner)} 0`,
    arc(corner, true, width, corner),
    `L${round(width)} ${height - corner}`,
    arc(corner, true, width - corner, height),
    `L${corner} ${height}`,
    arc(corner, true, 0, height - corner),
    `L0 ${corner}`,
    arc(corner, true, corner, 0),
    "Z",
  ].join("");
}
