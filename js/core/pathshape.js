// The way to the red diamond as a line of dots: a long wave that rises, falls
// and climbs up to the stone at its end.

export const PATH_BOX = Object.freeze({ width: 350, height: 62 });
/** The line's corner points; between them it bends smoothly. */
const START = Object.freeze([4, 42]);
const BENDS = Object.freeze([[[70, 14], [128, 12], [182, 27]], [[236, 42], [270, 46], [312, 30]]]);

const mix = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

/** A place on the line. @param {number} at  0 at the beginning, 1 at the stone */
export function pointAt(at) {
  const bend = at < 0.5 ? 0 : 1;
  const [from, [b, c, to]] = [bend === 0 ? START : BENDS[0][2], BENDS[bend]];
  const t = at * 2 - bend;
  return { x: mix(from[0], b[0], c[0], to[0], t), y: mix(from[1], b[1], c[1], to[1], t) };
}

/** The dots of `count` days, evenly along the line; the stone stands after the last of them. */
export const dots = (count) => Array.from({ length: count }, (_, day) => pointAt(day / count));

/** The line through the first `days` dots, as an SVG path; empty when there is nothing to join. */
export function lineThrough(points) {
  if (points.length < 2) return "";
  return `M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
}
